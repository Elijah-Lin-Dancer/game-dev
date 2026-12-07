/* G5-53：Boss 石台/符印缩放改前改后对照（六章，左改前 1.2×/1.6×，右改后 0.85×/1.0×） */
import sharp from '/opt/vm/preinstall/npm-global/lib/node_modules/sharp/lib/index.js';
import { resolve } from 'node:path';

const ROOT = resolve('.');
const OUT = resolve('docs/revamp/g5-3d/g553-dais-scale-compare.png');
const CHAPTERS = [['bamboo', '竹林'], ['fort', '旧堡'], ['desert', '沙海'], ['sunken', '沉水'], ['lava', '熔岩'], ['final', '星火']];
const PAD = 16, LABEL_W = 96, CELL_W = 480, CELL_H = 270, GAP = 10, HEAD = 36;
const W = PAD * 2 + LABEL_W + CELL_W * 2 + GAP;
const H = PAD * 2 + HEAD + CHAPTERS.length * CELL_H + (CHAPTERS.length - 1) * GAP;

const comps = [];
const label = (text, left, top, size, color) => ({
  input: Buffer.from(
    `<svg width="${W}" height="${size + 12}" xmlns="http://www.w3.org/2000/svg">
       <text x="${left}" y="${size}" font-family="monospace" font-size="${size}" fill="${color}">${text}</text>
     </svg>`),
  left: 0, top,
});

comps.push(label('改前 · 石台 1.2× / 符印 1.6×', PAD + LABEL_W, PAD + 4, 20, '#ff9f6e'));
comps.push(label('改后 · 石台 0.85× / 符印 1.0×', PAD + LABEL_W + CELL_W + GAP, PAD + 4, 20, '#8fe08f'));

for (let r = 0; r < CHAPTERS.length; r += 1) {
  const [id, name] = CHAPTERS[r];
  const top = PAD + HEAD + r * (CELL_H + GAP);
  comps.push(label(name, PAD, top + CELL_H / 2 - 8, 22, '#dddddd'));
  for (let c = 0; c < 2; c += 1) {
    const src = resolve(ROOT, `docs/revamp/playtest/${c === 0 ? 'g551' : 'g553'}-${id}-boss-960.png`);
    const buf = await sharp(src).resize(CELL_W, CELL_H, { kernel: 'nearest' }).png().toBuffer();
    comps.push({ input: buf, left: PAD + LABEL_W + c * (CELL_W + GAP), top });
  }
}

await sharp({ create: { width: W, height: H, channels: 4, background: { r: 22, g: 22, b: 26, alpha: 1 } } })
  .composite(comps).png().toFile(OUT);
console.log('WROTE', OUT, W + 'x' + H);
