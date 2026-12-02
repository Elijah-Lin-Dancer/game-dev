/* 旧堡地面杂物渲染：blade / chain / helm / rubble，各 48×48 透明 RGBA。
 * 复现：INK_STUDIO=... node art-src/g5/render-fort-debris.cjs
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

const VARIANTS = ['blade', 'chain', 'helm', 'rubble'];
const SIZE = 64;
for (const variant of VARIANTS) {
  const scene = require(path.join(__dirname, 'fort-debris.cjs'))(studio);
  const world = scene.build(scene.seed, variant);
  const atlas = lib.spriteAtlas(world, {
    width: SIZE, height: SIZE, directions: 1, times: [0], columns: 1,
    view: { dist: 2.9 },
  });
  const src = atlas.images.color;
  const sw = atlas.metadata.width, sh = atlas.metadata.height;
  const out = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y += 1) for (let x = 0; x < SIZE; x += 1) {
    const si = (y * sw + x) * 4;
    const di = (y * SIZE + x) * 4;
    out[di] = src[si]; out[di + 1] = src[si + 1]; out[di + 2] = src[si + 2]; out[di + 3] = src[si + 3];
  }
  const file = `fort-debris-${variant}.png`;
  fs.writeFileSync(path.join(outDir, file), png.encode(SIZE, SIZE, out, 4));
  console.log(`${file} ${SIZE}x${SIZE}`);
}
