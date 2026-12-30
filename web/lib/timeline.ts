import { SAMPLE_RATE, addMusic, amplify, arrange } from "./audio.ts";
import { type Cue, splitSentences } from "./script.ts";
import { loopOf } from "./sounds.ts";

export type Clips = Record<string, Float32Array<ArrayBuffer>>;
/** One line being read once. A line that repeats has several steps. All times are in seconds. */
export type Step = {
  cue: number;
  key: string;
  /** Silence before the line. */
  gap: number;
  start: number;
  length: number;
  /** 1 when missing. */
  volume?: number;
  /** The sound under this line and the silence before it. */
  ambience?: string;
};
export type Study = {
  /** How many times each line is read. */
  repeat: number;
  /** Leave time after each line to say it yourself. */
  shadow: boolean;
  slow: boolean;
};

export const LETTERS_PER_SECOND = 14;

/** Lines without a recording yet get an estimated length, so the whole script can be shown at once.
 *  `cast` gives the volume of each role, which leaves sound effects alone. */
export function buildSteps(cues: Cue[], keys: string[], clips: Clips, gap: number, study: Study, cast: Record<string, { volume: number }> = {}): Step[] {
  const steps: Step[] = [];
  let end = 0;
  let echo = 0;
  cues.forEach((cue, i) => {
    const clip = clips[keys[i]];
    const length = clip ? clip.length / SAMPLE_RATE : cue.text.length / LETTERS_PER_SECOND;
    const role = cue.sound ? undefined : cast[cue.speaker];
    const volume = role ? (cue.volume ?? 1) * role.volume : cue.volume;
    for (let n = 0; n < study.repeat; n++) {
      const silence = (n ? 0 : cue.pause) + (steps.length ? gap : 0) + echo;
      steps.push({ cue: i, key: keys[i], gap: silence, start: end + silence, length, volume, ambience: cue.ambience });
      end += silence + length;
      echo = study.shadow ? length : 0;
    }
  });
  return steps;
}

export const durationOf = (steps: Step[]) => {
  const last = steps.at(-1);
  return last ? last.start + last.length : 0;
};

/** The step that covers a moment. The silence before a line belongs to that line. */
export function stepAt(steps: Step[], time: number): number {
  const i = steps.findIndex((s) => time < s.start + s.length);
  return i < 0 ? Math.max(0, steps.length - 1) : i;
}

/** How long to go on making lines before playing from `time`, so that it does not stop between them.
 *  `slowness` is the seconds it takes to make one second of speech. Infinite until that is known. */
export function waitFor(steps: Step[], clips: Clips, slowness = Infinity, from: number, time: number, rate = 1): number {
  const seen = new Set<string>();
  let making = 0;
  let wait = 0;
  for (const { key, start, length } of steps.slice(from)) {
    if (clips[key] || seen.has(key)) continue;
    seen.add(key);
    making += length * slowness * 1.15; // a little slower while it plays
    wait = Math.max(wait, making - (start - time) / rate);
  }
  return wait;
}

export type Music = { name: string; audio: Float32Array };

/** Seconds in which most of a change from one ambience to the next happens. */
export const AMBIENCE_GLIDE = 0.3;

function addAmbience(audio: Float32Array, steps: Step[]) {
  const glide = 1 / (AMBIENCE_GLIDE * SAMPLE_RATE);
  const fade = Math.min(audio.length, SAMPLE_RATE);
  for (const name of new Set(steps.flatMap((s) => s.ambience ?? []))) {
    const loop = loopOf(name);
    let gain = 0;
    let at = 0;
    for (let i = 0; i < audio.length; i++) {
      while (at < steps.length - 1 && i / SAMPLE_RATE >= steps[at].start + steps[at].length) at++;
      gain += ((steps[at].ambience === name ? 1 : 0) - gain) * glide;
      audio[i] += loop[i % loop.length] * gain * Math.min(1, (audio.length - 1 - i) / fade);
    }
  }
}

/** The finished recording. `only` keeps the lines of some cues and leaves silence for the rest. */
export function render(steps: Step[], clips: Clips, music: Music | null, volume: number, only?: (cue: number) => boolean, hasAmbience = !only) {
  const parts = steps.map((s) => (!only || only(s.cue) ? amplify(clips[s.key], s.volume) : new Float32Array(clips[s.key].length)));
  const { audio } = arrange(parts, steps.map((s) => s.gap));
  if (hasAmbience) addAmbience(audio, steps);
  if (!music) return audio;
  return addMusic(audio, music.audio, steps.map((s) => s.start), steps.map((s) => s.length), volume);
}

/** Move a run of steps to the start of its own recording. */
export function cutSteps(steps: Step[], from: number, to: number): Step[] {
  const part = steps.filter((s) => s.cue >= from && s.cue < to);
  if (!part.length) return [];
  const shift = part[0].start;
  return part.map((s, i) => ({ ...s, gap: i ? s.gap : 0, start: s.start - shift }));
}

export type Subtitle = { cue: number; from: number; to: number; text: string; translation?: string };

/** Long lines are cut into sentences, timed by their share of the letters. */
export function subtitles(cues: Cue[], steps: Step[]): Subtitle[] {
  const cut = (text: string) => splitSentences(text, 84).map(([a, b]) => text.slice(a, b));
  return steps.flatMap(({ cue, start, length }) => {
    const { text, translation, sound } = cues[cue];
    if (sound) return [];
    const pieces = cut(text);
    const translated = translation ? cut(translation) : [];
    const letters = pieces.reduce((n, p) => n + p.length, 0);
    let read = 0;
    return pieces.map((piece, i) => {
      const from = start + (read / letters) * length;
      read += piece.length;
      return {
        cue,
        from,
        to: start + (read / letters) * length,
        text: piece,
        translation: translated.length === pieces.length ? translated[i] : translation,
      };
    });
  });
}

export function toSrt(subs: Subtitle[]): string {
  const stamp = (seconds: number) => {
    const ms = Math.round(seconds * 1000);
    const pad = (n: number, size = 2) => String(Math.floor(n)).padStart(size, "0");
    return `${pad(ms / 3_600_000)}:${pad((ms / 60_000) % 60)}:${pad((ms / 1000) % 60)},${pad(ms % 1000, 3)}`;
  };
  return subs
    .map((s, i) => `${i + 1}\n${stamp(s.from)} --> ${stamp(s.to)}\n${s.text}\n${s.translation ? `${s.translation}\n` : ""}`)
    .join("\n");
}
