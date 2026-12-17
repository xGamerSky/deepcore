// Erzeugt build/icon.png (256×256) als Pixel-Art: Kristall im Gestein – ohne externe Bibliotheken.
import zlib from 'node:zlib';
import fs from 'node:fs';
const N = 32, S = 8, W = N * S;
const px = Array.from({ length: N }, () => Array(N).fill(null));
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];
// abgerundeter dunkler Hintergrund mit Gesteinsmuster
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const cx = Math.min(x, N - 1 - x), cy = Math.min(y, N - 1 - y);
  if (cx + cy < 3) continue; // Ecken abrunden
  const v = 0.85 + rnd() * 0.3;
  const base = y > 22 ? [74, 60, 52] : [48, 52, 62];
  px[y][x] = [base[0] * v, base[1] * v, base[2] * v, 255];
}
// Rand
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  if (!px[y][x]) continue;
  const edge = [[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy]) => !px[y+dy]?.[x+dx]);
  if (edge || x === 0 || y === 0 || x === N-1 || y === N-1) px[y][x] = hex('#1b1f27');
}
// Kristall (Raute) mit Facetten
const C = 15.5;
for (let y = 4; y < 28; y++) for (let x = 6; x < 26; x++) {
  const dx = Math.abs(x - C), dy = Math.abs(y - 15);
  if (dx / 8.5 + dy / 11.5 > 1) continue;
  let col = x < C ? (y < 15 ? '#ffd166' : '#f4a12a') : (y < 15 ? '#ffb347' : '#e8622c');
  if (dx / 8.5 + dy / 11.5 > 0.86) col = '#7a2e12';
  if (Math.abs(x - C) < 1 && y > 5 && y < 25) col = '#fff1a6';
  px[y][x] = hex(col);
}
// Glanz
for (const [x, y] of [[12, 9], [13, 8], [12, 10], [11, 11]]) px[y][x] = hex('#ffffff');
// PNG schreiben
const raw = Buffer.alloc((W * 4 + 1) * W);
for (let y = 0; y < W; y++) {
  raw[y * (W * 4 + 1)] = 0;
  for (let x = 0; x < W; x++) {
    const p = px[Math.floor(y / S)][Math.floor(x / S)] || [0, 0, 0, 0];
    const o = y * (W * 4 + 1) + 1 + x * 4;
    raw[o] = p[0]; raw[o + 1] = p[1]; raw[o + 2] = p[2]; raw[o + 3] = p[3];
  }
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(td) >>> 0);
  return Buffer.concat([len, td, crc]);
};
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(W, 4); ihdr[8] = 8; ihdr[9] = 6;
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
fs.writeFileSync(new URL('./icon.png', import.meta.url), png);
console.log('build/icon.png geschrieben');
