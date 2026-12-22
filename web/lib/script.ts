export const NARRATOR = "Người kể";
const MAX_CUE = 400;

export type Cue = {
  speaker: string;
  text: string;
  /** Position of `text` in the script. */
  start: number;
  end: number;
};

export type Voice = {
  id: string;
  name: string;
  lang: "vi" | "en";
  gender: "Nữ" | "Nam";
  accent: string;
};

export const VOICES: Voice[] = [
  { id: "vi_nu2_bac", name: "An Nhiên", lang: "vi", gender: "Nữ", accent: "miền Bắc" },
  { id: "vi_nam1_bac", name: "Nhật Minh", lang: "vi", gender: "Nam", accent: "miền Bắc" },
  { id: "vi_nu6_nam", name: "Tường Vy", lang: "vi", gender: "Nữ", accent: "miền Nam" },
  { id: "vi_nam7_nam", name: "Anh Khoa", lang: "vi", gender: "Nam", accent: "miền Nam" },
  { id: "vi_nu1_bac", name: "Bảo Ngọc", lang: "vi", gender: "Nữ", accent: "miền Bắc" },
  { id: "vi_nam10_bac", name: "Hoàng Long", lang: "vi", gender: "Nam", accent: "miền Bắc" },
  { id: "af_heart", name: "Heart", lang: "en", gender: "Nữ", accent: "Mỹ" },
  { id: "am_michael", name: "Michael", lang: "en", gender: "Nam", accent: "Mỹ" },
  { id: "bf_emma", name: "Emma", lang: "en", gender: "Nữ", accent: "Anh" },
  { id: "bm_george", name: "George", lang: "en", gender: "Nam", accent: "Anh" },
  { id: "af_bella", name: "Bella", lang: "en", gender: "Nữ", accent: "Mỹ" },
  { id: "am_fenrir", name: "Fenrir", lang: "en", gender: "Nam", accent: "Mỹ" },
];

/** Split text into pieces of at most `max` characters: at sentence ends, else at a space.
 *  Sentences under `minWords` stay with the next one. Returns [start, end] pairs. */
export function splitSentences(text: string, max: number, minWords = 1): [number, number][] {
  const out: [number, number][] = [];
  let start = 0;
  const push = (end: number) => {
    const piece = text.slice(start, end);
    if (piece.trim()) out.push([start + piece.search(/\S/), start + piece.trimEnd().length]);
    start = end;
  };
  for (const match of [...text.matchAll(/[.!?…]+["”’)]*\s+/g), null]) {
    const end = match ? match.index + match[0].length : text.length;
    while (end - start > max) {
      const space = text.lastIndexOf(" ", start + max);
      push(space > start ? space : start + max);
    }
    if (!match || text.slice(start, end).trim().split(/\s+/).length >= minWords) push(end);
  }
  return out;
}

/** "Lan: Chào anh!" is a line for Lan. A line without a name belongs to the narrator. */
export function parseScript(script: string): Cue[] {
  const cues: Cue[] = [];
  let lineStart = 0;
  for (const line of script.split("\n")) {
    const name = line.match(/^\s*([\p{L}\p{N}][\p{L}\p{M}\p{N} ]{0,29}?)\s*:\s+/u);
    const isNameOnly = /^\s*[\p{L}\p{M}\p{N} ]{1,30}:\s*$/u.test(line); // still being typed
    const offset = name ? name[0].length : 0;
    const body = line.slice(offset);
    // Merge sentences up to MAX_CUE, so a line is only cut when it is really long.
    let from = -1;
    let to = 0;
    const push = () => {
      const text = body.slice(from, to);
      if (from >= 0 && /[\p{L}\p{N}]/u.test(text)) {
        const start = lineStart + offset + from;
        cues.push({ speaker: name?.[1] ?? NARRATOR, text, start, end: start + text.length });
      }
    };
    for (const [a, b] of isNameOnly ? [] : splitSentences(body, MAX_CUE)) {
      if (from >= 0 && b - from > MAX_CUE) {
        push();
        from = -1;
      }
      if (from < 0) from = a;
      to = b;
    }
    push();
    lineStart += line.length + 1;
  }
  return cues;
}

const VIETNAMESE = /[ăâđêôơưàảãáạằẳẵắặầẩẫấậèẻẽéẹềểễếệìỉĩíịòỏõóọồổỗốộờởỡớợùủũúụừửữứựỳỷỹýỵ]/i;

/** Give each speaker a voice in the language of their lines, taking turns through the list. */
export function defaultCast(cues: Cue[]): Record<string, string> {
  const lines: Record<string, string> = {};
  for (const cue of cues) lines[cue.speaker] = `${lines[cue.speaker] ?? ""} ${cue.text}`;
  const used = { vi: 0, en: 0 };
  return Object.fromEntries(
    Object.entries(lines).map(([speaker, text]) => {
      const lang = VIETNAMESE.test(text.normalize("NFC")) ? "vi" : "en";
      const voices = VOICES.filter((v) => v.lang === lang);
      return [speaker, voices[used[lang]++ % voices.length].id];
    }),
  );
}
