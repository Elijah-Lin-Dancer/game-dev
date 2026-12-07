/* 星火之巅休息房：星火堆 —— 白石环 + 淡紫白星火 + 悬浮星尘，四帧。
 * 与凡火区分：没有柴，火从石缝里长出来；颜色偏冷，亮度靠发光材质。
 */
module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const P = [
    0x05050a, 0x0c0c16, 0x141426, 0x1e1e36, 0x2a2a48, 0x3a3a5e,
    0x4e4e78, 0x666a92, 0x848cb0, 0xa8b0d0, 0xd0d8f0,
    0x2a2632, 0x3e3848, 0x564e64, 0x6e6680,
    0x5a4a8a, 0x7a68b0, 0x9a86d4, 0xbca8ec,
    0xa08cff, 0xc8b8ff, 0xe8dcff, 0xfff4ff,
    0xffd8a0, 0xfff0c8,
  ];
  const mats = {
    dark: { r: [0, 1] },
    voidDeep: { r: [2, 3] },
    voidMid: { r: [4, 5] },
    stone: { r: [11, 12] },
    stoneLight: { r: [13, 14] },
    starDeep: { r: [15, 16], em: true },
    star: { r: [17, 18], em: true },
    starHigh: { r: [19, 20], em: true },
    starCore: { r: [21, 22], em: true },
    stardustGold: { r: [23, 24], em: true },
  };

  function build(frame) {
    const B = makeBuilder(8301, P);
    const S = K.sculpt(makeSculpt(B));
    const { dark, voidDeep, voidMid, stone, stoneLight, starDeep, star, starHigh, starCore, stardustGold } = mats;
    const f = ((frame % 4) + 4) % 4;
    const lean = [-0.05, 0.04, 0.09, -0.02][f];
    const height = [0.30, 0.42, 0.36, 0.24][f];

    // 虚空基座：一块被磨平的深色石板，边缘淡出，避免在星空地板上突兀。
    S.ball([0, 0.08, 0], [0.56, 0.070, 0.42], dark, { res: 0.02 });
    S.ball([0, 0.11, 0], [0.48, 0.055, 0.35], voidDeep, { res: 0.018 });
    // 白石环：七块浅色石头，缺口朝向镜头，露出火心。
    for (let i = 0; i < 7; i += 1) {
      if (i === 1) continue;
      const a = i * Math.PI * 2 / 7 + 0.18;
      S.rock([Math.cos(a) * 0.44, 0.14, Math.sin(a) * 0.33], [0.17, 0.095, 0.14],
        i % 2 ? stone : stoneLight, { res: 0.018, rd: 0.04 });
    }

    // 石缝里的星火床：深紫底 + 亮紫余烬。
    S.ball([0, 0.155, 0], [0.30, 0.040, 0.23], voidMid, { res: 0.016 });
    S.ball([0, 0.175, 0], [0.22, 0.030, 0.17], starDeep, { res: 0.012 });
    S.ball([-0.07, 0.182, 0.04], [0.10, 0.018, 0.08], star, { res: 0.008 });

    // 星火：三层锥体，冷紫到近白；顶部有悬浮的星核。
    S.lathe([lean * 0.22, 0.19, 0], height, t => 0.17 * (1 - t) + 0.015, star, { res: 0.018 });
    S.lathe([lean * 0.34, 0.26, 0], height * 0.72, t => 0.10 * (1 - t) + 0.012, starHigh, { res: 0.014 });
    S.lathe([lean * 0.44, 0.32, 0], height * 0.44, t => 0.05 * (1 - t) + 0.008, starCore, { res: 0.010 });
    S.ball([lean * 0.5, 0.30 + height * 0.72, lean * 0.6], [0.045, 0.055, 0.04], starCore, { res: 0.008 });

    // 悬浮星尘：四帧错位的 5 颗小亮点，绕着星火上升。
    const dust = [
      [-0.26, 0.44, 0.14], [0.22, 0.52, -0.06], [-0.10, 0.62, 0.10],
      [0.16, 0.40, 0.18], [0.02, 0.72, 0.02],
    ];
    for (let i = 0; i < dust.length; i += 1) {
      const [x, y, z] = dust[i];
      const dy = (i % 2 ? 0.02 : -0.015) * f;
      S.box([x + lean * 0.2 + dy * 0.4, y + dy, z], [0.022, 0.022, 0.010],
        i % 3 === 0 ? stardustGold : starHigh, { res: 0.004 });
    }

    // 环外的两道旧刻痕：低调的圆环，说明这里被反复点火。
    for (let i = 0; i < 8; i += 1) {
      const a = i * Math.PI / 4 + 0.1;
      S.box([Math.cos(a) * 0.62, 0.09, Math.sin(a) * 0.47], [0.07, 0.010, 0.02], stoneLight, { res: 0.004 });
    }

    S.bake();
    return B.finish({
      cam: { target: [0, 0.48, 0.02], dist: 3.80, pitch: 0.18, yaw: 0.10 },
      detail: 16, dither: 0.20, radius: 4,
    });
  }

  return {
    id: 'g5-sky-rest', name: '星火堆', seed: 8301,
    build(seed, part = 0) { return build(Number(part)); },
  };
};
