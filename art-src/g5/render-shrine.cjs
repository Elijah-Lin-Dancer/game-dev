/* 沙海 / 沉水石龛渲染：两套 48×64 单帧。
 * 复现：INK_STUDIO=... node art-src/g5/render-shrine.cjs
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

function one(variant, file) {
  const scene = require(path.join(__dirname, 'shrine.cjs'))(studio);
  const world = scene.build(scene.seed, variant);
  const atlas = lib.spriteAtlas(world, {
    width: 48, height: 64, directions: 1, times: [0], columns: 1,
    view: { dist: 4.6 },
  });
  fs.writeFileSync(path.join(outDir, file), png.encode(atlas.metadata.width, atlas.metadata.height, atlas.images.color, 4));
  console.log(`${file} ${atlas.metadata.width}x${atlas.metadata.height}`);
  return atlas;
}

one('desert', 'desert-shrine.png');
one('sunken', 'sunken-shrine.png');
// G5-38：竹林 / 熔岩石龛
one('bamboo', 'bamboo-shrine.png');
one('lava', 'lava-shrine.png');
