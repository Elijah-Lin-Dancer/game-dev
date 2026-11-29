/* 旧堡关键摆件渲染：gate 石像 48×64；rest 石环篝火 48×64×4。
 * 复现：INK_STUDIO=... node art-src/g5/render-fort-props.cjs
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

function atlas(part, w, h, dist) {
  const scene = require(path.join(__dirname, 'fort-props.cjs'))(studio);
  const world = scene.build(scene.seed, part);
  return lib.spriteAtlas(world, {
    width: w, height: h, directions: 1, times: [0], columns: 1,
    view: { dist },
  });
}

const gate = atlas('gate', 48, 64, 5.0);
fs.writeFileSync(path.join(outDir, 'fort-gate-statue.png'), png.encode(gate.metadata.width, gate.metadata.height, gate.images.color, 4));

const frames = [];
for (let f = 0; f < 4; f += 1) frames.push(atlas(String(f), 48, 64, 4.2));
const W = 48 * 4, H = 64;
const color = new Uint8Array(W * H * 4);
// 篝火需要一层很淡的暖光，否则 48×64 里只有 20px 高的火苗，
// 缩到 32px 格子上会像一块灰石。暖光只铺在透明像素上，不盖住石环和火。
const glow = { cx: 24, cy: 33, r: 20, a: 0.20, rgb: [255, 112, 40] };
for (let f = 0; f < 4; f += 1) {
  const src = frames[f].images.color;
  const sw = frames[f].metadata.width, sh = frames[f].metadata.height;
  for (let y = 0; y < H; y += 1) for (let x = 0; x < 48; x += 1) {
    const si = (y * sw + (x < sw ? x : sw - 1)) * 4;
    const di = (y * W + f * 48 + x) * 4;
    color[di] = src[si]; color[di + 1] = src[si + 1]; color[di + 2] = src[si + 2]; color[di + 3] = src[si + 3];
    if (src[si + 3] === 0) {
      const dx = x - glow.cx, dy = y - glow.cy;
      const t = 1 - Math.sqrt(dx * dx + dy * dy) / glow.r;
      if (t > 0) {
        const a = Math.pow(t, 2) * glow.a;
        color[di] = glow.rgb[0]; color[di + 1] = glow.rgb[1]; color[di + 2] = glow.rgb[2];
        color[di + 3] = Math.round(a * 255);
      }
    }
  }
}
fs.writeFileSync(path.join(outDir, 'fort-rest-fire.png'), png.encode(W, H, color, 4));
console.log(`fort-gate-statue.png ${gate.metadata.width}x${gate.metadata.height}; fort-rest-fire.png ${W}x${H} (4x48x64)`);
