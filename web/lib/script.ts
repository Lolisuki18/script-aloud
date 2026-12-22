export const NARRATOR = "Người kể";
const MAX_CUE = 400;

export type Cue = {
  speaker: string;
  text: string;
  /** Position of `text` in the script. */
  start: number;
  end: number;
  /** Seconds of silence asked for before this line with [nghỉ 2s]. */
  pause: number;
};

export type Lang = "vi" | "en" | "es" | "fr" | "it" | "pt" | "hi";

export const LANGS: Record<Lang, string> = {
  vi: "Tiếng Việt",
  en: "Tiếng Anh",
  es: "Tiếng Tây Ban Nha",
  fr: "Tiếng Pháp",
  it: "Tiếng Ý",
  pt: "Tiếng Bồ Đào Nha",
  hi: "Tiếng Hindi",
};

export type Voice = {
  id: string;
  name: string;
  lang: Lang;
  gender: "Nữ" | "Nam";
  accent?: string;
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
  { id: "ef_dora", name: "Dora", lang: "es", gender: "Nữ" },
  { id: "em_alex", name: "Alex", lang: "es", gender: "Nam" },
  { id: "ff_siwis", name: "Siwis", lang: "fr", gender: "Nữ" },
  { id: "if_sara", name: "Sara", lang: "it", gender: "Nữ" },
  { id: "im_nicola", name: "Nicola", lang: "it", gender: "Nam" },
  { id: "pf_dora", name: "Dora", lang: "pt", gender: "Nữ", accent: "Brazil" },
  { id: "pm_alex", name: "Alex", lang: "pt", gender: "Nam", accent: "Brazil" },
  { id: "hf_alpha", name: "Alpha", lang: "hi", gender: "Nữ" },
  { id: "hm_omega", name: "Omega", lang: "hi", gender: "Nam" },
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

const PAUSE = /\[(?:nghỉ|pause)\s+(\d+(?:[.,]\d+)?)\s*s?\]/giu;
const MAX_PAUSE = 30;

/** "Lan: Chào anh!" is a line for Lan. A line without a name belongs to the narrator.
 *  With `oneVoice` the narrator reads everything, names included. */
export function parseScript(script: string, oneVoice = false): Cue[] {
  const cues: Cue[] = [];
  let pause = 0;
  let lineStart = 0;
  for (const line of script.split("\n")) {
    const name = oneVoice ? null : line.match(/^\s*([\p{L}\p{N}][\p{L}\p{M}\p{N} ]{0,29}?)\s*:\s+/u);
    const isNameOnly = !oneVoice && /^\s*[\p{L}\p{M}\p{N} ]{1,30}:\s*$/u.test(line); // still being typed
    const offset = name ? name[0].length : 0;

    const read = (from: number, to: number) => {
      const push = (start: number, end: number) => {
        const text = line.slice(start, end);
        if (!/[\p{L}\p{N}]/u.test(text)) return;
        cues.push({ speaker: name?.[1] ?? NARRATOR, text, start: lineStart + start, end: lineStart + end, pause });
        pause = 0;
      };
      // Merge sentences up to MAX_CUE, so a line is only cut when it is really long.
      let cue: [number, number] | null = null;
      for (const [a, b] of splitSentences(line.slice(from, to), MAX_CUE)) {
        if (cue && from + b - cue[0] > MAX_CUE) {
          push(...cue);
          cue = null;
        }
        cue = [cue?.[0] ?? from + a, from + b];
      }
      if (cue) push(...cue);
    };

    let at = offset;
    for (const tag of line.matchAll(PAUSE)) {
      if (!isNameOnly) read(at, tag.index);
      pause += Math.min(MAX_PAUSE, Number(tag[1].replace(",", ".")));
      at = tag.index + tag[0].length;
    }
    if (!isNameOnly) read(at, line.length);
    lineStart += line.length + 1;
  }
  return cues;
}

/** Rows like "OpenAI = âu pen ây ai". */
export function parseReadings(rows: string): Map<string, string> {
  const readings = new Map<string, string>();
  for (const row of rows.split("\n")) {
    const equals = row.indexOf("=");
    const word = row.slice(0, Math.max(0, equals)).trim();
    const reading = row.slice(equals + 1).trim();
    if (word && reading) readings.set(word.normalize("NFC").toLowerCase(), reading);
  }
  return readings;
}

export function applyReadings(text: string, readings: Map<string, string>): string {
  if (!readings.size) return text;
  const longestFirst = [...readings.keys()].sort((a, b) => b.length - a.length);
  const escaped = longestFirst.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(?:${escaped.join("|")})(?![\\p{L}\\p{N}])`, "giu");
  return text.normalize("NFC").replace(pattern, (word) => readings.get(word.toLowerCase()) ?? word);
}

/** Subtitles. Long lines are cut into sentences, timed by their share of the letters. */
export function toSrt(cues: Cue[], starts: number[], lengths: number[]): string {
  const stamp = (seconds: number) => {
    const ms = Math.round(seconds * 1000);
    const pad = (n: number, size = 2) => String(Math.floor(n)).padStart(size, "0");
    return `${pad(ms / 3_600_000)}:${pad((ms / 60_000) % 60)}:${pad((ms / 1000) % 60)},${pad(ms % 1000, 3)}`;
  };
  const rows = cues.flatMap((cue, i) => {
    const pieces = splitSentences(cue.text, 84).map(([a, b]) => cue.text.slice(a, b));
    const letters = pieces.reduce((n, p) => n + p.length, 0);
    let read = 0;
    return pieces.map((piece) => {
      const from = starts[i] + (read / letters) * lengths[i];
      read += piece.length;
      return `${stamp(from)} --> ${stamp(starts[i] + (read / letters) * lengths[i])}\n${piece}\n`;
    });
  });
  return rows.map((row, i) => `${i + 1}\n${row}`).join("\n");
}
