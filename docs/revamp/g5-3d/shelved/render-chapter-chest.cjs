/* G5-40 章节宝箱渲染：竹匣 / 沙金箱 / 旧铁箱，各 2×48×48（合盖 / 开盖）。
 * 复现：INK_STUDIO=... node art-src/g5/render-chapter-chest.cjs
 */
const fs = require('node:fs');
const path = require('node:path');
const studioPath = process.env.INK_STUDIO || '/home/user/Doubao/chats/38454996042111490/toolchains/ink-studio';
if (!fs.existsSync(studioPath)) throw new Error('Set INK_STUDIO to a checkout of siliconjungle/shapeshift-labs-ink-studio');
const lib = require(studioPath);
const png = require(path.join(studioPath, 'cli/png.js'));
const studio = lib.load();
const outDir = path.resolve(__dirname, '../../docs/revamp/g5-3d');
fs.mkdirSync(outDir, { recursive: true });

function one(part, variant) {
  const scene = require(path.join(__dirname, 'chapter-chest.cjs'))(studio);
  const world = scene.build(scene.seed, part, variant);
  return lib.spriteAtlas(world, { width: 48, height: 48, directions: 1, times: [0], columns: 1, view: { dist: 3.8 } });
}

for (const variant of ['bamboo', 'desert', 'fort']) {
  const scene = require(path.join(__dirname, 'chapter-chest.cjs'))(studio);
  const glow = (scene.variants[variant] || {}).glow || [255, 200, 120, 0.12];
  const frames = [one('0', variant), one('1', variant)];
  const W = 96, H = 48;
  const color = new Uint8Array(W * H * 4);
  for (let f = 0; f < 2; f += 1) {
    const src = frames[f].images.color;
    const sw = frames[f].metadata.width;
    for (let y = 0; y < H; y += 1) for (let x = 0; x < 48; x += 1) {
      const si = (y * sw + x) * 4;
      const di = (y * W + f * 48 + x) * 4;
      color[di] = src[si]; color[di + 1] = src[si + 1]; color[di + 2] = src[si + 2]; color[di + 3] = src[si + 3];
      if (src[si + 3] === 0 && glow[3] > 0) {
        const gx = f === 0 ? 24 : 23, gy = f === 0 ? 34 : 25, r = f === 0 ? 12 : 15;
        const dx = x - gx, dy = y - gy;
        const t = 1 - Math.sqrt(dx * dx + dy * dy) / r;
        if (t > 0) {
          const a = Math.pow(t, 2) * glow[3];
          color[di] = glow[0]; color[di + 1] = glow[1]; color[di + 2] = glow[2];
          color[di + 3] = Math.round(a * 255);
        }
      }
    }
  }
  fs.writeFileSync(path.join(outDir, `${variant}-chest.png`), png.encode(W, H, color, 4));
  console.log(`${variant}-chest.png ${W}x${H} (2x48x48)`);
}
