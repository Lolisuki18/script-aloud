/** Keeps the music and pictures of each script as files in IndexedDB. */
const STORE = "files";

/** "music", "image" for the background, "face/" and the name of a speaker, or under BATCH_ID "mp3/" and the id of a script. */
export type Slot = "music" | "image" | `face/${string}` | `mp3/${string}`;
export type Media = { slot: Slot; file: File };
export const isSlot = (x: unknown): x is Slot => typeof x === "string" && /^(music|image|face\/.+)$/.test(x);

/** Holds the pictures of characters that are kept for every script, in place of the id of a script. */
export const KNOWN_ID = "cast";

/** Holds the MP3 files of several scripts until they are downloaded, in case the page crashes. */
export const BATCH_ID = "batch";

let opening: Promise<IDBDatabase> | undefined;
const open = () =>
  (opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("script-aloud-media", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }));

/** Every key that starts with "id/". "0" is the character after "/". */
const allOf = (id: string) => IDBKeyRange.bound(`${id}/`, `${id}0`, false, true);

/** Returns false if the browser refused, because storage is full or blocked. */
async function write(change: (store: IDBObjectStore) => void): Promise<boolean> {
  try {
    const saving = (await open()).transaction(STORE, "readwrite");
    change(saving.objectStore(STORE));
    await new Promise((resolve, reject) => {
      saving.oncomplete = resolve;
      saving.onabort = () => reject(saving.error);
    });
    return true;
  } catch (e) {
    console.warn("Could not save this file", e);
    return false;
  }
}

/** Null takes the file away. */
export const saveMedia = (id: string, slot: Slot, file: File | null) =>
  write((store) => (file ? store.put(file, `${id}/${slot}`) : store.delete(`${id}/${slot}`)));

/** In one step, so nothing is lost if the browser refuses. */
export const moveMedia = (id: string, from: Slot, to: Slot) =>
  write((store) => {
    const found = store.get(`${id}/${from}`);
    found.onsuccess = () => {
      if (!found.result) return;
      store.put(found.result, `${id}/${to}`);
      store.delete(`${id}/${from}`);
    };
  });

/** Makes the slot the same in both, so it is emptied if there is nothing to copy. */
export const copyMedia = (from: string, to: string, slot: Slot) =>
  write((store) => {
    const found = store.get(`${from}/${slot}`);
    found.onsuccess = () => (found.result ? store.put(found.result, `${to}/${slot}`) : store.delete(`${to}/${slot}`));
  });

export const deleteMedia = (id: string) => write((store) => store.delete(allOf(id)));

/** The size of the files of every script. Throws if storage is blocked. */
export async function mediaBytes(): Promise<number> {
  const request: IDBRequest<File[]> = (await open()).transaction(STORE).objectStore(STORE).getAll();
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result.reduce((n, file) => n + file.size, 0));
    request.onerror = () => reject(request.error);
  });
}

export async function loadMedia(id: string): Promise<Media[]> {
  try {
    const store = (await open()).transaction(STORE).objectStore(STORE);
    const all = <T>(request: IDBRequest<T>) =>
      new Promise<T>((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    const [keys, found] = await Promise.all([all(store.getAllKeys(allOf(id))), all<File[]>(store.getAll(allOf(id)))]);
    return found.map((file, i) => ({ slot: String(keys[i]).slice(id.length + 1) as Slot, file }));
  } catch {
    return []; // storage is blocked
  }
}
