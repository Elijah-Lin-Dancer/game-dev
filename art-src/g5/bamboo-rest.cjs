/* 竹林休息房：竹炉茶灶，陶炉 + 铁壶 + 四帧蒸汽 / 炉火。
 * 与熔岩火塘区分：低矮陶炉、竹席、茶壶，气质是「坐下喝碗茶」。
 */
module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const P = [
    0x060805, 0x11180d, 0x1c2a18, 0x2e4528, 0x486338, 0x68884a, 0x94ad68, 0xc0d494,
    0x3a2a18, 0x5a3f22, 0x7a5730, 0x9b7442, 0xc19a5e, 0xdec18a, 0xf0ddb0,
    0x6e3418, 0x9c4e26, 0xc46a34, 0xe09150,
    0x2a2c28, 0x3f443a, 0x62685a, 0x8a907e,
    0x6b3a2a, 0x8f5438, 0xb87a52, 0xd8a77a,
    0x3a2a1e, 0x5a3c28, 0x8a2f20, 0xd8c7a0,
  ];
  const mats = {
    dark: { r: [0, 1] },
    bambooDeep: { r: [2, 3] },
    bamboo: { r: [4, 5] },
    bambooLight: { r: [6, 7] },
    leaf: { r: [5, 6] },
    wood: { r: [9, 10, 11] },
    woodLight: { r: [12, 13] },
    straw: { r: [13, 14] },
    clayDeep: { r: [15, 16] },
    clay: { r: [16, 17] },
    clayLight: { r: [17, 18] },
    iron: { r: [19, 20] },
    ironLight: { r: [20, 21] },
    ironHigh: { r: [21, 22] },
    skin: { r: [23, 24, 25] },
    cream: { r: [30] },
    red: { r: [29] },
    tea: { r: [26, 27] },
  };

  function build(frame) {
    const B = makeBuilder(7201, P);
    const S = K.sculpt(makeSculpt(B));
    const { dark, bambooDeep, bamboo, bambooLight, leaf, wood, woodLight, straw, clayDeep, clay, clayLight, iron, ironLight, ironHigh, cream, red, tea } = mats;
    const f = ((frame % 4) + 4) % 4;
    const flameH = [0.055, 0.085, 0.070, 0.045][f];
    const steamX = [-0.04, 0.04, 0.01, -0.03][f];

    // 竹席底座：低矮，像一张可以坐下来歇脚的席子。
    S.box([0, 0.05, 0], [0.60, 0.045, 0.36], bambooDeep, { res: 0.016, rd: 0.02 });
    S.box([0, 0.060, 0.02], [0.56, 0.030, 0.32], wood, { res: 0.010, rd: 0.01 });
    for (let i = 0; i < 7; i += 1) {
      S.box([-0.23 + i * 0.08, 0.082, 0.17], [0.032, 0.010, 0.11], i % 2 ? straw : woodLight, { res: 0.004 });
    }
    // 两只好在炉边喝的茶杯，放在席子前沿，给「坐下」一个明确的动作对象。
    for (const sx of [-1, 1]) {
      S.ball([sx * 0.27, 0.125, 0.30], [0.026, 0.020, 0.026], cream, { res: 0.003 });
      S.box([sx * 0.27, 0.142, 0.30], [0.018, 0.006, 0.018], straw, { res: 0.002 });
    }

    // 陶炉：方形矮炉，正面留炉口；比圆球更像茶灶，也更适合 48px。
    S.box([0, 0.20, 0.02], [0.34, 0.26, 0.28], clay, { res: 0.016, rd: 0.02 });
    S.box([0, 0.33, 0.02], [0.40, 0.045, 0.32], clayLight, { res: 0.012, rd: 0.015 });
    S.box([0, 0.10, 0.02], [0.38, 0.030, 0.30], clayDeep, { res: 0.010, rd: 0.01 });
    // 炉口：黑框 + 炭床 + 小火苗。
    S.box([0, 0.13, 0.300], [0.20, 0.12, 0.025], dark, { res: 0.006 });
    S.box([0, 0.13, 0.318], [0.13, 0.08, 0.014], clayDeep, { res: 0.004 });
    S.box([0, 0.10, 0.330], [0.10, 0.035, 0.012], red, { res: 0.004 });
    S.lathe([0, 0.105, 0.336], flameH, t => 0.055 * (1 - t) + 0.007, clayLight, { res: 0.008 });
    S.lathe([-0.03, 0.10, 0.340], flameH * 0.55, t => 0.032 * (1 - t) + 0.005, cream, { res: 0.006 });
    // 炉口两侧的陶耳。
    for (const sx of [-1, 1]) {
      S.box([sx * 0.20, 0.19, 0.255], [0.045, 0.030, 0.030], clayLight, { res: 0.005 });
    }
    // 炉脚：四只短陶足，避免整块浮在席子上。
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      S.box([sx * 0.13, 0.08, sz * 0.10], [0.055, 0.06, 0.05], clayDeep, { res: 0.005 });
    }

    // 铁壶：扁圆壶身、提梁、短嘴和壶盖；壶身不挡炉口。
    S.ball([0, 0.52, 0.02], [0.17, 0.105, 0.15], iron, { res: 0.012, rd: 0.02 });
    S.box([0, 0.585, 0.02], [0.13, 0.022, 0.12], ironLight, { res: 0.006 });
    S.ball([0, 0.605, 0.02], [0.050, 0.022, 0.050], ironHigh, { res: 0.005 });
    S.tube([[0.10, 0.53, 0.24], [0.26, 0.57, 0.28]], 0.025, 0.014, iron, { res: 0.005 });
    S.tube([[-0.12, 0.58, 0.18], [0, 0.66, 0.18], [0.12, 0.58, 0.18]], 0.016, 0.008, ironLight, { res: 0.004 });

    // 茶托、茶杯和竹茶则；放在炉边，给休息房一点生活气。
    S.box([0.29, 0.12, 0.11], [0.14, 0.030, 0.11], wood, { res: 0.006, rd: 0.01 });
    S.ball([0.29, 0.16, 0.11], [0.040, 0.030, 0.032], cream, { res: 0.004 });
    S.box([0.29, 0.19, 0.11], [0.028, 0.010, 0.028], straw, { res: 0.003 });
    S.tube([[-0.32, 0.17, 0.15], [-0.22, 0.26, 0.18]], 0.018, 0.010, bambooLight, { res: 0.004 });
    S.box([-0.28, 0.12, 0.14], [0.10, 0.020, 0.08], bamboo, { res: 0.004 });

    // 蒸汽：四帧不同弯向的三段细线，只画在壶嘴上方。
    const sx = steamX;
    S.tube([[0.25, 0.58, 0.28], [0.30 + sx, 0.65, 0.27], [0.25 + sx, 0.73, 0.27]], 0.012, 0.006, cream, { res: 0.004 });
    S.tube([[0.25, 0.73, 0.27], [0.21 + sx, 0.80, 0.27], [0.25, 0.87, 0.27]], 0.010, 0.004, straw, { res: 0.003 });
    S.box([0.23 + sx, 0.90, 0.27], [0.020, 0.020, 0.010], cream, { res: 0.003 });
    // 炉边两颗小炭火，四帧错位。
    S.box([-0.18 + f * 0.01, 0.20, 0.10], [0.020, 0.015, 0.010], clayLight, { res: 0.003 });
    S.box([0.16, 0.17 + f * 0.008, -0.02], [0.018, 0.014, 0.010], cream, { res: 0.003 });

    S.bake();
    return B.finish({
      cam: { target: [0, 0.50, 0.02], dist: 3.55, pitch: 0.15, yaw: 0.12 },
      detail: 16, dither: 0.18, radius: 4,
    });
  }

  return {
    id: 'g5-bamboo-rest', name: '竹炉茶灶', seed: 7201,
    build(seed, part = 0) { return build(Number(part)); },
  };
};
