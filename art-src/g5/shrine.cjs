/* 沙海 / 沉水神殿石龛：同一石龛结构的两套主题材质
 * ink-studio 离线源，固定 seed；只产出透明 RGBA，不接运行时 3D。
 * desert：砂岩、日盘、三色祈愿石；sunken：湿青石、珍珠、珊瑚与浅水。
 */
module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const DESERT = [
    0x100a07, 0x26170e, 0x3e2617, 0x5a3922, 0x7a5232, 0x9c6b42,
    0xba8758, 0xd8aa72, 0xf0cd96, 0x6a4a32, 0x8e6a48,
    0x0b0906, 0x2a2018, 0x1e5a5a, 0x2f8a86, 0x7ad8c8, 0xd8fff2,
    0x7a1e12, 0xc84622, 0xf08a3a, 0xffcf7a,
    0x6a2c12, 0x9c4a24, 0xe0b060,
  ];
  const SUNKEN = [
    0x04080a, 0x0c1719, 0x152a2e, 0x1e3e42, 0x2a565a, 0x3a7274,
    0x4e9290, 0x6ab8b0, 0x9fe0d4, 0x2a3030, 0x4a5c58,
    0x020506, 0x0a1214, 0x1e4a7a, 0x4a8ac8, 0x8ad8ff, 0xe0ffff,
    0x8a3a5a, 0xd86a8a, 0xffb0c0, 0xffe0e8,
    0x6a4a32, 0x9a7a4a, 0xc8b090,
  ];

  // G5-38：竹林（青竹 + 纸灯）与熔岩（黑曜石 + 熔芯）两套同结构变体。
  const BAMBOO = [
    0x0a0f08, 0x18220f, 0x243316, 0x33471d, 0x445e26, 0x567532,
    0x6b8c3e, 0x86a850, 0xa6c46a, 0x2a2a18, 0x45452a,
    0x050806, 0x101a10, 0x2f6b2a, 0x54a03c, 0x8ad06a, 0xd8f0b0,
    0x8a2a18, 0xd85a2a, 0xff9a4a, 0xffd89a,
    0x6a5a32, 0xa08a4a, 0xd8c07a,
  ];
  const LAVA = [
    0x080506, 0x140c0e, 0x211316, 0x2f1b1e, 0x402528, 0x543034,
    0x6a3c40, 0x8a4a44, 0xab5f4a, 0x1a1416, 0x2e2224,
    0x030203, 0x0a0507, 0x8a2a08, 0xd8500c, 0xff8a1a, 0xffd26a,
    0x7a1a10, 0xc83a12, 0xf07a1e, 0xffc25a,
    0x3a2a22, 0x5c463a, 0x8a6a52,
  ];

  function build(seed, variant) {
    const sunken = variant === 'sunken';
    const bamboo = variant === 'bamboo';
    const lava = variant === 'lava';
    const P = sunken ? SUNKEN : bamboo ? BAMBOO : lava ? LAVA : DESERT;
    const B = makeBuilder(seed, P);
    const S = K.sculpt(makeSculpt(B));

    const mats = sunken ? {
      dark: { r: [0, 1] },
      stone: { r: [2, 3, 4] },
      stoneLight: { r: [5, 6] },
      stoneEdge: { r: [7, 8] },
      slate: { r: [9, 10] },
      pearl: { r: [15, 16], em: true },
      blue: { r: [13, 14], em: true },
      coral: { r: [17, 18], em: true },
      coralLight: { r: [19, 20], em: true },
      sand: { r: [21, 22] },
    } : bamboo ? {
      dark: { r: [0, 1] },
      stone: { r: [2, 3, 4] },
      stoneLight: { r: [5, 6, 7] },
      stoneEdge: { r: [8, 7] },
      slate: { r: [9, 10] },
      sun: { r: [19, 20], em: true },
      sunHot: { r: [20, 8], em: true },
      gemRed: { r: [17, 18], em: true },
      gemTeal: { r: [14, 15], em: true },
      gemGold: { r: [19, 20], em: true },
      sand: { r: [9, 10] },
      bamboo: { r: [3, 4, 5] },
      bambooLight: { r: [6, 7] },
      leaf: { r: [13, 14, 15] },
    } : lava ? {
      dark: { r: [0, 1] },
      stone: { r: [2, 3, 4] },
      stoneLight: { r: [5, 6] },
      stoneEdge: { r: [7, 8] },
      slate: { r: [9, 10] },
      sun: { r: [14, 15], em: true },
      sunHot: { r: [16, 15], em: true },
      gemRed: { r: [13, 14], em: true },
      gemTeal: { r: [15, 16], em: true },
      gemGold: { r: [19, 20], em: true },
      sand: { r: [9, 10] },
      ember: { r: [13, 14, 15], em: true },
    } : {
      dark: { r: [0, 1] },
      stone: { r: [2, 3, 4] },
      stoneLight: { r: [5, 6, 7] },
      stoneEdge: { r: [8, 7] },
      slate: { r: [9, 10] },
      sun: { r: [23, 22], em: true },
      sunHot: { r: [22, 8], em: true },
      gemRed: { r: [17, 18], em: true },
      gemTeal: { r: [14, 15], em: true },
      gemGold: { r: [19, 20], em: true },
      sand: { r: [9, 10] },
    };
    const { dark, stone, stoneLight, stoneEdge, slate, sand } = mats;
    const post = bamboo ? mats.bamboo : stone;
    const postLight = bamboo ? mats.bambooLight : stoneLight;

    // 三级石台：最底层压暗，第二级承重，第三级收成祭台。
    S.box([0, 0.055, 0], [1.02, 0.08, 0.62], dark, { res: 0.018, rd: 0.02 });
    S.box([0, 0.14, 0], [0.88, 0.10, 0.52], stone, { res: 0.022, rd: 0.02 });
    S.box([0, 0.255, 0], [0.72, 0.08, 0.42], stoneLight, { res: 0.018, rd: 0.02 });
    // 风蚀缺口，避免四边完全对称。
    S.ball([-0.50, 0.10, 0.18], [0.10, 0.045, 0.08], dark, { res: 0.012 });
    S.ball([0.46, 0.18, -0.18], [0.08, 0.04, 0.07], dark, { res: 0.012 });

    // 两侧短柱 + 柱头，托住横梁，形成可读的“龛”轮廓。
    for (const sx of [-1, 1]) {
      if (bamboo) {
        // 竹竿：细圆柱 + 三道竹节环，顶端留斜切口
        S.tube([[sx * 0.40, 0.24, -0.03], [sx * 0.40, 1.06, -0.03]], 0.085, 0.070, post, { res: 0.012 });
        for (const gy of [0.42, 0.66, 0.90]) {
          S.tube([[sx * 0.40, gy - 0.012, -0.03], [sx * 0.40, gy + 0.012, -0.03]], 0.098, 0.098, postLight, { res: 0.006 });
        }
      } else {
        S.box([sx * 0.40, 0.62, -0.04], [0.18, 0.78, 0.24], stone, { res: 0.022, rd: 0.02 });
        S.box([sx * 0.40, 1.04, -0.02], [0.24, 0.10, 0.28], stoneLight, { res: 0.018, rd: 0.02 });
        S.box([sx * 0.40, 0.28, 0.03], [0.24, 0.10, 0.30], stoneLight, { res: 0.016, rd: 0.02 });
      }
      // 柱身竖向刻槽。
      S.box([sx * 0.40, 0.62, 0.105], [0.024, 0.56, 0.02], slate, { res: 0.008 });
      S.box([sx * 0.34, 0.62, 0.10], [0.018, 0.48, 0.015], stoneEdge, { res: 0.006 });
    }
    // 横梁和顶盖：中央高、两端低，顶部留出日盘 / 珍珠位。
    S.box([0, 1.14, -0.04], [0.96, 0.12, 0.30], stone, { res: 0.022, rd: 0.02 });
    S.box([0, 1.22, -0.02], [0.72, 0.07, 0.24], stoneLight, { res: 0.018, rd: 0.02 });
    S.box([0, 1.30, -0.06], [0.52, 0.10, 0.20], stone, { res: 0.018, rd: 0.02 });

    // 背板：深色内凹，衬出中央祭台和三色祈愿石。
    S.box([0, 0.76, -0.16], [0.50, 0.62, 0.06], dark, { res: 0.02, rd: 0.01 });
    S.box([0, 0.76, -0.13], [0.40, 0.50, 0.02], slate, { res: 0.012 });

    // 中央祭台：短足、台面、前沿金线。
    S.box([0, 0.38, 0.02], [0.40, 0.20, 0.26], stone, { res: 0.018, rd: 0.02 });
    S.box([0, 0.50, 0.02], [0.46, 0.06, 0.30], stoneLight, { res: 0.012, rd: 0.01 });
    S.box([0, 0.535, 0.19], [0.32, 0.025, 0.02], sunken ? mats.blue : mats.sun, { res: 0.006 });

    // 三色祈愿石：左红、中青、右金（沉水版改为珊瑚 / 蓝 / 珍珠）。
    const gemMats = sunken
      ? [mats.coral, mats.blue, mats.pearl]
      : [mats.gemRed, mats.gemTeal, mats.gemGold];
    for (let i = 0; i < 3; i += 1) {
      const x = [-0.15, 0, 0.15][i];
      S.box([x, 0.57, 0.08], [0.11, 0.055, 0.11], stoneLight, { res: 0.008, rd: 0.01 });
      S.ball([x, 0.645, 0.08], [0.045, 0.055, 0.045], gemMats[i], { res: 0.006 });
      // 托座上的短光柱，让三选一在 48px 下也能读出三个亮点。
      S.tube([[x, 0.70, 0.08], [x, 0.775, 0.08]], 0.008, 0.002, gemMats[i], { res: 0.003 });
    }

    // 顶部主题：沙漠日盘 / 沉水珍珠。
    if (bamboo) {
      // 纸灯：暖色灯罩 + 上下木盖，挂在横梁正中
      S.box([0, 1.40, 0.02], [0.28, 0.030, 0.14], slate, { res: 0.008 });
      S.ball([0, 1.52, 0.02], [0.155, 0.130, 0.110], mats.sun, { res: 0.010 });
      S.ball([0, 1.52, 0.02], [0.100, 0.088, 0.090], mats.sunHot, { res: 0.008 });
      S.box([0, 1.625, 0.02], [0.19, 0.028, 0.11], slate, { res: 0.008 });
      // 竹叶：两片斜叶从横梁两端探出
      for (const sx of [-1, 1]) {
        S.tube([[sx * 0.30, 1.22, 0.02], [sx * 0.52, 1.34, 0.08], [sx * 0.62, 1.30, 0.10]], 0.030, 0.004, mats.leaf, { res: 0.008 });
      }
      // 台前茶盏
      S.ball([0.26, 0.10, 0.30], [0.075, 0.045, 0.065], stoneEdge, { res: 0.012 });
      S.ball([0.26, 0.125, 0.30], [0.050, 0.020, 0.042], mats.leaf, { res: 0.008 });
    } else if (lava) {
      // 熔芯：黑曜石盆座 + 悬浮火团 + 四道上升余烬
      S.box([0, 1.30, -0.02], [0.34, 0.10, 0.22], dark, { res: 0.010 });
      S.ball([0, 1.45, -0.02], [0.19, 0.16, 0.13], mats.ember, { res: 0.010 });
      S.ball([0, 1.45, -0.02], [0.11, 0.10, 0.09], mats.sunHot, { res: 0.008 });
      for (let i = 0; i < 4; i += 1) {
        const a = i * Math.PI / 2 + 0.4;
        const x = Math.cos(a) * 0.16, z = Math.sin(a) * 0.12;
        S.tube([[x, 1.56, z], [x * 1.25, 1.68, z * 1.25]], 0.014, 0.002, mats.ember, { res: 0.005 });
      }
      // 台前熔渣池
      S.ball([0, 0.075, 0.30], [0.40, 0.022, 0.16], mats.ember, { res: 0.016 });
      S.ball([0, 0.082, 0.30], [0.28, 0.010, 0.10], mats.sunHot, { res: 0.010 });
      // 台身熔缝
      for (const sx of [-1, 1]) {
        S.tube([[sx * 0.18, 0.30, 0.19], [sx * 0.10, 0.42, 0.20], [sx * 0.16, 0.50, 0.19]], 0.012, 0.004, mats.ember, { res: 0.005 });
      }
    } else if (sunken) {
      S.ball([0, 1.44, -0.02], [0.20, 0.20, 0.08], mats.pearl, { res: 0.01 });
      S.ball([0, 1.44, 0.01], [0.12, 0.12, 0.06], mats.blue, { res: 0.008 });
      // 珍珠托座与两侧珊瑚。
      S.box([0, 1.34, -0.06], [0.24, 0.06, 0.14], stoneLight, { res: 0.008 });
      for (const sx of [-1, 1]) {
        S.tube([[sx * 0.24, 1.30, -0.02], [sx * 0.31, 1.45, 0.02], [sx * 0.28, 1.56, 0.02]], 0.035, 0.012, mats.coral, { res: 0.008 });
        S.tube([[sx * 0.24, 1.30, -0.02], [sx * 0.36, 1.36, 0.03], [sx * 0.40, 1.46, 0.02]], 0.028, 0.009, mats.coralLight, { res: 0.007 });
      }
      // 台前浅水：不改变可走格，只做视觉水洼。
      S.ball([0, 0.075, 0.30], [0.44, 0.025, 0.18], mats.blue, { res: 0.02 });
      S.ball([0, 0.082, 0.30], [0.34, 0.012, 0.12], mats.pearl, { res: 0.012 });
    } else {
      // 日盘：扁平金盘 + 八道短光刺。
      S.ball([0, 1.44, -0.02], [0.21, 0.21, 0.07], mats.sun, { res: 0.01 });
      S.ball([0, 1.44, 0.01], [0.11, 0.11, 0.05], mats.sunHot, { res: 0.008 });
      S.box([0, 1.34, -0.06], [0.26, 0.06, 0.14], stoneLight, { res: 0.008 });
      for (let i = 0; i < 8; i += 1) {
        const a = i * Math.PI / 4;
        const x1 = Math.cos(a) * 0.14, y1 = 1.44 + Math.sin(a) * 0.14;
        const x2 = Math.cos(a) * 0.32, y2 = 1.44 + Math.sin(a) * 0.32;
        S.tube([[x1, y1, -0.015], [x2, y2, -0.015]], 0.018, 0.004, mats.sun, { res: 0.005 });
      }
      // 基座前沙堆。
      S.ball([-0.34, 0.07, 0.30], [0.24, 0.04, 0.14], sand, { res: 0.015 });
      S.ball([0.34, 0.06, 0.29], [0.20, 0.035, 0.12], sand, { res: 0.015 });
    }

    // 裂纹 / 珊瑚小枝：两边各一点，避免大面积同色。
    S.tube([[-0.23, 0.82, -0.105], [-0.14, 0.90, -0.105]], 0.012, 0.006, dark, { res: 0.004 });
    S.tube([[0.17, 0.66, -0.105], [0.23, 0.58, -0.105]], 0.010, 0.005, dark, { res: 0.004 });
    if (bamboo) {
      // 纸灯：暖色灯罩 + 上下木盖，挂在横梁正中
      S.box([0, 1.40, 0.02], [0.28, 0.030, 0.14], slate, { res: 0.008 });
      S.ball([0, 1.52, 0.02], [0.155, 0.130, 0.110], mats.sun, { res: 0.010 });
      S.ball([0, 1.52, 0.02], [0.100, 0.088, 0.090], mats.sunHot, { res: 0.008 });
      S.box([0, 1.625, 0.02], [0.19, 0.028, 0.11], slate, { res: 0.008 });
      // 竹叶：两片斜叶从横梁两端探出
      for (const sx of [-1, 1]) {
        S.tube([[sx * 0.30, 1.22, 0.02], [sx * 0.52, 1.34, 0.08], [sx * 0.62, 1.30, 0.10]], 0.030, 0.004, mats.leaf, { res: 0.008 });
      }
      // 台前茶盏
      S.ball([0.26, 0.10, 0.30], [0.075, 0.045, 0.065], stoneEdge, { res: 0.012 });
      S.ball([0.26, 0.125, 0.30], [0.050, 0.020, 0.042], mats.leaf, { res: 0.008 });
    } else if (lava) {
      // 熔芯：黑曜石盆座 + 悬浮火团 + 四道上升余烬
      S.box([0, 1.30, -0.02], [0.34, 0.10, 0.22], dark, { res: 0.010 });
      S.ball([0, 1.45, -0.02], [0.19, 0.16, 0.13], mats.ember, { res: 0.010 });
      S.ball([0, 1.45, -0.02], [0.11, 0.10, 0.09], mats.sunHot, { res: 0.008 });
      for (let i = 0; i < 4; i += 1) {
        const a = i * Math.PI / 2 + 0.4;
        const x = Math.cos(a) * 0.16, z = Math.sin(a) * 0.12;
        S.tube([[x, 1.56, z], [x * 1.25, 1.68, z * 1.25]], 0.014, 0.002, mats.ember, { res: 0.005 });
      }
      // 台前熔渣池
      S.ball([0, 0.075, 0.30], [0.40, 0.022, 0.16], mats.ember, { res: 0.016 });
      S.ball([0, 0.082, 0.30], [0.28, 0.010, 0.10], mats.sunHot, { res: 0.010 });
      // 台身熔缝
      for (const sx of [-1, 1]) {
        S.tube([[sx * 0.18, 0.30, 0.19], [sx * 0.10, 0.42, 0.20], [sx * 0.16, 0.50, 0.19]], 0.012, 0.004, mats.ember, { res: 0.005 });
      }
    } else if (sunken) {
      for (const sx of [-1, 1]) {
        S.tube([[sx * 0.48, 0.18, 0.16], [sx * 0.56, 0.30, 0.22], [sx * 0.52, 0.40, 0.20]], 0.022, 0.008, mats.coral, { res: 0.006 });
      }
    }

    S.bake();
    return B.finish({
      cam: { target: [0, 0.92, 0.02], dist: 4.6, pitch: 0.12, yaw: 0.04 },
      detail: 18, dither: 0.18, radius: 4,
    });
  }

  return {
    id: 'g5-shrine', name: '沙海 / 沉水石龛', seed: 6101,
    build(seed, variant = 'desert') {
      return build(seed, variant);
    },
  };
};
