/* G5-75 / G5-76：六套摊前顾客渲染 —— 64×64 帧，四向 idle + 四向 × 四相 walk 合成 20 帧横条。
 * 帧序：0-3 站立（前/左/后/右），4-19 行走（前 4-7 / 左 8-11 / 后 12-15 / 右 16-19，每向四相）。
 * 复现：INK_STUDIO=... node art-src/g5/render-shop-customers.cjs
 */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const studioPath = process.env.INK_STUDIO || '/home/user/Doubao/chats/38454996042111490/toolchains/ink-studio';
if (!fs.existsSync(studioPath)) throw new Error('Set INK_STUDIO to a checkout of shapeshift-labs-ink-studio');
const lib = require(studioPath);
const png = require(path.join(studioPath, 'cli/png.js'));
const studio = lib.load();
const outDir = path.resolve(__dirname, '../../docs/revamp/g5-3d');
const assetDir = path.resolve(__dirname, '../../assets/01-primary/world');
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(assetDir, { recursive: true });
const scene = require(path.join(__dirname, 'shop-customer.cjs'))(studio);
const chapters = ['bamboo', 'desert', 'fort', 'lava', 'sunken', 'generic'];

for (const chapter of chapters) {
  const tmp = [];
  const poses = [['idle', null], ['walk', 0], ['walk', 1], ['walk', 2], ['walk', 3]];
  for (const [pose, phase] of poses) {
    const world = scene.build(scene.seed, phase == null ? { chapter, pose } : { chapter, pose, phase });
    const atlas = lib.spriteAtlas(world, {
      width: 64, height: 64, directions: 4, times: [0], columns: 4,
      view: { dist: 4.35 },
    });
    const file = path.join(outDir, `_tmp-${chapter}-${pose}${phase == null ? '' : '-' + phase}.png`);
    fs.writeFileSync(file, png.encode(atlas.metadata.width, atlas.metadata.height, atlas.images.color, 4));
    tmp.push(file);
  }
  const outFile = path.join(outDir, `${chapter}-customer.png`);
  // 20 帧横条：0-3 站立四向；4-19 行走，按 前/左/后/右 每向连续四相。
  execFileSync('python3', ['-c', `
from PIL import Image
srcs=[Image.open(p).convert('RGBA') for p in ${JSON.stringify(tmp)}]
idle=srcs[0]; walks=srcs[1:]
out=Image.new('RGBA',(1280,64),(0,0,0,0))
for d in range(4):
    out.paste(idle.crop((d*64,0,d*64+64,64)),(d*64,0))
for p,img in enumerate(walks):
    for d in range(4):
        out.paste(img.crop((d*64,0,d*64+64,64)),((4+d*4+p)*64,0))
out.save(${JSON.stringify(outFile)})
`], { stdio: 'inherit' });
  fs.copyFileSync(outFile, path.join(assetDir, `${chapter}-customer.png`));
  tmp.forEach((f) => fs.unlinkSync(f));
  const im = fs.statSync(outFile);
  console.log(`${chapter}-customer.png 1280x64 (${im.size} B)`);
}