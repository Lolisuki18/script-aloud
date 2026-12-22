// Vietnamese text -> spoken words -> Bambu token ids.
// Syllable readings come from public/vi-syllables.json (see tools/build_vi_table.py).

export type Syllables = Record<string, number[]>;
export type Vocab = Record<string, number>;

const SPACE = 16;
const DIGITS = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];
const SCALES = ["", " nghìn", " triệu", " tỷ", " nghìn tỷ", " triệu tỷ"];

const LETTERS: Record<string, string> = {
  a: "a", b: "bê", c: "xê", d: "đê", đ: "đê", e: "e", f: "ép", g: "giê", h: "hát", i: "i", j: "gi", k: "ca", l: "lờ",
  m: "mờ", n: "nờ", o: "ô", p: "pê", q: "quy", r: "rờ", s: "ét", t: "tê", u: "u", v: "vê", w: "vê kép", x: "ích",
  y: "i", z: "dét",
};

const UNITS: Record<string, string> = {
  "km/h": "ki lô mét trên giờ", km: "ki lô mét", cm: "xen ti mét", mm: "mi li mét", m: "mét", kg: "ki lô gam",
  g: "gam", ml: "mi li lít", l: "lít", "°c": "độ xê", "%": "phần trăm", k: "nghìn", tr: "triệu", đ: "đồng", "₫": "đồng",
  vnđ: "việt nam đồng", vnd: "việt nam đồng", usd: "đô la", $: "đô la",
};

const spell = (digits: string) => [...digits].map((d) => DIGITS[+d]).join(" ");

function readTens(tens: number, unit: number): string {
  if (tens === 0) return DIGITS[unit];
  const head = tens === 1 ? "mười" : `${DIGITS[tens]} mươi`;
  if (unit === 0) return head;
  if (unit === 5) return `${head} lăm`;
  return `${head} ${unit === 1 && tens > 1 ? "mốt" : DIGITS[unit]}`;
}

export function readInteger(digits: string): string {
  const s = digits.replace(/^0+(?=\d)/, "");
  if (s.length > SCALES.length * 3) return spell(digits);
  if (s === "0") return DIGITS[0];
  const groups = s.padStart(Math.ceil(s.length / 3) * 3, "0").match(/\d{3}/g)!;
  const words = groups.map((group, i) => {
    const [hundreds, tens, unit] = [...group].map(Number);
    if (group === "000") return "";
    const rest = tens || unit ? readTens(tens, unit) : "";
    const isFirst = i === 0;
    const body =
      isFirst && hundreds === 0
        ? rest
        : `${DIGITS[hundreds]} trăm${rest && (tens === 0 ? ` lẻ ${rest}` : ` ${rest}`)}`;
    return body + SCALES[groups.length - 1 - i];
  });
  return words.filter(Boolean).join(" ");
}

function readNumber(token: string): string {
  const [whole, decimals] = token.split(",");
  const [int, ...rest] = /^\d{1,3}(\.\d{3})+$/.test(whole) ? [whole.replaceAll(".", "")] : whole.split(".");
  let out = [readInteger(int), ...rest.map(spell)].join(" chấm ");
  if (decimals) {
    const isPair = /^[2-9][1-9]$/.test(decimals);
    out += ` phẩy ${isPair ? `${DIGITS[+decimals[0]]} ${decimals[1] === "5" ? "lăm" : DIGITS[+decimals[1]]}` : spell(decimals)}`;
  }
  return out;
}

const NUMBER = String.raw`\d+(?:\.\d+)*(?:,\d+)?`;
const UNIT = Object.keys(UNITS)
  .sort((a, b) => b.length - a.length)
  .map((u) => u.replace("$", String.raw`\$`))
  .join("|");

