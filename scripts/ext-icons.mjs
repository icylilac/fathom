// Draws the extension's icons: Fathom's night-desk ground with a rose avg-entry line and a mint
// "you are here" dot under it, as PNGs at 16, 48 and 128 px, with no image packages.
import { deflateSync } from 'node:zlib';
import { crc32 } from './crc32.mjs';

const GROUND = [0x12, 0x0a, 0x16];
const ROSE = [0xff, 0x8f, 0xa3];
const MINT = [0x5e, 0xea, 0xd4];

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

/** RGBA rows → PNG bytes. */
function png(size, pixel) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // no filter
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixel(x + 0.5, y + 0.5);
      raw.set([r, g, b, a], y * (size * 4 + 1) + 1 + x * 4);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr.set([8, 6, 0, 0, 0], 8); // 8-bit RGBA
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

/** 0 outside, 1 inside, with a pixel of soft edge. */
const edge = (d) => Math.max(0, Math.min(1, 0.5 - d));

function icon(size) {
  const s = size / 128;
  const radius = 28 * s;
  return png(size, (x, y) => {
    // Rounded square.
    const qx = Math.max(Math.abs(x - size / 2) - (size / 2 - radius), 0);
    const qy = Math.max(Math.abs(y - size / 2) - (size / 2 - radius), 0);
    const inSquare = edge(Math.hypot(qx, qy) - radius);
    if (inSquare === 0) return [0, 0, 0, 0];
    let color = GROUND;
    // The avg-entry line, a third of the way down.
    if (edge(Math.abs(y - 48 * s) - 7 * s) > 0.5 && x > 22 * s && x < 106 * s) color = ROSE;
    // You are here: a mint dot below it.
    if (edge(Math.hypot(x - 64 * s, y - 86 * s) - 17 * s) > 0.5) color = MINT;
    return [...color, Math.round(inSquare * 255)];
  });
}

/** [size, png] for each size the manifest names. */
export function icons() {
  return [16, 48, 128].map((size) => [size, icon(size)]);
}
