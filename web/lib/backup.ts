import { encodeWav } from "./audio.ts";
import { type Work, cleanWork } from "./saved.ts";
import { MIC, micKey, parseScript } from "./script.ts";
import { unzip, zip } from "./zip.ts";

type Clip = Float32Array<ArrayBuffer>;
const INDEX = "script-aloud.json";
const WAV_HEADER = 44;

/** All scripts, and the lines people recorded themselves. Lines read by the app can be made again. */
export async function makeBackup(works: Work[], load: (key: string) => Promise<Clip | undefined>): Promise<Blob> {
  const keys = new Set<string>();
  for (const work of works)
    for (const cue of parseScript(work.script, work.oneVoice))
      if (!cue.sound && work.edits[cue.speaker]?.voice === MIC) keys.add(micKey(cue));
  const recordings: string[] = [];
  const files: { name: string; data: Blob }[] = [];
  for (const key of keys) {
    const clip = await load(key);
    if (clip) files.push({ name: `${recordings.push(key)}.wav`, data: encodeWav(clip) });
  }
  return zip([{ name: INDEX, data: new Blob([JSON.stringify({ works, recordings })]) }, ...files]);
}

export async function readBackup(bytes: Uint8Array<ArrayBuffer>): Promise<{ works: Work[]; clips: [string, Clip][] }> {
  const index = await unzip(bytes, INDEX);
  if (!index) throw new Error("Not a backup");
  const { works, recordings }: { works: unknown[]; recordings: unknown[] } = JSON.parse(new TextDecoder().decode(index));
  const clips: [string, Clip][] = [];
  for (const [i, key] of recordings.entries()) {
    const wav = await unzip(bytes, `${i + 1}.wav`);
    if (typeof key !== "string" || !key.includes(`"voice":"${MIC}:`) || !wav) continue;
    const pcm = new DataView(wav.buffer, wav.byteOffset + WAV_HEADER, wav.length - WAV_HEADER);
    clips.push([key, Float32Array.from({ length: pcm.byteLength >> 1 }, (_, n) => pcm.getInt16(n * 2, true) / 32767)]);
  }
  return { works: works.map(cleanWork), clips };
}
