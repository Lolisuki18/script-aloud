import type { Tags } from "./audio.ts";
import { defaultCast } from "./casting.ts";
import { t } from "./i18n.ts";
import { type Cue, MIC, NARRATOR, VOICES, nameIn, parseScript } from "./script.ts";
import type { Study } from "./timeline.ts";
import type { Look } from "./video.ts";

export type Role = { voice: string; speed: number; volume: number };
export type Work = {
  /** Empty until the user names it. Then the first line of the script is shown. */
  name: string;
  script: string;
  oneVoice: boolean;
  /** Voices and speeds the user picked. Everyone else gets a default. */
  edits: Record<string, Partial<Role>>;
  readings: string;
  gap: number;
  study: Study;
  /** Of the background music. */
  volume: number;
  videoStyle: Look["style"];
  /** The book it is a chapter of, for music apps. Empty and 0 for other scripts. */
  album: string;
  track: number;
};

export const EMPTY: Work = {
  name: "",
  script: "",
  oneVoice: false,
  edits: {},
  readings: "",
  gap: 0.35,
  study: { repeat: 1, shadow: false, slow: false },
  volume: 0.3,
  videoStyle: "card",
  album: "",
  track: 0,
};

const PREFIX = "script-aloud:";
const OPEN = "script-aloud-open";
const FIRST_VERSION = "script-aloud"; // held the only script, before there were several

export const titleOf = (work: Pick<Work, "name" | "script">) =>
  work.name.trim() || work.script.replace(/\[[^\]\n]*\]\s*/g, "").match(/[\p{L}\p{N}].*/u)?.[0].slice(0, 40).trim() || t("Bài chưa đặt tên");

/** The number and the book are in the name of a chapter for the file, and music apps show them on their own. */
export const tagsOf = (work: Pick<Work, "name" | "script" | "album" | "track">): Tags => {
  const { album, track } = work;
  const title = titleOf(work);
  return { title: track ? title.replace(new RegExp(`^0*${track} `), "").replace(` - ${album}`, "") : title, album, track };
};

export const REPEATS = [1, 2, 3, 5];

