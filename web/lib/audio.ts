export const SAMPLE_RATE = 24000;

const VOICE_LEVEL = 0.13; // measured on the voices of the app

const db = (power: number) => 10 * Math.log10(power + 1e-10);

/** Mute stray sounds some Bambu voices add before the first word and after the last one.
 *  Port of clean_edges() in Bambu's code/audio_tools.py. `frames` is the length of every token. */
export function cleanEdges(audio: Float32Array, frames: number[], tokens: number[]): Float32Array {
  const step = SAMPLE_RATE / 200; // 5 ms
  const n = Math.floor(audio.length / step);
  const isPause = (id: number) => id <= 6 || (id >= 9 && id <= 16);
  const first = tokens.findIndex((id) => !isPause(id));
  const last = tokens.findLastIndex((id) => !isPause(id));
  if (first < 0 || n < 20) return audio;

  const ends: number[] = [];
  frames.forEach((f, i) => ends.push((ends[i - 1] ?? 0) + f));
  const samplesPerFrame = Math.round(audio.length / ends[ends.length - 1]);
  const firstWord = Math.floor(((ends[first - 1] ?? 0) * samplesPerFrame) / step);
  const lastWord = Math.floor((ends[last] * samplesPerFrame) / step);

  const level = Array.from({ length: n }, (_, i) => {
    let sum = 0;
    for (let j = i * step; j < (i + 1) * step; j++) sum += audio[j] ** 2;
    return db(sum / step);
  });
  const loud = level.toSorted((a, b) => a - b)[Math.floor((n - 1) * 0.95)];
  const out = audio.slice();
  const fade = 2 * step;

  for (let a = lastWord; a + 10 <= n; a++) {
    if (level.slice(a, a + 10).every((l) => l < loud - 30)) {
      const cut = (a + 4) * step;
      for (let i = 0; i < fade; i++) out[cut + i] *= 1 - i / (fade - 1);
      out.fill(0, cut + fade);
      break;
    }
  }

  const from = Math.max(firstWord - 32, 0);
  const to = Math.min(firstWord, n);
  if (to - from > 8) {
    let quietest = from;
    let best = Infinity;
    for (let a = from; a + 4 <= to; a++) {
      const sum = level[a] + level[a + 1] + level[a + 2] + level[a + 3];
      if (sum < best) [best, quietest] = [sum, a];
    }
    const cut = (quietest + 2) * step;
    out.fill(0, 0, cut - fade);
    for (let i = 0; i < fade; i++) out[cut - fade + i] *= i / (fade - 1);
  }
  return out;
}

/** Reads faster or slower at the same pitch. Short pieces overlap, each moved a little so that its waves continue those of the piece before (WSOLA). */
export function stretch(audio: Float32Array<ArrayBuffer>, rate: number): Float32Array<ArrayBuffer> {
  if (rate === 1) return audio;
  const hop = SAMPLE_RATE * 0.015;
  const reach = SAMPLE_RATE * 0.01; // the lowest voices repeat every 12 ms or so
  const source = new Float32Array(audio.length + 3 * (hop + reach));
  source.set(audio, reach);
  const out = new Float32Array(Math.round(audio.length / rate));
  let from = reach;
  for (let at = 0; at < out.length; at += hop) {
    if (at) {
      const follow = from + hop;
      const middle = reach + Math.round(at * rate);
      let best = -Infinity;
      for (let start = middle - reach; start <= middle + reach; start += 2) {
        let match = 0;
        let power = 1e-6;
        for (let i = 0; i < 2 * hop; i += 4) {
          match += source[follow + i] * source[start + i];
          power += source[start + i] ** 2;
        }
        const score = match / Math.sqrt(power);
        if (score > best) [best, from] = [score, start];
      }
    }
    for (let i = 0; i < 2 * hop && at + i < out.length; i++) out[at + i] += source[from + i] * (at || i >= hop ? 0.5 - 0.5 * Math.cos((Math.PI * i) / hop) : 1);
  }
  return out;
}

/** Cut silence at both ends, keeping 40 ms. */
export function trimSilence(audio: Float32Array): Float32Array {
  const keep = SAMPLE_RATE * 0.04;
  const isLoud = (x: number) => Math.abs(x) > 0.01;
  const start = audio.findIndex(isLoud);
  if (start < 0) return audio.slice(0, 0);
  return audio.slice(Math.max(0, start - keep), audio.findLastIndex(isLoud) + keep);
}

/** Change the loudness. Peaks are rounded off, not cut, so loud lines do not crackle. */
export function amplify(audio: Float32Array<ArrayBuffer>, by = 1): Float32Array<ArrayBuffer> {
  if (by === 1) return audio;
  return audio.map((x) => {
    const over = Math.abs(x * by) - 0.7;
    return over <= 0 ? x * by : Math.sign(x) * (0.7 + 0.3 * Math.tanh(over / 0.3));
  });
}

/** Make a microphone recording as loud as the other voices and cut its silent ends. Null if there is no sound in it. */
export function tidyVoice(audio: Float32Array<ArrayBuffer>): Float32Array<ArrayBuffer> | null {
  const peak = audio.reduce((a, x) => Math.max(a, Math.abs(x)), 0);
  if (peak < 0.01) return null;
  const spoken = audio.filter((x) => Math.abs(x) > peak * 0.1);
  const level = Math.sqrt(spoken.reduce((sum, x) => sum + x * x, 0) / spoken.length);
  return join([trimSilence(amplify(audio, VOICE_LEVEL / level))], 0);
}

