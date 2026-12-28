import { UserError, t } from "./i18n.ts";
import { decodeText } from "./import.ts";
import { unzip } from "./zip.ts";

export type Book = { title: string; chapters: { title: string; text: string }[] };
/** One file of the book. `anchors` are the places in the text that the contents can point to. */
type Page = { path: string; text: string; anchors: Map<string, number> };
type Entry = { title: string; path?: string; id?: string; children: Entry[] };

const HAS_WORDS = /[\p{L}\p{N}]/u;
const tidy = (text: string) => text.replace(/[ \n]*\n[ \n]*/g, "\n").trim();

/** The entries that start a chapter: the first level, and the chapters inside "Phần 1" or inside the title of the book.
 *  Deeper levels are sections of a chapter. */
const chapterEntries = (entries: Entry[]): Entry[] =>
  entries.flatMap((e) => {
    const isGroup = !e.path || entries.length === 1 || /^\s*(?:phần|quyển|tập|hồi|part|book|volume)(?![\p{L}\p{N}])/iu.test(e.title);
    return [e, ...(isGroup ? chapterEntries(e.children) : [])];
  });

/** Cuts the book where its contents say so. A chapter can span files, and a file can hold many chapters. */
export function splitBook(pages: Page[], contents: Entry[]): Book["chapters"] {
  let whole = "";
  const starts = pages.map((page) => {
    const at = whole.length;
    whole += `${page.text}\n`;
    return at;
  });
  const cuts = new Map<number, string>();
  for (const { title, path, id } of chapterEntries(contents)) {
    const i = pages.findIndex((p) => p.path === path);
    if (i < 0) continue;
    const at = starts[i] + (pages[i].anchors.get(id ?? "") ?? 0);
    if (!cuts.has(at)) cuts.set(at, title);
  }
  // Without useful contents every file is a chapter, called after its first line.
  if (cuts.size < 2) pages.forEach((page, i) => cuts.set(starts[i], tidy(page.text).split("\n")[0].slice(0, 80)));
  else if (!cuts.has(0)) cuts.set(0, t("Mở đầu"));
  const sorted = [...cuts].sort(([a], [b]) => a - b);
  return sorted
    .map(([at, title], i) => ({ title: title || t("Phần {n}", { n: i + 1 }), text: tidy(whole.slice(at, sorted[i + 1]?.[0])) }))
    .filter(({ title, text }) => HAS_WORDS.test(text.toLowerCase().replace(title.toLowerCase(), ""))); // a picture, or a page with only the title
}

const SKIPPED = /^(?:script|style|template|noscript|title|svg|math|rt|rp)$/;
const BLOCK = /^(?:address|article|aside|blockquote|br|dd|div|dl|dt|figcaption|figure|h[1-6]|header|footer|hr|li|main|nav|ol|p|pre|section|table|tr|ul)$/;
const typeOf = (el: Element) => el.getAttribute("epub:type") ?? "";
/** The small number that leads to a note, which nobody wants to hear. */
const isNoteMark = (el: Element) =>
  typeOf(el).includes("noteref") || (/^(?:sup|a)$/.test(el.localName) && /^\s*[[(]?(?:\d+|\*+)[\])]?\s*$/.test(el.textContent) && (el.localName === "a" || !!el.querySelector("a") || !!el.closest("a")));

function readPage(path: string, html: Document): Page {
  let text = "";
  const anchors = new Map<string, number>();
  const breakLine = () => {
    if (text && !text.endsWith("\n")) text += "\n";
  };
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const words = node.textContent!.replace(/\u00ad/g, "").replace(/\s+/g, " ");
      text += /\s$/.test(text) ? words.trimStart() : words;
    }
    if (!(node instanceof Element) || SKIPPED.test(node.localName)) return;
    const isBlock = BLOCK.test(node.localName);
    if (isBlock) breakLine();
    for (const id of [node.id, node.getAttribute("name")]) if (id) anchors.set(id, text.length);
    if (isNoteMark(node) || (node.localName === "aside" && /note/.test(typeOf(node)))) return;
    node.childNodes.forEach(walk);
    if (isBlock) breakLine();
    else if (/^t[dh]$/.test(node.localName)) text += " ";
  };
  walk(html.body);
  return { path, text, anchors };
}

