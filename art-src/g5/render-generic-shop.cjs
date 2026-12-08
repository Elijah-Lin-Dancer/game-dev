/* 通用杂货摊渲染：64×64 单帧。 */
const fs = require('node:fs');
const path = require('node:path');
const studioPath = process.env.INK_STUDIO || '/home/user/Doubao/chats/38454996042111490/toolchains/ink-studio';
if (!fs.existsSync(studioPath)) throw new Error('Set INK_STUDIO to a checkout of siliconjungle/shapeshift-labs-ink-studio');
const lib = require(studioPath);
const png = require(path.join(studioPath, 'cli/png.js'));
const studio = lib.load();
const outDir = path.resolve(__dirname, '../../docs/revamp/g5-3d');
fs.mkdirSync(outDir, { recursive: true });
const scene = require(path.join(__dirname, 'generic-shop.cjs'))(studio);
const world = scene.build();
const out = lib.spriteAtlas(world, { width: 64, height: 64, directions: 1, times: [0], columns: 1, view: { dist: 4.55 } });
fs.writeFileSync(path.join(outDir, 'generic-shop.png'), png.encode(64, 64, out.images.color, 4));
console.log('generic-shop.png 64x64');
