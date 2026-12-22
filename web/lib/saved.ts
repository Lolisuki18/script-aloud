import { VOICES } from "./script.ts";
import type { Study } from "./timeline.ts";

export type Role = { voice: string; speed: number };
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
};

export const EMPTY: Work = {
  name: "",
  script: "",
  oneVoice: false,
  edits: {},
  readings: "",
  gap: 0.35,
  study: { repeat: 1, shadow: false, slow: false },
};

const PREFIX = "script-aloud:";
const OPEN = "script-aloud-open";
const FIRST_VERSION = "script-aloud"; // held the only script, before there were several

export const titleOf = (work: Pick<Work, "name" | "script">) =>
  work.name.trim() || work.script.match(/[\p{L}\p{N}].*/u)?.[0].slice(0, 40).trim() || "Bài chưa đặt tên";

export function loadWork(id: string): Work {
  try {
    const work: Partial<Work> = JSON.parse(localStorage.getItem(PREFIX + id) ?? "{}");
    for (const role of Object.values(work.edits ?? {})) {
      if (!VOICES.some((v) => v.id === role.voice)) delete role.voice; // a voice we no longer offer
    }
    return { ...EMPTY, ...work, study: { ...EMPTY.study, ...work.study } };
  } catch {
    return EMPTY;
  }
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
    ids = Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIX))
      .map((k) => k.slice(PREFIX.length))
      .sort((a, b) => Number(a) - Number(b));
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

export const newId = () => String(Date.now());

export function rememberOpen(id: string) {
  try {
    localStorage.setItem(OPEN, id);
  } catch {}
}

export function deleteWork(id: string) {
  try {
    localStorage.removeItem(PREFIX + id);
  } catch {}
}
