import { t } from "./i18n";
import { SOUND } from "./script";

// Pinned revisions: saved files are keyed by URL, and new weights could need new code.
export const KOKORO =
  "https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/1939ad2a8e416c0acfeecc08a694d14ef25f2231";
const BAMBU = "https://huggingface.co/Achilles822/bambu-breeze/resolve/53ef1c1b81d01ba277741dbb8bfc3ab4ab722548";
export const KOKORO_FILE = `${KOKORO}/onnx/model_quantized.onnx`;
export const BAMBU_FILES = [`${BAMBU}/onnx/bambu_bert.onnx`, `${BAMBU}/onnx/bambu_synth.onnx`];

const nameOf = (url: string) => url.replace(/^https?:\/\//, "").replace(/[^\w.-]/g, "_");
// Storage can be missing (private window, old Safari) or full. Then files are downloaded again next time.
const openFolder = async () => navigator.storage?.getDirectory?.().catch(() => undefined);

async function isSaved(url: string): Promise<boolean> {
  const handle = await (await openFolder())?.getFileHandle(nameOf(url)).catch(() => undefined);
  return !!(await handle?.getFile())?.size;
}

/** Everything in the folder, so models of older versions count too. */
async function savedFiles(): Promise<{ name: string; size: number }[]> {
  const folder = await openFolder();
  const files = [];
  for await (const handle of folder?.values() ?? []) if (handle instanceof FileSystemFileHandle) files.push({ name: handle.name, size: (await handle.getFile()).size });
  return files;
}

export const modelBytes = async () => (await savedFiles()).reduce((n, f) => n + f.size, 0);

/** Voices that are already loaded keep working until the page closes. */
export async function deleteModels(): Promise<void> {
  const folder = await openFolder();
  for (const { name } of await savedFiles()) await folder?.removeEntry(name);
}

/** What these voices still have to download, in MB. */
export async function missingModels(voices: string[]): Promise<{ id: string; size: number }[]> {
  const isVietnamese = (voice: string) => voice.startsWith("vi_");
  const others = voices.filter((v) => v !== SOUND && !isVietnamese(v));
  const missing = [];
  if (voices.some(isVietnamese) && !(await Promise.all(BAMBU_FILES.map(isSaved))).every(Boolean)) missing.push({ id: "bambu", size: 325 });
  // Languages other than English also need the full espeak-ng.
  if (others.length && !(await isSaved(KOKORO_FILE))) missing.push({ id: "kokoro", size: others.every((v) => /^[ab]/.test(v)) ? 92 : 110 });
  return missing;
}

/** Fetch a file once and keep it in the browser's private file system.
 *  (The Cache API fails on files as large as the 302 MB Bambu model.) */
export async function fetchModel(url: string, onProgress: (loaded: number, total: number) => void): Promise<Uint8Array> {
  const name = nameOf(url);
  const folder = await openFolder();
  const saved = await folder?.getFileHandle(name).catch(() => undefined);
  const file = await saved?.getFile();
  if (file?.size) return new Uint8Array(await file.arrayBuffer());

  const res = await fetch(url).catch(() => null);
  if (!res) throw new Error(t("Không tải được giọng đọc. Hãy kiểm tra mạng."));
  if (!res.ok || !res.body) throw new Error(t("Không tải được giọng đọc (lỗi {status}).", { status: res.status }));
  const total = Number(res.headers.get("content-length"));
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let loaded = 0;
  const reader = res.body.getReader();
  for (let r = await reader.read(); !r.done; r = await reader.read()) {
    chunks.push(r.value);
    loaded += r.value.length;
    onProgress(loaded, total);
  }
  const blob = new Blob(chunks);
  try {
    const handle = await folder?.getFileHandle(name, { create: true });
    const writable = await handle?.createWritable(); // only replaces the file on close()
    await writable?.write(blob);
    await writable?.close();
  } catch (e) {
    console.warn("Could not save the model for next time", e);
  }
  return new Uint8Array(await blob.arrayBuffer());
}
