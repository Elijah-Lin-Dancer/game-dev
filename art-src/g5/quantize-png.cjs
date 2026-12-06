/* 索引色量化：把 24-bit PNG 压成调色板 PNG。
 * 像素画配色本来就有限，量化几乎无损，但文件能小一半以上，直接决定首屏预算。
 * 用法：node art-src/g5/quantize-png.cjs <file> [colors=192]
 */
const fs = require('node:fs');
const sharpPath = process.env.SHARP_PATH || '/opt/vm/preinstall/npm-global/lib/node_modules/sharp';
const sharp = require(sharpPath);

const file = process.argv[2];
const colors = Number(process.argv[3] || 192);
if (!file) throw new Error('usage: quantize-png.cjs <file> [colors]');
const before = fs.statSync(file).size;
sharp(file)
  .png({ palette: true, colors, effort: 10 })
  .toBuffer()
  .then((buf) => {
    fs.writeFileSync(file, buf);
    console.log(`quantize ${file}: ${Math.round(before / 1024)} KB -> ${Math.round(buf.length / 1024)} KB (${colors} colors)`);
  });
