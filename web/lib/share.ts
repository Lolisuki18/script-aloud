import { type Work, cleanWork } from "./saved.ts";
import { MIC } from "./script.ts";

const HASH = "#bai=";
const MAX_LINK = 200_000;

const through = async (bytes: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream) =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

/** The part after # never reaches a server, so the script stays between the two people. */
export async function toHash(work: Work): Promise<string> {
  // A link has no room for recordings, so those roles get a voice from the app.
  const edits = Object.fromEntries(
    Object.entries(work.edits).map(([name, role]) => [name, role.voice === MIC ? { ...role, voice: undefined } : role]),
  );
  const json = new TextEncoder().encode(JSON.stringify({ ...work, edits }));
  const packed = await through(json, new CompressionStream("deflate-raw"));
  const base64 = btoa(Array.from(packed, (byte) => String.fromCharCode(byte)).join(""));
  return HASH + base64.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export const isShared = (hash: string) => hash.startsWith(HASH);

export async function fromHash(hash: string): Promise<Work> {
  if (hash.length > MAX_LINK) throw new Error("This link is too long");
  const base64 = hash.slice(HASH.length).replaceAll("-", "+").replaceAll("_", "/");
  const packed = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const json = await through(packed, new DecompressionStream("deflate-raw"));
  return cleanWork(JSON.parse(new TextDecoder().decode(json)));
}
