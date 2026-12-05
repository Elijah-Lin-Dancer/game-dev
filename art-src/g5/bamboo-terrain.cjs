/* 竹林地形套件 / Bamboo terrain kit
 * 与 fort-terrain.cjs 同结构：32px 格子，视觉只做预渲染，逻辑碰撞仍走 32px walls。
 * 地面：8×8 草地变体板（256×256），草簇 / 土斑 / 落竹叶 / 细石子；
 * 墙体：16 帧四邻接夯土台基（512×32），帧位 = N|E|S|W；南侧 11px 竹竿立面在渲染脚本里补。
 * seed 5147 固定草色与斑块分布，保证每次复现一致。
 */
module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const P = [
    0x0e1a04, 0x1c2e0a, 0x2c4412, 0x3c5a1a, 0x4e7224, 0x608a2e,
    0x74a038, 0x88b444, 0x9cc652, 0xb0d462, 0xc4e074, 0xd8ea8e,
    0x6a4a22, 0x8a6630, 0x5a7a2c, 0xe8d878,
  ];
  const mats = {
    dark: { r: [1, 2] },
    grass: { r: [6, 7] },
    grassWarm: { r: [7, 8] },
    grassLight: { r: [8, 9] },
    soil: { r: [12, 13] },
    soilDark: { r: [4, 12] },
    stone: { r: [5, 6] },
    leaf: { r: [14] },
    flower: { r: [15] },
  };
  const hash = (x, z, s) => (x * 31 + z * 41 + s * 17) % 17;

  function floor() {
    const B = makeBuilder(5147, P);
    const S = K.sculpt(makeSculpt(B));
    // 只出连续纯底：草叶、土斑、石子、落叶全部由渲染脚本在 2D 画，
    // 3D 小区块在正交俯视下会变成规律点阵，读起来像贴纸。
    S.box([0, -0.02, 0], [4.0, 0.02, 4.0], { r: [7] }, { res: 0.018, rd: 0 });
    S.bake();
    return B.finish({ cam: { target: [0, 0, 0], dist: 20, pitch: 1.55, yaw: 0 }, detail: 12 });
  }

  // mask: bit0=N bit1=E bit2=S bit3=W。与旧堡 / 沙海同一几何：厚顶板 + 南侧立面在 2D 补。
  function wall(mask) {
    const B = makeBuilder(5147, P);
    const S = K.sculpt(makeSculpt(B));
    const { dark, grass, grassWarm, grassLight, soil, soilDark, leaf } = mats;
    const xl = (mask & 8) ? 0.5 : 0.4;
    const xr = (mask & 2) ? 0.5 : 0.4;
    const zb = (mask & 4) ? 0.5 : 0.4;
    const zf = (mask & 1) ? 0.5 : 0.4;
    const cx = (xr - xl) / 2, cz = (zf - zb) / 2;
    const hx = (xr + xl) / 2, hz = (zf + zb) / 2;
    const v = (mask * 7 + 2) % 4;

    // 顶面：长满苔草的土台，接邻居一侧铺到格边，拼起来连续。
    S.box([cx, 1.00, cz], [hx, 0.014, hz], soilDark, { res: 0.014, rd: 0.010 });
    // 草皮层：顶面中央一块浅草，边缘露出夯土。
    S.box([cx, 1.014, cz], [hx * 0.78, 0.010, hz * 0.78], grass, { res: 0.010, rd: 0.03 });
    // 草叶：顶面撒几撮，按 4 套图案轮换。
    for (let k = 0; k < 3 + (v % 2); k += 1) {
      const ox = ((k * 5 + v * 3) % 9 - 4) * 0.055;
      const oz = ((k * 7 + v * 5) % 9 - 4) * 0.055;
      S.box([cx + ox, 1.030, cz + oz], [0.014, 0.022, 0.014], (k + v) % 2 ? grassLight : grassWarm, { res: 0.004, rd: 0 });
    }
    // 掉角露土与落竹叶。
    if (v % 2 === 0) S.box([-0.26 + cx, 1.016, -0.28 + cz], [0.09, 0.008, 0.05], soil, { res: 0.005, rd: 0.02 });
    if (v > 1) S.tube([[cx - 0.10, 1.026, cz + 0.20], [cx + 0.02, 1.026, cz + 0.10]], 0.014, 0.006, leaf, { res: 0.004 });
    // 外沿压暗线：只画没有邻居的一侧，把台基从草地上“立”起来。
    if (!(mask & 1)) S.box([cx, 1.002, zf - 0.006], [hx, 0.004, 0.006], dark, { res: 0.004 });
    if (!(mask & 4)) S.box([cx, 1.002, -zb + 0.006], [hx, 0.004, 0.006], dark, { res: 0.004 });
    if (!(mask & 2)) S.box([xr - 0.006, 1.002, cz], [0.006, 0.004, hz], dark, { res: 0.004 });
    if (!(mask & 8)) S.box([-xl + 0.006, 1.002, cz], [0.006, 0.004, hz], dark, { res: 0.004 });
    S.bake();
    return B.finish({ cam: { target: [0, 0.52, 0], dist: 20, pitch: 1.30, yaw: 0 }, detail: 12 });
  }

  return {
    id: 'bamboo-terrain', name: '竹林地形套件', seed: 5147,
    build(seed, part = 'floor') {
      return part === 'floor' ? floor() : wall(Number(part));
    },
  };
};
