import { deflateSync } from "node:zlib";

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    const b = bytes[i] ?? 0;
    c = (CRC_TABLE[(c ^ b) & 0xff] ?? 0) ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type: string, data: Uint8Array): Buffer {
  const typeBytes = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.byteLength, 0);

  const crcInput = Buffer.concat([typeBytes, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);

  return Buffer.concat([lenBuf, typeBytes, data, crcBuf]);
}

export function encodeRgbaPng(rgba: Uint8Array, width: number, height: number): Buffer {
  const rowBytes = width * 4;
  const raw = Buffer.alloc((rowBytes + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const destRow = y * (rowBytes + 1);
    raw[destRow] = 0;
    const srcStart = y * rowBytes;
    raw.set(rgba.subarray(srcStart, srcStart + rowBytes), destRow + 1);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const compressed = deflateSync(raw, { level: 6 });

  return Buffer.concat([
    signature,
    makePngChunk("IHDR", ihdr),
    makePngChunk("IDAT", compressed),
    makePngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function sdfRoundedRect(
  px: number,
  py: number,
  cx: number,
  cy: number,
  halfW: number,
  halfH: number,
  radius: number,
): number {
  const dx = Math.abs(px - cx) - (halfW - radius);
  const dy = Math.abs(py - cy) - (halfH - radius);
  const outside = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  const inside = Math.min(Math.max(dx, dy), 0);
  return outside + inside - radius;
}

function sdfTriangle(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
): number {
  const e0x = bx - ax;
  const e0y = by - ay;
  const e1x = cx - bx;
  const e1y = cy - by;
  const e2x = ax - cx;
  const e2y = ay - cy;

  const v0x = px - ax;
  const v0y = py - ay;
  const v1x = px - bx;
  const v1y = py - by;
  const v2x = px - cx;
  const v2y = py - cy;

  const t0 = clamp01((v0x * e0x + v0y * e0y) / (e0x * e0x + e0y * e0y));
  const t1 = clamp01((v1x * e1x + v1y * e1y) / (e1x * e1x + e1y * e1y));
  const t2 = clamp01((v2x * e2x + v2y * e2y) / (e2x * e2x + e2y * e2y));

  const pq0x = v0x - e0x * t0;
  const pq0y = v0y - e0y * t0;
  const pq1x = v1x - e1x * t1;
  const pq1y = v1y - e1y * t1;
  const pq2x = v2x - e2x * t2;
  const pq2y = v2y - e2y * t2;

  const s = Math.sign(e0x * e2y - e0y * e2x) || 1;
  const dSq = Math.min(
    pq0x * pq0x + pq0y * pq0y,
    pq1x * pq1x + pq1y * pq1y,
    pq2x * pq2x + pq2y * pq2y,
  );
  const minEdgeSign = Math.min(
    s * (v0x * e0y - v0y * e0x),
    s * (v1x * e1y - v1y * e1x),
    s * (v2x * e2y - v2y * e2x),
  );
  return -Math.sqrt(dSq) * (minEdgeSign >= 0 ? 1 : -1);
}

/**
 * Renders raw RGBA pixels for the VideoX brand squircle icon:
 * Ice-blue squircle (#8ED2FF -> #4E9AE6) with deep-navy (#071829) subtitle bubble.
 */
export function renderVideoXIconRgba(size: number): Uint8Array {
  const rgba = new Uint8Array(size * size * 4);
  const half = size / 2;
  const squircleHalf = size * 0.405;
  const squircleRadius = size * 0.185;
  const borderWidth = Math.max(1, size * 0.013);
  const normScale = size / 16;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const px = x + 0.5;
      const py = y + 0.5;
      const boxDist = sdfRoundedRect(
        px,
        py,
        half,
        half,
        squircleHalf,
        squircleHalf,
        squircleRadius,
      );
      const boxAlpha = clamp01(0.5 - boxDist);
      if (boxAlpha <= 0) continue;

      const t = clamp01((py - (half - squircleHalf)) / (squircleHalf * 2));
      let bgR = 142 * (1 - t) + 78 * t;
      let bgG = 210 * (1 - t) + 154 * t;
      let bgB = 255 * (1 - t) + 230 * t;

      const borderCov =
        clamp01(1 - Math.abs(boxDist + borderWidth * 0.75) / borderWidth) * (0.34 * (1 - t * 0.65));
      bgR = bgR * (1 - borderCov) + 255 * borderCov;
      bgG = bgG * (1 - borderCov) + 255 * borderCov;
      bgB = bgB * (1 - borderCov) + 255 * borderCov;

      const nx = (px / size) * 16;
      const ny = (py / size) * 16;
      const bodyDist = sdfRoundedRect(nx, ny, 8.0, 6.55, 3.85, 2.25, 0.72);
      const tailDist = sdfTriangle(nx, ny, 5.7, 8.3, 5.7, 11.3, 8.55, 8.3);
      const glyphDistPx = Math.min(bodyDist, tailDist) * normScale;
      const fgCov = clamp01(0.5 - glyphDistPx);

      const outR = clampByte(bgR * (1 - fgCov) + 7 * fgCov);
      const outG = clampByte(bgG * (1 - fgCov) + 24 * fgCov);
      const outB = clampByte(bgB * (1 - fgCov) + 41 * fgCov);
      const alpha = clampByte(boxAlpha * 255);

      const offset = (y * size + x) * 4;
      rgba[offset] = outR;
      rgba[offset + 1] = outG;
      rgba[offset + 2] = outB;
      rgba[offset + 3] = alpha;
    }
  }

  return rgba;
}

export function renderVideoXIconPng(size: number): Buffer {
  return encodeRgbaPng(renderVideoXIconRgba(size), size, size);
}

function encodeIcoDibFrame(rgba: Uint8Array, size: number): Buffer {
  const header = Buffer.alloc(40);
  const xorBytes = size * size * 4;
  const andRowStride = Math.ceil(size / 32) * 4;
  const andBytes = andRowStride * size;

  header.writeUInt32LE(40, 0); // biSize
  header.writeInt32LE(size, 4); // biWidth
  header.writeInt32LE(size * 2, 8); // biHeight (2x for XOR + AND mask)
  header.writeUInt16LE(1, 12); // biPlanes
  header.writeUInt16LE(32, 14); // biBitCount
  header.writeUInt32LE(0, 16); // BI_RGB
  header.writeUInt32LE(xorBytes + andBytes, 20);

  const xorBuf = Buffer.alloc(xorBytes);
  const andBuf = Buffer.alloc(andBytes);

  // ICO DIB rows are stored bottom-up
  for (let row = 0; row < size; row += 1) {
    const srcY = size - 1 - row;
    for (let x = 0; x < size; x += 1) {
      const srcIdx = (srcY * size + x) * 4;
      const dstIdx = (row * size + x) * 4;
      const r = rgba[srcIdx] ?? 0;
      const g = rgba[srcIdx + 1] ?? 0;
      const b = rgba[srcIdx + 2] ?? 0;
      const a = rgba[srcIdx + 3] ?? 0;

      xorBuf[dstIdx] = b;
      xorBuf[dstIdx + 1] = g;
      xorBuf[dstIdx + 2] = r;
      xorBuf[dstIdx + 3] = a;

      if (a === 0) {
        const byteIdx = row * andRowStride + (x >> 3);
        andBuf[byteIdx] = (andBuf[byteIdx] ?? 0) | (0x80 >> (x & 7));
      }
    }
  }

  return Buffer.concat([header, xorBuf, andBuf]);
}

/**
 * Generates a multi-resolution Windows .ico file (16, 32, 48 as 32-bit DIB + 256 as PNG)
 * compatible with NSIS makensis, Windows Explorer, taskbar, and desktop shortcuts.
 */
export function renderVideoXIco(sizes: readonly number[] = [16, 32, 48, 256]): Buffer {
  const frames = sizes.map((size) => ({
    size,
    data:
      size >= 256 ? renderVideoXIconPng(size) : encodeIcoDibFrame(renderVideoXIconRgba(size), size),
  }));

  const iconDir = Buffer.alloc(6);
  iconDir.writeUInt16LE(0, 0); // reserved
  iconDir.writeUInt16LE(1, 2); // type = 1 (ICO)
  iconDir.writeUInt16LE(frames.length, 4);

  const entries = Buffer.alloc(frames.length * 16);
  let dataOffset = 6 + entries.byteLength;

  frames.forEach((frame, index) => {
    const entryOffset = index * 16;
    entries[entryOffset] = frame.size >= 256 ? 0 : frame.size;
    entries[entryOffset + 1] = frame.size >= 256 ? 0 : frame.size;
    entries[entryOffset + 2] = 0;
    entries[entryOffset + 3] = 0;
    entries.writeUInt16LE(1, entryOffset + 4); // planes
    entries.writeUInt16LE(32, entryOffset + 6); // bpp
    entries.writeUInt32LE(frame.data.byteLength, entryOffset + 8);
    entries.writeUInt32LE(dataOffset, entryOffset + 12);
    dataOffset += frame.data.byteLength;
  });

  return Buffer.concat([iconDir, entries, ...frames.map((f) => f.data)]);
}
