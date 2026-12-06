/* G5-43 沉水神殿地形套件渲染
 * 地面：3D 湿石纯底 → 1024→256 → 亮度映射到湿青石色板 → 2D 错缝砖 / 积水 / 苔藓 / 水洼 / 水珠；
 * 墙体：16 帧 512→32 后横排 512×32，2D 修面做湿石顶面压暗 + 南侧 10px 叠石立面 + 水渍垂流；
 * 墙脚阴影：32×32 RGBA（冷色，配合水下环境）。
 * 复现：INK_STUDIO=... node art-src/g5/render-sunken-terrain.cjs
 */
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const studioPath = process.env.INK_STUDIO || '/home/user/Doubao/chats/38454996042111490/toolchains/ink-studio';
if (!fs.existsSync(studioPath)) throw new Error('Set INK_STUDIO to a checkout of siliconjungle/shapeshift-labs-ink-studio');
const lib = require(studioPath);
const png = require(path.join(studioPath, 'cli/png.js'));
const studio = lib.load();
const outDir = path.resolve(__dirname, '../../docs/revamp/g5-3d');
fs.mkdirSync(outDir, { recursive: true });

function render(part, size, opts = {}) {
  const scene = require(path.join(__dirname, 'sunken-terrain.cjs'))(studio);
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

/* 3D 底只提供起伏，不含目标色：按亮度把 3D 灰阶重映射到湿青石色板，
 * 这样不依赖 ink-studio 调色板的实际输出值，换调色板也不会让地面突然变一种颜色。 */
let lumSum = 0;
for (let i = 0; i < 256 * 256 * 3; i += 3) {
  lumSum += floorSmall[i] * 0.299 + floorSmall[i + 1] * 0.587 + floorSmall[i + 2] * 0.114;
}
const lumAvg = lumSum / (256 * 256);
const STONE = [68, 104, 120];
const stoneOf = (k) => [
  Math.max(0, Math.min(255, Math.round(STONE[0] * k))),
  Math.max(0, Math.min(255, Math.round(STONE[1] * k))),
  Math.max(0, Math.min(255, Math.round(STONE[2] * k))),
];
for (let i = 0; i < 256 * 256 * 3; i += 3) {
  const lum = floorSmall[i] * 0.299 + floorSmall[i + 1] * 0.587 + floorSmall[i + 2] * 0.114;
  const k = 0.86 + 0.30 * (lum / lumAvg - 1) * 2.2; // 起伏放大到能读出来，但不变成噪点
  const c = stoneOf(Math.max(0.72, Math.min(1.16, k)));
  floorSmall[i] = c[0]; floorSmall[i + 1] = c[1]; floorSmall[i + 2] = c[2];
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
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  const a = rnd(i0, j0, s), b = rnd(i1, j0, s), c = rnd(i0, j1, s), d = rnd(i1, j1, s);
  return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
}
const put = (x, y, c, mix = 1) => {
  for (const ox of [0, 256, -256]) for (const oy of [0, 256, -256]) {
    const px = (x + ox + 256) % 256, py = (y + oy + 256) % 256;
    const di = (py * 256 + px) * 3;
    floorSmall[di] = Math.round(floorSmall[di] * (1 - mix) + c[0] * mix);
    floorSmall[di + 1] = Math.round(floorSmall[di + 1] * (1 - mix) + c[1] * mix);
    floorSmall[di + 2] = Math.round(floorSmall[di + 2] * (1 - mix) + c[2] * mix);
  }
};
const mul = (x, y, k) => {
  for (const ox of [0, 256, -256]) for (const oy of [0, 256, -256]) {
    const px = (x + ox + 256) % 256, py = (y + oy + 256) % 256;
    const di = (py * 256 + px) * 3;
    floorSmall[di] = Math.max(0, Math.min(255, Math.round(floorSmall[di] * k)));
    floorSmall[di + 1] = Math.max(0, Math.min(255, Math.round(floorSmall[di + 1] * k)));
    floorSmall[di + 2] = Math.max(0, Math.min(255, Math.round(floorSmall[di + 2] * k)));
  }
};

// 低频色差：大块明暗（水下光斑），压掉纯色感。
for (let y = 0; y < 256; y += 1) for (let x = 0; x < 256; x += 1) {
  const di = (y * 256 + x) * 3;
  const n1 = vnoise(x, y, 4, 31) - 0.5;
  const n2 = vnoise(x, y, 16, 32) - 0.5;
  const n3 = vnoise(x, y, 64, 33) - 0.5;
  const k = 1 + n1 * 0.20 + n2 * 0.10 + n3 * 0.06;
  floorSmall[di] = Math.max(0, Math.min(255, Math.round(floorSmall[di] * k)));
  floorSmall[di + 1] = Math.max(0, Math.min(255, Math.round(floorSmall[di + 1] * k)));
  floorSmall[di + 2] = Math.max(0, Math.min(255, Math.round(floorSmall[di + 2] * (1 + (k - 1) * 0.8))));
}

/* 错缝石板：32×16 小砖（1 格 × 半格），每行错 16px。
 * 三个原则：
 *  1) 砖面只给 ±2% 石料差，格子感不靠换色；
 *  2) 缝只画在「没被水淹平」的区域（低频 mask），一排直缝会被水整段吃掉；
 *  3) 全部 2D，3D 只提供起伏。 */
const JOINT = [40, 58, 66];
const JOINT_DEEP = [30, 46, 54];
const BRICK_HI = [104, 140, 150];
const BRICK_LO = [40, 58, 66];
const SHALLOW = [30, 60, 84];
const SHALLOW_HI = [70, 138, 166];
const MOSS = [54, 90, 64];
const MOSS_HI = [88, 128, 86];
const MOSS_SH = [36, 62, 46];
const DROP = [136, 210, 226];

const ROW = 16, BW = 32;
for (let y = 0; y < 256; y += 1) {
  const row = Math.floor(y / ROW);
  const off = (row % 2) * 16;
  const yIn = y % ROW;
  for (let x = 0; x < 256; x += 1) {
    const bx = Math.floor((x + off) / BW);
    const xIn = (x + off) % BW;
    mul(x, y, 0.99 + rnd(bx, row, 41) * 0.02);
    // 淹水 mask：低频噪声，>0.46 的地方砖缝被水磨平（整片读作一块大石台）。
    const wet = vnoise(x, y, 5, 101) * 0.65 + vnoise(x, y, 11, 102) * 0.35;
    // 缝按 8px 段独立决定，绝不做「整行/整列」开关——整行开会在屏幕上拉出横条纹。
    const segH = Math.floor(x / 8), segV = Math.floor(y / 8);
    const hOpen = vnoise(segH * 8, row * ROW, 5, 101) * 0.65 + vnoise(segH * 8, row * ROW, 11, 102) * 0.35;
    const vOpen = vnoise(bx * BW, segV * 8, 5, 109) * 0.65 + vnoise(bx * BW, segV * 8, 11, 110) * 0.35;
    if (yIn === 0 && hOpen <= 0.44 && rnd(segH, row, 43) > 0.34) { put(x, y, JOINT_DEEP, 0.34); continue; }
    if (yIn === 1 && hOpen <= 0.46 && rnd(segH, row, 45) > 0.55) { put(x, y, JOINT, 0.20); }
    if (xIn === 0 && vOpen <= 0.42 && rnd(segV, bx + row * 3, 44) > 0.34) { put(x, y, JOINT_DEEP, 0.32); continue; }
    if (xIn === 1 && vOpen <= 0.44 && rnd(segV, bx + row * 3, 46) > 0.58) { put(x, y, JOINT, 0.16); }
    // 砖沿的极淡高光/暗部（磨损）。
    if (yIn === 2) put(x, y, BRICK_HI, 0.06);
    if (yIn === 15) put(x, y, BRICK_LO, 0.09);
    if (xIn === 2) put(x, y, BRICK_HI, 0.04);
  }
}

/* 湿痕层：大尺度低频深浅，把砖块边界糊掉，读作「整片地面被水浸过」。 */
for (let y = 0; y < 256; y += 1) for (let x = 0; x < 256; x += 1) {
  const di = (y * 256 + x) * 3;
  const w1 = vnoise(x, y, 3, 91) - 0.5;
  const w2 = vnoise(x, y, 7, 92) - 0.5;
  const k = 1 + w1 * 0.24 + w2 * 0.10;
  floorSmall[di] = Math.max(0, Math.min(255, Math.round(floorSmall[di] * (k - 0.05))));
  floorSmall[di + 1] = Math.max(0, Math.min(255, Math.round(floorSmall[di + 1] * k)));
  floorSmall[di + 2] = Math.max(0, Math.min(255, Math.round(floorSmall[di + 2] * (k + 0.03))));
}

/* 浅水：软过渡，不画闭合轮廓；中心深、外圈只是「湿一点」。 */
function shallow(cx, cy, rx, ry, seedN) {
  for (let y = -ry - 8; y <= ry + 8; y += 1) for (let x = -rx - 8; x <= rx + 8; x += 1) {
    const d = (x * x) / (rx * rx) + (y * y) / (ry * ry);
    const wob = (rnd(cx + x, cy + y, seedN) - 0.5) * 0.5;
    const v = d + wob;
    if (v < 0.72) {
      const deep = 1 - v / 0.72;
      put(cx + x, cy + y, SHALLOW, 0.16 + deep * deep * 0.40);
    }
    if (v < 0.20 && y >= -1 && y <= 0) put(cx + x, cy + y, SHALLOW_HI, 0.13);
  }
}
shallow(54, 86, 26, 11, 71);
shallow(150, 62, 18, 8, 75);
shallow(196, 150, 30, 12, 72);
shallow(96, 186, 20, 9, 76);
shallow(118, 232, 24, 10, 73);
shallow(230, 34, 18, 8, 74);
shallow(214, 226, 22, 9, 77);

/* 水下焦散：两组错相正弦叠加成缓慢流动的亮网，低对比（±7%）。
 * 这是「沉水」最关键的视觉信号——没有它，深色石地只会读作「山洞」。 */
for (let y = 0; y < 256; y += 1) for (let x = 0; x < 256; x += 1) {
  const a1 = Math.sin((x + y * 0.55) * 0.098) * Math.sin((y - x * 0.32) * 0.131);
  const a2 = Math.sin((x * 0.72 - y) * 0.071) * Math.sin((x * 0.28 + y * 0.9) * 0.163);
  const w = (a1 * 0.62 + a2 * 0.38);
  const k = 1 + w * 0.085;
  const di = (y * 256 + x) * 3;
  floorSmall[di] = Math.max(0, Math.min(255, Math.round(floorSmall[di] * k)));
  floorSmall[di + 1] = Math.max(0, Math.min(255, Math.round(floorSmall[di + 1] * (k + 0.015))));
  floorSmall[di + 2] = Math.max(0, Math.min(255, Math.round(floorSmall[di + 2] * (k + 0.03))));
}

/* 水面反光短弧：2–5px 的亮青横线，散在石面上，是「积水反光」的高频信号。 */
for (let gy = 0; gy < 16; gy += 1) {
  for (let gx = 0; gx < 16; gx += 1) {
    const h = (gx * 29 + gy * 43 + 9377) % 31;
    if (h % 4 !== 1) continue;
    const bx = gx * 16 + 2 + (h % 11);
    const by = gy * 16 + 3 + ((h * 3) % 10);
    const len = 2 + (h % 4);
    for (let i = 0; i < len; i += 1) put(bx + i, by, SHALLOW_HI, 0.14 + (i === 0 || i === len - 1 ? -0.04 : 0.06));
    put(bx, by + 1, SHALLOW, 0.12);
  }
}
/* 苔藓：沿砖缝的细碎点群。 */
for (let gy = 0; gy < 8; gy += 1) {
  for (let gx = 0; gx < 8; gx += 1) {
    const h = (gx * 19 + gy * 31 + 9377) % 23;
    if (h % 4 !== 2) continue;
    const bx = gx * 32 + 4 + (h % 16);
    const by = gy * 32 + 5 + ((h * 3) % 18);
    const n = 8 + (h % 6);
    for (let i = 0; i < n; i += 1) {
      const ox = bx + Math.floor(rnd(gx * 9 + i, gy * 5 + i, 95) * 11);
      const oy = by + Math.floor(rnd(gx * 3 + i, gy * 11 + i, 96) * 7);
      const c = i % 5 === 0 ? MOSS_HI : (i % 3 === 0 ? MOSS_SH : MOSS);
      put(ox, oy, c, 0.42 + rnd(i, gx + gy, 97) * 0.22);
    }
  }
}

/* 凝水：少量 1px 亮点。 */
for (let i = 0; i < 18; i += 1) {
  const x = Math.floor(rnd(i, 1, 81) * 256);
  const y = Math.floor(rnd(i, 2, 82) * 256);
  put(x, y, DROP, 0.28);
}

const floorPath = path.join(outDir, 'sunken-floor.png');
fs.writeFileSync(floorPath, png.encode(256, 256, floorSmall, 3));
// 索引色量化：地板色阶多，24-bit PNG 约 93KB；量化到 128 色后约 20KB，像素画视觉无差。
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
 * 顶面 → 暗苔青石台（色相往绿偏，和蓝灰地面拉开色差，边界才读得出来）；
 * 南侧 9px → 湿石立面，16px 一块、三层错缝，砖缝只 1px，不做成「栅栏」。 */
const WTOP = [40, 58, 50];
const WTOP_HI = [72, 100, 82];
const WTOP_DEEP = [26, 38, 34];
const WMOSS = [56, 84, 56];
const WMOSS_HI = [82, 116, 76];
const WFACE = [50, 72, 78];
const WFACE_HI = [74, 100, 108];
const WFACE_LO = [34, 50, 56];
const WFACE_SEAM = [24, 36, 40];
const WSTREAK = [36, 60, 68];
for (let v = 0; v < 16; v += 1) {
  const south = !!(v & 4);
  // 顶面：亮度映射到暗苔青。绿色通道保留最多，蓝色收到比地面低。
  for (let y = 0; y < 22; y += 1) for (let x = 0; x < 32; x += 1) {
    const di = (y * 512 + v * 32 + x) * 3;
    wallSmall[di] = Math.round(wallSmall[di] * 0.46 + 2);
    wallSmall[di + 1] = Math.round(wallSmall[di + 1] * 0.60 + 4);
    wallSmall[di + 2] = Math.round(wallSmall[di + 2] * 0.42 + 2);
  }
  // 顶面苔斑：一小片，位置随帧轮换，读作「石台顶长了苔」。
  const mx = 6 + (v * 7) % 18, my = 8 + (v * 5) % 9;
  for (let y = 0; y < 5; y += 1) for (let x = 0; x < 7; x += 1) {
    const d = ((x - 3.5) ** 2) / 12 + ((y - 2) ** 2) / 4;
    if (d > 1) continue;
    const di = ((my + y) * 512 + v * 32 + mx + x) * 3;
    const c = d < 0.4 ? WMOSS_HI : WMOSS;
    wallSmall[di] = c[0]; wallSmall[di + 1] = c[1]; wallSmall[di + 2] = c[2];
  }
  // 北侧湿面高光：顶面被水打湿后反光的一条亮边。
  if (!(v & 1)) for (let x = 0; x < 32; x += 1) for (let y = 0; y < 2; y += 1) {
    const di = (y * 512 + v * 32 + x) * 3;
    wallSmall[di] = Math.min(255, wallSmall[di] + 30); wallSmall[di + 1] = Math.min(255, wallSmall[di + 1] + 38); wallSmall[di + 2] = Math.min(255, wallSmall[di + 2] + 26);
  }
  // 南侧内沿压暗（墙自己的投影）。
  if (!south) for (let x = 0; x < 32; x += 1) for (let y = 20; y < 22; y += 1) {
    const di = (y * 512 + v * 32 + x) * 3;
    wallSmall[di] = Math.round(wallSmall[di] * 0.66); wallSmall[di + 1] = Math.round(wallSmall[di + 1] * 0.68); wallSmall[di + 2] = Math.round(wallSmall[di + 2] * 0.68);
  }
  // 接邻居的边铺平，拼起来没有格线。
  for (let y = 0; y < 32; y += 1) for (let x = 0; x < 32; x += 1) {
    const di = (y * 512 + v * 32 + x) * 3;
    const n = (v & 1) && y < 2;
    const e = (v & 2) && x >= 30;
    const w = (v & 8) && x <= 1;
    if (n || e || w) { wallSmall[di] = WTOP[0]; wallSmall[di + 1] = WTOP[1]; wallSmall[di + 2] = WTOP[2]; }
  }
  // 22–31 行：south 有邻居 → 顶面铺到底；否则檐口 + 8px 湿石立面。
  for (let y = 22; y < 32; y += 1) for (let x = 0; x < 32; x += 1) {
    const di = (y * 512 + v * 32 + x) * 3;
    if (south) { wallSmall[di] = WTOP[0]; wallSmall[di + 1] = WTOP[1]; wallSmall[di + 2] = WTOP[2]; continue; }
    if (y === 22) { wallSmall[di] = WTOP_HI[0]; wallSmall[di + 1] = WTOP_HI[1]; wallSmall[di + 2] = WTOP_HI[2]; continue; }
    if (y === 23) { wallSmall[di] = WTOP_DEEP[0]; wallSmall[di + 1] = WTOP_DEEP[1]; wallSmall[di + 2] = WTOP_DEEP[2]; continue; }
    if (y === 31) { wallSmall[di] = WFACE_SEAM[0]; wallSmall[di + 1] = WFACE_SEAM[1]; wallSmall[di + 2] = WFACE_SEAM[2]; continue; }
    // 立面：一整块 32px 湿石，只在 16px 处留一道竖缝；上沿一条反光、下沿压暗。
    // 不做多层横砖——8px 高度里叠两皮砖会读成栅栏。
    const local = x % 16;
    let c;
    if (local === 0) c = WFACE_SEAM;
    else if (y === 24) c = WFACE_HI;
    else if (y === 30) c = WFACE_LO;
    else c = WFACE;
    // 水渍垂流：从檐口往下走的 1–2px 竖条，落在少数列上。
    if ((x * 11 + v * 7) % 37 < 3 && y > 24 && y < 30) c = WSTREAK;
    // 石面湿光：缝两侧各 1px 稍亮，读作「水面反光贴着砖走」。
    if (local === 15 && y > 24 && y < 29 && (x * 5 + v) % 3 === 0) c = [64, 90, 98];
    wallSmall[di] = c[0]; wallSmall[di + 1] = c[1]; wallSmall[di + 2] = c[2];
  }
}
fs.writeFileSync(path.join(outDir, 'sunken-wall.png'), png.encode(512, 32, wallSmall, 3));

const shadow = new Uint8Array(32 * 32 * 4);
for (let y = 0; y < 32; y += 1) for (let x = 0; x < 32; x += 1) {
  const i = (y * 32 + x) * 4;
  shadow[i] = 2; shadow[i + 1] = 8; shadow[i + 2] = 12;
  shadow[i + 3] = y < 12 ? Math.round(96 * (1 - y / 12)) : 0;
}
fs.writeFileSync(path.join(outDir, 'sunken-shadow.png'), png.encode(32, 32, shadow, 4));

console.log(`sunken-floor.png 256x256; sunken-wall.png 512x32 (16x32); sunken-shadow.png 32x32; floor ${floorBig.w}x${floorBig.h} -> 256, lumAvg ${lumAvg.toFixed(1)}`);
