/* G5-54：沙海 / 沉水 / 终章 三套休息点，各 4×48×64。
 * 复现：node art-src/g5/render-rest-trio.cjs（需要 toolchains/ink-studio）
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

const TRIO = [
  { mod: 'desert-rest.cjs', file: 'desert-rest-fire.png', dist: 3.85, glow: { cx: 24, cy: 34, r: 20, a: 0.20, rgb: [255, 128, 48] } },
  { mod: 'sunken-rest.cjs', file: 'sunken-rest-fire.png', dist: 3.75, glow: { cx: 24, cy: 36, r: 22, a: 0.18, rgb: [110, 224, 190] } },
  { mod: 'sky-rest.cjs', file: 'sky-rest-fire.png', dist: 3.80, glow: { cx: 24, cy: 33, r: 22, a: 0.20, rgb: [176, 150, 255] } },
];

function atlas(scene, part, w, h, dist) {
  const world = scene.build(scene.seed, part);
  return lib.spriteAtlas(world, { width: w, height: h, directions: 1, times: [0], columns: 1, view: { dist } });
}

for (const item of TRIO) {
  const scene = require(path.join(__dirname, item.mod))(studio);
  const frames = [];
  for (let f = 0; f < 4; f += 1) frames.push(atlas(scene, String(f), 48, 64, item.dist));
  const W = 48 * 4, H = 64;
  const color = new Uint8Array(W * H * 4);
  for (let f = 0; f < 4; f += 1) {
    const src = frames[f].images.color;
    const sw = frames[f].metadata.width, sh = frames[f].metadata.height;
    for (let y = 0; y < H; y += 1) for (let x = 0; x < 48; x += 1) {
      const si = (y * sw + (x < sw ? x : sw - 1)) * 4;
      const di = (y * W + f * 48 + x) * 4;
      color[di] = src[si]; color[di + 1] = src[si + 1]; color[di + 2] = src[si + 2]; color[di + 3] = src[si + 3];
      if (src[si + 3] === 0) {
        const g = item.glow;
        const dx = x - g.cx, dy = y - g.cy;
        const t = 1 - Math.sqrt(dx * dx + dy * dy) / g.r;
        if (t > 0) {
          const a = Math.pow(t, 2) * g.a;
          color[di] = g.rgb[0]; color[di + 1] = g.rgb[1]; color[di + 2] = g.rgb[2];
          color[di + 3] = Math.round(a * 255);
        }
      }
    }
  }
  fs.writeFileSync(path.join(outDir, item.file), png.encode(W, H, color, 4));
  console.log(`${item.file} ${W}x${H} (4x48x64)`);
}
