/* G5-40 章节通用宝箱：竹匣 / 沙金箱 / 旧铁箱。
 * 几何沿用熔核宝箱（同一套箱体 / 锁 / 开盖结构），只换调色板与光晕色，
 * 这样四章宝箱摆在一起是「同一工艺、不同材料」，不会各长各的。
 * ink-studio 离线源，固定 seed；只产出透明 RGBA。
 */
module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const PALETTES = {
    bamboo: {
      id: 'g5-bamboo-chest', name: '竹匣', seed: 6411, glow: [255, 198, 120, 0.14],
      P: [
        0x0a1206, 0x16220d, 0x223314, 0x30461c, 0x3f5a25, 0x4f6f2e,
        0x62863a, 0x7a9d4a, 0x9ab865, 0x3a2e1c, 0x5a462a,
        0x8a6a26, 0xb8923e, 0xd8b866,
        0x6a2a12, 0xc25a20, 0xe88a3a, 0xffc06a, 0xffe0a8, 0xfff0d0,
        0x3a1e0c, 0x8a4a1e, 0x6a5c40, 0xd8c08a,
      ],
    },
    desert: {
      id: 'g5-desert-chest', name: '沙金箱', seed: 6421, glow: [255, 214, 128, 0.13],
      P: [
        0x1a1208, 0x2c2113, 0x3f3220, 0x53432c, 0x67543a, 0x7d6848,
        0x94795a, 0xac8f6c, 0xc4a480, 0x5a4a2e, 0x7a6642,
        0x9a6a1a, 0xc89a32, 0xe8c25c,
        0x7a4a10, 0xc07a18, 0xe8a028, 0xffc456, 0xffe09a, 0xfff2c8,
        0x4a2c08, 0x9a5c14, 0x8a7a5c, 0xe8d4a8,
      ],
    },
    fort: {
      id: 'g5-fort-chest', name: '旧铁箱', seed: 6431, glow: [120, 160, 220, 0.0],
      P: [
        0x0b0c0f, 0x16181d, 0x222530, 0x30353f, 0x40464f, 0x525963,
        0x666d77, 0x7c838d, 0x939aa4, 0x2a2620, 0x423a30,
        0x6a5a2a, 0x9a8440, 0xc4aa62,
        0x6a2a10, 0x9a4018, 0xc25822, 0xe87838, 0xffa060, 0xffc890,
        0x3a1a08, 0x7a3414, 0x5a544a, 0xb0a890,
      ],
    },
  };

  function build(frame, variant) {
    const pal = PALETTES[variant] || PALETTES.bamboo;
    const P = pal.P;
    const B = makeBuilder(pal.seed, P);
    const S = K.sculpt(makeSculpt(B));
    const mats = {
      dark: { r: [0, 1] },
      basalt: { r: [2, 3] },
      basaltLight: { r: [4, 5] },
      basaltEdge: { r: [6, 7] },
      iron: { r: [9, 10] },
      gold: { r: [11, 12], em: true },
      goldHot: { r: [13], em: true },
      lavaDeep: { r: [14, 21], em: true },
      lava: { r: [15, 16], em: true },
      flame: { r: [17, 18], em: true },
      hot: { r: [19], em: true },
      ash: { r: [22] },
    };
    const { dark, basalt, basaltLight, basaltEdge, iron, gold, goldHot, lavaDeep, lava, flame, hot, ash } = mats;
    const open = ((frame % 2) + 2) % 2 === 1;

    // 底座：一圈黑石台，把箱子从熔岩地面上托起来。
    S.box([0, 0.06, 0], [0.78, 0.06, 0.48], dark, { res: 0.02, rd: 0.03 });
    S.box([0, 0.105, 0], [0.68, 0.035, 0.40], basalt, { res: 0.016, rd: 0.02 });

    // 箱体：黑曜石方箱，前面略窄，四角用金箍。
    S.box([0, 0.34, 0], [0.58, 0.25, 0.34], basalt, { res: 0.024, rd: 0.035 });
    S.box([0, 0.535, 0], [0.62, 0.05, 0.37], basaltEdge, { res: 0.018, rd: 0.02 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      S.box([sx * 0.54, 0.33, sz * 0.30], [0.035, 0.23, 0.035], gold, { res: 0.008 });
      S.box([sx * 0.54, 0.50, sz * 0.30], [0.045, 0.025, 0.045], goldHot, { res: 0.006 });
    }

    // 箱体正面横向金箍，和四角金箍一起把“箱子”框出来。
    S.box([0, 0.515, 0.356], [0.46, 0.022, 0.012], gold, { res: 0.006 });

    // 正面熔核锁：金环 + 黑曜石芯，左右各一道熔岩裂纹。
    S.ball([0, 0.37, 0.355], [0.115, 0.115, 0.028], gold, { res: 0.008, rd: 0.02 });
    S.ball([0, 0.37, 0.378], [0.070, 0.070, 0.018], dark, { res: 0.006, rd: 0.015 });
    S.box([0, 0.37, 0.392], [0.022, 0.055, 0.008], lava, { res: 0.004 });
    S.box([0, 0.37, 0.392], [0.048, 0.016, 0.008], lava, { res: 0.004 });
    for (const sx of [-1, 1]) {
      S.box([sx * 0.33, 0.32, 0.354], [0.018, 0.115, 0.012], lavaDeep, { res: 0.006 });
      S.box([sx * 0.24, 0.29, 0.356], [0.055, 0.012, 0.012], lavaDeep, { res: 0.005 });
    }

    // 侧面的铆钉和磨损金角，避免只从正面能看。
    for (const sx of [-1, 1]) {
      S.box([sx * 0.585, 0.32, 0.12], [0.012, 0.08, 0.018], lavaDeep, { res: 0.005 });
      S.box([sx * 0.585, 0.24, 0.12], [0.014, 0.014, 0.014], gold, { res: 0.005 });
    }

    if (!open) {
      // 合盖：厚石盖 + 金边，顶面三道凝灰脊；盖缝一线橙光。
      S.box([0, 0.66, 0], [0.64, 0.13, 0.39], basaltLight, { res: 0.02, rd: 0.025 });
      S.box([0, 0.77, 0], [0.57, 0.045, 0.33], basaltEdge, { res: 0.018, rd: 0.02 });
      for (const sx of [-0.22, 0, 0.22]) {
        S.box([sx * 0.62, 0.805, 0], [0.085, 0.018, 0.29], basalt, { res: 0.008, rd: 0.01 });
      }
      S.box([0, 0.585, 0.392], [0.55, 0.020, 0.012], lava, { res: 0.005 });
      S.box([0, 0.70, 0.392], [0.026, 0.17, 0.012], lavaDeep, { res: 0.005 });
      S.box([0, 0.66, 0.395], [0.055, 0.032, 0.014], goldHot, { res: 0.005 });
      // 盖顶的熔岩小孔：两颗，不对称。
      S.box([-0.16, 0.805, 0.12], [0.026, 0.015, 0.022], lava, { res: 0.005 });
      S.box([0.16, 0.805, -0.10], [0.018, 0.013, 0.018], flame, { res: 0.004 });
    } else {
      // 开盖：盖板立在箱后，内面朝前，露出黑腔和余烬。
      S.box([0, 0.76, -0.29], [0.64, 0.29, 0.06], basaltLight, { res: 0.022, rd: 0.02 });
      S.box([0, 1.02, -0.29], [0.57, 0.038, 0.08], basaltEdge, { res: 0.014, rd: 0.015 });
      S.box([0, 1.025, -0.355], [0.54, 0.030, 0.018], gold, { res: 0.006 });
      S.box([0, 1.045, -0.355], [0.05, 0.018, 0.016], goldHot, { res: 0.004 });
      for (const sx of [-1, 1]) S.ball([sx * 0.40, 0.57, -0.22], [0.05, 0.035, 0.035], gold, { res: 0.006, rd: 0.01 });
      S.box([0, 0.76, -0.22], [0.54, 0.24, 0.015], basalt, { res: 0.016 });
      S.box([0, 0.76, -0.201], [0.46, 0.20, 0.008], dark, { res: 0.010 });
      S.box([0, 0.76, -0.190], [0.42, 0.16, 0.006], basalt, { res: 0.006 });
      for (const sx of [-0.25, 0.25]) {
        S.box([sx, 0.76, -0.182], [0.014, 0.11, 0.008], lavaDeep, { res: 0.004 });
      }
      S.box([-0.06, 0.83, -0.181], [0.17, 0.012, 0.007], lava, { res: 0.004 });
      S.box([0.10, 0.71, -0.181], [0.12, 0.010, 0.007], flame, { res: 0.004 });
      // 开盖后仍保留的正面熔核锁，告诉玩家这是同一只箱子。
      S.ball([0, 0.37, 0.355], [0.105, 0.105, 0.026], gold, { res: 0.008, rd: 0.018 });
      S.ball([0, 0.37, 0.376], [0.060, 0.060, 0.016], dark, { res: 0.006, rd: 0.014 });
      S.box([0.026, 0.43, 0.388], [0.020, 0.050, 0.008], lavaDeep, { res: 0.004 });
      // 箱口：黑石沿 + 熔岩池底。
      S.box([0, 0.55, 0], [0.56, 0.050, 0.31], dark, { res: 0.018, rd: 0.02 });
      S.box([0, 0.525, 0], [0.47, 0.025, 0.245], lavaDeep, { res: 0.012, rd: 0.02 });
      S.box([0, 0.528, 0.02], [0.30, 0.012, 0.12], lava, { res: 0.006 });
      S.box([-0.10, 0.545, -0.04], [0.14, 0.010, 0.07], flame, { res: 0.005 });
      // 没拿走的几枚金币 / 金屑，给“已开箱”一个可读的残留。
      for (const [x, z] of [[-0.16, 0.08], [0.03, -0.05], [0.20, 0.09]]) {
        S.ball([x, 0.555, z], [0.045, 0.018, 0.035], gold, { res: 0.006, rd: 0.01 });
      }
      S.box([0.06, 0.570, -0.01], [0.025, 0.018, 0.018], goldHot, { res: 0.004 });
      // 盖沿垂下的金链 / 铰链。
      for (const sx of [-1, 1]) {
        S.tube([[sx * 0.40, 0.55, -0.10], [sx * 0.42, 0.99, -0.20]], 0.028, 0.018, iron, { res: 0.006 });
        S.box([sx * 0.42, 1.00, -0.20], [0.04, 0.04, 0.025], gold, { res: 0.006 });
      }
    }

    S.bake();
    return B.finish({
      cam: { target: [0, 0.58, 0.02], dist: 3.8, pitch: 0.17, yaw: 0.04 },
      detail: 17, dither: 0.16, radius: 4,
    });
  }

  return {
    id: 'g5-chapter-chest', name: '章节宝箱', seed: 6411,
    variants: PALETTES,
    build(seed, part = 0, variant = 'bamboo') { return build(Number(part), String(variant)); },
  };
};