// Read as HTML, because one wrong tag would stop an XML parser. HTML does not know <title/>, which would hide the rest.
const parseHtml = (text: string) =>
  new DOMParser().parseFromString(text.replace(/<(?!(?:br|hr|img|link|meta|input|col|wbr)\b)([\w:-]+)((?:\s[^<>]*)?)\/>/gi, "<$1$2></$1>"), "text/html");
const parseXml = (text: string) => new DOMParser().parseFromString(text, "application/xml");
const all = (node: Document | Element, name: string) => [...node.getElementsByTagNameNS("*", name)];
const inside = (el: Element, name: string) => [...el.children].filter((c) => c.localName === name);

/** Addresses in a book are relative to the file that they are in. */
function follow(href: string, from: string): { path: string; id: string } {
  const { pathname, hash } = new URL(href, `http://book/${from}`);
  const decode = (part: string) => {
    try {
      return decodeURIComponent(part.slice(1));
    } catch {
      return part.slice(1);
    }
  };
  return { path: decode(pathname), id: decode(hash) };
}

export async function readBook(bytes: Uint8Array<ArrayBuffer>): Promise<Book> {
  const open = async (path: string) => {
    const file = await unzip(bytes, path);
    return file && decodeText(file);
  };
  const container = await open("META-INF/container.xml");
  const root = container && all(parseXml(container), "rootfile")[0]?.getAttribute("full-path");
  const packageFile = root && (await open(root));
  if (!packageFile) throw new Error("Not an EPUB file");
  const opf = parseXml(packageFile);
  const items = all(opf, "item").map((el) => ({
    id: el.getAttribute("id"),
    path: follow(el.getAttribute("href") ?? "", root).path,
    type: el.getAttribute("media-type") ?? "",
    isContents: /\bnav\b/.test(el.getAttribute("properties") ?? ""),
  }));
  const spine = all(opf, "itemref")
    .filter((el) => el.getAttribute("linear") !== "no")
    .flatMap((el) => items.find((i) => i.id === el.getAttribute("idref")) ?? [])
    .filter((i) => !i.isContents);

  // Many books without a lock scramble only their fonts, which is also listed here.
  const encryption = await open("META-INF/encryption.xml");
  const locked = new Set(encryption ? all(parseXml(encryption), "CipherReference").map((el) => follow(el.getAttribute("URI") ?? "", "").path) : []);
  if (spine.some((i) => locked.has(i.path))) throw new UserError(t("Sách này có khóa bản quyền nên không mở được."));

  const pages: Page[] = [];
  for (const { path } of spine) {
    const page = await open(path);
    if (page) pages.push(readPage(path, parseHtml(page)));
  }

  const nav = items.find((i) => i.isContents);
  const ncx = items.find((i) => i.type === "application/x-dtbncx+xml");
  const entry = (title: string | null | undefined, href: string | null | undefined, from: string, children: Entry[]): Entry => ({
    title: (title ?? "").replace(/\s+/g, " ").trim().slice(0, 80),
    ...(href && follow(href, from)),
    children,
  });
  let contents: Entry[] = [];
  const navFile = nav && (await open(nav.path));
  if (navFile) {
    const navs = [...parseHtml(navFile).querySelectorAll("nav")];
    const list = (el: Element): Entry[] =>
      inside(el, "ol").flatMap((ol) =>
        inside(ol, "li").map((li) => {
          const label = inside(li, "a")[0] ?? inside(li, "span")[0];
          return entry(label?.textContent, label?.getAttribute("href"), nav.path, list(li));
        }),
      );
    const toc = navs.find((el) => /\btoc\b/.test(typeOf(el))) ?? navs[0];
    if (toc) contents = list(toc);
  }
  const ncxFile = !contents.length && ncx && (await open(ncx.path));
  if (ncxFile) {
    const list = (el: Element): Entry[] =>
      inside(el, "navPoint").map((point) =>
        entry(inside(point, "navLabel")[0]?.textContent, inside(point, "content")[0]?.getAttribute("src"), ncx.path, list(point)),
      );
    contents = all(parseXml(ncxFile), "navMap").flatMap(list);
  }
  return { title: all(opf, "title")[0]?.textContent.trim() ?? "", chapters: splitBook(pages, contents) };
}
