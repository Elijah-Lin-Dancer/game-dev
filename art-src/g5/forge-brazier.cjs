/* 熔炉核心火盆：熔岩主题石铁火盆
 * ink-studio 离线源，固定 seed；只产出透明 RGBA，不接运行时 3D。
 * 未燃单帧；点燃 4 帧火焰循环。与旧堡石色板区分：黑铁、火山岩、橙红火。
 */
module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const P = [
    0x060303, 0x120807, 0x20120e, 0x2e1b14, 0x3c251a, 0x4c3022,
    0x5e3c2a, 0x734a34, 0x8a5a40, 0xa36d4e, 0xbc865f, 0xd8a87e,
    0x282422, 0x453c36, 0x6a5c50, 0x8f7c6a,
    0x6e1c08, 0xa8320c, 0xd85414, 0xf48424, 0xffb84a, 0xffe29a,
    0xd8c8b0, 0x4a140c,
  ];
  const mats = {
    dark: { r: [0, 1] },
    basalt: { r: [2, 3, 4] },
    basaltLight: { r: [4, 5, 6] },
    iron: { r: [12, 13] },
    ironLight: { r: [13, 14] },
    ash: { r: [12, 15] },
    ember: { r: [16, 17], em: true },
    flame: { r: [18, 19], em: true },
    flameHot: { r: [20, 21], em: true },
    gold: { r: [20, 21], em: true },
    hot: { r: [21], em: true },
  };

  function brazier(frame, lit) {
    const B = makeBuilder(5212, P);
    const S = K.sculpt(makeSculpt(B));
    const { dark, basalt, basaltLight, iron, ironLight, ash, ember, flame, flameHot, gold, hot } = mats;
    const f = ((frame % 4) + 4) % 4;
    const lean = [-0.12, 0.04, 0.13, -0.03][f];
    const height = [0.42, 0.56, 0.47, 0.34][f];

    // 底座：黑铁底盘 + 火山岩墩，四只短脚把它从地面抬起来。
    S.box([0, 0.055, 0], [0.82, 0.07, 0.52], dark, { res: 0.02, rd: 0.02 });
    S.box([0, 0.16, 0], [0.52, 0.11, 0.34], basalt, { res: 0.02, rd: 0.02 });
    S.box([0, 0.26, 0], [0.38, 0.08, 0.26], basaltLight, { res: 0.018, rd: 0.02 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      S.tube([[sx * 0.31, 0.03, sz * 0.20], [sx * 0.26, 0.20, sz * 0.17]], 0.050, 0.032, iron, { res: 0.015 });
    }

    // 中柱：铁箍束住火山岩，往上承托火盆。
    S.lathe([0, 0.44, 0], 0.30, [0.19, 0.15, 0.12], iron, { res: 0.02 });
    for (const y of [0.38, 0.50]) S.torus([0, y, 0], 0.19, 0.022, ironLight, { res: 0.012 });
    S.box([0, 0.50, 0.15], [0.08, 0.05, 0.02], gold, { res: 0.006 });

    // 火盆：下窄上宽的火山岩盆，黑铁口沿，盆内铺灰与炭。
    S.lathe([0, 0.61, 0], 0.17, [0.28, 0.36, 0.45], basalt, { res: 0.022, rd: 0.02 });
    S.lathe([0, 0.76, 0], 0.055, [0.36, 0.33, 0.29], ash, { res: 0.016 });
    S.torus([0, 0.785, 0], 0.455, 0.050, iron, { res: 0.018 });
    S.torus([0, 0.805, 0], 0.435, 0.018, ironLight, { res: 0.012 });

    // 口沿铆钉与盆身的熔岩裂纹。
    for (let i = 0; i < 4; i += 1) {
      const a = i * Math.PI / 2 + 0.20;
      S.box([Math.cos(a) * 0.44, 0.81, Math.sin(a) * 0.40], [0.035, 0.018, 0.028], gold, { res: 0.006 });
    }
    S.box([-0.24, 0.66, 0.24], [0.10, 0.014, 0.02], ember, { res: 0.005 });
    S.box([0.18, 0.60, -0.25], [0.07, 0.012, 0.02], ember, { res: 0.005 });
    S.box([0.34, 0.17, 0.18], [0.06, 0.012, 0.02], hot, { res: 0.005 });

    // 炭床：灰上几块黑炭，边缘留橙红火心；未燃也有余温。
    S.ball([0, 0.795, 0.02], [0.31, 0.035, 0.24], dark, { res: 0.02 });
    S.ball([-0.12, 0.805, 0.04], [0.13, 0.025, 0.10], ember, { res: 0.012 });
    S.ball([0.14, 0.805, -0.06], [0.11, 0.022, 0.09], ember, { res: 0.012 });
    S.box([-0.08, 0.81, 0.11], [0.05, 0.012, 0.04], hot, { res: 0.005 });
    // 交叉木柴，烧到发黑。
    S.tube([[-0.28, 0.80, -0.12], [0.27, 0.82, 0.10]], 0.055, 0.045, dark, { res: 0.015 });
    S.tube([[-0.24, 0.82, 0.12], [0.25, 0.81, -0.11]], 0.050, 0.040, dark, { res: 0.015 });

    if (lit) {
      // 主火焰：三层锥体 + 高光芯，4 帧改变倾斜和高度。
      S.lathe([lean * 0.24, 0.82, 0], height, t => 0.205 * (1 - t) + 0.012, flame, { res: 0.022 });
      S.lathe([lean * 0.32, 0.86, 0], height * 0.78, t => 0.125 * (1 - t) + 0.010, flameHot, { res: 0.018 });
      S.ball([lean * 0.48, 0.88 + height * 0.60, lean * 0.7], [0.052, 0.095, 0.048], hot, { res: 0.01 });
      // 两侧小火苗，让火盆不是一根蜡烛。
      S.lathe([0.16 + lean * 0.08, 0.81, 0.06], height * 0.52, t => 0.09 * (1 - t) + 0.008, flame, { res: 0.016 });
      S.lathe([-0.17 + lean * 0.10, 0.81, -0.04], height * 0.40, t => 0.075 * (1 - t) + 0.007, ember, { res: 0.014 });
      // 飞散火星。
      S.box([0.24 + lean * 0.4, 0.92 + height * 0.8, 0.03], [0.026, 0.018, 0.016], hot, { res: 0.005 });
      S.box([-0.18 + lean * 0.2, 0.96 + height * 0.6, 0.10], [0.018, 0.014, 0.012], gold, { res: 0.004 });
    } else {
      // 未燃：冷灰、黑炭、少量暗红余烬，不加暖光。
      S.box([0.15, 0.81, 0.12], [0.03, 0.012, 0.02], ember, { res: 0.005 });
      S.box([-0.16, 0.80, -0.10], [0.02, 0.010, 0.018], ember, { res: 0.004 });
    }

    S.bake();
    return B.finish({ cam: { target: [0, 0.55, 0.02], dist: 3.55, pitch: 0.14, yaw: 0.03 }, detail: 18, dither: 0.18, radius: 4 });
  }

  return {
    id: 'forge-brazier', name: '熔炉核心火盆', seed: 5212,
    build(seed, part = 'unlit') {
      if (part === 'unlit') return brazier(0, false);
      return brazier(Number(part), true);
    },
  };
};