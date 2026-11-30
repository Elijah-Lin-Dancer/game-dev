/* 熔岩地心休息篝火：火山岩火塘 + 橙火四帧
 * ink-studio 离线源，固定 seed；只产出透明 RGBA，不接运行时 3D。
 * 与 forge 的黑铁高脚火盆区分：低矮石环火塘，适合“坐下回血”的休息房。
 */
module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const P = [
    0x060303, 0x120807, 0x20120e, 0x2e1b14, 0x3c251a, 0x4c3022,
    0x5e3c2a, 0x734a34, 0x8a5a40, 0xa36d4e, 0xbc865f, 0xd8a87e,
    0x282422, 0x453c36, 0x6a5c50, 0x8f7c6a,
    0x6e1c08, 0xa8320c, 0xd85414, 0xf48424, 0xffb84a, 0xffe29a,
    0x3a0e06, 0x8a2a0c,
  ];
  const mats = {
    dark: { r: [0, 1] },
    basalt: { r: [2, 3, 4] },
    basaltLight: { r: [4, 5, 6] },
    iron: { r: [12, 13] },
    ironLight: { r: [13, 14] },
    ash: { r: [12, 15] },
    ember: { r: [16, 17], em: true },
    flame: { r: [17, 18], em: true },
    flameHot: { r: [19, 20], em: true },
    gold: { r: [20, 21], em: true },
    lava: { r: [22, 23], em: true },
    hot: { r: [21], em: true },
  };

  function build(frame) {
    const B = makeBuilder(6301, P);
    const S = K.sculpt(makeSculpt(B));
    const { dark, basalt, basaltLight, iron, ironLight, ash, ember, flame, flameHot, gold, lava, hot } = mats;
    const f = ((frame % 4) + 4) % 4;
    const lean = [-0.10, 0.05, 0.13, -0.04][f];
    const height = [0.38, 0.54, 0.46, 0.30][f];

    // 低矮火山岩火塘：八块粗石围一圈，缺口留出添柴口；不做高脚。
    for (let i = 0; i < 8; i += 1) {
      if (i === 5) continue;
      const a = i * Math.PI / 4 + 0.16;
      const x = Math.cos(a) * 0.50, z = Math.sin(a) * 0.38;
      S.rock([x, 0.12 + (i % 2) * 0.025, z], [0.20, 0.105, 0.15], i % 3 === 0 ? basaltLight : basalt, { res: 0.022, rd: 0.04 });
    }

    // 灰烬床、暗红余烬与交叉黑柴；柴面加两道熔岩裂纹。
    S.ball([0, 0.14, 0], [0.40, 0.065, 0.28], dark, { res: 0.03 });
    S.ball([0, 0.17, 0], [0.34, 0.055, 0.24], ash, { res: 0.025 });
    S.ball([-0.10, 0.18, 0.05], [0.17, 0.035, 0.13], ember, { res: 0.014 });
    S.ball([0.13, 0.18, -0.05], [0.14, 0.030, 0.11], ember, { res: 0.012 });
    S.tube([[-0.34, 0.20, -0.17], [0.34, 0.27, 0.14]], 0.085, 0.065, dark, { res: 0.02 });
    S.tube([[-0.32, 0.24, 0.16], [0.31, 0.22, -0.15]], 0.080, 0.060, dark, { res: 0.02 });
    S.box([-0.20, 0.24, 0.14], [0.10, 0.012, 0.02], lava, { res: 0.005 });
    S.box([0.13, 0.25, -0.13], [0.08, 0.011, 0.02], lava, { res: 0.005 });

    // 火塘边缘的铁箍和三颗铆钉，暗示这是可以坐下的安全火塘，不是机关。
    for (const sx of [-1, 1]) {
      S.tube([[sx * 0.55, 0.04, 0.24], [sx * 0.48, 0.22, 0.18]], 0.028, 0.016, iron, { res: 0.01 });
      S.box([sx * 0.52, 0.18, 0.20], [0.035, 0.018, 0.028], ironLight, { res: 0.006 });
    }
    S.box([-0.42, 0.16, -0.30], [0.05, 0.02, 0.03], gold, { res: 0.006 });
    S.box([0.38, 0.16, -0.28], [0.04, 0.018, 0.03], gold, { res: 0.006 });

    // 火焰三层锥体 + 高光芯，四帧改变高度和倾倒方向。
    S.lathe([lean * 0.30, 0.24, 0], height, t => 0.20 * (1 - t) + 0.02, flame, { res: 0.022 });
    S.lathe([lean * 0.40, 0.31, 0], height * 0.76, t => 0.12 * (1 - t) + 0.015, flameHot, { res: 0.018 });
    S.ball([lean * 0.55, 0.34 + height * 0.62, lean * 0.8], [0.055, 0.10, 0.05], hot, { res: 0.01 });
    // 两侧小火苗，避免四帧只有高度变化。
    for (const sx of [-1, 1]) {
      const h2 = height * (sx < 0 ? 0.55 : 0.40);
      S.lathe([sx * 0.22 + lean * 0.20, 0.22, 0.10], h2, t => 0.075 * (1 - t) + 0.01, flame, { res: 0.014 });
    }
    // 火星：四帧不同位置的小亮点。
    const sparks = [[-0.20, 0.62, 0.12], [0.18, 0.54, -0.06], [0.05, 0.70, 0.08]];
    for (const [x, y, z] of sparks) S.box([x + lean * 0.3, y + f * 0.01, z], [0.025, 0.025, 0.012], hot, { res: 0.005 });

    S.bake();
    return B.finish({
      cam: { target: [0, 0.55, 0.02], dist: 4.35, pitch: 0.15, yaw: 0.04 },
      detail: 16, dither: 0.18, radius: 4,
    });
  }

  return {
    id: 'g5-lava-rest', name: '熔岩休息篝火', seed: 6301,
    build(seed, part = 0) { return build(Number(part)); },
  };
};
