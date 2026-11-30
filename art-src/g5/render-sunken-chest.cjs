/* 沉水宝箱渲染：2×48×48（合盖 / 开盖）。 */
const fs = require('node:fs');
const path = require('node:path');
const studioPath = process.env.INK_STUDIO || '/home/user/Doubao/chats/38454996042111490/toolchains/ink-studio';
if (!fs.existsSync(studioPath)) throw new Error('Set INK_STUDIO to a checkout of siliconjungle/shapeshift-labs-ink-studio');
const lib = require(studioPath);
const png = require(path.join(studioPath, 'cli/png.js'));
const studio = lib.load();
const outDir = path.resolve(__dirname, '../../docs/revamp/g5-3d');
fs.mkdirSync(outDir, { recursive: true });
function one(part) {
  const scene = require(path.join(__dirname, 'sunken-chest.cjs'))(studio);
  const world = scene.build(scene.seed, part);
  return lib.spriteAtlas(world, { width: 48, height: 48, directions: 1, times: [0], columns: 1, view: { dist: 3.8 } });
}
const frames = [one('0'), one('1')];
const W = 96, H = 48;
const color = new Uint8Array(W * H * 4);
for (let f = 0; f < 2; f += 1) {
  const src = frames[f].images.color;
  for (let y = 0; y < H; y += 1) for (let x = 0; x < 48; x += 1) {
    const si = (y * 48 + x) * 4, di = (y * W + f * 48 + x) * 4;
    color[di] = src[si]; color[di + 1] = src[si + 1]; color[di + 2] = src[si + 2]; color[di + 3] = src[si + 3];
    if (src[si + 3] === 0) {
      const gx = f === 0 ? 24 : 23, gy = f === 0 ? 33 : 25, r = f === 0 ? 12 : 16;
      const dx = x - gx, dy = y - gy, t = 1 - Math.sqrt(dx * dx + dy * dy) / r;
      if (t > 0) {
        const a = Math.pow(t, 2) * (f === 0 ? 0.14 : 0.22);
        color[di] = 72; color[di + 1] = 228; color[di + 2] = 210;
        color[di + 3] = Math.round(a * 255);
      }
    }
  }
}
fs.writeFileSync(path.join(outDir, 'sunken-chest.png'), png.encode(W, H, color, 4));
console.log(`sunken-chest.png ${W}x${H} (2x48x48)`);
