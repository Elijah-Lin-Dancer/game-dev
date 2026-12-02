/* Boss 场印记渲染：7 个 128×128 透明 RGBA（六章 + 特殊关试炼印）。
 * 复现：INK_STUDIO=... node art-src/g5/render-boss-seal.cjs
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

const VARIANTS = {
  bamboo: { glow: [120, 210, 120] },
  desert: { glow: [255, 190, 90] },
  sunken: { glow: [110, 220, 230] },
  lava: { glow: [255, 100, 40] },
  sky: { glow: [200, 170, 255] },
  fort: { glow: [230, 120, 60] },
  trial: { glow: [210, 190, 140] },
};

const SIZE = 128;
for (const [variant, meta] of Object.entries(VARIANTS)) {
  const scene = require(path.join(__dirname, 'boss-seal.cjs'))(studio);
  const world = scene.build(scene.seed, variant);
  const atlas = lib.spriteAtlas(world, {
    width: SIZE, height: SIZE, directions: 1, times: [0], columns: 1,
    view: { dist: 4.15 },
  });
  const src = atlas.images.color;
  const sw = atlas.metadata.width, sh = atlas.metadata.height;
  const out = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y += 1) for (let x = 0; x < SIZE; x += 1) {
    const si = (y * sw + x) * 4;
    const di = (y * SIZE + x) * 4;
    out[di] = src[si]; out[di + 1] = src[si + 1]; out[di + 2] = src[si + 2]; out[di + 3] = src[si + 3];
    if (src[si + 3] === 0) {
      const dx = x - SIZE / 2, dy = y - SIZE / 2;
      const r = Math.sqrt(dx * dx + dy * dy);
      const t = 1 - r / 62;
      if (t > 0) {
        const a = Math.pow(t, 2) * 0.10;
        out[di] = meta.glow[0]; out[di + 1] = meta.glow[1]; out[di + 2] = meta.glow[2];
        out[di + 3] = Math.round(a * 255);
      }
    }
  }
  const file = `boss-seal-${variant}.png`;
  fs.writeFileSync(path.join(outDir, file), png.encode(SIZE, SIZE, out, 4));
  console.log(`${file} ${SIZE}x${SIZE}`);
}
