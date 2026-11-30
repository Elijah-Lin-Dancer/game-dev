/* 熔渣铺渲染：64×64 单帧。
 * 复现：INK_STUDIO=... node art-src/g5/render-lava-shop.cjs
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

const scene = require(path.join(__dirname, 'lava-shop.cjs'))(studio);
const world = scene.build();
const atlas = lib.spriteAtlas(world, {
  width: 64, height: 64, directions: 1, times: [0], columns: 1,
  view: { dist: 3.35 },
});
fs.writeFileSync(path.join(outDir, 'lava-shop.png'), png.encode(atlas.metadata.width, atlas.metadata.height, atlas.images.color, 4));
console.log(`lava-shop.png ${atlas.metadata.width}x${atlas.metadata.height}`);
