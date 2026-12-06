/* G5-45 星火之巅地形套件渲染
 * 地面：3D 靛青石纯底 → 1024→256 → 亮度映射到蓝灰石 → 2D 大石板缝 / 缝里冷光 / 星尘；
 * 墙体：16 帧 512→32 后横排 512×32，2D 修面做星辉石顶面压暗 + 南侧 9px 立面 + 缝里透星光；
 * 墙脚阴影：32×32 RGBA（冷黑）。
 * 复现：INK_STUDIO=... node art-src/g5/render-sky-terrain.cjs
 */
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const studioPath = process.env.INK_STUDIO || '/home/user/Doubao/chats/38454996042111490/toolchains/ink-studio';
if (!fs.existsSync(studioPath)) throw new Error('Set INK_STUDIO to a checkout of siliconjungle/shapeshift-labs-ink-studio');
const lib = require(studioPath);
const png = require(path.join(studioPath, 'cli/png.js'));
const studio = lib.load();
const outDir = path.resolve(__dirname, '../../docs/revamp/g5-3d');
fs.mkdirSync(outDir, { recursive: true });

function render(part, size, opts = {}) {
  const scene = require(path.join(__dirname, 'sky-terrain.cjs'))(studio);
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

/* 3D 底只提供起伏：按亮度重映射到靛青石色板，不依赖 ink-studio 的实际输出色。 */
let lumSum = 0;
for (let i = 0; i < 256 * 256 * 3; i += 3) {
  lumSum += floorSmall[i] * 0.299 + floorSmall[i + 1] * 0.587 + floorSmall[i + 2] * 0.114;
}
const lumAvg = lumSum / (256 * 256);
const ROCK = [46, 42, 72];
for (let i = 0; i < 256 * 256 * 3; i += 3) {
  const lum = floorSmall[i] * 0.299 + floorSmall[i + 1] * 0.587 + floorSmall[i + 2] * 0.114;
  const k = Math.max(0.74, Math.min(1.26, 0.92 + 0.30 * (lum / lumAvg - 1) * 2.4));
  floorSmall[i] = Math.max(0, Math.min(255, Math.round(ROCK[0] * k)));
  floorSmall[i + 1] = Math.max(0, Math.min(255, Math.round(ROCK[1] * k * 0.99)));
  floorSmall[i + 2] = Math.max(0, Math.min(255, Math.round(ROCK[2] * k * 1.02)));
}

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
  const ux = tx * tx * (3 - 2 * tx), uy = ty * ty * (3 - 2 * ty);
  const a = rnd(i0, j0, s), b = rnd(i1, j0, s), c = rnd(i0, j1, s), d = rnd(i1, j1, s);
  return (a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy;
}
function blend(dst, i, c, a) {
  dst[i] = Math.round(dst[i] * (1 - a) + c[0] * a);
  dst[i + 1] = Math.round(dst[i + 1] * (1 - a) + c[1] * a);
  dst[i + 2] = Math.round(dst[i + 2] * (1 - a) + c[2] * a);
}
function add(i, c, a) {
  floorSmall[i] = Math.min(255, Math.round(floorSmall[i] + c[0] * a));
  floorSmall[i + 1] = Math.min(255, Math.round(floorSmall[i + 1] + c[1] * a));
  floorSmall[i + 2] = Math.min(255, Math.round(floorSmall[i + 2] + c[2] * a));
}
const put = (x, y, c, a) => {
  const px = ((x % 256) + 256) % 256, py = ((y % 256) + 256) % 256;
  blend(floorSmall, (py * 256 + px) * 3, c, a);
};

/* 大石板：64×48 错缝。
 * 熔岩用 32×16 的小岩板，星火之巅要「神殿台面」的尺度，直接放大到 64×48；
 * 每行横向错半个板宽（32），避免四块对齐成交叉十字。 */
const SLAB_W = 64, SLAB_H = 48;
const SEAM = [14, 12, 26];
const SEAM_DEEP = [8, 7, 16];
const SLAB_TINT = [[2, 2, 4], [-2, -2, -3], [3, 3, 5], [-1, -1, 1]];
for (let row = 0; row * SLAB_H < 256 + SLAB_H; row += 1) {
  const off = (row % 2) * 32;
  for (let col = 0; col * SLAB_W < 256 + SLAB_W; col += 1) {
    const bx = col * SLAB_W - off, by = row * SLAB_H;
    const h = (row * 31 + col * 17 + 7703) % 97;
    // 板面轻微色差：不做整块提亮，只在 ±5 内浮动
    const d = SLAB_TINT[h % 4];
    for (let y = 0; y < SLAB_H - 1; y += 1) for (let x = 0; x < SLAB_W - 1; x += 1) {
      const px = ((bx + x) % 256 + 256) % 256, py = ((by + y) % 256 + 256) % 256;
      const i = (py * 256 + px) * 3;
      floorSmall[i] = Math.max(0, Math.min(255, floorSmall[i] + d[0]));
      floorSmall[i + 1] = Math.max(0, Math.min(255, floorSmall[i + 1] + d[1]));
      floorSmall[i + 2] = Math.max(0, Math.min(255, floorSmall[i + 2] + d[2]));
    }
    // 板缝：只画上边与左边（右边/下边由邻板补），1px
    for (let x = 0; x < SLAB_W; x += 1) put(bx + x, by, SEAM, 0.55);
    for (let y = 0; y < SLAB_H; y += 1) put(bx, by + y, SEAM, 0.55);
    // 倒角高光：缝下一行/缝右一列各提亮一点点，石板才有厚度，否则是一张平铺的网格纸
    for (let x = 1; x < SLAB_W; x += 1) put(bx + x, by + 1, [96, 100, 148], 0.16);
    for (let y = 1; y < SLAB_H; y += 1) put(bx + 1, by + y, [88, 92, 138], 0.12);
    // 缝里极少的冷光段：只有 18% 的板、且只在一条边上，避免读成发光网格
    if (h % 6 === 0) {
      const gl = h % 5 === 0 ? [138, 180, 255] : [104, 140, 214];
      const gx0 = bx + 8 + (h % 18), gw = 10 + (h % 12);
      for (let x = 0; x < gw; x += 1) put(gx0 + x, by, gl, 0.34);
    }
    // 板角缺口：让石板边不是完美直角
    if (h % 7 === 0) {
      const cx0 = bx + (h % 2 ? 0 : SLAB_W - 6), cy0 = by + (h % 3 ? 0 : SLAB_H - 5);
      for (let y = 0; y < 5; y += 1) for (let x = 0; x < 6; x += 1) {
        if (x + y < 4) put(cx0 + x, cy0 + y, SEAM_DEEP, 0.7);
      }
    }
  }
}

/* 星尘：比熔岩的余烬更稀、更冷，只有 26 个点；其中 5 个暖金，避免整片偏蓝。 */
for (let i = 0; i < 26; i += 1) {
  const x = Math.floor(rnd(i, 3, 93) * 256);
  const y = Math.floor(rnd(i, 4, 94) * 256);
  const warm = i % 5 === 0;
  add((y * 256 + x) * 3, warm ? [255, 230, 168] : [150, 190, 255], 0.22 + rnd(i, 5, 95) * 0.16);
}

/* 云影：两层极淡的值噪声压暗，给地面一点「浮在云上」的方向感，不做可见条纹。 */
for (let y = 0; y < 256; y += 1) for (let x = 0; x < 256; x += 1) {
  const n = vnoise(x, y, 4, 71) * 0.6 + vnoise(x, y, 9, 72) * 0.4;
  if (n < 0.52) continue;
  const i = (y * 256 + x) * 3;
  const k = 1 - (n - 0.52) * 0.22;
  floorSmall[i] = Math.round(floorSmall[i] * k);
  floorSmall[i + 1] = Math.round(floorSmall[i + 1] * k);
  floorSmall[i + 2] = Math.round(floorSmall[i + 2] * k * 1.02);
}

const floorPath = path.join(outDir, 'sky-floor.png');
fs.writeFileSync(floorPath, png.encode(256, 256, floorSmall, 3));
// 量化：靛青石 + 冷光 + 少量暖金，128 色足够。
execFileSync(process.execPath, [path.join(__dirname, 'quantize-png.cjs'), floorPath, '128'], { stdio: 'inherit' });

const wallSmall = new Uint8Array(512 * 32 * 3);
for (let v = 0; v < 16; v += 1) {
  const big = render(String(v), 512, { lens: 20.0, pitch: 1.10, target: [0, 0.50, 0] });
  for (let y = 0; y < 32; y += 1) for (let x = 0; x < 32; x += 1) {
    const sx = x * 16, sy = y * 16;
    const si = (sy * 512 + sx) * 3, di = (y * 512 + v * 32 + x) * 3;
    wallSmall[di] = big.rgb[si]; wallSmall[di + 1] = big.rgb[si + 1]; wallSmall[di + 2] = big.rgb[si + 2];
  }
}

/* 2D 修面：
 * 顶面 → 明显更深的靛黑（目标 ≈ [26,24,44]，压到地面 [44,40,74] 的 0.60）；
 *   只按亮度乘系数不够——地面和墙都来自同一块 3D 石面，乘完还是一片色。
 *   改成「先乘 0.22、再向 WTOP 混 0.78」，把色相钉死在靛黑上。
 * 南侧 9px → 星辉石砖立面，做「亮檐口 → 暗线 → 亮立面 → 暗底」四段倒角，
 *   砖缝里透 1–2 处冷光（「石缝里嵌着星光」）。 */
const WTOP = [26, 24, 44];
const WTOP_HI = [50, 48, 78];
const WTOP_DEEP = [15, 14, 26];
const WFACE = [42, 40, 68];
const WFACE_HI = [58, 56, 90];
const WFACE_LO = [24, 22, 38];
const WFACE_SEAM = [10, 9, 18];
const WGLOW = [86, 116, 190];
const WGLOW_HI = [150, 190, 255];
for (let v = 0; v < 16; v += 1) {
  const south = !!(v & 4);
  for (let y = 0; y < 22; y += 1) for (let x = 0; x < 32; x += 1) {
    const di = (y * 512 + v * 32 + x) * 3;
    // 保留 3D 起伏（±4 的抖动），但整体钉到 WTOP 的靛黑上
    const n = (wallSmall[di] + wallSmall[di + 1] + wallSmall[di + 2]) / 3;
    const jit = Math.max(-4, Math.min(4, Math.round((n - 82) * 0.12)));
    wallSmall[di] = Math.max(0, Math.min(255, WTOP[0] + jit));
    wallSmall[di + 1] = Math.max(0, Math.min(255, WTOP[1] + jit));
    wallSmall[di + 2] = Math.max(0, Math.min(255, WTOP[2] + jit + 1));
  }
  // 顶面星纹：一小簇 3×3 的冷光点，只在 1/4 的帧里出现。
  if (v % 4 === 0) {
    const ax = 5 + (v * 7) % 22, ay = 6 + (v * 5) % 10;
    for (let y = 0; y < 3; y += 1) for (let x = 0; x < 3; x += 1) {
      if ((x + y) % 2) continue;
      const di = ((ay + y) * 512 + v * 32 + ax + x) * 3;
      const a = 0.5;
      wallSmall[di] = Math.round(wallSmall[di] * (1 - a) + WGLOW_HI[0] * a);
      wallSmall[di + 1] = Math.round(wallSmall[di + 1] * (1 - a) + WGLOW_HI[1] * a);
      wallSmall[di + 2] = Math.round(wallSmall[di + 2] * (1 - a) + WGLOW_HI[2] * a);
    }
  }
  // 北侧星光边（从下方反射上来的星火）：比熔岩更冷、更淡。
  if (!(v & 1)) for (let x = 0; x < 32; x += 1) for (let y = 0; y < 2; y += 1) {
    const di = (y * 512 + v * 32 + x) * 3;
    wallSmall[di] = Math.min(255, wallSmall[di] + 16);
    wallSmall[di + 1] = Math.min(255, wallSmall[di + 1] + 18);
    wallSmall[di + 2] = Math.min(255, wallSmall[di + 2] + 30);
  }
  // 南檐压暗（没有邻居时这一侧要收边）
  if (!south) for (let x = 0; x < 32; x += 1) for (let y = 20; y < 22; y += 1) {
    const di = (y * 512 + v * 32 + x) * 3;
    wallSmall[di] = Math.round(wallSmall[di] * 0.62);
    wallSmall[di + 1] = Math.round(wallSmall[di + 1] * 0.62);
    wallSmall[di + 2] = Math.round(wallSmall[di + 2] * 0.66);
  }
  // 接邻居的边铺平。
  for (let y = 0; y < 32; y += 1) for (let x = 0; x < 32; x += 1) {
    const di = (y * 512 + v * 32 + x) * 3;
    const n = (v & 1) && y < 2;
    const e = (v & 2) && x >= 30;
    const w = (v & 8) && x <= 1;
    if (n || e || w) { wallSmall[di] = WTOP[0]; wallSmall[di + 1] = WTOP[1]; wallSmall[di + 2] = WTOP[2]; }
  }
  // 22–31 行：south 有邻居 → 顶面铺到底；否则檐口 + 8px 立面。
  for (let y = 22; y < 32; y += 1) for (let x = 0; x < 32; x += 1) {
    const di = (y * 512 + v * 32 + x) * 3;
    if (south) { wallSmall[di] = WTOP[0]; wallSmall[di + 1] = WTOP[1]; wallSmall[di + 2] = WTOP[2]; continue; }
    if (y === 22) { wallSmall[di] = WTOP_HI[0]; wallSmall[di + 1] = WTOP_HI[1]; wallSmall[di + 2] = WTOP_HI[2]; continue; }
    if (y === 23) { wallSmall[di] = WTOP_DEEP[0]; wallSmall[di + 1] = WTOP_DEEP[1]; wallSmall[di + 2] = WTOP_DEEP[2]; continue; }
    if (y === 31) { wallSmall[di] = WFACE_SEAM[0]; wallSmall[di + 1] = WFACE_SEAM[1]; wallSmall[di + 2] = WFACE_SEAM[2]; continue; }
    // 立面：16px 一块星辉石砖；缝 1px；少数缝里透冷光。
    const local = x % 16;
    let c;
    if (local === 0) c = (x * 7 + v * 3) % 19 < 4 ? WGLOW : WFACE_SEAM;
    else if (y === 24) c = WFACE_HI;
    else if (y === 30) c = WFACE_LO;
    else c = WFACE;
    if (local === 0 && (x * 7 + v * 3) % 19 < 2) c = WGLOW_HI;
    wallSmall[di] = c[0]; wallSmall[di + 1] = c[1]; wallSmall[di + 2] = c[2];
    // 立面竖向明暗：每块砖下半略暗，读作有厚度
    if (local !== 0 && y >= 26 && y <= 29) {
      wallSmall[di] = Math.round(wallSmall[di] * 0.88);
      wallSmall[di + 1] = Math.round(wallSmall[di + 1] * 0.88);
      wallSmall[di + 2] = Math.round(wallSmall[di + 2] * 0.92);
    }
  }
}
fs.writeFileSync(path.join(outDir, 'sky-wall.png'), png.encode(512, 32, wallSmall, 3));

const shadow = new Uint8Array(32 * 32 * 4);
for (let y = 0; y < 32; y += 1) for (let x = 0; x < 32; x += 1) {
  const i = (y * 32 + x) * 4;
  shadow[i] = 6; shadow[i + 1] = 6; shadow[i + 2] = 16;
  shadow[i + 3] = y < 12 ? Math.round(96 * (1 - y / 12)) : 0;
}
fs.writeFileSync(path.join(outDir, 'sky-shadow.png'), png.encode(32, 32, shadow, 4));

console.log(`sky-floor.png 256x256; sky-wall.png 512x32 (16x32); sky-shadow.png 32x32; floor ${floorBig.w}x${floorBig.h} -> 256, lumAvg ${lumAvg.toFixed(1)}`);
