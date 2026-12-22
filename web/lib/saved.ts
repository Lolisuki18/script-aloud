import { VOICES } from "./script";

export type Role = { voice: string; speed: number };
export type Work = {
  script: string;
  oneVoice: boolean;
  /** Voices and speeds the user picked. Everyone else gets a default. */
  edits: Record<string, Partial<Role>>;
  readings: string;
  gap: number;
};

const KEY = "script-aloud";

/** The work from last time, or nothing if there is none or it cannot be read. */
export function loadWork(): Partial<Work> {
  try {
    const work: Partial<Work> = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    for (const role of Object.values(work.edits ?? {})) {
      if (!VOICES.some((v) => v.id === role.voice)) delete role.voice; // a voice we no longer offer
    }
    return work;
  } catch {
    return {};
  }
}

export function saveWork(work: Work) {
  try {
    localStorage.setItem(KEY, JSON.stringify(work));
  } catch {
    // Storage is full or blocked. The app works the same without it.
  }
}
