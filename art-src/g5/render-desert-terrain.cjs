/* G5-41 沙海地形套件渲染
 * 地面：1024→256 最近邻（8×8 变体板）；墙体：16 帧四邻接 512→32 后横排成 512×32；
 * 墙脚阴影：32×32 RGBA。墙体 2D 修面按砂岩砖色走，逻辑与 render-fort-terrain.cjs 一致。
 * 复现：INK_STUDIO=... node art-src/g5/render-desert-terrain.cjs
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
  const scene = require(path.join(__dirname, 'desert-terrain.cjs'))(studio);
  const world = scene.build(scene.seed, part);
  return lib.render(world, {
    w: size, h: size, px: 1, ortho: true, lensScale: opts.lens || 4.8,
    fov: 0.8, pitch: opts.pitch ?? 1.55, yaw: 0,
    target: opts.target ?? [0, 0, 0],
  });
}

const floorBig = render('floor', 1024, { lens: 2.4 });
const floorSmall = new Uint8Array(256 * 256 * 3);
for (let y = 0; y < 256; y += 1) for (let x = 0; x < 256; x += 1) {
  const sx = x * 4, sy = y * 4;
  const si = (sy * 1024 + sx) * 3, di = (y * 256 + x) * 3;
  floorSmall[di] = floorBig.rgb[si]; floorSmall[di + 1] = floorBig.rgb[si + 1]; floorSmall[di + 2] = floorBig.rgb[si + 2];
}
// 2D 沙面色差：周期 16 的值噪声（平铺无缝）+ 细颗粒 + 极淡横向风痕。
function rnd(i, j, s) {
  let n = (i * 73856093) ^ (j * 19349663) ^ (s * 83492791);
  n = (n ^ (n >>> 13)) >>> 0;
  return (n % 1000) / 1000;
}
function vnoise(x, y, period, s) {
  const px = 256 / period, py = 256 / period;
  const gx = x / px, gy = y / py;
  const i0 = Math.floor(gx) % period, j0 = Math.floor(gy) % period;
  const i1 = (i0 + 1) % period, j1 = (j0 + 1) % period;
  const tx = gx - Math.floor(gx), ty = gy - Math.floor(gy);
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  const a = rnd(i0, j0, s), b = rnd(i1, j0, s), c = rnd(i0, j1, s), d = rnd(i1, j1, s);
  return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
}
for (let y = 0; y < 256; y += 1) for (let x = 0; x < 256; x += 1) {
  const di = (y * 256 + x) * 3;
  const n1 = vnoise(x, y, 8, 1) - 0.5;      // 大块沙色深浅
  const n2 = vnoise(x, y, 32, 2) - 0.5;     // 细碎起伏
  const grain = (rnd(x, y, 3) - 0.5) * 0.5; // 单像素颗粒
  // 风纹：3 条横贯全幅的沙脊（周期整数，平铺无缝），相位被低频噪声推歪，避免机械正弦。
  const ph = vnoise(x, y, 4, 5) * 2.4;
  const wind = Math.sin((y / 256) * Math.PI * 2 * 16 + ph) * 0.55 + Math.sin((y / 256) * Math.PI * 2 * 32 + ph * 1.7) * 0.22;
  const k = 1 + n1 * 0.14 + n2 * 0.06 + grain * 0.04 + wind * 0.055;
  floorSmall[di] = Math.max(0, Math.min(255, Math.round(floorSmall[di] * k)));
  floorSmall[di + 1] = Math.max(0, Math.min(255, Math.round(floorSmall[di + 1] * (k * 0.995))));
  floorSmall[di + 2] = Math.max(0, Math.min(255, Math.round(floorSmall[di + 2] * (k * 0.97))));
}
fs.writeFileSync(path.join(outDir, 'desert-floor.png'), png.encode(256, 256, floorSmall, 3));

const wallSmall = new Uint8Array(512 * 32 * 3);
for (let v = 0; v < 16; v += 1) {
  const big = render(String(v), 512, { lens: 20.0, pitch: 1.10, target: [0, 0.50, 0] });
  for (let y = 0; y < 32; y += 1) for (let x = 0; x < 32; x += 1) {
    const sx = x * 16, sy = y * 16;
    const si = (sy * 512 + sx) * 3, di = (y * 512 + v * 32 + x) * 3;
    wallSmall[di] = big.rgb[si]; wallSmall[di + 1] = big.rgb[si + 1]; wallSmall[di + 2] = big.rgb[si + 2];
  }
}

// 2D 修面：沙岩块顶面 + 11px  sandstone 立面。
const TOP = [150, 120, 84];
const TOP_HI = [176, 143, 104];
const BRICK = [130, 101, 69];
const BRICK_HI = [158, 126, 90];
const MORTAR = [78, 58, 38];
const DARK = [48, 33, 20];
for (let v = 0; v < 16; v += 1) {
  const south = !!(v & 4);
  // 顶面压暗：3D 顶光太亮，和沙地几乎同色，墙就“浮”不起来。
  for (let y = 0; y < 20; y += 1) for (let x = 0; x < 32; x += 1) {
    const di = (y * 512 + v * 32 + x) * 3;
    wallSmall[di] = Math.round(wallSmall[di] * 0.60 + 6);
    wallSmall[di + 1] = Math.round(wallSmall[di + 1] * 0.54 + 4);
    wallSmall[di + 2] = Math.round(wallSmall[di + 2] * 0.46 + 2);
  }
  // 顶面立边：北侧留一道亮边（光源在上），南侧压暗，东西两侧弱化；接邻居的一侧不画。
  for (let x = 0; x < 32; x += 1) {
    if (!(v & 1)) for (let y = 0; y < 2; y += 1) {
      const di = (y * 512 + v * 32 + x) * 3;
      wallSmall[di] = Math.min(255, wallSmall[di] + 46); wallSmall[di + 1] = Math.min(255, wallSmall[di + 1] + 40); wallSmall[di + 2] = Math.min(255, wallSmall[di + 2] + 30);
    }
    if (!(v & 4)) for (let y = 17; y < 20; y += 1) {
      const di = (y * 512 + v * 32 + x) * 3;
      wallSmall[di] = Math.round(wallSmall[di] * 0.62); wallSmall[di + 1] = Math.round(wallSmall[di + 1] * 0.60); wallSmall[di + 2] = Math.round(wallSmall[di + 2] * 0.55);
    }
  }
  for (let y = 0; y < 32; y += 1) for (let x = 0; x < 32; x += 1) {
    const di = (y * 512 + v * 32 + x) * 3;
    const n = (v & 1) && y < 2;
    const e = (v & 2) && x >= 30;
    const w = (v & 8) && x <= 1;
    if (n || e || w) { wallSmall[di] = TOP[0]; wallSmall[di + 1] = TOP[1]; wallSmall[di + 2] = TOP[2]; }
  }
  for (let y = 20; y < 32; y += 1) for (let x = 0; x < 32; x += 1) {
    const di = (y * 512 + v * 32 + x) * 3;
    if (south) {
      wallSmall[di] = TOP[0]; wallSmall[di + 1] = TOP[1]; wallSmall[di + 2] = TOP[2];
      continue;
    }
    if (y === 20) {
      wallSmall[di] = TOP_HI[0]; wallSmall[di + 1] = TOP_HI[1]; wallSmall[di + 2] = TOP_HI[2];
      continue;
    }
    // 立面：21 是砂岩檐口，22–30 砖面，31 压暗墙脚；26/30 为水平灰缝。
    let c = BRICK;
    if (y === 21) c = BRICK_HI;
    else if (y === 31) c = DARK;
    else if (y === 26) c = MORTAR;
    else if (y === 30) c = [70, 50, 32];
    const seam = (y < 26 ? [10, 22] : [4, 16, 28]);
    if (seam.includes(x)) c = MORTAR;
    if ((v % 4 === 1 && x === 20 && y >= 23 && y <= 25) || (v % 4 === 2 && x === 6 && y >= 27 && y <= 29)) c = DARK;
    // 沙埋墙脚：偶发帧在底两行撒一点亮沙，和地面衔接。
    if (v % 5 === 0 && y >= 30 && (x + v) % 7 < 3) c = [176, 143, 100];
    wallSmall[di] = c[0]; wallSmall[di + 1] = c[1]; wallSmall[di + 2] = c[2];
  }
}
fs.writeFileSync(path.join(outDir, 'desert-wall.png'), png.encode(512, 32, wallSmall, 3));

const shadow = new Uint8Array(32 * 32 * 4);
for (let y = 0; y < 32; y += 1) for (let x = 0; x < 32; x += 1) {
  const i = (y * 32 + x) * 4;
  shadow[i] = 30; shadow[i + 1] = 18; shadow[i + 2] = 6;
  shadow[i + 3] = y < 12 ? Math.round(92 * (1 - y / 12)) : 0;
}
fs.writeFileSync(path.join(outDir, 'desert-shadow.png'), png.encode(32, 32, shadow, 4));

console.log(`desert-floor.png 256x256; desert-wall.png 512x32 (16x32); desert-shadow.png 32x32; floor ${floorBig.w}x${floorBig.h} -> 256`);
