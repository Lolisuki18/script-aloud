import { unzip } from "./zip.ts";

/** Subtitles without their numbers, times and tags. */
export function srtToText(srt: string): string {
  return srt
    .replace(/\r/g, "")
    .split(/\n{2,}/)
    .map((block) => {
      const rows = block.split("\n");
      const time = rows.findIndex((row) => row.includes("-->"));
      return time < 0 ? "" : rows.slice(time + 1).join(" ").replace(/<[^>]+>|\{\\[^}]*\}/g, "").trim();
    })
    .filter(Boolean)
    .join("\n");
}

export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1258").decode(bytes).normalize("NFC"); // old Vietnamese Notepad files
  }
}

async function docxToText(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const xml = await unzip(bytes, "word/document.xml");
  if (!xml) throw new Error("No document in this file");
  const doc = new DOMParser().parseFromString(new TextDecoder().decode(xml), "application/xml");
  return [...doc.getElementsByTagName("w:p")]
    .map((p) =>
      [...p.getElementsByTagName("*")]
        .map((el) => (el.tagName === "w:t" ? el.textContent : el.tagName === "w:br" ? "\n" : el.tagName === "w:tab" ? " " : ""))
        .join(""),
    )
    .join("\n");
}

export async function readScriptFile(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (/\.docx$/i.test(file.name)) return docxToText(bytes);
  const text = decodeText(bytes).replace(/\r\n?/g, "\n");
  return /\.srt$/i.test(file.name) ? srtToText(text) : text;
}
