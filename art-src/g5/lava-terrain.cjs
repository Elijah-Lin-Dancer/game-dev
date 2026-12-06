/* 熔岩地心地形套件 / Lava core terrain kit
 * 与 fort / desert / bamboo / sunken-terrain.cjs 同结构：32px 格子，视觉只做预渲染，逻辑碰撞仍走 32px walls。
 * 地面：8×8 火山岩变体板（256×256）。3D 只出连续火山岩纯底，
 *       岩板缝 / 熔岩裂缝 / 灰烬 / 余烬全在渲染脚本的 2D 画——熔岩发光的层层渐晕在 3D 里做不出来。
 * 墙体：16 帧四邻接火山岩台（512×32），帧位 = N|E|S|W；南侧立面（熔岩石砖 + 缝隙透光）在渲染脚本里补。
 * seed 3117 固定岩面起伏与焦痕分布，保证每次复现一致。
 */
module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const P = [
    0x0a0605, 0x16100e, 0x221a16, 0x2e241e, 0x3a2c24, 0x46362a,
    0x52402f, 0x5e4a36, 0x6a5440, 0x7a6048, 0x8a7054, 0x9a8060,
    0xb04a18, 0xe06a20, 0xff9a30, 0xffd070,
  ];
  const mats = {
    deep: { r: [0, 1] },
    rock: { r: [3, 4] },
    rockHi: { r: [5, 6] },
    rockLight: { r: [7, 8] },
    ash: { r: [2, 9] },
    ember: { r: [12, 13] },
    glow: { r: [14, 15] },
  };

  function floor() {
    const B = makeBuilder(3117, P);
    const S = K.sculpt(makeSculpt(B));
    // 只出连续火山岩底：岩板缝、熔岩裂缝、灰烬、余烬全部由 2D 画。
    // 表面起伏比湿石大（0.010），映射成暖黑灰后能读出「火山岩的粗糙」。
    S.box([0, -0.02, 0], [4.0, 0.02, 4.0], { r: [4] }, { res: 0.010, rd: 0.010 });
    S.bake();
    return B.finish({ cam: { target: [0, 0, 0], dist: 20, pitch: 1.55, yaw: 0 }, detail: 12 });
  }

  // mask: bit0=N bit1=E bit2=S bit3=W。与其他套件同一几何：厚顶板 + 南侧立面在 2D 补。
  function wall(mask) {
    const B = makeBuilder(3117, P);
    const S = K.sculpt(makeSculpt(B));
    const { deep, rock, rockHi, rockLight, ash, ember } = mats;
    const xl = (mask & 8) ? 0.5 : 0.4;
    const xr = (mask & 2) ? 0.5 : 0.4;
    const zb = (mask & 4) ? 0.5 : 0.4;
    const zf = (mask & 1) ? 0.5 : 0.4;
    const cx = (xr - xl) / 2, cz = (zf - zb) / 2;
    const hx = (xr + xl) / 2, hz = (zf + zb) / 2;
    const v = (mask * 7 + 2) % 4;

    // 顶面：整块火山岩台，接邻居一侧铺到格边。
    S.box([cx, 1.00, cz], [hx, 0.014, hz], rock, { res: 0.012, rd: 0.010 });
    // 中央一块被烤裂的亮面。
    S.box([cx, 1.014, cz], [hx * 0.80, 0.008, hz * 0.80], rockHi, { res: 0.008, rd: 0.024 });
    // 焦黑角：一块压暗的灰烬。
    const ax = ((v * 5) % 3 - 1) * 0.17, az = ((v * 7) % 3 - 1) * 0.17;
    S.box([cx + ax, 1.022, cz + az], [0.085, 0.006, 0.060], ash, { res: 0.004, rd: 0.004 });
    // 顶面裂缝：一条细沟，其中一段露出余烬色。
    if (v % 2 === 0) S.tube([[cx - 0.26, 1.020, cz - 0.08], [cx - 0.04, 1.020, cz + 0.04], [cx + 0.20, 1.020, cz - 0.04]], 0.006, 0.004, deep, { res: 0.004 });
    if (v === 3) S.box([cx - 0.18, 1.021, cz + 0.12], [0.055, 0.003, 0.012], ember, { res: 0.003, rd: 0 });
    // 外沿压暗线：只画没有邻居的一侧，把岩台从地面「立」起来。
    if (!(mask & 1)) S.box([cx, 1.002, zf - 0.006], [hx, 0.004, 0.006], deep, { res: 0.004 });
    if (!(mask & 4)) S.box([cx, 1.002, -zb + 0.006], [hx, 0.004, 0.006], deep, { res: 0.004 });
    if (!(mask & 2)) S.box([xr - 0.006, 1.002, cz], [0.006, 0.004, hz], deep, { res: 0.004 });
    if (!(mask & 8)) S.box([-xl + 0.006, 1.002, cz], [0.006, 0.004, hz], deep, { res: 0.004 });
    S.bake();
    return B.finish({ cam: { target: [0, 0.52, 0], dist: 20, pitch: 1.30, yaw: 0 }, detail: 12 });
  }

  return {
    id: 'lava-terrain', name: '熔岩地心地形套件', seed: 3117,
    build(seed, part = 'floor') {
      return part === 'floor' ? floor() : wall(Number(part));
    },
  };
};
