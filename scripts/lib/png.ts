import { deflateSync } from "node:zlib";

/* Minimal PNG encoder used only by the seed script to generate demo art. */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuffer = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

function noise(x: number, y: number, seed: number): number {
  const value = Math.sin(x * 12.9898 + y * 78.233 + seed * 37.719) * 43758.5453;
  return value - Math.floor(value);
}

export interface CoverPalette {
  base: string;
  wash: string;
  shape: string;
  accent: string;
}

/**
 * Generates an abstract editorial cover: gradient wash, soft geometry, grain
 * and a vignette. Deterministic for a given seed.
 */
export function createCoverPng(
  width: number,
  height: number,
  palette: CoverPalette,
  seed: number,
): Buffer {
  const [r1, g1, b1] = hexToRgb(palette.base);
  const [r2, g2, b2] = hexToRgb(palette.wash);
  const [r3, g3, b3] = hexToRgb(palette.shape);
  const [r4, g4, b4] = hexToRgb(palette.accent);

  const raw = Buffer.alloc((width * 3 + 1) * height);
  const circleX = width * (0.62 + noise(seed, 1, 4) * 0.18);
  const circleY = height * (0.38 + noise(seed, 2, 5) * 0.2);
  const radius = Math.min(width, height) * (0.3 + noise(seed, 3, 6) * 0.16);
  const bandY = height * (0.68 + noise(seed, 4, 7) * 0.12);

  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (width * 3 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < width; x += 1) {
      const t = (x / width) * 0.58 + (y / height) * 0.42;
      let r = r1 + (r2 - r1) * t;
      let g = g1 + (g2 - g1) * t;
      let b = b1 + (b2 - b1) * t;

      const dx = x - circleX;
      const dy = y - circleY;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const shapeAlpha = Math.max(0, 1 - Math.abs(distance - radius) / (radius * 0.22)) * 0.5;
      r = r + (r3 - r) * shapeAlpha;
      g = g + (g3 - g) * shapeAlpha;
      b = b + (b3 - b) * shapeAlpha;

      const band = Math.max(0, 1 - Math.abs(y - bandY) / (height * 0.035)) * 0.55;
      r = r + (r4 - r) * band;
      g = g + (g4 - g) * band;
      b = b + (b4 - b) * band;

      const grain = (noise(x, y, seed) - 0.5) * 7;
      const vignette =
        1 -
        Math.min(
          0.22,
          (Math.abs(x / width - 0.5) ** 2 + Math.abs(y / height - 0.5) ** 2) * 0.42,
        );

      r = (r + grain) * vignette;
      g = (g + grain) * vignette;
      b = (b + grain) * vignette;

      const offset = rowStart + 1 + x * 3;
      raw[offset] = Math.max(0, Math.min(255, Math.round(r)));
      raw[offset + 1] = Math.max(0, Math.min(255, Math.round(g)));
      raw[offset + 2] = Math.max(0, Math.min(255, Math.round(b)));
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // truecolor
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
