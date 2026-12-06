#!/usr/bin/env node
/* B2 收官：把六章实机截图拼成一张总览图（3×2），每格下方标注章节 / theme / 套件键。
 * 输入：docs/revamp/playtest/b2-<chapter>-room.png（tools/shots_terrain_catalog.mjs 产出）
 * 输出：docs/revamp/g5-3d/b2-terrain-overview.png
 */
import sharp from '/opt/vm/preinstall/npm-global/lib/node_modules/sharp/lib/index.js';
import fs from 'node:fs';

const OUT = 'docs/revamp/g5-3d/b2-terrain-overview.png';
const CHAPTERS = [
  { id: 'bamboo', name: '竹林村', theme: 'field', kit: 'bambooWall / bambooShadow', note: '草地板 · 竹篱墙' },
  { id: 'fort', name: '旧堡', theme: 'fort', kit: 'fortWall / fortShadow', note: '石砖 · 16 帧堡墙' },
  { id: 'desert', name: '沙海遗迹', theme: 'desert', kit: 'desertWall / desertShadow', note: '沙地 · 砂岩墙' },
  { id: 'sunken', name: '沉水神殿', theme: 'water', kit: 'sunkenWall / sunkenShadow', note: '湿石板 · 叠石墙' },
  { id: 'lava', name: '熔岩地心', theme: 'lava', kit: 'lavaWall / lavaShadow', note: '火山岩 · 断续岩浆缝' },
  { id: 'final', art: 'sky', name: '星火之巅', theme: 'sky', kit: 'skyWall / skyShadow', note: '星辉石板 · 靛黑墙顶' },
];

const CW = 480, CH = 270, BAR = 40, GAP = 16, M = 24, HEAD = 92;
const W = M * 2 + CW * 3 + GAP * 2;
const H = M + HEAD + (CH + BAR) * 2 + GAP + M;

const avg = async (f) => {
  const { dominant } = await sharp(f).resize(1, 1, { kernel: 'linear' }).toBuffer({ resolveWithObject: true })
    .then((b) => sharp(b.data, { raw: { width: 1, height: 1, channels: b.info.channels } }).stats())
    .then((s) => ({ dominant: s.channels.map((c) => Math.round(c.mean)) }));
  return `rgb(${dominant.slice(0, 3).join(',')})`;
};

const cells = [];
for (const [i, ch] of CHAPTERS.entries()) {
  const roomFile = `docs/revamp/playtest/b2-${ch.id}-room.png`;
  if (!fs.existsSync(roomFile)) throw new Error('缺少截图 ' + roomFile);
  const col = i % 3, row = Math.floor(i / 3);
  const x = M + col * (CW + GAP);
  const y = M + HEAD + row * (CH + BAR + GAP);
  const [floorC, wallC, shadowC] = await Promise.all([
    avg(`docs/revamp/g5-3d/${ch.art || ch.id}-floor.png`),
    avg(`docs/revamp/g5-3d/${ch.art || ch.id}-wall.png`),
    avg(`docs/revamp/g5-3d/${ch.art || ch.id}-shadow.png`),
  ]);
  const room = await sharp(roomFile).resize(CW, CH, { kernel: 'nearest' }).toBuffer();
  cells.push({ input: room, left: x, top: y });
  maxY = y + CH + BAR;

  const svg = `<svg width="${CW}" height="${BAR}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${CW}" height="${BAR}" fill="#15131c"/>
    <rect x="10" y="11" width="18" height="18" fill="${floorC}" stroke="#3b3750"/>
    <rect x="32" y="11" width="18" height="18" fill="${wallC}" stroke="#3b3750"/>
    <rect x="54" y="11" width="18" height="18" fill="${shadowC}" stroke="#3b3750"/>
    <text x="84" y="18" font-family="Noto Sans CJK SC, Noto Sans CJK, sans-serif" font-size="14" font-weight="700" fill="#f2eefc">${ch.name}</text>
    <text x="84" y="34" font-family="Noto Sans CJK SC, Noto Sans CJK, sans-serif" font-size="11" fill="#9a93b4">${ch.note}</text>
    <text x="${CW - 10}" y="18" text-anchor="end" font-family="DejaVu Sans Mono, monospace" font-size="11" fill="#7f8bb0">theme=${ch.theme}</text>
    <text x="${CW - 10}" y="34" text-anchor="end" font-family="DejaVu Sans Mono, monospace" font-size="10" fill="#5f6a8c">${ch.kit.split(' / ')[0]}</text>
  </svg>`;
  cells.push({ input: Buffer.from(svg), left: x, top: y + CH });
}
var maxY;

const title = `<svg width="${W}" height="${HEAD}" xmlns="http://www.w3.org/2000/svg">
  <text x="${M}" y="40" font-family="Noto Sans CJK SC, Noto Sans CJK, sans-serif" font-size="26" font-weight="900" fill="#f6f2ff">B2 · 六章地形套件总览</text>
  <text x="${M}" y="68" font-family="Noto Sans CJK SC, Noto Sans CJK, sans-serif" font-size="13" fill="#8f88aa">49 关按 chapterId 取套件（floor / wall / shadow 三件套），实机 960×540 缩至 480×270；左下色块为套件平均色</text>
  <text x="${W - M}" y="40" text-anchor="end" font-family="DejaVu Sans Mono, monospace" font-size="12" fill="#6f7ba0">local http://127.0.0.1:8123 · G5-41 → G5-45</text>
</svg>`;

await sharp({ create: { width: W, height: H, channels: 4, background: '#0d0b14' } })
  .composite([{ input: Buffer.from(title), left: 0, top: M }, ...cells])
  .png({ compressionLevel: 9 })
  .toFile(OUT);

const st = fs.statSync(OUT);
console.log('OK', OUT, `${W}x${H}`, `${(st.size / 1024).toFixed(0)} KB`);