/** Write out numbers, dates, times, units and abbreviations. The result has only words and , . ! ? */
export function normalizeVi(text: string, syllables: Syllables): string {
  const isShouting = !/\p{Ll}/u.test(text);
  let s = text.normalize("NFC");
  s = s.replace(/TP\.?\s?HCM/g, "thành phố Hồ Chí Minh").replace(/\bHCM\b/g, "Hồ Chí Minh");
  s = s.replace(/\bTP\.\s?/g, "thành phố ").replace(/&/g, " và ").replace(/@/g, " a còng ");
  s = s.replace(/(?<![\d.,])0\d{2,3}(?:[ .]?\d{3}){2,3}(?!\d)/g, (m) => spell(m.replace(/\D/g, "")));
  s = s.replace(
    /(ngày\s+)?(?<!\d)(\d{1,2})\/(\d{1,2})\/(\d{4})(?!\d)/gi,
    (_, day, d, m, y) => `${day ?? "ngày "}${readInteger(d)} tháng ${readInteger(m)} năm ${readInteger(y)}`,
  );
  s = s.replace(/(ngày\s+)(\d{1,2})\/(\d{1,2})(?![\d/])/gi, (_, day, d, m) => `${day}${readInteger(d)} tháng ${readInteger(m)}`);
  s = s.replace(/(?<!\d)(\d{1,2})[h:](\d{2})(?!\d)/g, (_, h, m) => `${readInteger(h)} giờ${+m ? ` ${readInteger(m)} phút` : ""}`);
  s = s.replace(/(?<!\d)(\d{1,2})h(?!\p{L})/gu, (_, h) => `${readInteger(h)} giờ`);
  s = s.replace(/\$\s?(\d[\d.,]*\d|\d)/g, "$1$");
  s = s.replace(/(\d)\s?[-–]\s?(?=\d)/g, "$1 đến ").replace(/(\d)\/(?=\d)/g, "$1 trên ");
  s = s.replace(
    new RegExp(`(${NUMBER})(?:\\s?(${UNIT})(?![\\p{L}\\d]))?`, "giu"),
    (_, n, unit) => ` ${readNumber(n)} ${unit ? UNITS[unit.toLowerCase()] : ""} `,
  );
  s = s.replace(/(?<!\p{L})VN[ĐD](?!\p{L})/gu, "việt nam đồng");
  if (!isShouting) {
    s = s.replace(/(?<!\p{L})[A-ZĐ]{1,5}(?!\p{L})/gu, (m) =>
      m.toLowerCase() in syllables ? m : [...m.toLowerCase()].map((c) => LETTERS[c]).join(" "),
    );
  }
  return s
    .toLowerCase()
    .replace(/…|\.{2,}/g, ".")
    .replace(/\s[-–—]\s|[:;()–—\[\]\n]/g, ", ")
    .replace(/[^\p{L}\p{M}'’,.!? ]/gu, " ")
    .replace(/\s+/g, " ")
    .replace(/\s+(?=[,.!?])/g, "")
    .replace(/[,.!?]{2,}/g, (m) => m.match(/[.!?]/)?.[0] ?? ",")
    .replace(/^[,.!? ]+/, "")
    .trim();
}

/** `foreign` gives IPA for a word that is not a Vietnamese syllable. */
export async function encodeVi(
  text: string,
  syllables: Syllables,
  vocab: Vocab,
  foreign: (word: string) => Promise<string>,
): Promise<number[]> {
  const ids: number[] = [];
  for (const token of normalizeVi(text, syllables).match(/[\p{L}\p{M}'’]+|[,.!?]/gu) ?? []) {
    if (token in vocab && /[,.!?]/.test(token)) {
      ids.push(vocab[token]);
      continue;
    }
    const native = syllables[token] ?? syllables[token.replace(/k$/, "c")]; // Đắk Lắk
    const word = native ?? [...(await foreign(token))].map((c) => vocab[c]).filter((id) => id !== undefined);
    if (word.length === 0) continue;
    if (ids.length) ids.push(SPACE);
    ids.push(...word);
  }
  return ids;
}
