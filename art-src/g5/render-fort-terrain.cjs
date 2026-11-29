/* G5-3 / G5-6 旧堡地形套件渲染
 * 地面：8×8 变体板，1024→256 最近邻；
 * 墙体：16 个四邻接 32px 块，512→32 最近邻后横排成 512×32；
 * 墙脚阴影：32×32 RGBA，12px 黑到透明渐变。
 * 复现：INK_STUDIO=... node art-src/g5/render-fort-terrain.cjs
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

function render(part, size, opts = {}) {
  const scene = require(path.join(__dirname, 'fort-terrain.cjs'))(studio);
  const world = scene.build(scene.seed, part);
  return lib.render(world, {
    w: size, h: size, px: 1, ortho: true, lensScale: opts.lens || 4.8,
    fov: 0.8, pitch: opts.pitch ?? 1.55, yaw: 0,
    target: opts.target ?? [0, 0, 0],
  });
}

// 地面：1024 → 256（最近邻，保持 32px 网格 / 8×8 变体）。
const floorBig = render('floor', 1024, { lens: 2.4 });
const floorSmall = new Uint8Array(256 * 256 * 3);
for (let y = 0; y < 256; y += 1) for (let x = 0; x < 256; x += 1) {
  const sx = x * 4, sy = y * 4;
  const si = (sy * 1024 + sx) * 3, di = (y * 256 + x) * 3;
  floorSmall[di] = floorBig.rgb[si]; floorSmall[di + 1] = floorBig.rgb[si + 1]; floorSmall[di + 2] = floorBig.rgb[si + 2];
}
fs.writeFileSync(path.join(outDir, 'fort-floor.png'), png.encode(256, 256, floorSmall, 3));

// 墙体：16 个 mask（N/E/S/W 四位）各 512 → 32，然后横向拼接 16 帧。
const wallSmall = new Uint8Array(512 * 32 * 3);
for (let v = 0; v < 16; v += 1) {
  const big = render(String(v), 512, { lens: 20.0, pitch: 1.10, target: [0, 0.50, 0] });
  for (let y = 0; y < 32; y += 1) for (let x = 0; x < 32; x += 1) {
    const sx = x * 16, sy = y * 16;
    const si = (sy * 512 + sx) * 3, di = (y * 512 + v * 32 + x) * 3;
    wallSmall[di] = big.rgb[si]; wallSmall[di + 1] = big.rgb[si + 1]; wallSmall[di + 2] = big.rgb[si + 2];
  }
}
// 2D 修面：把每格墙底 11px 统一成“立面/连续墙体”，消掉渲染器留下的横向暗带与每格接缝。
// S 有邻居：墙顶延伸到格底，填满整格；S 空：画 11px 石砌立面，只在这一格收口。
const SLATE = [74, 66, 56];
const SLATE_HI = [128, 114, 96];
const BRICK = [63, 55, 46];
const MORTAR = [27, 22, 17];
const DARK = [20, 15, 11];
for (let v = 0; v < 16; v += 1) {
  const south = !!(v & 4);
  // 先清掉渲染器在格边留下的 1px 暗边：接邻居的一侧直接铺平，拼起来才没有网格线。
  for (let y = 0; y < 32; y += 1) for (let x = 0; x < 32; x += 1) {
    const di = (y * 512 + v * 32 + x) * 3;
    const n = (v & 1) && y < 2;
    const e = (v & 2) && x >= 30;
    const w = (v & 8) && x <= 1;
    if (n || e || w) {
      wallSmall[di] = SLATE[0]; wallSmall[di + 1] = SLATE[1]; wallSmall[di + 2] = SLATE[2];
    }
  }
  for (let y = 20; y < 32; y += 1) for (let x = 0; x < 32; x += 1) {
    const di = (y * 512 + v * 32 + x) * 3;
    if (south) {
      wallSmall[di] = SLATE[0]; wallSmall[di + 1] = SLATE[1]; wallSmall[di + 2] = SLATE[2];
      continue;
    }
    if (y === 20) {
      wallSmall[di] = SLATE_HI[0]; wallSmall[di + 1] = SLATE_HI[1]; wallSmall[di + 2] = SLATE_HI[2];
      continue;
    }
    // 11px 立面：22–30 为砖面，31 为压暗的墙脚；26/30 是水平灰缝。
    let c = BRICK;
    if (y === 21) c = [96, 86, 73];
    else if (y === 31) c = DARK;
    else if (y === 26) c = MORTAR;
    else if (y === 30) c = [36, 30, 24];
    // 错缝：上行砖缝在 x=10/22，下行在 x=4/16/28。
    const seam = (y < 26 ? [10, 22] : [4, 16, 28]);
    if (seam.includes(x)) c = MORTAR;
    // 每 4 帧一档的裂纹/缺口，避免 16 格完全一样。
    if ((v % 4 === 1 && x === 20 && y >= 23 && y <= 25) || (v % 4 === 2 && x === 6 && y >= 27 && y <= 29)) c = DARK;
    wallSmall[di] = c[0]; wallSmall[di + 1] = c[1]; wallSmall[di + 2] = c[2];
  }
}
fs.writeFileSync(path.join(outDir, 'fort-wall.png'), png.encode(512, 32, wallSmall, 3));

// 墙脚阴影：RGBA，顶部 12px 不透明度 92→0。
const shadow = new Uint8Array(32 * 32 * 4);
for (let y = 0; y < 32; y += 1) for (let x = 0; x < 32; x += 1) {
  const i = (y * 32 + x) * 4;
  shadow[i] = 4; shadow[i + 1] = 2; shadow[i + 2] = 1;
  shadow[i + 3] = y < 12 ? Math.round(92 * (1 - y / 12)) : 0;
}
fs.writeFileSync(path.join(outDir, 'fort-shadow.png'), png.encode(32, 32, shadow, 4));

console.log(`fort-floor.png 256x256; fort-wall.png 512x32 (16x32); fort-shadow.png 32x32; floor ${floorBig.w}x${floorBig.h} -> 256; wall 16x32`);
