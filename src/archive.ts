import { zipSync } from "fflate";
import { crc32 } from "node:zlib";
import {
  readFileSync,
  statSync,
  writeFileSync,
  renameSync,
  rmSync,
} from "node:fs";
import { assetsFor, Pack, schema, checkMedia } from "./model";
export const limit = 128 * 1024 * 1024;

export function encode({ q, a }: Pack) {
  const json = Buffer.from(JSON.stringify(schema.parse(q))),
    assets = assetsFor(q, a);
  if (
    json.length > 4000000 ||
    Object.values(assets).reduce((n, b) => n + b.length, json.length) >
      limit - 100000
  )
    throw Error("Quizzen er for stor. Brug mindre filer (maks. 127 MB i alt).");
  for (const [p, b] of Object.entries(assets)) checkMedia(p, b);
  return zipSync({ "quiz.json": json, ...assets }, { level: 0 });
}
export function decode(b: Buffer): Pack {
  const bad = () => {
    throw Error("Ugyldig eller beskadiget quizpakke.");
  };
  const end = b.length - 22;
  if (end < 30 || b.length > limit || b.readUInt32LE(end) !== 0x06054b50)
    return bad();
  const n = b.readUInt16LE(end + 10);
  let pos = b.readUInt32LE(end + 16),
    offset = 0;
  const files: Record<string, Buffer> = Object.create(null);
  if (!n || n > 301 || pos + b.readUInt32LE(end + 12) !== end) return bad();
  for (let i = 0; i < n; i++) {
    if (
      b.readUInt32LE(pos) !== 0x02014b50 ||
      b.readUInt32LE(pos + 42) !== offset ||
      b.readUInt32LE(offset) !== 0x04034b50 ||
      b.readUInt16LE(pos + 10) !== 0 ||
      b.readUInt16LE(offset + 8) !== 0
    )
      return bad();
    const len = b.readUInt16LE(pos + 28),
      size = b.readUInt32LE(pos + 20),
      path = b.toString("utf8", pos + 46, pos + 46 + len);
    if (
      len > 100 ||
      files[path] ||
      path !== b.toString("utf8", offset + 30, offset + 30 + len) ||
      b.readUInt16LE(offset + 26) !== len ||
      size !== b.readUInt32LE(pos + 24) ||
      size !== b.readUInt32LE(offset + 18) ||
      size !== b.readUInt32LE(offset + 22)
    )
      return bad();
    offset += 30 + len + b.readUInt16LE(offset + 28);
    const data = b.subarray(offset, offset + size);
    if (
      data.length !== size ||
      crc32(data) !== b.readUInt32LE(pos + 16) ||
      b.readUInt32LE(b.readUInt32LE(pos + 42) + 14) !== b.readUInt32LE(pos + 16)
    )
      return bad();
    files[path] = data;
    offset += size;
    pos += 46 + len + b.readUInt16LE(pos + 30) + b.readUInt16LE(pos + 32);
  }
  if (
    pos !== end ||
    offset !== b.readUInt32LE(end + 16) ||
    !files["quiz.json"] ||
    files["quiz.json"].length > 4000000
  )
    return bad();
  const raw = JSON.parse(
    new TextDecoder("utf8", { fatal: true }).decode(files["quiz.json"]),
  );
  if (raw.version !== 1) throw Error("Denne formatversion understøttes ikke.");
  const q = schema.parse(raw),
    a = assetsFor(q, files);
  if (Object.keys(a).length !== n - 1) return bad();
  for (const [p, d] of Object.entries(a)) checkMedia(p, d);
  return { q, a };
}
export function read(path: string) {
  if (statSync(path).size > limit) throw Error("Filen overstiger 128 MB.");
  return decode(readFileSync(path));
}
export function atomic(path: string, data: Uint8Array | string) {
  const tmp = path + "." + crypto.randomUUID() + ".tmp";
  try {
    writeFileSync(tmp, data, { flag: "wx", flush: true });
    renameSync(tmp, path);
  } finally {
    rmSync(tmp, { force: true });
  }
}
