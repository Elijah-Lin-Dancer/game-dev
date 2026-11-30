/* 熔炉核心火盆渲染：未燃 48×64；燃烧 4×48×64。
 * 复现：INK_STUDIO=... node art-src/g5/render-forge-brazier.cjs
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
  const scene = require(path.join(__dirname, 'forge-brazier.cjs'))(studio);
  const world = scene.build(scene.seed, part);
  return lib.spriteAtlas(world, {
    width: w, height: h, directions: 1, times: [0], columns: 1,
    view: { dist },
  });
}

const unlit = atlas('unlit', 48, 64, 3.55);
fs.writeFileSync(path.join(outDir, 'forge-brazier.png'), png.encode(unlit.metadata.width, unlit.metadata.height, unlit.images.color, 4));

const frames = [];
for (let f = 0; f < 4; f += 1) frames.push(atlas(String(f), 48, 64, 3.55));
const W = 48 * 4, H = 64;
const color = new Uint8Array(W * H * 4);
// 火盆本体是黑铁/火山岩，火苗只有 20 多像素高；在透明像素上加一层低 alpha 橙光。
const glow = { cx: 24, cy: 31, r: 19, a: 0.17, rgb: [255, 112, 36] };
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
fs.writeFileSync(path.join(outDir, 'forge-brazier-lit.png'), png.encode(W, H, color, 4));
console.log(`forge-brazier.png ${unlit.metadata.width}x${unlit.metadata.height}; forge-brazier-lit.png ${W}x${H} (4x48x64)`);