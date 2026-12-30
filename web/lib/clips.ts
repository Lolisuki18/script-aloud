/** Keeps recordings between visits, as 16-bit sound in IndexedDB. */
const STORE = "clips";
/** Lines the user recorded cannot be made again, so they are never dropped.
 *  They stay when their script is deleted, until the user clears them in StorageDialog. */
const KEEP = Infinity;
const MAX_BYTES = 500e6; // about 3 hours of speech

type Saved = { key: string; pcm: Int16Array<ArrayBuffer>; bytes: number; used: number };

let opening: Promise<IDBDatabase> | undefined;
const open = () =>
  (opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("script-aloud", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: "key" }).createIndex("used", ["used", "bytes"]);
    };
    request.onsuccess = () => {
      resolve(request.result);
      dropOldest(request.result);
    };
    request.onerror = () => reject(request.error);
  }));

/** Newest first, delete everything past the limit. */
function dropOldest(db: IDBDatabase) {
  const store = db.transaction(STORE, "readwrite").objectStore(STORE);
  const cursor = store.index("used").openKeyCursor(null, "prev");
  let total = 0;
  cursor.onsuccess = () => {
    const at = cursor.result;
    if (!at) return;
    const [used, bytes] = at.key as [number, number];
    total += bytes;
    if (total > MAX_BYTES && used !== KEEP) store.delete(at.primaryKey);
    at.continue();
  };
}

export type ClipInfo = { key: string; bytes: number; isPrecious: boolean };

/** Every recording, without loading the sound. Throws if storage is blocked. */
export async function listClips(): Promise<ClipInfo[]> {
  const cursor = (await open()).transaction(STORE).objectStore(STORE).index("used").openKeyCursor();
  const found: ClipInfo[] = [];
  return new Promise((resolve, reject) => {
    cursor.onerror = () => reject(cursor.error);
    cursor.onsuccess = () => {
      const at = cursor.result;
      if (!at) return resolve(found);
      const [used, bytes] = at.key as [number, number];
      found.push({ key: String(at.primaryKey), bytes, isPrecious: used === KEEP });
      at.continue();
    };
  });
}

export async function deleteClips(keys: string[]): Promise<void> {
  const deleting = (await open()).transaction(STORE, "readwrite");
  for (const key of keys) deleting.objectStore(STORE).delete(key);
  await new Promise((resolve, reject) => {
    deleting.oncomplete = resolve;
    deleting.onabort = () => reject(deleting.error);
  });
}

/** Storage can be blocked or full. Then lines are simply read again next time. */
export async function loadClip(key: string): Promise<Float32Array<ArrayBuffer> | undefined> {
  try {
    const store = (await open()).transaction(STORE, "readwrite").objectStore(STORE);
    const saved = await new Promise<Saved | undefined>((resolve, reject) => {
      const request = store.get(key);
      request.onsuccess = () => {
        if (request.result) store.put({ ...request.result, used: request.result.used === KEEP ? KEEP : Date.now() });
        resolve(request.result);
      };
      request.onerror = () => reject(request.error);
    });
    return saved && Float32Array.from(saved.pcm, (x) => x / 32767);
  } catch {
    return undefined;
  }
}

export async function hasClip(key: string): Promise<boolean> {
  try {
    const request = (await open()).transaction(STORE).objectStore(STORE).count(key);
    return await new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result > 0);
      request.onerror = () => reject(request.error);
    });
  } catch {
    return false;
  }
}

/** Returns false if the browser refused. */
export async function saveClip(key: string, audio: Float32Array, isPrecious = false): Promise<boolean> {
  const pcm = Int16Array.from(audio, (x) => Math.max(-1, Math.min(1, x)) * 32767);
  try {
    const saving = (await open()).transaction(STORE, "readwrite");
    saving.objectStore(STORE).put({ key, pcm, bytes: pcm.byteLength, used: isPrecious ? KEEP : Date.now() } satisfies Saved);
    await new Promise((resolve, reject) => {
      saving.oncomplete = resolve;
      saving.onabort = () => reject(saving.error);
    });
    return true;
  } catch (e) {
    console.warn("Could not save this recording", e);
    return false;
  }
}
