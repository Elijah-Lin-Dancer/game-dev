/* G5-58：五章首房引路人同尺度对照（上：64×64 源图 5×；下：960 实机房图） */
import { resolve } from 'node:path';
import sharp from '/opt/vm/preinstall/npm-global/lib/node_modules/sharp/lib/index.js';

const TAG = process.env.TAG || 'g558';
const ROWS = [
  { ch: 'bamboo', file: 'assets/01-primary/world/bamboo-hermit.png', label: '竹林 / 竹隐', tint: '#c8e08a' },
  { ch: 'desert', file: 'assets/01-primary/world/desert-nomad.png', label: '沙海 / 沙婆阿砾', tint: '#ffcf7a' },
  { ch: 'sunken', file: 'assets/01-primary/world/mire-keeper.png', label: '沉水 / 守泽人阿芦', tint: '#7fd8d0' },
  { ch: 'lava', file: 'assets/01-primary/world/volcano-smith.png', label: '熔岩 / 熔匠赤砧', tint: '#ff8a3a' },
  { ch: 'fort', file: 'assets/01-primary/world/fort-guide.png', label: '旧堡 / 守堡人老栓（新）', tint: '#e0b080' },
];
const W = 1840, PAD = 40, TILE = 320, GAP = 40;
const roomW = 360, roomH = 202;
const H = PAD + 46 + TILE + 38 + roomH + PAD;
const comps = [];

for (const [i, r] of ROWS.entries()) {
  const x = PAD + i * (TILE + GAP);
  const art = await sharp(resolve(r.file)).resize(TILE, TILE, { kernel: 'nearest' }).toBuffer();
  const label = Buffer.from(`<svg width="${TILE}" height="46" xmlns="http://www.w3.org/2000/svg">
    <text x="0" y="30" font-family="sans-serif" font-size="${r.ch === 'fort' ? 17 : 21}" fill="${r.tint}">${r.label}</text>
    <text x="${TILE - 108}" y="30" font-family="sans-serif" font-size="14" fill="#8a8a96">64×64</text>
  </svg>`);
  comps.push({ input: label, left: x, top: PAD });
  comps.push({ input: art, left: x, top: PAD + 46 });
  const shot = await sharp(resolve(`docs/revamp/playtest/${TAG}-${r.ch}-guide-960.png`))
    .resize(roomW, roomH, { fit: 'cover', position: 'center' }).toBuffer();
  comps.push({ input: shot, left: x + (TILE - roomW) / 2, top: PAD + 46 + TILE + 38 });
  const cap = Buffer.from(`<svg width="${TILE}" height="22" xmlns="http://www.w3.org/2000/svg">
    <text x="0" y="16" font-family="sans-serif" font-size="14" fill="#8a8a96">960 实机房</text>
  </svg>`);
  comps.push({ input: cap, left: x, top: PAD + 46 + TILE + 8 });
}

await sharp({ create: { width: W, height: H, channels: 4, background: { r: 14, g: 14, b: 20, alpha: 1 } } })
  .composite(comps).png().toFile(resolve(`docs/revamp/g5-3d/${TAG}-guide-compare.png`));
console.log(`${TAG}-guide-compare.png ${W}x${H}`);
