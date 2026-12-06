/* G5-44 熔岩地心地形套件渲染
 * 地面：3D 火山岩纯底 → 1024→256 → 亮度映射到暖黑岩 → 2D 岩板缝 / 熔岩裂缝 / 灰烬 / 余烬；
 * 墙体：16 帧 512→32 后横排 512×32，2D 修面做火山岩顶面压暗 + 南侧 9px 熔岩石砖立面 + 缝隙透光；
 * 墙脚阴影：32×32 RGBA（暖黑）。
 * 复现：INK_STUDIO=... node art-src/g5/render-lava-terrain.cjs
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
  const scene = require(path.join(__dirname, 'lava-terrain.cjs'))(studio);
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

/* 3D 底只提供起伏：按亮度重映射到暖黑火山岩色板，不依赖 ink-studio 的实际输出色。 */
let lumSum = 0;
for (let i = 0; i < 256 * 256 * 3; i += 3) {
  lumSum += floorSmall[i] * 0.299 + floorSmall[i + 1] * 0.587 + floorSmall[i + 2] * 0.114;
}
const lumAvg = lumSum / (256 * 256);
const ROCK = [64, 54, 48];
for (let i = 0; i < 256 * 256 * 3; i += 3) {
  const lum = floorSmall[i] * 0.299 + floorSmall[i + 1] * 0.587 + floorSmall[i + 2] * 0.114;
  const k = Math.max(0.70, Math.min(1.30, 0.90 + 0.34 * (lum / lumAvg - 1) * 2.4));
  floorSmall[i] = Math.max(0, Math.min(255, Math.round(ROCK[0] * k)));
  floorSmall[i + 1] = Math.max(0, Math.min(255, Math.round(ROCK[1] * k * 0.97)));
  floorSmall[i + 2] = Math.max(0, Math.min(255, Math.round(ROCK[2] * k * 0.94)));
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
const add = (x, y, c, k = 1) => {
  for (const ox of [0, 256, -256]) for (const oy of [0, 256, -256]) {
    const px = (x + ox + 256) % 256, py = (y + oy + 256) % 256;
    const di = (py * 256 + px) * 3;
    floorSmall[di] = Math.min(255, Math.round(floorSmall[di] + c[0] * k));
    floorSmall[di + 1] = Math.min(255, Math.round(floorSmall[di + 1] + c[1] * k));
    floorSmall[di + 2] = Math.min(255, Math.round(floorSmall[di + 2] + c[2] * k));
  }
};

// 低频色差：火山岩大块明暗。
for (let y = 0; y < 256; y += 1) for (let x = 0; x < 256; x += 1) {
  const di = (y * 256 + x) * 3;
  const n1 = vnoise(x, y, 4, 41) - 0.5;
  const n2 = vnoise(x, y, 16, 42) - 0.5;
  const n3 = vnoise(x, y, 64, 43) - 0.5;
  const k = 1 + n1 * 0.22 + n2 * 0.10 + n3 * 0.05;
  floorSmall[di] = Math.max(0, Math.min(255, Math.round(floorSmall[di] * k)));
  floorSmall[di + 1] = Math.max(0, Math.min(255, Math.round(floorSmall[di + 1] * k)));
  floorSmall[di + 2] = Math.max(0, Math.min(255, Math.round(floorSmall[di + 2] * k)));
}

/* 岩板缝：32×16 的错缝板，缝比湿石更深、更硬，隔一段被焦痕吃掉。
 * 熔岩地心是「碎成一块块」的岩壳，缝要能读出来，但不能像铺装地砖那样整齐。 */
const JOINT = [26, 21, 19];
const JOINT_DEEP = [14, 11, 10];
const ROW = 16, BW = 32;
for (let y = 0; y < 256; y += 1) {
  const row = Math.floor(y / ROW);
  const off = (row % 2) * 16;
  const yIn = y % ROW;
  for (let x = 0; x < 256; x += 1) {
    const bx = Math.floor((x + off) / BW);
    const xIn = (x + off) % BW;
    floorSmall[(y * 256 + x) * 3] = Math.round(floorSmall[(y * 256 + x) * 3] * (0.97 + rnd(bx, row, 51) * 0.06));
    const segH = Math.floor(x / 8), segV = Math.floor(y / 8);
    const burnt = vnoise(x, y, 6, 61) > 0.55;
    if (burnt) continue;
    if (yIn === 0 && rnd(segH, row, 53) > 0.55) { put(x, y, JOINT_DEEP, 0.50); continue; }
    if (yIn === 1 && rnd(segH, row, 55) > 0.62) put(x, y, JOINT, 0.34);
    if (xIn === 0 && rnd(segV, bx + row * 3, 54) > 0.52) { put(x, y, JOINT_DEEP, 0.42); continue; }
    if (xIn === 1 && rnd(segV, bx + row * 3, 56) > 0.66) put(x, y, JOINT, 0.28);
    if (yIn === 2) put(x, y, [92, 78, 66], 0.06);
  }
}

/* 熔岩裂缝：用「正弦叠加」画连续曲线，不用随机游走。
 * 随机游走每几步换方向会折返，2px 宽画出来是锯齿台阶；
 * 正弦叠加天然平滑，且频率取整数（k/256）保证平铺闭环。
 * 4 条主缝：2 横 2 竖，各自用 2 个不同频率的正弦偏移。 */
const CORE = [255, 236, 170];
const HOT = [255, 158, 52];
const MID = [206, 78, 26];
const DIM = [122, 44, 18];
const WARM = [70, 26, 12];

function crackPath(dir, base, a1, f1, p1, a2, f2, p2) {
  const pts = [];
  for (let t = 0; t < 256; t += 1) {
    const off = a1 * Math.sin((2 * Math.PI * f1 * t) / 256 + p1)
      + a2 * Math.sin((2 * Math.PI * f2 * t) / 256 + p2);
    const u = (base + off + 512) % 256;
    pts.push(dir === 'h' ? [t, Math.round(u)] : [Math.round(u), t]);
  }
  return pts;
}
const cracks = [
  crackPath('h', 60, 14, 3, 0.4, 7, 7, 1.9),
  crackPath('h', 186, 17, 2, 2.2, 8, 5, 0.7),
  crackPath('v', 104, 13, 3, 1.1, 5, 8, 2.6),
];

/* 断口：整条裂缝贯通全屏会读成「等高线 / 电路」，真实地裂是断断续续的。
 * 按 24px 一段用哈希决定「这段露岩浆吗」，约 22% 的段封死（只剩暗红缝痕）。
 * 段长固定、段内连续，所以不会出现逐像素跳变的斑点感。 */
const SEG = 24;
const segOpen = (pts, ci, i) => rnd(Math.floor(i / SEG), ci * 131 + 7, 92) > 0.22;

// 先铺外圈暖晕（宽而淡），再压裂缝本体，最后点核心——顺序决定渐晕是否自然。
cracks.forEach((pts, ci) => {
  for (let i = 0; i < pts.length; i += 1) {
    if (!segOpen(pts, ci, i)) continue;
    const [x, y] = pts[i];
    for (let oy = -3; oy <= 3; oy += 1) for (let ox = -3; ox <= 3; ox += 1) {
      const d = Math.sqrt(ox * ox + oy * oy);
      if (d > 3) continue;
      add(x + ox, y + oy, WARM, 0.055 - d * 0.012);
    }
  }
});
cracks.forEach((pts, ci) => {
  for (let i = 0; i < pts.length; i += 1) {
    const [x, y] = pts[i];
    // 断口就是一整段不画：留半透明暗点会读成虚线
    if (!segOpen(pts, ci, i)) continue;
    for (const [ox, oy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) put(x + ox, y + oy, DIM, 0.24);
    put(x, y + 1, DIM, 0.32);
  }
});
cracks.forEach((pts, ci) => {
  for (let i = 0; i < pts.length; i += 1) {
    if (!segOpen(pts, ci, i)) continue;
    const [x, y] = pts[i];
    put(x, y, DIM, 0.72);
  }
});
cracks.forEach((pts, ci) => {
  for (let i = 0; i < pts.length; i += 1) {
    if (!segOpen(pts, ci, i)) continue;
    const [x, y] = pts[i];
    // 核心只在部分段出现：整条都亮会读成「发光管子」。
    if ((i * 7 + 3) % 11 < 3) put(x, y, MID, 0.66);
    if ((i * 5 + 1) % 19 < 1) put(x, y, HOT, 0.7);
  }
});

/* 灰烬与焦痕：暗色不规则斑，压在裂缝之外，给地面一点「烧过」的层次。 */
const ASH = [30, 25, 22];
const ASH_HI = [44, 37, 32];
for (let gy = 0; gy < 8; gy += 1) {
  for (let gx = 0; gx < 8; gx += 1) {
    const h = (gx * 19 + gy * 31 + 3117) % 23;
    if (h % 5 !== 2) continue;
    const bx = gx * 32 + 5 + (h % 14);
    const by = gy * 32 + 6 + ((h * 3) % 16);
    const n = 7 + (h % 5);
    for (let i = 0; i < n; i += 1) {
      const ox = bx + Math.floor(rnd(gx * 9 + i, gy * 5 + i, 85) * 12);
      const oy = by + Math.floor(rnd(gx * 3 + i, gy * 11 + i, 86) * 8);
      put(ox, oy, i % 4 === 0 ? ASH_HI : ASH, 0.42 + rnd(i, gx + gy, 87) * 0.18);
    }
  }
}

/* 余烬：少量 1px 亮橙点，散在裂缝附近。 */
for (let i = 0; i < 40; i += 1) {
  const x = Math.floor(rnd(i, 1, 91) * 256);
  const y = Math.floor(rnd(i, 2, 92) * 256);
  add(x, y, [255, 140, 40], 0.28);
}

const floorPath = path.join(outDir, 'lava-floor.png');
fs.writeFileSync(floorPath, png.encode(256, 256, floorSmall, 3));
// 量化：熔岩裂缝颜色窄但渐变宽，128 色足够，文件从 ~90KB 降到 ~20KB。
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
 * 顶面 → 深火山岩（比地面再暗两档，否则和地面糊在一起）；
 * 南侧 9px → 熔岩石砖立面，砖缝里透出 1–2 处橙光（「墙里还有岩浆」）。 */
/* 墙顶要跟地面对不齐：地面是「还热着的暖棕」（ROCK 64,54,48 + 橙缝），
 * 墙顶改成「冷却下来的冷紫黑」，明度压到地面 0.42，色相往紫偏 6~8。
 * 只压明度不换色相的话，在新地面上墙和地会糊成一片（G5-44 第一版就是这个毛病）。 */
const WTOP = [26, 21, 29];
const WTOP_HI = [48, 40, 54];
const WTOP_DEEP = [14, 11, 17];
const WFACE = [34, 28, 33];
const WFACE_HI = [60, 48, 52];
const WFACE_LO = [20, 15, 19];
const WFACE_SEAM = [12, 9, 8];
const WGLOW = [176, 74, 24];
const WGLOW_HI = [255, 168, 60];
for (let v = 0; v < 16; v += 1) {
  const south = !!(v & 4);
  for (let y = 0; y < 22; y += 1) for (let x = 0; x < 32; x += 1) {
    const di = (y * 512 + v * 32 + x) * 3;
    wallSmall[di] = Math.round(wallSmall[di] * 0.44 + 1);
    wallSmall[di + 1] = Math.round(wallSmall[di + 1] * 0.42 + 1);
    wallSmall[di + 2] = Math.round(wallSmall[di + 2] * 0.40 + 1);
  }
  // 顶面孔：一小块焦黑。
  const ax = 5 + (v * 9) % 20, ay = 7 + (v * 5) % 10;
  for (let y = 0; y < 4; y += 1) for (let x = 0; x < 6; x += 1) {
    if (((x - 2.5) ** 2) / 6 + ((y - 1.5) ** 2) / 2.2 > 1) continue;
    const di = ((ay + y) * 512 + v * 32 + ax + x) * 3;
    wallSmall[di] = WTOP_DEEP[0]; wallSmall[di + 1] = WTOP_DEEP[1]; wallSmall[di + 2] = WTOP_DEEP[2];
  }
  // 北侧焦亮边（熔岩的光从低处打上来，顶面朝北的边缘偏暖）。
  if (!(v & 1)) for (let x = 0; x < 32; x += 1) for (let y = 0; y < 2; y += 1) {
    const di = (y * 512 + v * 32 + x) * 3;
    wallSmall[di] = Math.min(255, wallSmall[di] + 20); wallSmall[di + 1] = Math.min(255, wallSmall[di + 1] + 12); wallSmall[di + 2] = Math.min(255, wallSmall[di + 2] + 6);
  }
  if (!south) for (let x = 0; x < 32; x += 1) for (let y = 20; y < 22; y += 1) {
    const di = (y * 512 + v * 32 + x) * 3;
    wallSmall[di] = Math.round(wallSmall[di] * 0.6); wallSmall[di + 1] = Math.round(wallSmall[di + 1] * 0.6); wallSmall[di + 2] = Math.round(wallSmall[di + 2] * 0.6);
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
    // 立面：16px 一块火山岩石砖；缝 1px；少数缝里透橙光。
    const local = x % 16;
    let c;
    if (local === 0) c = (x * 7 + v * 3) % 17 < 5 ? WGLOW : WFACE_SEAM;
    else if (y === 24) c = WFACE_HI;
    else if (y === 30) c = WFACE_LO;
    else c = WFACE;
    // 缝里的高光：只给 2–3 帧，读作「岩浆从砖缝渗出来」。
    if (local === 0 && (x * 7 + v * 3) % 17 < 3) c = WGLOW_HI;
    wallSmall[di] = c[0]; wallSmall[di + 1] = c[1]; wallSmall[di + 2] = c[2];
  }
}
fs.writeFileSync(path.join(outDir, 'lava-wall.png'), png.encode(512, 32, wallSmall, 3));

const shadow = new Uint8Array(32 * 32 * 4);
for (let y = 0; y < 32; y += 1) for (let x = 0; x < 32; x += 1) {
  const i = (y * 32 + x) * 4;
  shadow[i] = 12; shadow[i + 1] = 6; shadow[i + 2] = 4;
  shadow[i + 3] = y < 12 ? Math.round(96 * (1 - y / 12)) : 0;
}
fs.writeFileSync(path.join(outDir, 'lava-shadow.png'), png.encode(32, 32, shadow, 4));

console.log(`lava-floor.png 256x256; lava-wall.png 512x32 (16x32); lava-shadow.png 32x32; floor ${floorBig.w}x${floorBig.h} -> 256, lumAvg ${lumAvg.toFixed(1)}`);
