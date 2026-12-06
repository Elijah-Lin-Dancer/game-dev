/* G5-49：三套章节宝箱（合盖 / 开盖）拼一张对照图，方便报告里一眼比对 */
import sharp from '/opt/vm/preinstall/npm-global/lib/node_modules/sharp/lib/index.js';
import { resolve } from 'node:path';

const ROOT = resolve('.');
const out = resolve('docs/revamp/g5-3d/b3-chapter-chests.png');
const rows = ['bamboo', 'desert', 'fort'];
const SCALE = 4, FW = 48, FH = 48, GAP = 16, PAD = 16;
const cellW = FW * SCALE, cellH = FH * SCALE;
const W = PAD * 2 + cellW * 2 + GAP;
const H = PAD * 2 + rows.length * cellH + (rows.length - 1) * GAP;

const composites = [];
for (let r = 0; r < rows.length; r += 1) {
  const src = resolve(ROOT, `assets/01-primary/world/${rows[r]}-chest.png`);
  for (let f = 0; f < 2; f += 1) {
    const buf = await sharp(src).extract({ left: f * FW, top: 0, width: FW, height: FH })
      .resize(cellW, cellH, { kernel: 'nearest' }).png().toBuffer();
    composites.push({ input: buf, left: PAD + f * (cellW + GAP), top: PAD + r * (cellH + GAP) });
  }
}
await sharp({ create: { width: W, height: H, channels: 4, background: { r: 26, g: 26, b: 30, alpha: 1 } } })
  .composite(composites).png().toFile(out);
console.log('WROTE', out, W + 'x' + H);
