/* G5-54：六套休息点同尺度对照（各 4 帧，4×） */
import { resolve } from 'node:path';
import sharp from '/opt/vm/preinstall/npm-global/lib/node_modules/sharp/lib/index.js';

const ROWS = [
  { file: 'assets/01-primary/world/fort-rest-fire.png', label: '旧堡 / 石环篝火', tint: '#ffb454' },
  { file: 'assets/01-primary/world/lava-rest-fire.png', label: '熔岩 / 火山岩火塘', tint: '#ff8a3a' },
  { file: 'assets/01-primary/world/bamboo-rest-fire.png', label: '竹林 / 竹炉茶灶', tint: '#c8e08a' },
  { file: 'assets/01-primary/world/desert-rest-fire.png', label: '沙海 / 沙炕暖灶', tint: '#ffcf7a' },
  { file: 'assets/01-primary/world/sunken-rest-fire.png', label: '沉水 / 暖泉石池', tint: '#8fe0d0' },
  { file: 'assets/01-primary/world/sky-rest-fire.png', label: '终章 / 星火堆', tint: '#c4b6ff' },
];

const S = 4;                 // 像素放大
const LABEL_W = 300;
const PAD = 24;
const frameW = 48 * S, frameH = 64 * S;

const rows = [];
for (const r of ROWS) {
  const p = resolve(r.file);
  const buf = await sharp(p).resize(192 * S, 64 * S, { kernel: 'nearest' }).toBuffer();
  rows.push({ ...r, buf });
}
const W = LABEL_W + 192 * S + PAD * 2;
const H = PAD + rows.length * (frameH + PAD) + 12;

const comps = [];
let y = PAD;
for (const r of rows) {
  const label = Buffer.from(`<svg width="${LABEL_W}" height="${frameH}" xmlns="http://www.w3.org/2000/svg">
    <text x="0" y="34" font-family="sans-serif" font-size="22" fill="${r.tint}">${r.label}</text>
    <text x="0" y="62" font-family="sans-serif" font-size="15" fill="#8a8a96">48×64 × 4 帧</text>
  </svg>`);
  comps.push({ input: label, left: PAD, top: y + 6 });
  comps.push({ input: r.buf, left: PAD + LABEL_W, top: y });
  y += frameH + PAD;
}

await sharp({ create: { width: W, height: H, channels: 4, background: { r: 14, g: 14, b: 20, alpha: 1 } } })
  .composite(comps).png().toFile(resolve('docs/revamp/g5-3d/g554-rest-compare.png'));
console.log(`g554-rest-compare.png ${W}x${H}`);
