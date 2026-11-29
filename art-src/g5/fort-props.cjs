/* 旧堡关键摆件：gate 守门石像 / rest 石环篝火
 * ink-studio 离线源，固定 seed；只产出透明 RGBA，不接运行时 3D。
 * 石像 48×64 单帧；篝火 48×64 × 4 帧火焰循环。
 */
module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const P = [
    0x070404, 0x150c08, 0x241610, 0x332018, 0x422a1e, 0x523424,
    0x64402b, 0x7a4e34, 0x966247, 0xb8805a, 0x6a2418, 0xb84a2c,
    0x2a2018, 0xd8b48c,
    0x4a4238, 0x807260, 0x322b24,
    0x6e4218, 0xc08a32, 0xffd479,
    0x8e2c10, 0xc85a1c, 0xf4a23c, 0xffdf8a,
  ];
  const mats = {
    dark: { r: [0, 1] },
    stone: { r: [14, 4, 3] },
    stoneLight: { r: [15, 14] },
    slate: { r: [14, 15] },
    wood: { r: [3, 4, 5] },
    gold: { r: [17, 18], em: true },
    goldHot: { r: [18, 19], em: true },
    ember: { r: [20, 21], em: true },
    flame: { r: [21, 22], em: true },
    flameHot: { r: [22, 23], em: true },
  };

  function gate() {
    const B = makeBuilder(5207, P);
    const S = K.sculpt(makeSculpt(B));
    const { dark, stone, stoneLight, gold, goldHot, slate } = mats;

    // 两级石台，底部压暗，和旧堡墙体色板一致。
    S.box([0, 0.055, 0], [0.92, 0.055, 0.56], dark, { res: 0.02, rd: 0.03 });
    S.box([0, 0.16, 0], [0.82, 0.10, 0.48], stone, { res: 0.025, rd: 0.03 });
    S.box([0, 0.27, 0], [0.68, 0.07, 0.38], stoneLight, { res: 0.02, rd: 0.02 });

    // 双腿 / 战裙 / 胸甲 / 肩甲，做成低重心守门姿态。
    for (const sx of [-1, 1]) {
      S.box([sx * 0.24, 0.62, 0], [0.17, 0.36, 0.17], stone, { res: 0.025, rd: 0.02 });
      S.box([sx * 0.24, 0.43, 0.14], [0.13, 0.12, 0.04], stoneLight, { res: 0.015 });
    }
    S.box([0, 0.78, 0.04], [0.40, 0.25, 0.22], stone, { res: 0.03, rd: 0.03 });
    S.box([0, 1.14, 0], [0.48, 0.34, 0.28], stone, { res: 0.03, rd: 0.03 });
    S.box([0, 1.17, 0.18], [0.38, 0.26, 0.10], stoneLight, { res: 0.025 });
    S.box([0, 0.90, 0.24], [0.18, 0.06, 0.04], goldHot, { res: 0.01 });
    for (const sx of [-1, 1]) {
      S.ball([sx * 0.54, 1.42, 0], [0.22, 0.16, 0.20], stoneLight, { res: 0.025 });
      S.tube([[sx * 0.50, 1.30, 0.02], [sx * 0.64, 0.92, 0.06]], 0.095, 0.065, stone, { res: 0.02 });
    }

    // 头 / 盔 / 双角 / 金色眼缝。
    S.box([0, 1.73, 0], [0.25, 0.24, 0.22], stone, { res: 0.025, rd: 0.02 });
    S.box([0, 1.88, 0], [0.20, 0.07, 0.19], stoneLight, { res: 0.02 });
    for (const sx of [-1, 1]) {
      S.tube([[sx * 0.20, 1.86, 0], [sx * 0.31, 2.00, 0], [sx * 0.28, 2.10, 0]], 0.045, 0.015, stoneLight, { res: 0.012 });
      S.box([sx * 0.095, 1.75, 0.225], [0.032, 0.026, 0.018], goldHot, { res: 0.006 });
    }
    S.tube([[0, 1.92, 0], [0, 2.16, 0]], 0.055, 0.012, stoneLight, { res: 0.012 });

    // 右手长矛，左手盾牌；矛尖和盾徽用金色，作为可交互提示。
    S.tube([[0.67, 0.18, 0.05], [0.67, 2.46, 0.05]], 0.030, 0.018, dark, { res: 0.012 });
    S.box([0.67, 2.52, 0.05], [0.06, 0.14, 0.035], gold, { res: 0.01 });
    S.ball([0.67, 2.70, 0.05], [0.04, 0.06, 0.03], goldHot, { res: 0.008 });
    S.ball([-0.66, 1.04, 0.16], [0.25, 0.38, 0.10], stoneLight, { res: 0.025, rd: 0.04 });
    S.box([-0.66, 1.06, 0.26], [0.16, 0.25, 0.04], slate, { res: 0.02 });
    S.box([-0.66, 1.06, 0.30], [0.045, 0.20, 0.02], goldHot, { res: 0.008 });
    S.box([-0.66, 1.06, 0.30], [0.12, 0.045, 0.02], goldHot, { res: 0.008 });

    // 台座铭文与风化缺口。
    S.box([0, 0.32, 0.36], [0.34, 0.03, 0.02], gold, { res: 0.006 });
    S.box([-0.52, 0.16, 0.34], [0.10, 0.02, 0.03], dark, { res: 0.006 });
    S.box([0.46, 1.48, 0.20], [0.06, 0.02, 0.03], dark, { res: 0.006 });

    S.bake();
    return B.finish({ cam: { target: [0, 1.28, 0.03], dist: 4.9, pitch: 0.10, yaw: 0.05 }, detail: 18, dither: 0.18, radius: 4 });
  }

  function rest(frame) {
    const B = makeBuilder(5208, P);
    const S = K.sculpt(makeSculpt(B));
    const { dark, stone, stoneLight, wood, ember, flame, flameHot, gold } = mats;
    const f = ((frame % 4) + 4) % 4;
    const lean = [-0.10, 0.05, 0.13, -0.04][f];
    const height = [0.30, 0.44, 0.36, 0.26][f];

    // 石环：8 块粗石围一圈，缺口留出添柴口。
    for (let i = 0; i < 8; i += 1) {
      if (i === 5) continue;
      const a = i * Math.PI / 4 + 0.16;
      const x = Math.cos(a) * 0.52, z = Math.sin(a) * 0.38;
      S.rock([x, 0.14 + (i % 2) * 0.03, z], [0.20, 0.13, 0.16], i % 3 === 0 ? stoneLight : stone, { res: 0.022, rd: 0.04 });
    }
    // 灰烬底 + 两根交叉柴。
    S.ball([0, 0.16, 0], [0.38, 0.08, 0.28], dark, { res: 0.03 });
    S.ball([0, 0.20, 0], [0.33, 0.07, 0.24], ember, { res: 0.025 });
    S.tube([[-0.38, 0.24, -0.18], [0.38, 0.30, 0.15]], 0.095, 0.075, wood, { res: 0.02 });
    S.tube([[-0.36, 0.27, 0.18], [0.34, 0.26, -0.16]], 0.09, 0.07, wood, { res: 0.02 });

    // 火焰：三层锥体 + 高光芯，4 帧改变高度和倾倒方向。
    S.lathe([lean * 0.30, 0.28, 0], height, t => 0.21 * (1 - t) + 0.02, flame, { res: 0.022 });
    S.lathe([lean * 0.38, 0.34, 0], height * 0.78, t => 0.13 * (1 - t) + 0.015, flameHot, { res: 0.018 });
    S.ball([lean * 0.55, 0.40 + height * 0.65, lean * 0.8], [0.055, 0.10, 0.05], flameHot, { res: 0.01 });
    // 火星与石面暖光。
    S.box([0.29, 0.16, 0.22], [0.05, 0.02, 0.03], gold, { res: 0.008 });
    S.box([-0.32, 0.16, -0.20], [0.04, 0.02, 0.03], ember, { res: 0.008 });

    S.bake();
    return B.finish({ cam: { target: [0, 0.38, 0.02], dist: 4.0, pitch: 0.12, yaw: 0.02 }, detail: 16, dither: 0.18, radius: 4 });
  }

  return {
    id: 'fort-props', name: '旧堡关键摆件', seed: 5207,
    build(seed, part = 'gate') {
      if (part === 'gate') return gate();
      return rest(Number(part));
    },
  };
};
