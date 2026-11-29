/* 旧堡地形套件 / Fort terrain kit
 * ink-studio 离线源：32px 格子的地面板与墙体块。逻辑碰撞仍走 game 的 32px walls。
 * 视觉只做预渲染：8×8 地面变体板（256×256）、16 帧四邻接墙体（512×32）、墙脚阴影。
 * 墙体帧位 = N|E|S|W 四位；没有邻居的一侧才画立面和顶面边线，接边填满 32px。
 * seed 4207 固定色板与裂缝分布。
 */
module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const P = [
    0x070404, 0x150c08, 0x241610, 0x332018, 0x422a1e, 0x523424,
    0x64402b, 0x7a4e34, 0x966247, 0xb8805a, 0x6a2418, 0xb84a2c,
    0x2a2018, 0xd8b48c,
    0x4a4238, 0x807260, 0x322b24,
  ];
  const mats = {
    dark: { r: [1, 2] },
    stone: { r: [3, 4, 5] },
    stoneWarm: { r: [4, 5, 6] },
    light: { r: [6, 7] },
    chip: { r: [7, 8] },
    rust: { r: [10, 11] },
    slate: { r: [14] },
    slateLight: { r: [15] },
    slateDark: { r: [16] },
  };
  const hash = (x, z, s) => (x * 17 + z * 29 + s * 7) % 11;

  function floor() {
    const B = makeBuilder(4207, P);
    const S = K.sculpt(makeSculpt(B));
    const { dark, stone, stoneWarm, light, chip, rust } = mats;
    // 深色勾缝底板：保证 4×4 板外沿与块间都是暗缝。
    S.box([0, -0.08, 0], [4.0, 0.08, 4.0], dark, { res: 0.030 });
    // 8×8 变体：256×256 图集切片，降低 4×4 在大房间里的重复感。
    for (let iz = 0; iz < 8; iz += 1) {
      for (let ix = 0; ix < 8; ix += 1) {
        const x = ix - 3.5, z = iz - 3.5, h = hash(ix, iz, 4207);
        S.box([x, -0.005, z], [0.458, 0.030, 0.458], (ix + iz) % 3 === 0 ? stoneWarm : stone, { res: 0.018, rd: 0.006 });
        if (h < 2) S.box([x - 0.30, 0.036, z - 0.32], [0.10, 0.003, 0.028], chip, { res: 0.005 });
        if (h > 8) S.box([x + 0.26, 0.036, z + 0.26], [0.08, 0.003, 0.035], dark, { res: 0.005 });
        if (h % 4 === 0) S.box([x, 0.035, z + 0.12], [0.36, 0.003, 0.012], dark, { res: 0.005 });
        if (h % 5 === 1) S.tube([[x + 0.08, 0.037, z + 0.24], [x + 0.18, 0.037, z + 0.10], [x + 0.28, 0.037, z - 0.08]], 0.007, 0.005, rust, { res: 0.004 });
      }
    }
    S.bake();
    return B.finish({ cam: { target: [0, 0, 0], dist: 20, pitch: 1.55, yaw: 0 }, detail: 12 });
  }

  // mask: bit0=N bit1=E bit2=S bit3=W。墙体做成“厚顶板 + 南侧立面”：
  // 接邻居的顶板延伸到格边，拼起来是连续顶面；只有南边空时才落 32px 立面。
  function wall(mask) {
    const B = makeBuilder(4207, P);
    const S = K.sculpt(makeSculpt(B));
    const { dark, chip, slate, slateLight } = mats;
    const xl = (mask & 8) ? 0.5 : 0.4;
    const xr = (mask & 2) ? 0.5 : 0.4;
    const zb = (mask & 4) ? 0.5 : 0.4;   // 屏幕下方 = 近侧 -z
    const zf = (mask & 1) ? 0.5 : 0.4;   // 屏幕上方 = 远侧 +z
    const cx = (xr - xl) / 2, cz = (zf - zb) / 2;
    const hx = (xr + xl) / 2, hz = (zf + zb) / 2;
    const v = (mask * 3 + 1) % 4;

    // 厚顶板：唯一的大面。接邻居的一侧铺到 0.5，拼起来是连续顶面。
    // 南侧立面不在 3D 里画，由 render-fort-terrain.cjs 在 32px 图集上补 11px 石砌立面，
    // 避免顶板在正交投影里把立面完全遮住。
    S.box([cx, 1.00, cz], [hx, 0.012, hz], slate, { res: 0.012, rd: 0.010 });
    // 露出的顶面边线：给孤立墙和墙头一个轮廓；有邻居的一侧不画，直接接平。
    if (!(mask & 1)) S.box([cx, 1.014, zf - 0.008], [hx * 0.88, 0.004, 0.012], slateLight, { res: 0.005 });
    if (!(mask & 4)) S.box([cx, 1.014, -zb + 0.008], [hx * 0.88, 0.004, 0.012], slateLight, { res: 0.005 });
    if (!(mask & 2)) S.box([xr - 0.008, 1.014, cz], [0.012, 0.004, hz * 0.88], slateLight, { res: 0.005 });
    if (!(mask & 8)) S.box([-xl + 0.008, 1.014, cz], [0.012, 0.004, hz * 0.88], slateLight, { res: 0.005 });
    // 顶面裂口与边角缺口：16 个 mask 走 4 套图案，避免整面墙一块花纹都不变。
    if (v % 2 === 0) S.tube([[-0.24, 1.014, 0.10], [-0.02, 1.014, -0.02], [0.22, 1.014, 0.14]], 0.011, 0.006, dark, { res: 0.005 });
    if (v > 1) S.box([-0.28, 1.013, -0.27], [0.12, 0.004, 0.055], dark, { res: 0.005 });
    if (v === 3) S.box([0.24, 1.013, 0.23], [0.08, 0.004, 0.05], chip, { res: 0.005 });
    S.bake();
    return B.finish({ cam: { target: [0, 0.52, 0], dist: 20, pitch: 1.30, yaw: 0 }, detail: 12 });
  }

  return {
    id: 'fort-terrain', name: '旧堡地形套件', seed: 4207,
    build(seed, part = 'floor') {
      return part === 'floor' ? floor() : wall(Number(part));
    },
  };
};
