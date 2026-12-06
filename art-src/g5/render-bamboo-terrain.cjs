/* G5-42 竹林地形套件渲染
 * 地面：1024→256 最近邻（8×8 变体板），再叠 2D 低频色差 / 草粒噪声；
 * 墙体：16 帧四邻接 512→32 后横排成 512×32，2D 修面做夯土檐口 + 11px 竹竿立面；
 * 墙脚阴影：32×32 RGBA。
 * 复现：INK_STUDIO=... node art-src/g5/render-bamboo-terrain.cjs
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
  const scene = require(path.join(__dirname, 'bamboo-terrain.cjs'))(studio);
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

// 2D 草面色差：周期 8/24/64 的三层值噪声（平铺无缝）+ 单像素草粒。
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
// 2D 全量细节：先在纯底上铺色差，再画草叶 / 土斑 / 石子 / 落叶。
const put = (x, y, c, mix = 1) => {
  for (const ox of [0, 256, -256]) for (const oy of [0, 256, -256]) {
    const px = (x + ox + 256) % 256, py = (y + oy + 256) % 256;
    const di = (py * 256 + px) * 3;
    floorSmall[di] = Math.round(floorSmall[di] * (1 - mix) + c[0] * mix);
    floorSmall[di + 1] = Math.round(floorSmall[di + 1] * (1 - mix) + c[1] * mix);
    floorSmall[di + 2] = Math.round(floorSmall[di + 2] * (1 - mix) + c[2] * mix);
  }
};
// 基底色差：大块明暗 + 中等斑块，压掉纯色感。
for (let y = 0; y < 256; y += 1) for (let x = 0; x < 256; x += 1) {
  const di = (y * 256 + x) * 3;
  const n1 = vnoise(x, y, 4, 11) - 0.5;
  const n2 = vnoise(x, y, 16, 12) - 0.5;
  const n3 = vnoise(x, y, 64, 13) - 0.5;
  const k = 1 + n1 * 0.22 + n2 * 0.12 + n3 * 0.05;
  floorSmall[di] = Math.max(0, Math.min(255, Math.round(floorSmall[di] * k)));
  floorSmall[di + 1] = Math.max(0, Math.min(255, Math.round(floorSmall[di + 1] * k)));
  floorSmall[di + 2] = Math.max(0, Math.min(255, Math.round(floorSmall[di + 2] * (1 + (k - 1) * 0.85))));
}

// 3D 纯底偏亮（实测约 160,203,84）：先整体压到中草绿，再让草叶笔触把它提亮，
// 这样“底色暗、草尖亮”，才有绒面感而不是荧光墙纸。
const BASE_MUL = 0.68;
for (let i = 0; i < 256 * 256 * 3; i += 3) {
  floorSmall[i] = Math.round(floorSmall[i] * BASE_MUL);
  floorSmall[i + 1] = Math.round(floorSmall[i + 1] * BASE_MUL);
  floorSmall[i + 2] = Math.round(floorSmall[i + 2] * (BASE_MUL * 0.92));
}

const BLADE_HI = [176, 214, 104];
const BLADE = [132, 176, 66];
const BLADE_SH = [92, 128, 44];
const BLADE_DEEP = [66, 94, 30];
const GSOIL = [104, 92, 62];
const GSOIL_HI = [126, 112, 78];
const GSOIL_DARK = [72, 62, 40];
const PEBBLE = [150, 150, 132];
const PEBBLE_SH = [104, 104, 88];
const GLEAF = [196, 206, 108];
const GLEAF_SH = [150, 160, 70];

// 草簇：每 32px 格 0–2 簇，每簇 3–4 根 3–5px 短叶，叶尖高光。
for (let gy = 0; gy < 8; gy += 1) {
  for (let gx = 0; gx < 8; gx += 1) {
    const h = (gx * 31 + gy * 41 + 5147 * 17) % 17;
    if (rnd(gx, gy, 7) > 0.58) continue;
    const n = 2 + (h % 3);
    for (let k = 0; k < n; k += 1) {
      const bx = gx * 32 + 4 + Math.floor(rnd(gx * 3 + k, gy * 5 + k, 21) * 24);
      const by = gy * 32 + 9 + Math.floor(rnd(gx * 7 + k, gy * 3 + k, 22) * 19);
      const leafN = 2 + ((h + k) % 2);
      for (let i = 0; i < leafN; i += 1) {
        const ox = bx + i * 2 - leafN;
        const len = 2 + ((h + i) % 3);
        for (let s = 0; s < len; s += 1) {
          const c = s === len - 1 ? BLADE_HI : (i % 3 === 0 ? BLADE_DEEP : (i % 3 === 1 ? BLADE : BLADE_SH));
          put(ox + (s > 1 ? 1 : 0), by - s, c, 0.92);
        }
      }
    }
  }
}

// 土斑：不规则小块（两三行错位像素拼成），每 2 格最多 1 处。
for (let gy = 0; gy < 8; gy += 1) {
  for (let gx = 0; gx < 8; gx += 1) {
    const h = (gx * 17 + gy * 29 + 5147) % 23;
    if (h % 8 !== 1) continue;
    const bx = gx * 32 + 8 + (h % 10);
    const by = gy * 32 + 10 + ((h * 3) % 12);
    const w = 4 + (h % 3), hgt = 3 + (h % 2);
    for (let y = 0; y < hgt; y += 1) {
      const inset = y === 0 || y === hgt - 1 ? 1 : 0;
      for (let x = inset; x < w - inset; x += 1) {
        const c = y === 0 ? GSOIL_HI : (y === hgt - 1 ? GSOIL_DARK : GSOIL);
        put(bx + x, by + y, c, 0.9);
      }
    }
  }
}

// 石子：小十字 + 暗底。
for (let gy = 0; gy < 8; gy += 1) {
  for (let gx = 0; gx < 8; gx += 1) {
    const h = (gx * 13 + gy * 19 + 5147) % 29;
    if (h % 9 !== 2) continue;
    const bx = gx * 32 + 7 + (h % 16);
    const by = gy * 32 + 8 + ((h * 5) % 16);
    put(bx, by + 1, PEBBLE_SH, 0.85); put(bx + 1, by + 1, PEBBLE_SH, 0.85); put(bx + 1, by + 2, PEBBLE_SH, 0.85);
    put(bx, by, PEBBLE, 0.9); put(bx + 1, by, PEBBLE, 0.9); put(bx + 2, by + 1, PEBBLE, 0.9);
  }
}

// 落竹叶：3–5px 斜向窄叶，带一条暗边。
for (let gy = 0; gy < 8; gy += 1) {
  for (let gx = 0; gx < 8; gx += 1) {
    const h = (gx * 23 + gy * 37 + 5147) % 31;
    if (h % 7 !== 3) continue;
    const bx = gx * 32 + 6 + (h % 18);
    const by = gy * 32 + 8 + ((h * 7) % 18);
    const len = 3 + (h % 3);
    for (let i = 0; i < len; i += 1) {
      put(bx + i, by + (i >> 1), i === len - 1 ? GLEAF_SH : GLEAF, 0.88);
      put(bx + i, by + (i >> 1) + 1, GLEAF_SH, 0.5);
    }
  }
}

fs.writeFileSync(path.join(outDir, 'bamboo-floor.png'), png.encode(256, 256, floorSmall, 3));

const wallSmall = new Uint8Array(512 * 32 * 3);
for (let v = 0; v < 16; v += 1) {
  const big = render(String(v), 512, { lens: 20.0, pitch: 1.10, target: [0, 0.50, 0] });
  for (let y = 0; y < 32; y += 1) for (let x = 0; x < 32; x += 1) {
    const sx = x * 16, sy = y * 16;
    const si = (sy * 512 + sx) * 3, di = (y * 512 + v * 32 + x) * 3;
    wallSmall[di] = big.rgb[si]; wallSmall[di + 1] = big.rgb[si + 1]; wallSmall[di + 2] = big.rgb[si + 2];
  }
}

// 2D 修面：顶面压暗让草台基与地面分层；南侧 11px 竹竿立面。
const WTOP = [58, 76, 42];
const GRASS = [56, 76, 38];
const GRASS_HI = [86, 112, 54];
const SOIL = [78, 58, 34];
const SOIL_HI = [104, 80, 48];
const SOIL_DARK = [44, 32, 18];
const BAMBOO = [134, 166, 80];
const BAMBOO_HI = [172, 200, 110];
const BAMBOO_SH = [92, 118, 52];
const KNOT = [58, 76, 34];
const KNOT_SLIT = [64, 54, 30];
const LEAF = [176, 200, 112];
const RAIL = [150, 168, 96];
const RAIL_SH = [58, 72, 36];
for (let v = 0; v < 16; v += 1) {
  const south = !!(v & 4);
  /* G5-47：顶面不再「原色 × 0.50/0.56/0.44」——乘完还落在同一根绿色轴上，
     地面（107,135,52 / 81°）与墙顶（76,99,40 / 83°）色相差只有 3°，边界只能靠明度，
     又被草地大块斑驳吃掉。改成：把 3D 顶面的明暗起伏**归一化**后映射到墙顶色
     WTOP=[58,76,42] 的 ±10 区间（色相 92°，ΔHue 11°，明度 123 → 70）。
     第一版用固定基准 (−96)×0.40 截断，3D 顶面普遍偏亮 → j 全线顶到上限，纹理被压平；
     归一化后纹理幅度与源图亮度无关。 */
  let tmn = 1e9, tmx = -1e9;
  for (let y = 0; y < 20; y += 1) for (let x = 0; x < 32; x += 1) {
    const di = (y * 512 + v * 32 + x) * 3;
    const lum = (wallSmall[di] * 299 + wallSmall[di + 1] * 587 + wallSmall[di + 2] * 114) / 1000;
    if (lum < tmn) tmn = lum;
    if (lum > tmx) tmx = lum;
  }
  const tspan = Math.max(6, tmx - tmn);
  for (let y = 0; y < 20; y += 1) for (let x = 0; x < 32; x += 1) {
    const di = (y * 512 + v * 32 + x) * 3;
    const lum = (wallSmall[di] * 299 + wallSmall[di + 1] * 587 + wallSmall[di + 2] * 114) / 1000;
    const t = (lum - tmn) / tspan;
    const j = Math.round((t - 0.5) * 20);
    wallSmall[di] = Math.max(0, Math.min(255, WTOP[0] + j));
    wallSmall[di + 1] = Math.max(0, Math.min(255, WTOP[1] + j));
    wallSmall[di + 2] = Math.max(0, Math.min(255, WTOP[2] + j));
  }
  // 顶面北侧亮边（光从上来），南侧压暗；接邻居的一侧不画。
  for (let x = 0; x < 32; x += 1) {
    if (!(v & 1)) for (let y = 0; y < 2; y += 1) {
      const di = (y * 512 + v * 32 + x) * 3;
      wallSmall[di] = Math.min(255, wallSmall[di] + 22); wallSmall[di + 1] = Math.min(255, wallSmall[di + 1] + 30); wallSmall[di + 2] = Math.min(255, wallSmall[di + 2] + 12);
    }
    if (!(v & 4)) for (let y = 17; y < 20; y += 1) {
      const di = (y * 512 + v * 32 + x) * 3;
      wallSmall[di] = Math.round(wallSmall[di] * 0.62); wallSmall[di + 1] = Math.round(wallSmall[di + 1] * 0.64); wallSmall[di + 2] = Math.round(wallSmall[di + 2] * 0.58);
    }
  }
  // 接邻居的边铺平，拼起来没有格线。
  for (let y = 0; y < 32; y += 1) for (let x = 0; x < 32; x += 1) {
    const di = (y * 512 + v * 32 + x) * 3;
    const n = (v & 1) && y < 2;
    const e = (v & 2) && x >= 30;
    const w = (v & 8) && x <= 1;
    if (n || e || w) { wallSmall[di] = GRASS[0]; wallSmall[di + 1] = GRASS[1]; wallSmall[di + 2] = GRASS[2]; }
  }
  // 20–31 行：south 有邻居 → 顶面草皮铺到底；否则夯土檐口 + 10px 竹竿立面。
  for (let y = 20; y < 32; y += 1) for (let x = 0; x < 32; x += 1) {
    const di = (y * 512 + v * 32 + x) * 3;
    if (south) {
      wallSmall[di] = GRASS[0]; wallSmall[di + 1] = GRASS[1]; wallSmall[di + 2] = GRASS[2];
      continue;
    }
    if (y === 20) { wallSmall[di] = GRASS_HI[0]; wallSmall[di + 1] = GRASS_HI[1]; wallSmall[di + 2] = GRASS_HI[2]; continue; }
    if (y === 21) { wallSmall[di] = SOIL_HI[0]; wallSmall[di + 1] = SOIL_HI[1]; wallSmall[di + 2] = SOIL_HI[2]; continue; }
    if (y === 31) { wallSmall[di] = SOIL_DARK[0]; wallSmall[di + 1] = SOIL_DARK[1]; wallSmall[di + 2] = SOIL_DARK[2]; continue; }
    // 4 根/格竹竿（8px 一轮，整除 32 不留半根）；竿间 1px 暗缝，竹节只在竿内短横线。
    const local = x % 8;
    const pole = Math.floor(x / 8);
    let c;
    if (local === 0) c = KNOT_SLIT;                 // 竿间缝（暗竹色，不用纯黑）
    else if (local === 1) c = BAMBOO_HI;            // 左上高光
    else if (local === 7) c = BAMBOO_SH;            // 右下暗边
    else c = BAMBOO;
    // 竹节：每根竿一条 3px 短横线，行位按竹竿错开，避免整排横向对齐成栅栏。
    if (pole % 2 === 0) {
      const knotY = 25 + (pole % 2);
      if (local > 1 && y === knotY) c = BAMBOO_SH;
      if (local === 2 && y === knotY - 1) c = BAMBOO_HI;
    }
    // 墙头垂下的竹叶：每 3 帧有 1 帧，压在 22 行。
    if (v % 3 === 0 && y === 22 && local >= 6) c = LEAF;
    /* G5-47：每帧两道横向绑杆（24 / 28 行），给边界一个高频锚点——
       原来只有竹节短横线（行位错开），32px 墙带在 960 下读成一整条绿。 */
    if (y === 24 || y === 28) { c = RAIL; }
    if (y === 25 || y === 29) { c = RAIL_SH; }
    wallSmall[di] = c[0]; wallSmall[di + 1] = c[1]; wallSmall[di + 2] = c[2];
  }
}
fs.writeFileSync(path.join(outDir, 'bamboo-wall.png'), png.encode(512, 32, wallSmall, 3));

const shadow = new Uint8Array(32 * 32 * 4);
for (let y = 0; y < 32; y += 1) for (let x = 0; x < 32; x += 1) {
  const i = (y * 32 + x) * 4;
  shadow[i] = 8; shadow[i + 1] = 14; shadow[i + 2] = 4;
  // G5-47：96→150、渐隐 12→16 行（8px 的屏幕像素读不出「墙立起来了」）
  shadow[i + 3] = y < 16 ? Math.round(150 * (1 - y / 16)) : 0;
}
fs.writeFileSync(path.join(outDir, 'bamboo-shadow.png'), png.encode(32, 32, shadow, 4));

console.log(`bamboo-floor.png 256x256; bamboo-wall.png 512x32 (16x32); bamboo-shadow.png 32x32; floor ${floorBig.w}x${floorBig.h} -> 256`);
