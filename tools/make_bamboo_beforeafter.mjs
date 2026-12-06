#!/usr/bin/env node
/* G5-47 竹林边界改前/改后对照图。
 * 4 张实机（960/640 × 改前/改后）+ 两条 16 帧墙体条（3× 放大），底部标注量化值。
 */
import sharp from '/opt/vm/preinstall/npm-global/lib/node_modules/sharp/lib/index.js';

const OUT = 'docs/revamp/g5-3d/bamboo-boundary-before-after.png';
const P = 'docs/revamp/playtest';
const W = 1536, PAD = 16, HALF = (W - PAD * 3) / 2, H = 432;

const pairs = [
  ['改前 960 · 左墙与草地糊成一片', `${P}/g547-corner-before.png`],
  ['改后 960 · 暗橄榄墙顶 + 亮竹篱立面', `${P}/g547-corner-960.png`],
  ['改前 640', `${P}/g547-room-before.png`],
  ['改后 640 · 深阴影 + 双道绑杆', `${P}/g547-room-640.png`],
];

const parts = [];
let y = PAD;
for (const [i, [label, file]] of pairs.entries()) {
  const x = PAD + (i % 2) * (HALF + PAD);
  if (i % 2 === 0 && i > 0) y += H + 34;
  const shot = await sharp(file).resize(Math.round(HALF), H, { kernel: 'nearest' }).toBuffer();
  parts.push({ input: shot, left: Math.round(x), top: y });
  const tag = Buffer.from(`<svg width="${Math.round(HALF)}" height="26" xmlns="http://www.w3.org/2000/svg">
    <rect width="${Math.round(HALF)}" height="26" fill="#0e0c15"/>
    <text x="10" y="18" font-family="Noto Sans CJK SC, sans-serif" font-size="13" fill="#d8d2ee">${label}</text>
  </svg>`);
  parts.push({ input: tag, left: Math.round(x), top: y + H });
}
y += H + 34 + 10;

// 墙体条：旧 / 新
for (const [label, file] of [['改前墙体 16 帧（墙顶 = 原色×0.50/0.56/0.44）', '/tmp/wall-old.png'], ['改后墙体 16 帧（墙顶钉到 [52,70,38]，±8 起伏 + 24/28 行双道绑杆）', 'docs/revamp/g5-3d/bamboo-wall.png']]) {
  const strip = await sharp(file).resize(W - PAD * 2, 96, { kernel: 'nearest' }).toBuffer();
  parts.push({ input: strip, left: PAD, top: y });
  y += 96 + 4;
  parts.push({ input: Buffer.from(`<svg width="${W - PAD * 2}" height="20" xmlns="http://www.w3.org/2000/svg">
    <text x="2" y="15" font-family="Noto Sans CJK SC, sans-serif" font-size="12" fill="#9f98ba">${label}</text>
  </svg>`), left: PAD, top: y });
  y += 24;
}

await sharp({ create: { width: W, height: Math.round(y + PAD), channels: 4, background: '#0d0b14' } })
  .composite(parts).png({ compressionLevel: 9 }).toFile(OUT);
const fs = await import('node:fs');
console.log('OK', OUT, W, Math.round(y + PAD), (fs.statSync(OUT).size / 1024).toFixed(0) + ' KB');
