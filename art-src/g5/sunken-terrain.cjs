/* 沉水神殿地形套件 / Sunken temple terrain kit
 * 与 fort / desert / bamboo-terrain.cjs 同结构：32px 格子，视觉只做预渲染，逻辑碰撞仍走 32px walls。
 * 地面：8×8 湿石变体板（256×256）。3D 只出连续纯底（湿青石），错缝砖 / 积水 / 苔藓 / 水洼全在渲染脚本的 2D 画，
 *       理由同竹林：3D 区块在正交俯视下投成规整矩形，铺 8×8 会读成贴纸点阵。
 * 墙体：16 帧四邻接湿石台（512×32），帧位 = N|E|S|W；南侧立面（叠石砖 + 水渍垂流）在渲染脚本里补。
 * seed 9377 固定石面起伏与苔藓分布，保证每次复现一致。
 */
module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const P = [
    0x081014, 0x101e24, 0x1a2e36, 0x243c46, 0x2e4a54, 0x385862,
    0x426670, 0x4c7280, 0x587e8a, 0x648a96, 0x7096a2, 0x7ca2ae,
    0x2a4a3a, 0x3e6048, 0x6ad0e4, 0x9ae8f4,
  ];
  const mats = {
    deep: { r: [0, 1] },
    wet: { r: [4, 5] },
    wetHi: { r: [6, 7] },
    wetLight: { r: [8, 9] },
    moss: { r: [12, 13] },
    glow: { r: [14, 15] },
  };
  const hash = (x, z, s) => (x * 29 + z * 43 + s * 19) % 19;

  function floor() {
    const B = makeBuilder(9377, P);
    const S = K.sculpt(makeSculpt(B));
    // 只出连续湿石底：砖缝、积水、苔藓、水洼全部由 2D 画。
    // 表面留一点低幅起伏（0.006），2D 映射色板后能读出「湿石不平」的微妙明暗。
    S.box([0, -0.02, 0], [4.0, 0.02, 4.0], { r: [5] }, { res: 0.012, rd: 0.006 });
    S.bake();
    return B.finish({ cam: { target: [0, 0, 0], dist: 20, pitch: 1.55, yaw: 0 }, detail: 12 });
  }

  // mask: bit0=N bit1=E bit2=S bit3=W。与其他套件同一几何：厚顶板 + 南侧立面在 2D 补。
  function wall(mask) {
    const B = makeBuilder(9377, P);
    const S = K.sculpt(makeSculpt(B));
    const { deep, wet, wetHi, wetLight, moss, glow } = mats;
    const xl = (mask & 8) ? 0.5 : 0.4;
    const xr = (mask & 2) ? 0.5 : 0.4;
    const zb = (mask & 4) ? 0.5 : 0.4;
    const zf = (mask & 1) ? 0.5 : 0.4;
    const cx = (xr - xl) / 2, cz = (zf - zb) / 2;
    const hx = (xr + xl) / 2, hz = (zf + zb) / 2;
    const v = (mask * 7 + 2) % 4;

    // 顶面：整块湿石台，接邻居一侧铺到格边，拼起来连续。
    S.box([cx, 1.00, cz], [hx, 0.014, hz], wet, { res: 0.012, rd: 0.008 });
    // 顶面中央一块被水磨亮的面，边缘留暗湿石。
    S.box([cx, 1.014, cz], [hx * 0.80, 0.008, hz * 0.80], wetHi, { res: 0.008, rd: 0.02 });
    // 苔藓：贴边一小片，按 4 套位置轮换。
    const mx = ((v * 3) % 3 - 1) * 0.18, mz = ((v * 5) % 3 - 1) * 0.18;
    S.box([cx + mx, 1.022, cz + mz], [0.075, 0.006, 0.055], moss, { res: 0.004, rd: 0.004 });
    // 顶面裂缝：一条深色细沟。
    if (v % 2 === 0) S.tube([[cx - 0.24, 1.020, cz - 0.10], [cx - 0.04, 1.020, cz + 0.02], [cx + 0.18, 1.020, cz - 0.06]], 0.006, 0.004, deep, { res: 0.004 });
    // 凹坑积水：一颗高光，读作「水洼反光」。
    if (v === 1) S.box([cx + 0.20, 1.024, cz + 0.18], [0.030, 0.004, 0.022], glow, { res: 0.003, rd: 0.002 });
    // 外沿压暗线：只画没有邻居的一侧，把石台从地面「立」起来。
    if (!(mask & 1)) S.box([cx, 1.002, zf - 0.006], [hx, 0.004, 0.006], deep, { res: 0.004 });
    if (!(mask & 4)) S.box([cx, 1.002, -zb + 0.006], [hx, 0.004, 0.006], deep, { res: 0.004 });
    if (!(mask & 2)) S.box([xr - 0.006, 1.002, cz], [0.006, 0.004, hz], deep, { res: 0.004 });
    if (!(mask & 8)) S.box([-xl + 0.006, 1.002, cz], [0.006, 0.004, hz], deep, { res: 0.004 });
    S.bake();
    return B.finish({ cam: { target: [0, 0.52, 0], dist: 20, pitch: 1.30, yaw: 0 }, detail: 12 });
  }

  return {
    id: 'sunken-terrain', name: '沉水神殿地形套件', seed: 9377,
    build(seed, part = 'floor') {
      return part === 'floor' ? floor() : wall(Number(part));
    },
  };
};
