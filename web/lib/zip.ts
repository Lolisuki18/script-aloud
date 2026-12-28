const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});

export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** Gives files with the same name a number. Windows does not tell capitals apart. */
export function numberTwins(names: string[]): string[] {
  const used = new Set<string>();
  return names.map((name) => {
    let next = name;
    for (let n = 2; used.has(next.toLowerCase()); n++) next = `${name} (${n})`;
    used.add(next.toLowerCase());
    return next;
  });
}

/** Pack files without compressing them again: MP3 is already compressed. */
export async function zip(files: { name: string; data: Blob }[]): Promise<Blob> {
  const parts: BlobPart[] = [];
  const directory: BlobPart[] = [];
  let offset = 0;
  let directorySize = 0;
  for (const { name, data } of files) {
    const path = new TextEncoder().encode(name);
    const crc = crc32(new Uint8Array(await data.arrayBuffer()));
    // The part that both the local header and the directory entry share.
    const shared = new DataView(new ArrayBuffer(26));
    shared.setUint16(0, 20, true); // version needed
    shared.setUint16(2, 0x0800, true); // names are UTF-8
    shared.setUint16(8, 0x21, true); // 1 January 1980
    shared.setUint32(10, crc, true);
    shared.setUint32(14, data.size, true);
    shared.setUint32(18, data.size, true);
    shared.setUint16(22, path.length, true);
    parts.push(new Uint8Array([0x50, 0x4b, 3, 4]), shared, path, data);
    const rest = new DataView(new ArrayBuffer(14));
    rest.setUint32(10, offset, true);
    directory.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0]), shared, rest, path);
    offset += 30 + path.length + data.size;
    directorySize += 46 + path.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...directory, end], { type: "application/zip" });
}

/** Read one file out of a zip, or undefined if it is not there. */
export async function unzip(archive: Uint8Array<ArrayBuffer>, name: string): Promise<Uint8Array | undefined> {
  const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength);
  let end = archive.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("Not a zip file");
  let at = view.getUint32(end + 16, true);
  for (let n = view.getUint16(end + 10, true); n > 0; n--) {
    const [nameSize, extraSize, commentSize] = [28, 30, 32].map((o) => view.getUint16(at + o, true));
    if (new TextDecoder().decode(archive.subarray(at + 46, at + 46 + nameSize)) === name) {
      const local = view.getUint32(at + 42, true);
      const from = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const data = archive.subarray(from, from + view.getUint32(at + 20, true));
      if (view.getUint16(at + 10, true) === 0) return data;
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    }
    at += 46 + nameSize + extraSize + commentSize;
  }
}
