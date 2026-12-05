/* 沙海地形套件 / Desert terrain kit
 * 与 fort-terrain.cjs 同结构：32px 格子，视觉只做预渲染，逻辑碰撞仍走 32px walls。
 * 地面：8×8 夯沙变体板（256×256），风纹 + 碎石 + 干裂沙板；
 * 墙体：16 帧四邻接砂岩块（512×32），帧位 = N|E|S|W；南侧立面在渲染脚本里补。
 * seed 7311 固定沙面色差与风纹走向，保证每次复现一致。
 */
module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const P = [
    0x160d06, 0x2a1a0c, 0x3d2712, 0x53361a, 0x684422, 0x7d532b,
    0x9c7548, 0xb08757, 0xc49b66, 0xd5b079, 0xe4c79a, 0xf0dcb6,
    0x8a6a44, 0xc09a6a, 0x6a2c10, 0xe8dcc0,
  ];
  const mats = {
    dark: { r: [1, 2] },
    sand: { r: [6, 7, 8] },
    sandWarm: { r: [7, 8, 9] },
    sandLight: { r: [9, 10] },
    crust: { r: [9, 12] },
    grit: { r: [5, 6] },
    rock: { r: [12, 3] },
    rust: { r: [14, 2] },
    bone: { r: [15] },
  };
  const hash = (x, z, s) => (x * 23 + z * 37 + s * 13) % 13;

  function floor() {
    const B = makeBuilder(7311, P);
    const S = K.sculpt(makeSculpt(B));
    const { sand, sandWarm, sandLight, crust, grit, rock, rust } = mats;
    // 连续沙面：一整块底板，不再按格子分块，避免出现砖缝网格。
    S.box([0, -0.02, 0], [4.0, 0.02, 4.0], sand, { res: 0.020, rd: 0 });
    // 只保留碎石点缀；大尺度色差交给渲染脚本的 2D 噪声（3D 色块会出现硬边方格）。
    for (let iz = 0; iz < 8; iz += 1) {
      for (let ix = 0; ix < 8; ix += 1) {
        const x = ix - 3.5, z = iz - 3.5, h = hash(ix, iz, 7311);
        if (h < 2) S.box([x - 0.22, 0.014, z + 0.20], [0.060, 0.012, 0.045], rock, { res: 0.005, rd: 0.003 });
        if (h === 5) S.box([x + 0.20, 0.010, z - 0.18], [0.030, 0.007, 0.044], rust, { res: 0.004, rd: 0.002 });
        if (h === 9) S.tube([[x + 0.06, 0.006, z - 0.24], [x + 0.16, 0.006, z - 0.12], [x + 0.28, 0.006, z - 0.20]], 0.005, 0.003, grit, { res: 0.004 });
      }
    }
    // 风纹交给渲染脚本的 2D 正弦亮度调制：3D 里画脊线会出现“丝带”硬边。
    S.bake();
    return B.finish({ cam: { target: [0, 0, 0], dist: 20, pitch: 1.55, yaw: 0 }, detail: 12 });
  }

  // mask: bit0=N bit1=E bit2=S bit3=W。与旧堡套件同一几何：厚顶板 + 南侧立面在 2D 补。
  function wall(mask) {
    const B = makeBuilder(7311, P);
    const S = K.sculpt(makeSculpt(B));
    const { dark, sand, sandWarm, sandLight, crust, grit, bone } = mats;
    const xl = (mask & 8) ? 0.5 : 0.4;
    const xr = (mask & 2) ? 0.5 : 0.4;
    const zb = (mask & 4) ? 0.5 : 0.4;
    const zf = (mask & 1) ? 0.5 : 0.4;
    const cx = (xr - xl) / 2, cz = (zf - zb) / 2;
    const hx = (xr + xl) / 2, hz = (zf + zb) / 2;
    const v = (mask * 5 + 1) % 4;

    // 顶面：被晒白的砂岩，接邻居的一侧铺到格边，拼起来是连续顶面。
    S.box([cx, 1.00, cz], [hx, 0.014, hz], sandWarm, { res: 0.014, rd: 0.012 });
    if (!(mask & 1)) S.box([cx, 1.016, zf - 0.010], [hx * 0.9, 0.005, 0.014], sandLight, { res: 0.005 });
    if (!(mask & 4)) S.box([cx, 1.016, -zb + 0.010], [hx * 0.9, 0.005, 0.014], sandLight, { res: 0.005 });
    if (!(mask & 2)) S.box([xr - 0.010, 1.016, cz], [0.014, 0.005, hz * 0.9], sandLight, { res: 0.005 });
    if (!(mask & 8)) S.box([-xl + 0.010, 1.016, cz], [0.014, 0.005, hz * 0.9], sandLight, { res: 0.005 });
    // 顶面风化：只留裂缝与掉角，不画沙脊（32px 下会读成涂鸦）。
    if (v % 2 === 0) S.tube([[-0.22, 1.018, -0.16], [0.0, 1.018, -0.06], [0.20, 1.018, -0.18]], 0.006, 0.004, dark, { res: 0.004 });
    if (v > 1) S.box([-0.26, 1.017, -0.28], [0.09, 0.004, 0.05], dark, { res: 0.004 });
    if (v === 3) S.box([0.20, 1.020, 0.24], [0.055, 0.006, 0.022], bone, { res: 0.004, rd: 0.003 });
    // 顶面与地面的分离：沿外沿压一圈暗线（只画没有邻居的一侧）。
    if (!(mask & 1)) S.box([cx, 1.012, zf - 0.006], [hx, 0.004, 0.006], dark, { res: 0.004 });
    if (!(mask & 4)) S.box([cx, 1.012, -zb + 0.006], [hx, 0.004, 0.006], dark, { res: 0.004 });
    if (!(mask & 2)) S.box([xr - 0.006, 1.012, cz], [0.006, 0.004, hz], dark, { res: 0.004 });
    if (!(mask & 8)) S.box([-xl + 0.006, 1.012, cz], [0.006, 0.004, hz], dark, { res: 0.004 });
    S.bake();
    return B.finish({ cam: { target: [0, 0.52, 0], dist: 20, pitch: 1.30, yaw: 0 }, detail: 12 });
  }

  return {
    id: 'desert-terrain', name: '沙海地形套件', seed: 7311,
    build(seed, part = 'floor') {
      return part === 'floor' ? floor() : wall(Number(part));
    },
  };
};
