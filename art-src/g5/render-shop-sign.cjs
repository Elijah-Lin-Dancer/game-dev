/* G5-60：五章摊位招牌渲染，48×48 透明单帧。 */
const fs = require('node:fs');
const path = require('node:path');
const studioPath = process.env.INK_STUDIO || '/home/user/Doubao/chats/38454996042111490/toolchains/ink-studio';
if (!fs.existsSync(studioPath)) throw new Error('Set INK_STUDIO to a checkout of shapeshift-labs-ink-studio');
const lib = require(studioPath);
const png = require(path.join(studioPath, 'cli/png.js'));
const studio = lib.load();
const outDir = path.resolve(__dirname, '../../docs/revamp/g5-3d');
fs.mkdirSync(outDir, { recursive: true });
const scene = require(path.join(__dirname, 'shop-sign.cjs'))(studio);
const SIZE = 48;
for (const part of ['bamboo', 'desert', 'lava', 'fort', 'sunken']) {
  const world = scene.build(scene.seed, part);
  const atlas = lib.spriteAtlas(world, { width: SIZE, height: SIZE, directions: 1, times: [0], columns: 1, view: { dist: 3.4 } });
  const file = `shop-sign-${part}.png`;
  fs.writeFileSync(path.join(outDir, file), png.encode(SIZE, SIZE, atlas.images.color, 4));
  console.log(`${file} ${SIZE}x${SIZE}`);
}
