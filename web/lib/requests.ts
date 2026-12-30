import { type Role, type Work, castOf } from "./saved.ts";
import { type Cue, MIC, SOUND, applyReadings, micRequest, parseReadings, parseScript } from "./script.ts";
import type { SpeechRequest } from "./tts.worker.ts";

const SLOW = 0.75;

/** Only the user can make these. */
export const isMic = (request: SpeechRequest) => request.voice.startsWith(`${MIC}:`);

/** Says what has to be made for a line. As JSON it is also the name of the recording. */
export function requester(readings: string, isSlow: boolean) {
  const map = parseReadings(readings);
  return (cue: Cue, role: Role): SpeechRequest => {
    if (cue.sound) return { text: cue.sound, voice: SOUND, speed: 1 };
    if (role.voice === MIC) return micRequest(cue);
    const pace = (cue.pace ?? 1) * (isSlow ? SLOW : 1);
    return { text: applyReadings(cue.text, map), voice: role.voice, speed: Math.min(1.6, Math.max(0.5, role.speed * pace)) };
  };
}

export function planOf(work: Work) {
  const cues = parseScript(work.script, work.oneVoice);
  const cast = castOf(cues, work.edits);
  const requestOf = requester(work.readings, work.study.slow);
  const requests = cues.map((cue) => requestOf(cue, cast[cue.speaker]));
  return { cues, cast, requests, keys: requests.map((r) => JSON.stringify(r)) };
}
