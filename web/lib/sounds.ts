import { SAMPLE_RATE } from "./audio.ts";
import type { SOUNDS } from "./script.ts";

// Made with maths instead of recordings, so there is nothing to download and no licence to follow.
type Sound = Float32Array<ArrayBuffer>;
const { sin, exp, PI, random, abs, min, max } = Math;

const make = (seconds: number, at: (t: number) => number): Sound => {
  const out = new Float32Array(Math.round(seconds * SAMPLE_RATE));
  for (let i = 0; i < out.length; i++) out[i] = at(i / SAMPLE_RATE);
  return out;
};
const noise = () => random() * 2 - 1;
const tone = (hz: number, t: number) => sin(2 * PI * hz * t);
/** 0 before the hit, then fading away. */
const hit = (t: number, at: number, fade: number) => (t < at ? 0 : min(1, (t - at) * 400) * exp(-(t - at) * fade));
/** Rise at the start and fall at the end of a sound that has no edges of its own. */
const swell = (t: number, seconds: number, ramp = 0.8) => max(0, min(1, t / ramp, (seconds - t) / ramp));

/** Keeps what lies around `hz`. A higher `focus` keeps less. */
function band(focus: number) {
  let low = 0;
  let mid = 0;
  return (x: number, hz: number) => {
    const f = 2 * sin((PI * hz) / SAMPLE_RATE);
    low += f * mid;
    mid += f * (x - low - mid / focus);
    return { low, mid };
  };
}

function knocks(times: number[], hz: number, fade: number, seconds: number) {
  const body = band(1);
  return make(seconds, (t) => {
    const force = times.reduce((sum, at) => sum + hit(t, at, fade), 0);
    return force * (tone(hz, t) + 1.5 * body(noise(), hz * 5).low);
  });
}

/** Partials as [pitch, size, fade]. */
type Bell = [number, number, number][];
const chime = (t: number, at: number, hz: number, bell: Bell) =>
  bell.reduce((sum, [ratio, size, fade]) => sum + size * hit(t, at, fade) * tone(hz * ratio, t - at), 0);
const DOORBELL: Bell = [[1, 1, 2.6], [2, 0.35, 4], [3, 0.15, 6]];
const BELL: Bell = [[0.5, 0.6, 0.9], [1, 1, 1.3], [1.19, 0.6, 1.6], [1.5, 0.4, 2], [2, 0.7, 2.4], [2.66, 0.35, 4], [4, 0.2, 7]];

const RECIPES: Record<keyof typeof SOUNDS, () => Sound> = {
  rain() {
    const hiss = band(0.7);
    const drop = band(4);
    let splash = 0;
    return make(5, (t) => {
      if (random() < 90 / SAMPLE_RATE) splash = random();
      splash *= 0.994;
      return swell(t, 5) * (hiss(noise(), 3200).mid * 0.5 + drop(noise() * splash, 2200).mid * 0.9);
    });
  },
  wind() {
    const howl = band(5);
    return make(5, (t) => swell(t, 5, 1.2) * (1 + 0.6 * tone(0.35, t)) * howl(noise(), 420 + 180 * tone(0.23, t) + 90 * tone(0.61, t)).mid);
  },
  waves() {
    const water = band(0.6);
    return make(8, (t) => {
      const wave = sin((PI * (t % 4)) / 4) ** 3;
      return swell(t, 8, 0.4) * (0.12 + wave) * water(noise(), 500 + 1400 * wave).low;
    });
  },
  thunder() {
    const rumble = band(0.8);
    return make(4.5, (t) => {
      const roll = hit(t, 0.05, 3) * 1.6 + hit(t, 0.5, 1.6) + hit(t, 1.3, 1.4) * 0.7;
      return swell(t, 4.5, 0.02) * roll * rumble(noise(), 90 + 700 * exp(-t * 4)).low;
    });
  },
  knock: () => knocks([0.02, 0.25, 0.48], 170, 38, 0.9),
  doorbell: () => make(2.4, (t) => swell(t, 2.4, 0.005) * (chime(t, 0, 659, DOORBELL) + chime(t, 0.6, 523, DOORBELL))),
  bell: () => make(3.5, (t) => swell(t, 3.5, 0.005) * chime(t, 0, 440, BELL)),
  phone: () =>
    make(3.2, (t) => {
      const ring = t % 1.7;
      return ring > 1 ? 0 : swell(ring, 1, 0.02) * tone(Math.floor(t * 24) % 2 ? 1320 : 1050, t);
    }),
  clock() {
    const wood = band(9);
    return make(4, (t) => {
      const beat = Math.floor(t * 2);
      return wood(noise() * hit(t, beat / 2, 160), beat % 2 ? 1900 : 2500).mid;
    });
  },
  steps: () => knocks([0.02, 0.57, 1.12, 1.67, 2.22], 85, 30, 2.6),
  heart: () =>
    make(3.6, (t) => {
      const beat = t % 0.9;
      return hit(beat, 0, 16) * tone(58, beat) + 0.7 * hit(beat, 0.28, 18) * tone(72, beat - 0.28);
    }),
  applause() {
    const hands = band(1.6);
    let claps = 0;
    return make(4, (t) => {
      if (random() < 260 / SAMPLE_RATE) claps += 0.4 + random();
      claps *= 0.9955;
      return swell(t, 4, 0.9) * hands(noise() * claps, 1300).mid;
    });
  },
};

// Voices peak around 0.4. Steady sounds seem louder than short ones with the same peak.
const STEADY = new Set(["rain", "wind", "waves", "applause"]);

export function makeSound(name: string): Sound {
  const sound = RECIPES[name as keyof typeof SOUNDS]();
  const peak = sound.reduce((a, x) => max(a, abs(x)), 0);
  const level = (STEADY.has(name) ? 0.25 : 0.45) / peak;
  return sound.map((x) => x * level);
}

/** Seconds in which a steady sound rises and falls. */
const RAMP: Record<string, number> = { rain: 0.8, wind: 1.2, waves: 0.4, applause: 0.9 };
const TAKES = 4;
const UNDER_SPEECH = 0.5;
const loops = new Map<string, Sound>();

/** A quieter version that repeats without a seam. */
export function loopOf(name: string): Sound {
  let loop = loops.get(name);
  if (!loop) {
    // Each take starts while the one before it fades. Noise differs every time, so the repeat is hard to hear.
    const takes = Array.from({ length: TAKES }, () => makeSound(name));
    const step = takes[0].length - Math.round((RAMP[name] ?? 0) * SAMPLE_RATE);
    loop = new Float32Array(step * TAKES);
    for (const [n, take] of takes.entries()) for (let i = 0; i < take.length; i++) loop[(n * step + i) % loop.length] += take[i] * UNDER_SPEECH;
    loops.set(name, loop);
  }
  return loop;
}
