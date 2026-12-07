/* 沙海休息房：沙炕暖灶 —— 砂岩矮台 + 铜壶 + 干草垫 + 四帧炭火。
 * 与竹林茶灶区分：没有陶炉/竹席，而是被风磨圆的砂岩台，边上压着干草与半壶水。
 */
module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const P = [
    0x0a0704, 0x191009, 0x2a1b0f, 0x3d2817, 0x513620, 0x69472b,
    0x8a6038, 0xa87a48, 0xc49a60, 0xdcb87e, 0xf0d6a2,
    0x2a2420, 0x413932, 0x5c5044, 0x776858,
    0x6a3418, 0x8f4a22, 0xb56630, 0xd88a48, 0xf0aa66,
    0x5c2a12, 0x8a3a14, 0xc45818, 0xf07a20, 0xffb054, 0xffe0a0,
    0x8a6a3a, 0xb8904c, 0xd8b46a, 0xf0d89a,
  ];
  const mats = {
    dark: { r: [0, 1] },
    sandDeep: { r: [2, 3] },
    sand: { r: [4, 5] },
    sandLight: { r: [6, 7] },
    sandHigh: { r: [8, 9] },
    cream: { r: [9, 10] },
    stone: { r: [12, 13] },
    stoneLight: { r: [13, 14] },
    copperDeep: { r: [15, 16] },
    copper: { r: [17, 18] },
    copperLight: { r: [19] },
    emberDeep: { r: [20, 21] },
    ember: { r: [22, 23], em: true },
    flame: { r: [24], em: true },
    flameHot: { r: [25], em: true },
    straw: { r: [26, 27] },
    strawLight: { r: [28, 29] },
  };

  function build(frame) {
    const B = makeBuilder(8101, P);
    const S = K.sculpt(makeSculpt(B));
    const { dark, sandDeep, sand, sandLight, sandHigh, cream, stone, stoneLight,
      copperDeep, copper, copperLight, emberDeep, ember, flame, flameHot, straw, strawLight } = mats;
    const f = ((frame % 4) + 4) % 4;
    const lean = [-0.06, 0.05, 0.10, -0.03][f];
    const height = [0.26, 0.34, 0.30, 0.21][f];

    // 被风磨圆的沙岩矮台：三块大石拼一圈，贴合沙海「半埋在沙里」的读法。
    S.ball([0, 0.10, 0], [0.62, 0.10, 0.46], sandDeep, { res: 0.02, rd: 0.04 });
    S.ball([0, 0.14, 0], [0.56, 0.075, 0.40], sand, { res: 0.018, rd: 0.03 });
    for (let i = 0; i < 5; i += 1) {
      const a = i * Math.PI * 2 / 5 + 0.3;
      S.rock([Math.cos(a) * 0.50, 0.17, Math.sin(a) * 0.36], [0.20, 0.10, 0.16],
        i % 2 ? stone : stoneLight, { res: 0.020, rd: 0.05 });
      S.box([Math.cos(a) * 0.50, 0.240 + i * 0.004, Math.sin(a) * 0.36],
        [0.10, 0.012, 0.08], sandHigh, { res: 0.006 });
    }
    // 台面中央的炭床与暗红余烬。
    S.ball([0, 0.19, 0], [0.24, 0.040, 0.19], emberDeep, { res: 0.02 });
    S.ball([0, 0.212, 0], [0.19, 0.030, 0.15], ember, { res: 0.014 });
    S.ball([-0.08, 0.222, 0.05], [0.10, 0.020, 0.08], flameHot, { res: 0.010 });
    S.box([0.10, 0.220, -0.04], [0.08, 0.016, 0.07], ember, { res: 0.008 });

    // 交叉的两根干柴，末端压在石缝里。
    S.tube([[-0.34, 0.22, -0.16], [0.33, 0.29, 0.15]], 0.060, 0.045, emberDeep, { res: 0.018 });
    S.tube([[-0.31, 0.26, 0.17], [0.30, 0.24, -0.14]], 0.056, 0.042, stoneLight, { res: 0.018 });
    S.box([-0.18, 0.28, 0.14], [0.09, 0.010, 0.018], ember, { res: 0.004 });
    S.box([0.14, 0.27, -0.12], [0.07, 0.009, 0.016], ember, { res: 0.004 });

    // 火焰：两层锥体 + 高光芯，四帧改变高度与倾倒方向。
    S.lathe([lean * 0.26, 0.24, 0], height, t => 0.17 * (1 - t) + 0.014, flame, { res: 0.016 });
    S.lathe([lean * 0.34, 0.30, 0], height * 0.78, t => 0.10 * (1 - t) + 0.010, flameHot, { res: 0.012 });
    S.ball([lean * 0.5, 0.28 + height * 0.62, lean * 0.6], [0.042, 0.070, 0.038], cream, { res: 0.008 });
    for (const sx of [-1, 1]) {
      const h2 = height * (sx < 0 ? 0.46 : 0.34);
      S.lathe([sx * 0.19 + lean * 0.16, 0.22, 0.10], h2, t => 0.065 * (1 - t) + 0.007, flame, { res: 0.010 });
    }

    // 台边的干草垫：三束压扁的枯草，给「能坐下」一个落点。
    for (let i = 0; i < 3; i += 1) {
      S.box([-0.40 + i * 0.045, 0.19 + i * 0.012, 0.19], [0.16, 0.014, 0.09], i % 2 ? straw : strawLight, { res: 0.006 });
    }
    S.box([-0.36, 0.23, 0.21], [0.05, 0.012, 0.05], strawLight, { res: 0.004 });

    // 铜壶：扁圆壶身 + 提梁 + 短嘴，半埋在沙里（壶底不画全）。
    S.ball([0.50, 0.42, -0.20], [0.16, 0.11, 0.14], copperDeep, { res: 0.010, rd: 0.02 });
    S.ball([0.50, 0.478, -0.20], [0.125, 0.032, 0.11], copper, { res: 0.008 });
    S.ball([0.50, 0.502, -0.20], [0.045, 0.019, 0.045], copperLight, { res: 0.004 });
    S.tube([[0.36, 0.42, -0.09], [0.21, 0.46, -0.03]], 0.026, 0.013, copper, { res: 0.004 });
    S.tube([[0.36, 0.49, -0.14], [0.50, 0.58, -0.18], [0.64, 0.49, -0.20]], 0.015, 0.007, copperLight, { res: 0.004 });
    // 壶身一块暖色反光，火光落在铜面上。
    S.ball([0.42, 0.455, -0.13], [0.035, 0.045, 0.025], copperLight, { res: 0.004 });
    // 卷起的毛毯：给「坐下」一个明确对象，也让左侧不空。
    S.tube([[-0.48, 0.26, 0.26], [-0.10, 0.24, 0.32]], 0.105, 0.085, straw, { res: 0.012 });
    S.tube([[-0.48, 0.26, 0.26], [-0.10, 0.24, 0.32]], 0.055, 0.045, sandLight, { res: 0.008 });
    S.box([-0.40, 0.31, 0.27], [0.10, 0.020, 0.09], copperDeep, { res: 0.005 });

    // 火星：四帧不同位置的小亮点，向上飘。
    const sparks = [[-0.14, 0.52, 0.10], [0.16, 0.46, -0.04], [0.02, 0.62, 0.06]];
    for (const [x, y, z] of sparks) S.box([x + lean * 0.3, y + f * 0.012, z], [0.022, 0.022, 0.010], cream, { res: 0.004 });

    S.bake();
    return B.finish({
      cam: { target: [0, 0.45, 0.02], dist: 3.85, pitch: 0.18, yaw: 0.10 },
      detail: 16, dither: 0.18, radius: 4,
    });
  }

  return {
    id: 'g5-desert-rest', name: '沙炕暖灶', seed: 8101,
    build(seed, part = 0) { return build(Number(part)); },
  };
};
