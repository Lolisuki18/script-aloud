export const SAMPLE_RATE = 24000;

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

/** Cut silence at both ends, keeping 40 ms. */
export function trimSilence(audio: Float32Array): Float32Array {
  const keep = SAMPLE_RATE * 0.04;
  const isLoud = (x: number) => Math.abs(x) > 0.01;
  const start = audio.findIndex(isLoud);
  if (start < 0) return audio.slice(0, 0);
  return audio.slice(Math.max(0, start - keep), audio.findLastIndex(isLoud) + keep);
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

export async function encodeMp3(audio: Float32Array): Promise<Blob> {
  const { Mp3Encoder } = await import("@breezystack/lamejs");
  const encoder = new Mp3Encoder(1, SAMPLE_RATE, 96);
  const pcm = toPcm16(audio);
  const chunks: BlobPart[] = [];
  for (let i = 0; i < pcm.length; i += 1152 * 200) {
    chunks.push(new Uint8Array(encoder.encodeBuffer(pcm.subarray(i, i + 1152 * 200))));
    await new Promise((resolve) => setTimeout(resolve)); // keep the page responsive
  }
  chunks.push(new Uint8Array(encoder.flush()));
  return new Blob(chunks, { type: "audio/mpeg" });
}
