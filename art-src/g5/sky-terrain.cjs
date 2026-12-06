/* 星火之巅地形套件 / Sky summit terrain kit
 * 与 fort / desert / bamboo / sunken / lava-terrain.cjs 同结构：32px 格子，视觉只做预渲染，逻辑碰撞仍走 32px walls。
 * 地面：8×8 星辉石板变体板（256×256）。3D 只出连续靛青石纯底，
 *       大石板缝 / 缝里冷光 / 星尘 全在渲染脚本的 2D 画。
 * 墙体：16 帧四邻接星辉石台（512×32），帧位 = N|E|S|W；南侧立面在渲染脚本里补。
 * seed 7703 固定石面起伏与星纹位置，保证每次复现一致。
 *
 * 与前五套的区别：终章只有 1 关 1 房 Boss，所以地面节奏要更「静」——
 * 石板比熔岩大一圈（64×48 而非 32×16），缝更少、光更冷、点更稀，让 Boss 与符印是画面唯一的强对比。
 */
module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const P = [
    0x05060c, 0x0c1020, 0x141a30, 0x1e2442, 0x2a3154, 0x363f68,
    0x455080, 0x55609a, 0x6a76ae, 0x8a96c8, 0xa8b4dc, 0xd0d8f0,
    0x2a4a8a, 0x4a7ad0, 0x8ab4ff, 0xffe6a8,
  ];
  const mats = {
    deep: { r: [0, 1] },
    rock: { r: [3, 4] },
    rockHi: { r: [5, 6] },
    rockLight: { r: [7, 8] },
    dust: { r: [2, 9] },
    cold: { r: [13, 14] },
    warm: { r: [15] },
  };

  function floor() {
    const B = makeBuilder(7703, P);
    const S = K.sculpt(makeSculpt(B));
    // 只出连续靛青石底：石板缝、冷光、星尘全部由 2D 画。
    // 起伏比火山岩略小（0.012），读作「被打磨过的神殿地面」。
    S.box([0, -0.02, 0], [4.0, 0.02, 4.0], { r: [4] }, { res: 0.012, rd: 0.012 });
    S.bake();
    return B.finish({ cam: { target: [0, 0, 0], dist: 20, pitch: 1.55, yaw: 0 }, detail: 12 });
  }

  // mask: bit0=N bit1=E bit2=S bit3=W。与其他套件同一几何：厚顶板 + 南侧立面在 2D 补。
  function wall(mask) {
    const B = makeBuilder(7703, P);
    const S = K.sculpt(makeSculpt(B));
    const { deep, rock, rockHi, rockLight, dust, cold, warm } = mats;
    const xl = (mask & 8) ? 0.5 : 0.4;
    const xr = (mask & 2) ? 0.5 : 0.4;
    const zb = (mask & 4) ? 0.5 : 0.4;
    const zf = (mask & 1) ? 0.5 : 0.4;
    const cx = (xr - xl) / 2, cz = (zf - zb) / 2;
    const hx = (xr + xl) / 2, hz = (zf + zb) / 2;
    const v = (mask * 7 + 2) % 4;

    // 顶面：整块星辉石台，接邻居一侧铺到格边。
    S.box([cx, 1.00, cz], [hx, 0.014, hz], rock, { res: 0.010, rd: 0.008 });
    // 中央一块被打磨过的亮面：比熔岩那块更规整、更亮，读作「神殿台面」。
    S.box([cx, 1.014, cz], [hx * 0.84, 0.008, hz * 0.84], rockHi, { res: 0.006, rd: 0.016 });
    // 角落一缕星尘：很小的暗斑，别做成大面积噪点。
    const ax = ((v * 5) % 3 - 1) * 0.17, az = ((v * 7) % 3 - 1) * 0.17;
    S.box([cx + ax, 1.022, cz + az], [0.070, 0.005, 0.050], dust, { res: 0.004, rd: 0.004 });
    // 顶面刻痕：一条细槽，读出「石料被凿过」。
    if (v % 2 === 0) S.tube([[cx - 0.24, 1.020, cz - 0.06], [cx - 0.02, 1.020, cz + 0.05], [cx + 0.22, 1.020, cz - 0.03]], 0.005, 0.003, deep, { res: 0.004 });
    // 少数帧的刻痕里嵌一颗星火：冷光为主，暖金只留 1 帧。
    if (v === 1) S.box([cx - 0.20, 1.021, cz + 0.10], [0.050, 0.003, 0.010], cold, { res: 0.003, rd: 0 });
    if (v === 3) S.box([cx + 0.16, 1.021, cz - 0.09], [0.038, 0.003, 0.009], warm, { res: 0.003, rd: 0 });
    // 外沿压暗线 / 亮线：没有邻居的一侧把台面「立」起来。
    if (!(mask & 1)) S.box([cx, 1.002, zf - 0.006], [hx, 0.004, 0.006], deep, { res: 0.004 });
    if (!(mask & 4)) S.box([cx, 1.002, -zb + 0.006], [hx, 0.004, 0.006], deep, { res: 0.004 });
    if (!(mask & 2)) S.box([xr - 0.006, 1.002, cz], [0.006, 0.004, hz], rockLight, { res: 0.004 });
    if (!(mask & 8)) S.box([-xl + 0.006, 1.002, cz], [0.006, 0.004, hz], rockLight, { res: 0.004 });
    S.bake();
    return B.finish({ cam: { target: [0, 0.52, 0], dist: 20, pitch: 1.30, yaw: 0 }, detail: 12 });
  }

  return {
    id: 'sky-terrain', name: '星火之巅地形套件', seed: 7703,
    build(seed, part = 'floor') {
      return part === 'floor' ? floor() : wall(Number(part));
    },
  };
};
