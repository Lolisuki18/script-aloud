export const NARRATOR = "Người kể";
/** A role read by the user into the microphone, instead of one of VOICES. */
export const MIC = "mic";
/** The "voice" of a sound effect. */
export const SOUND = "sound";
const MAX_CUE = 400;

export type Cue = {
  speaker: string;
  text: string;
  /** Position of `text` in the script. */
  start: number;
  end: number;
  /** Seconds of silence asked for before this line with [nghỉ 2s]. */
  pause: number;
  /** Set by tags like [chậm] and [to]. 1 when missing. */
  pace?: number;
  volume?: number;
  /** Not a line but a sound effect: a key of SOUNDS. */
  sound?: string;
  /** A key of SOUNDS that plays under this line. */
  ambience?: string;
  /** Shown with the line but not read. Written after " // ". */
  translation?: string;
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

/** Written as [chậm] or [slow]. They hold until the end of the row. */
export const STYLES = [
  { vi: "chậm", en: "slow", set: { pace: 0.8 } },
  { vi: "nhanh", en: "fast", set: { pace: 1.25 } },
  { vi: "to", en: "loud", set: { volume: 1.7 } },
  { vi: "nhỏ", en: "quiet", set: { volume: 0.45 } },
  { vi: "thường", en: "normal", set: { pace: undefined, volume: undefined } },
];
/** Written as [tiếng: mưa] or [sound: rain]. */
export const SOUNDS = {
  rain: { vi: "mưa", en: "rain" },
  wind: { vi: "gió", en: "wind" },
  waves: { vi: "sóng biển", en: "waves" },
  thunder: { vi: "sấm", en: "thunder" },
  knock: { vi: "gõ cửa", en: "knock" },
  doorbell: { vi: "chuông cửa", en: "doorbell" },
  bell: { vi: "chuông", en: "bell" },
  phone: { vi: "điện thoại", en: "phone" },
  clock: { vi: "đồng hồ", en: "clock" },
  steps: { vi: "bước chân", en: "footsteps" },
  heart: { vi: "tim đập", en: "heartbeat" },
  applause: { vi: "vỗ tay", en: "applause" },
};
/** Written as [nền: mưa] or [background: rain]. It plays until another one, or until this word. */
export const OFF = { vi: "tắt", en: "off" };
const either = (names: { vi: string; en: string }[]) => names.flatMap((n) => [n.vi, n.en]).join("|");
const TAG = new RegExp(
  String.raw`\[\s*(?:(?:nghỉ|pause)\s+(\d+(?:[.,]\d+)?)\s*s?|(${either(STYLES)})|(?:nền|background)\s*[:,]\s*(${either([OFF, ...Object.values(SOUNDS)])})|(?:tiếng|sound)\s*[:,]\s*(${either(Object.values(SOUNDS))}))\s*\]`,
  "giu",
);
const MAX_PAUSE = 30;
const TRANSLATION = /\s\/\/(?:\s+(.*))?$/;

const CHAPTER =
  /^\s*(?:#{1,3}\s+\S|(?:chương|phần|hồi|tập|chapter|part|episode)\s+(?:\d+|[ivxlc]+|một|hai|ba|bốn|năm|sáu|bảy|tám|chín|mười|one|two|three|four|five|six|seven|eight|nine|ten)(?![\p{L}\p{N}]))/iu;
/** "# Mở đầu" or "Chương 1: Mưa". Long rows and full sentences are ordinary text. */
export const isChapter = (line: string) => line.length <= 80 && CHAPTER.test(line) && (/^\s*#/.test(line) || !/[.,;]\s*$/.test(line));

/** Chapters as ranges of cues. Lines before the first heading are a chapter without a title. */
export function chapters(script: string, cues: Cue[]): { title: string; from: number; to: number }[] {
  const starts: { title: string; from: number }[] = [];
  let at = 0;
  for (const line of script.split("\n")) {
    if (isChapter(line)) starts.push({ title: line.replace(/^\s*#+/, "").trim(), from: cues.filter((c) => c.start < at).length });
    at += line.length + 1;
  }
  if (starts.length && starts[0].from > 0) starts.unshift({ title: "", from: 0 });
  return starts.map((c, i) => ({ ...c, to: starts[i + 1]?.from ?? cues.length })).filter((c) => c.to > c.from);
}

/** "Lan: Chào anh!" is a line for Lan. A line without a name belongs to the narrator.
 *  With `oneVoice` the narrator reads everything, names included. */
export function parseScript(script: string, oneVoice = false): Cue[] {
  const cues: Cue[] = [];
  let pause = 0;
  let ambience: string | undefined;
  let lineStart = 0;
  for (const line of script.split("\n")) {
    const isHeading = isChapter(line);
    const noNames = oneVoice || isHeading;
    const translation = line.match(TRANSLATION);
    const body = line.slice(0, translation?.index);
    const name = noNames ? null : line.match(/^\s*([\p{L}\p{N}][\p{L}\p{M}\p{N} ]{0,29}?)\s*:\s+/u);
    const isNameOnly = !noNames && /^\s*[\p{L}\p{M}\p{N} ]{1,30}:\s*$/u.test(line); // still being typed
    const offset = name?.[0].length ?? (isHeading ? line.match(/^\s*#*/)![0].length : 0);

    let manner: Pick<Cue, "pace" | "volume"> = {};
    const read = (from: number, to: number) => {
      const push = (start: number, end: number) => {
        const text = line.slice(start, end);
        if (!/[\p{L}\p{N}]/u.test(text)) return;
        cues.push({
          speaker: name?.[1] ?? NARRATOR,
          text,
          start: lineStart + start,
          end: lineStart + end,
          pause,
          ...manner,
          ...(ambience && { ambience }),
          ...(translation?.[1] && { translation: translation[1].trim() }),
        });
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
    for (const tag of body.matchAll(TAG)) {
      if (!isNameOnly) read(at, tag.index);
      at = tag.index + tag[0].length;
      const [, seconds, style, under, sound] = tag.map((part) => part?.toLowerCase());
      const isMeant = (n: { vi: string; en: string }) => [n.vi, n.en].includes(style ?? under ?? sound);
      const soundId = Object.entries(SOUNDS).find(([, names]) => isMeant(names))?.[0];
      if (seconds) pause += Math.min(MAX_PAUSE, Number(seconds.replace(",", ".")));
      else if (style) manner = { ...manner, ...STYLES.find(isMeant)!.set };
      else if (under) ambience = soundId; // none for "off"
      else {
        cues.push({
          speaker: name?.[1] ?? NARRATOR,
          text: tag[0],
          start: lineStart + tag.index,
          end: lineStart + at,
          pause,
          sound: soundId,
          ...(ambience && { ambience }),
        });
        pause = 0;
      }
    }
    if (!isNameOnly) read(at, body.length);
    lineStart += line.length + 1;
  }
  return cues;
}

/** The role at the start of a row, also when nothing is said yet. */
export const nameIn = (row: string) => (isChapter(row) ? undefined : row.match(/^\s*([\p{L}\p{N}][\p{L}\p{M}\p{N} ]{0,29}?)\s*:(?:\s|$)/u)?.[1]);

/** Where a new line for `speaker` goes, and its text: after the row with the cursor, or in that row while it has no words yet. */
export function newLine(script: string, caret: number, speaker: string): { from: number; to: number; text: string } {
  const from = script.slice(0, caret).lastIndexOf("\n") + 1;
  const end = script.indexOf("\n", caret);
  const to = end < 0 ? script.length : end;
  const isEmpty = /^\s*(?:[\p{L}\p{M}\p{N} ]{1,30}:\s*)?$/u.test(script.slice(from, to));
  return isEmpty ? { from, to, text: `${speaker}: ` } : { from: to, to, text: `\n${speaker}: ` };
}

/** Cuts text at the tags that the app understands. */
export function splitTags(text: string): { text: string; isTag: boolean }[] {
  const parts: { text: string; isTag: boolean }[] = [];
  let at = 0;
  for (const tag of text.matchAll(TAG)) {
    parts.push({ text: text.slice(at, tag.index), isTag: false }, { text: tag[0], isTag: true });
    at = tag.index + tag[0].length;
  }
  return [...parts, { text: text.slice(at), isTag: false }].filter((p) => p.text);
}

/** The rows of a script that hold something. */
export const rowsOf = (script: string) => script.split("\n").filter((row) => row.trim());
/** Puts rows back in another order. Empty rows stay where they were. */
export function withRows(script: string, rows: string[]): string {
  let next = 0;
  return script.split("\n").map((row) => (row.trim() ? rows[next++] : row)).join("\n");
}

/** Names the recording of a line that the user reads. Text and speaker, so two friends can read the same words. */
export const micRequest = (cue: Pick<Cue, "speaker" | "text">) => ({ text: cue.text, voice: `${MIC}:${cue.speaker}`, speed: 1 });
export const micKey = (cue: Pick<Cue, "speaker" | "text">) => JSON.stringify(micRequest(cue));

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