const object = (x: unknown) => (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
const text = (x: unknown) => (typeof x === "string" ? x : "");
const between = (x: unknown, low: number, high: number): x is number => typeof x === "number" && x >= low && x <= high;

function cleanRole(raw: unknown): Partial<Role> {
  const { voice, speed, volume } = object(raw);
  const known = [MIC, ...VOICES.map((v) => v.id)].find((id) => id === voice); // or a voice we no longer offer
  return { ...(known && { voice: known }), ...(between(speed, 0.7, 1.4) && { speed }), ...(between(volume, 0.3, 2) && { volume }) };
}

/** Work from storage, a link or a backup. Anything that is missing or makes no sense becomes the default. */
export function cleanWork(raw: unknown): Work {
  const { name, script, oneVoice, edits, readings, gap, study, volume, videoStyle, album, track } = object(raw);
  const { repeat, shadow, slow } = object(study);
  return {
    name: text(name),
    script: text(script),
    oneVoice: oneVoice === true,
    edits: Object.fromEntries(Object.entries(object(edits)).map(([speaker, role]) => [speaker, cleanRole(role)])),
    readings: text(readings),
    gap: between(gap, 0, 2) ? gap : EMPTY.gap,
    study: { repeat: REPEATS.find((n) => n === repeat) ?? 1, shadow: shadow === true, slow: slow === true },
    volume: between(volume, 0.05, 1) ? volume : EMPTY.volume,
    videoStyle: (["card", "center", "bottom"] as const).find((s) => s === videoStyle) ?? EMPTY.videoStyle,
    album: text(album),
    track: between(track, 1, 9999) ? Math.floor(track) : EMPTY.track,
  };
}

/** A character kept for every script. `face` tells their picture from another one, and is empty without a picture. */
export type Known = Role & { face: string };
const KNOWN = "script-aloud-cast";

export const cleanKnown = (raw: unknown): Record<string, Known> =>
  Object.fromEntries(
    Object.entries(object(raw)).flatMap(([name, role]) => {
      const { voice, speed = 1, volume = 1 } = cleanRole(role);
      return voice ? [[name, { voice, speed, volume, face: text(object(role).face) }]] : [];
    }),
  );

export function loadKnown(): Record<string, Known> {
  try {
    return cleanKnown(JSON.parse(localStorage.getItem(KNOWN) ?? "{}"));
  } catch {
    return {};
  }
}

/** Keeps one character, or forgets them with null. Returns everyone who is kept now, or null if the browser refused. */
export function saveKnown(name: string, role: Known | null): Record<string, Known> | null {
  const all = loadKnown(); // another tab may have added someone
  if (role) all[name] = role;
  else delete all[name];
  try {
    localStorage.setItem(KNOWN, JSON.stringify(all));
    return all;
  } catch {
    return null;
  }
}

/** Kept characters who are new in the script and have no settings there. Scripts written before someone was kept stay as they are. */
export function recognise(before: Work, after: Work, known: Record<string, Known>): Record<string, Role> {
  if (!Object.keys(known).length) return {};
  const speakers = (work: Work) => new Set(parseScript(work.script, work.oneVoice).flatMap((c) => (c.sound ? [] : c.speaker)));
  const old = speakers(before);
  const isNew = (name: string) => !old.has(name) && !after.edits[name] && Object.hasOwn(known, name);
  return Object.fromEntries(
    [...speakers(after)].filter(isNew).map((name) => {
      const { voice, speed, volume } = known[name];
      return [name, { voice, speed, volume }];
    }),
  );
}

/** The voice, speed and volume of everyone who speaks. */
export function castOf(cues: Cue[], edits: Work["edits"]): Record<string, Role> {
  const defaults = defaultCast(cues.filter((c) => !c.sound), VOICES);
  return Object.fromEntries(Object.entries(defaults).map(([speaker, voice]) => [speaker, { voice, speed: 1, volume: 1, ...edits[speaker] }]));
}

/** An empty script with the same settings. Default voices are written down, so everyone keeps theirs. */
export const nextEpisode = (work: Work): Work => ({
  ...work,
  name: "",
  script: "",
  album: "",
  track: 0,
  edits: { ...work.edits, ...castOf(parseScript(work.script, work.oneVoice), work.edits) },
});

/** Gives a role another name on all its lines. Everyone keeps their voice, also those whose voice was picked by name.
 *  Null if the name is taken, or would not be read as a name. */
export function renameRole(work: Work, from: string, to: string): Work | null {
  const script = work.script
    .split("\n")
    .map((row) => (nameIn(row) === from ? row.replace(from, () => to) : row))
    .join("\n");
  const [before, after] = [work.script, script].map((s) => parseScript(s));
  const isSame = before.length === after.length && before.every((c, i) => after[i].text === c.text && after[i].speaker === (c.speaker === from ? to : c.speaker));
  if (!isSame || to === NARRATOR || before.some((c) => c.speaker === to)) return null;
  const { [from]: role, ...others } = { ...work.edits, ...castOf(before, work.edits) };
  return { ...work, script, edits: { ...others, [to]: role } };
}

/** Oldest first. Throws if storage is blocked. */
export const savedIds = () =>
  Object.keys(localStorage)
    .filter((k) => k.startsWith(PREFIX))
    .map((k) => k.slice(PREFIX.length))
    .sort((a, b) => Number(a) - Number(b));

export function loadWork(id: string): Work {
  try {
    return cleanWork(JSON.parse(localStorage.getItem(PREFIX + id) ?? "{}"));
  } catch {
    return EMPTY;
  }
}

const PLACE = "script-aloud-at:";

/** Where listening stopped: the step of the timeline, and the seconds into it. */
export function loadPlace(id: string): [step: number, offset: number] {
  try {
    const [step, offset] = JSON.parse(localStorage.getItem(PLACE + id) ?? "[]");
    if (Number.isInteger(step) && step >= 0 && between(offset, 0, 1e4)) return [step, offset];
  } catch {}
  return [0, 0];
}

export function savePlace(id: string, step: number, offset: number) {
  try {
    if (step || offset) localStorage.setItem(PLACE + id, JSON.stringify([step, offset]));
    else localStorage.removeItem(PLACE + id);
  } catch {}
}

type Chapter = Pick<Work, "album" | "track">;

/** The chapters of each book together and in order. Other scripts stand alone. A book that was opened twice stays two books. */
export function groupBooks(works: [id: string, chapter: Chapter][]): string[][] {
  const groups: [id: string, chapter: Chapter][][] = [];
  const latest = new Map<string, (typeof groups)[number]>();
  for (const work of works) {
    const { album, track } = work[1];
    const book = track ? latest.get(album) : undefined;
    if (book && book.every(([, c]) => c.track !== track)) {
      book.push(work);
      continue;
    }
    const group = [work];
    groups.push(group);
    if (track) latest.set(album, group);
  }
  return groups.map((group) => group.sort(([, a], [, b]) => a.track - b.track).map(([id]) => id));
}

const chapterCache = new Map<string, Chapter>(); // the book of a script never changes
function chapterOf(id: string): Chapter {
  let chapter = chapterCache.get(id);
  if (!chapter) {
    const { album, track } = loadWork(id);
    chapterCache.set(id, (chapter = { album, track }));
  }
  return chapter;
}

/** One script, or a book with more than one chapter in `ids`. */
export type Shelved = { name: string; ids: string[] };
export const shelve = (titles: Record<string, string>): Shelved[] =>
  groupBooks(Object.keys(titles).map((id) => [id, chapterOf(id)])).map((ids) => ({ name: (ids.length > 1 && chapterOf(ids[0]).album) || titles[ids[0]], ids }));

/** The book is already named above its chapters. */
export const chapterTitle = (id: string, title: string) => title.replace(` - ${chapterOf(id).album}`, "");

const READING = "script-aloud-reading"; // the chapter that was open last, by book

function loadReading(): Record<string, unknown> {
  try {
    return object(JSON.parse(localStorage.getItem(READING) ?? "{}"));
  } catch {
    return {};
  }
}

/** Where to go on in a book. */
export function resume({ ids }: Shelved): string {
  const last = loadReading()[chapterOf(ids[0]).album];
  return ids.find((id) => id === last) ?? ids[0];
}

export const RATES = [0.75, 1, 1.25, 1.5, 2];
const RATE = "script-aloud-rate";

/** How fast to play while listening. Files keep their own speed. */
export function loadRate(): number {
  try {
    return RATES.find((r) => String(r) === localStorage.getItem(RATE)) ?? 1;
  } catch {
    return 1;
  }
}

export function saveRate(rate: number) {
  try {
    localStorage.setItem(RATE, String(rate));
  } catch {}
}

/** Returns false if the browser refused, because storage is full or blocked. */
export function saveWork(id: string, work: Work): boolean {
  try {
    localStorage.setItem(PREFIX + id, JSON.stringify(work));
    return true;
  } catch {
    return false;
  }
}

/** All scripts by id, oldest first, and the one that was open last. `first` fills a new browser. */
export function loadShelf(first: Work): { titles: Record<string, string>; open: string } {
  let ids: string[] = [];
  let open: string | null = null;
  try {
    const old = localStorage.getItem(FIRST_VERSION);
    if (old) {
      localStorage.setItem(`${PREFIX}0`, old);
      localStorage.removeItem(FIRST_VERSION);
    }
    ids = savedIds();
    open = localStorage.getItem(OPEN);
  } catch {
    // Storage is blocked. The app works the same without it.
  }
  if (!ids.length) {
    ids = [newId()];
    saveWork(ids[0], first);
  }
  return {
    titles: Object.fromEntries(ids.map((id) => [id, titleOf(loadWork(id))])),
    open: open && ids.includes(open) ? open : ids[ids.length - 1],
  };
}

let lastId = 0;
/** The time, or one more when several scripts are added at once. */
export const newId = () => String((lastId = Math.max(Date.now(), lastId + 1)));

export function rememberOpen(id: string) {
  try {
    localStorage.setItem(OPEN, id);
    const { album, track } = chapterOf(id);
    if (track) localStorage.setItem(READING, JSON.stringify({ ...loadReading(), [album]: id }));
  } catch {}
}

export function deleteWork(id: string) {
  try {
    localStorage.removeItem(PREFIX + id);
    localStorage.removeItem(PLACE + id);
  } catch {}
}
