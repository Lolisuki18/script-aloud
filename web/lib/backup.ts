import { encodeWav } from "./audio.ts";
import { type Media, isSlot } from "./media.ts";
import { type Work, cleanWork } from "./saved.ts";
import { MIC, micKey, parseScript } from "./script.ts";
import { unzip, zip } from "./zip.ts";

type Clip = Float32Array<ArrayBuffer>;
const INDEX = "script-aloud.json";
const WAV_HEADER = 44;

/** All scripts, the lines people recorded themselves, and their music and pictures (`media`, in the order of `works`).
 *  Lines read by the app can be made again. */
export async function makeBackup(works: Work[], load: (key: string) => Promise<Clip | undefined>, media: Media[][] = []): Promise<Blob> {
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
  const kept = media.flatMap((all, work) => all.map(({ slot, file }) => ({ work, slot, file })));
  kept.forEach(({ file }, i) => files.push({ name: `media-${i}`, data: file }));
  const list = kept.map(({ work, slot, file }) => ({ work, slot, name: file.name, type: file.type }));
  return zip([{ name: INDEX, data: new Blob([JSON.stringify({ works, recordings, media: list })]) }, ...files]);
}

export async function readBackup(bytes: Uint8Array<ArrayBuffer>): Promise<{ works: Work[]; clips: [string, Clip][]; media: Media[][] }> {
  const index = await unzip(bytes, INDEX);
  if (!index) throw new Error("Not a backup");
  // Backups made before music and pictures were kept have no `media`.
  const { works, recordings, media: list = [] }: { works: unknown[]; recordings: unknown[]; media?: Record<string, unknown>[] } = JSON.parse(new TextDecoder().decode(index));
  const clips: [string, Clip][] = [];
  for (const [i, key] of recordings.entries()) {
    const wav = await unzip(bytes, `${i + 1}.wav`);
    if (typeof key !== "string" || !key.includes(`"voice":"${MIC}:`) || !wav) continue;
    const pcm = new DataView(wav.buffer, wav.byteOffset + WAV_HEADER, wav.length - WAV_HEADER);
    clips.push([key, Float32Array.from({ length: pcm.byteLength >> 1 }, (_, n) => pcm.getInt16(n * 2, true) / 32767)]);
  }
  const media: Media[][] = works.map(() => []);
  for (const [i, { work, slot, name, type }] of list.entries()) {
    const data = await unzip(bytes, `media-${i}`);
    if (data && isSlot(slot)) media[Number(work)]?.push({ slot, file: new File([data.slice()], String(name), { type: String(type) }) });
  }
  return { works: works.map(cleanWork), clips, media };
}
