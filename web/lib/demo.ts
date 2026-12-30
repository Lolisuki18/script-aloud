import { decodeMusic } from "./audio.ts";
import { crc32 } from "./zip.ts";

/** Files in public/demo: the lines of the first script, made with this app, so a new visitor hears it at once.
 *  A test fails when that script or its voices change, and says which files are missing. */
export const FILES = new Set([
  "06a75b62", "2bcbbf0e", "2fa19ce2", "35415c79", "3939442d", "3c99afd3",
  "4aea64fe", "7fc85aea", "859f740b", "b16a4c96", "b6982ff6", "d836ece8",
]);

export const demoName = (key: string) => crc32(new TextEncoder().encode(key)).toString(16).padStart(8, "0");

export async function loadDemo(key: string): Promise<Float32Array<ArrayBuffer> | undefined> {
  const name = demoName(key);
  if (!FILES.has(name)) return undefined;
  try {
    const res = await fetch(`/demo/${name}.mp3`);
    return res.ok ? await decodeMusic(await res.blob()) : undefined;
  } catch {
    return undefined; // offline: the line is made here, like any other
  }
}
