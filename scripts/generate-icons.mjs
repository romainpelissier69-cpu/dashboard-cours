// Generates the PWA PNG icons into public/ without any dependency.
// Usage: npm run icons
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

// Brand palette of the V2 (same as src/ui/tokens.ts and public/favicon.svg): indigo, blue → violet → red.
const BG = [0x14, 0x1a, 0x3d]; // very dark indigo (brand)
const PAGE = [0xf4, 0xf5, 0xfa]; // cool white
const BLUE = [0x2f, 0x4f, 0xd8];
const VIOLET = [0x6a, 0x3f, 0xd6];
const RED = [0xc8, 0x23, 0x4e];

// Shapes in a 64x64 design grid (same as public/favicon.svg).
const page = { x: 14, y: 10, w: 36, h: 44, r: 5 };
const bars = [
  { x: 21, y: 20, w: 22, h: 5, r: 2.5, color: BLUE },
  { x: 21, y: 30, w: 17, h: 5, r: 2.5, color: VIOLET },
  { x: 21, y: 40, w: 11, h: 5, r: 2.5, color: RED },
];

function inRoundedRect(px, py, { x, y, w, h, r }) {
  if (px < x || px > x + w || py < y || py > y + h) return false;
  const cx = Math.min(Math.max(px, x + r), x + w - r);
  const cy = Math.min(Math.max(py, y + r), y + h - r);
  return (px - cx) ** 2 + (py - cy) ** 2 <= r * r;
}

/**
 * @param {number} size output size in pixels
 * @param {{ maskable: boolean, opaque: boolean }} options
 */
function render(size, { maskable, opaque }) {
  const SS = 4; // supersampling per axis
  const data = Buffer.alloc(size * size * 4);
  // Maskable icons keep content inside the 80% safe zone and fill the full square.
  const contentScale = maskable ? 0.72 : 1;
  const offset = (64 - 64 * contentScale) / 2;
  const background = { x: 0, y: 0, w: 64, h: 64, r: maskable || opaque ? 0 : 14 };

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const gx = ((px + (sx + 0.5) / SS) / size) * 64;
          const gy = ((py + (sy + 0.5) / SS) / size) * 64;
          if (!inRoundedRect(gx, gy, background)) continue;
          const cx = (gx - offset) / contentScale;
          const cy = (gy - offset) / contentScale;
          let color = BG;
          if (inRoundedRect(cx, cy, page)) {
            color = bars.find((bar) => inRoundedRect(cx, cy, bar))?.color ?? PAGE;
          }
          r += color[0];
          g += color[1];
          b += color[2];
          a += 1;
        }
      }
      const i = (py * size + px) * 4;
      const n = SS * SS;
      if (a > 0) {
        data[i] = Math.round(r / a);
        data[i + 1] = Math.round(g / a);
        data[i + 2] = Math.round(b / a);
      }
      data[i + 3] = Math.round((a / n) * 255);
    }
  }
  return encodePng(size, size, data);
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, body) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(body.length);
  const typeAndBody = Buffer.concat([Buffer.from(type, 'ascii'), body]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typeAndBody));
  return Buffer.concat([len, typeAndBody, crc]);
}

function encodePng(width, height, rgba) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 6; // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const outputs = [
  ['public/pwa-192x192.png', 192, { maskable: false, opaque: false }],
  ['public/pwa-512x512.png', 512, { maskable: false, opaque: false }],
  ['public/maskable-512x512.png', 512, { maskable: true, opaque: true }],
  ['public/apple-touch-icon.png', 180, { maskable: false, opaque: true }],
];

for (const [file, size, options] of outputs) {
  writeFileSync(file, render(size, options));
  console.log(`wrote ${file}`);
}