/** Join parts with `gap` seconds of silence between them. */
export function join(parts: Float32Array[], gap: number): Float32Array<ArrayBuffer> {
  const pause = Math.round(gap * SAMPLE_RATE);
  const out = new Float32Array(parts.reduce((sum, p) => sum + p.length + pause, -pause));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length + pause;
  }
  return out;
}

/** Put lines one after another. `gaps` is the silence before each of them, in seconds. */
export function arrange(parts: Float32Array[], gaps: number[]): { audio: Float32Array<ArrayBuffer>; starts: number[] } {
  const pauses = gaps.map((gap) => Math.round(gap * SAMPLE_RATE));
  const audio = new Float32Array(parts.reduce((sum, part, i) => sum + pauses[i] + part.length, 0));
  const starts: number[] = [];
  let at = 0;
  parts.forEach((part, i) => {
    at += pauses[i];
    starts.push(at / SAMPLE_RATE);
    audio.set(part, at);
    at += part.length;
  });
  return { audio, starts };
}

/** Read an audio file as mono at our sample rate. */
export async function decodeMusic(file: Blob): Promise<Float32Array<ArrayBuffer>> {
  const context = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const decoded = await context.decodeAudioData(await file.arrayBuffer());
  const mono = new Float32Array(decoded.length);
  for (let c = 0; c < decoded.numberOfChannels; c++) {
    const channel = decoded.getChannelData(c);
    for (let i = 0; i < mono.length; i++) mono[i] += channel[i] / decoded.numberOfChannels;
  }
  return mono;
}

/** Loop music under the speech, quieter while someone talks, and fade it out at the end. */
export function addMusic(
  speech: Float32Array,
  music: Float32Array,
  starts: number[],
  lengths: number[],
  volume: number,
): Float32Array<ArrayBuffer> {
  const out = Float32Array.from(speech);
  const glide = 1 / (0.15 * SAMPLE_RATE);
  const fade = Math.min(out.length, 1.5 * SAMPLE_RATE);
  let gain = 0;
  let line = 0;
  for (let i = 0; i < out.length; i++) {
    const time = i / SAMPLE_RATE;
    while (line < starts.length && time > starts[line] + lengths[line]) line++;
    const isTalking = line < starts.length && time > starts[line] - 0.2; // duck just before the first word
    gain += ((isTalking ? volume * 0.35 : volume) - gain) * glide;
    out[i] += music[i % music.length] * gain * Math.min(1, (out.length - 1 - i) / fade);
  }
  return out;
}

function toPcm16(audio: Float32Array): Int16Array<ArrayBuffer> {
  const pcm = new Int16Array(audio.length);
  for (let i = 0; i < audio.length; i++) pcm[i] = Math.max(-1, Math.min(1, audio[i])) * 32767;
  return pcm;
}

export function encodeWav(audio: Float32Array): Blob {
  const pcm = toPcm16(audio);
  const header = new DataView(new ArrayBuffer(44));
  const ascii = (at: number, s: string) => [...s].forEach((c, i) => header.setUint8(at + i, c.charCodeAt(0)));
  ascii(0, "RIFF");
  header.setUint32(4, 36 + pcm.byteLength, true);
  ascii(8, "WAVEfmt ");
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true); // PCM
  header.setUint16(22, 1, true); // mono
  header.setUint32(24, SAMPLE_RATE, true);
  header.setUint32(28, SAMPLE_RATE * 2, true);
  header.setUint16(32, 2, true);
  header.setUint16(34, 16, true);
  ascii(36, "data");
  header.setUint32(40, pcm.byteLength, true);
  return new Blob([header, pcm], { type: "audio/wav" });
}

/** Let the page respond during long work. Unlike setTimeout, this does not slow down in a background tab. */
export const breathe = () =>
  new Promise<void>((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      resolve();
    };
    port2.postMessage(null);
  });

export type Tags = { title: string; album?: string; track?: number };

/** What a music app shows, written as ID3 2.3, the version that every player reads. */
export function id3({ title, album, track }: Tags): Uint8Array<ArrayBuffer> {
  const frames = Object.entries({ TIT2: title, TALB: album, TRCK: track }).flatMap(([id, value]) => {
    if (!value) return [];
    const text = [1, 0xff, 0xfe, ...`${value}`.split("").flatMap((c) => [c.charCodeAt(0) & 255, c.charCodeAt(0) >> 8])]; // UTF-16
    return [...new TextEncoder().encode(id), 0, 0, text.length >> 8, text.length & 255, 0, 0, ...text];
  });
  const size = [21, 14, 7, 0].map((shift) => (frames.length >> shift) & 127);
  return new Uint8Array([0x49, 0x44, 0x33, 3, 0, 0, ...size, ...frames]);
}

export async function encodeMp3(audio: Float32Array, tags: Tags): Promise<Blob> {
  const { Mp3Encoder } = await import("@breezystack/lamejs");
  const encoder = new Mp3Encoder(1, SAMPLE_RATE, 96);
  const chunks: BlobPart[] = [id3(tags)];
  for (let i = 0; i < audio.length; i += 1152 * 200) {
    // Converted in pieces: a second copy of an hour of sound would take 170 MB.
    chunks.push(new Uint8Array(encoder.encodeBuffer(toPcm16(audio.subarray(i, i + 1152 * 200)))));
    await breathe();
  }
  chunks.push(new Uint8Array(encoder.flush()));
  return new Blob(chunks, { type: "audio/mpeg" });
}
