/* G5-75：六套摊前顾客渲染 —— 64×64 帧，四向 idle + 四向 walk 合成 8 帧横条。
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
  for (const pose of ['idle', 'walk']) {
    const world = scene.build(scene.seed, { chapter, pose });
    const atlas = lib.spriteAtlas(world, {
      width: 64, height: 64, directions: 4, times: [0], columns: 4,
      view: { dist: 4.35 },
    });
    const file = path.join(outDir, `_tmp-${chapter}-${pose}.png`);
    fs.writeFileSync(file, png.encode(atlas.metadata.width, atlas.metadata.height, atlas.images.color, 4));
    tmp.push(file);
  }
  const outFile = path.join(outDir, `${chapter}-customer.png`);
  // 8 帧横条：0-3 站立四向，4-7 迈步四向。
  execFileSync('python3', ['-c', `
from PIL import Image
a=Image.open(${JSON.stringify(tmp[0])}).convert('RGBA')
b=Image.open(${JSON.stringify(tmp[1])}).convert('RGBA')
out=Image.new('RGBA',(a.width+b.width,a.height),(0,0,0,0))
out.paste(a,(0,0)); out.paste(b,(a.width,0)); out.save(${JSON.stringify(outFile)})
`], { stdio: 'inherit' });
  fs.copyFileSync(outFile, path.join(assetDir, `${chapter}-customer.png`));
  tmp.forEach((f) => fs.unlinkSync(f));
  const im = fs.statSync(outFile);
  console.log(`${chapter}-customer.png 512x64 (${im.size} B)`);
}
