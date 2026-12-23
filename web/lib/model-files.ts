import { t } from "./i18n";

/** Fetch a file once and keep it in the browser's private file system.
 *  (The Cache API fails on files as large as the 302 MB Bambu model.) */
export async function fetchModel(url: string, onProgress: (loaded: number, total: number) => void): Promise<Uint8Array> {
  const name = url.replace(/^https?:\/\//, "").replace(/[^\w.-]/g, "_");
  // Storage can be missing (private window, old Safari) or full. Then the file is downloaded again next time.
  const folder = await navigator.storage?.getDirectory().catch(() => undefined);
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
