import type { Work } from "./saved.ts";
import { MIC, micKey, parseScript } from "./script.ts";

/** The line that a recording of the user belongs to. */
export function lineOf(key: string): { speaker: string; text: string } {
  const { text, voice } = JSON.parse(key);
  return { text, speaker: voice.slice(MIC.length + 1) };
}

/** Recordings of lines that are in no script. They cannot be made again, so a line counts as used
 *  even while its role has a voice from the app, or the whole script is read by one voice. */
export function unusedRecordings(keys: string[], works: Work[]): Set<string> {
  const unused = new Set(keys);
  for (const { script } of works)
    for (const oneVoice of [false, true]) for (const cue of parseScript(script, oneVoice)) unused.delete(micKey(cue));
  return unused;
}
