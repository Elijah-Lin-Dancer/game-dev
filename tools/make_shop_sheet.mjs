/* G5-56：四章商店同尺度对照（上：64×64 源图 6×；下：960 实机房图） */
import { resolve } from 'node:path';
import sharp from '/opt/vm/preinstall/npm-global/lib/node_modules/sharp/lib/index.js';

const TAG = process.env.TAG || 'g557';
const ROWS = [
  { ch: 'bamboo', file: 'assets/01-primary/world/bamboo-shop.png', label: '竹林 / 竹棚茶摊', tint: '#c8e08a' },
  { ch: 'desert', file: 'assets/01-primary/world/desert-shop.png', label: '沙海 / 沙海行商', tint: '#ffcf7a' },
  { ch: 'lava', file: 'assets/01-primary/world/lava-shop.png', label: '熔岩 / 熔渣铺', tint: '#ff8a3a' },
  { ch: 'fort', file: 'assets/01-primary/world/fort-shop.png', label: '旧堡 / 拾荒摊', tint: '#e0b080' },
  { ch: 'sunken', file: 'assets/01-primary/world/sunken-shop.png', label: '沉水 / 沉水货摊（新）', tint: '#7fd8d0' },
];
const W = 1840, PAD = 40, TILE = 320, GAP = 40;
const roomW = 360, roomH = 202;
const H = PAD + 46 + TILE + 38 + roomH + PAD;
const comps = [];

for (const [i, r] of ROWS.entries()) {
  const x = PAD + i * (TILE + GAP);
  const art = await sharp(resolve(r.file)).resize(TILE, TILE, { kernel: 'nearest' }).toBuffer();
  const label = Buffer.from(`<svg width="${TILE}" height="46" xmlns="http://www.w3.org/2000/svg">
    <text x="0" y="30" font-family="sans-serif" font-size="21" fill="${r.tint}">${r.label}</text>
    <text x="${TILE - 108}" y="30" font-family="sans-serif" font-size="14" fill="#8a8a96">64×64</text>
  </svg>`);
  comps.push({ input: label, left: x, top: PAD });
  comps.push({ input: art, left: x, top: PAD + 46 });
  const shot = await sharp(resolve(`docs/revamp/playtest/${TAG}-${r.ch}-shop-960.png`))
    .resize(roomW, roomH, { fit: 'cover', position: 'center' }).toBuffer();
  comps.push({ input: shot, left: x + (TILE - roomW) / 2, top: PAD + 46 + TILE + 38 });
  const cap = Buffer.from(`<svg width="${TILE}" height="22" xmlns="http://www.w3.org/2000/svg">
    <text x="0" y="16" font-family="sans-serif" font-size="14" fill="#8a8a96">960 实机房</text>
  </svg>`);
  comps.push({ input: cap, left: x, top: PAD + 46 + TILE + 8 });
}

await sharp({ create: { width: W, height: H, channels: 4, background: { r: 14, g: 14, b: 20, alpha: 1 } } })
  .composite(comps).png().toFile(resolve(`docs/revamp/g5-3d/${TAG}-shop-compare.png`));
console.log(`${TAG}-shop-compare.png ${W}x${H}`);
