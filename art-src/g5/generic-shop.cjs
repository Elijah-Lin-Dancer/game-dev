/* 通用杂货摊：蓝白布棚 + 旧木柜台 + 蓝袍草帽摊主，单帧 64×64。
 * 给没有章色套件的隐藏 / 条件关一个真正的“摊位”，不再只有 villager2 + 三件悬浮货。
 * 结构与五章摊位对齐：地基 / 柜台 / 台面货 / 立柱 / 布棚 / 摊主；吊牌仍由运行时单独挂。
 */
module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const P = [
    0x060608, 0x10141c, 0x1a2330, 0x26364a, 0x36506a, 0x4a6a86, 0x6e8ea8, 0x9ab4c8,
    0x3a2a18, 0x5a3f22, 0x7a5730, 0x9b7442, 0xc19a5e, 0xdec18a, 0xf0ddb0,
    0x6e3418, 0x9c4e26, 0xc46a34, 0xe09150,
    0x2a3c3a, 0x3f5a54, 0x6d8a7a,
    0x6b3a2a, 0x8f5438, 0xb87a52, 0xd8a77a,
    0x3a2a1e, 0x5a3c28, 0x8a2f20, 0xd8c7a0,
  ];
  const mats = {
    dark: { r: [0, 1] },
    clothDeep: { r: [2, 3] },
    cloth: { r: [4, 5] },
    clothLight: { r: [6, 7] },
    woodDeep: { r: [8, 9] },
    wood: { r: [10, 11] },
    woodLight: { r: [12, 13] },
    woodPale: { r: [14] },
    clayDeep: { r: [15, 16] },
    clay: { r: [16, 17] },
    clayLight: { r: [17, 18] },
    iron: { r: [19, 20] },
    ironLight: { r: [20, 21] },
    skin: { r: [22, 23, 24] },
    skinLight: { r: [24, 25] },
    robe: { r: [2, 3, 4] },
    robeLight: { r: [5, 6] },
    straw: { r: [13, 14] },
    strawDeep: { r: [11, 12] },
    cream: { r: [14] },
    red: { r: [27, 28] },
  };

  function build() {
    const B = makeBuilder(7103, P);
    const S = K.sculpt(makeSculpt(B));
    const { dark, clothDeep, cloth, clothLight, woodDeep, wood, woodLight, woodPale,
      clayDeep, clay, clayLight, iron, ironLight, skin, skinLight, robe, robeLight,
      straw, strawDeep, cream, red } = mats;

    // 地基 + 旧木柜台：比五章摊位更朴素，台面留出三件悬浮货的中段。
    S.box([0, 0.06, 0], [0.82, 0.06, 0.46], dark, { res: 0.02, rd: 0.03 });
    S.box([0, 0.11, 0], [0.74, 0.035, 0.40], woodDeep, { res: 0.016, rd: 0.02 });
    S.box([0, 0.32, 0.02], [0.66, 0.24, 0.34], wood, { res: 0.024, rd: 0.03 });
    S.box([0, 0.50, 0.02], [0.72, 0.065, 0.40], woodLight, { res: 0.022, rd: 0.02 });

    // 柜台正面：竖向旧木板 + 两道铁箍 + 一块空白木牌（文字由运行时吊牌承担）。
    for (let i = 0; i < 7; i += 1) {
      S.box([-0.28 + i * 0.095, 0.28, 0.366], [0.075, 0.20, 0.014], i % 2 ? woodDeep : woodLight, { res: 0.006 });
    }
    for (const y of [0.18, 0.42]) {
      S.box([0, y, 0.374], [0.56, 0.020, 0.012], iron, { res: 0.006 });
    }
    S.box([0, 0.30, 0.382], [0.18, 0.10, 0.012], woodDeep, { res: 0.008, rd: 0.01 });
    S.box([0, 0.30, 0.392], [0.13, 0.07, 0.008], woodPale, { res: 0.006 });
    S.box([0, 0.30, 0.399], [0.055, 0.028, 0.006], clothDeep, { res: 0.004 });

    // 两侧柜脚，和五章摊位保持同一落地基线。
    for (const sx of [-1, 1]) {
      S.box([sx * 0.62, 0.32, 0.35], [0.038, 0.22, 0.028], woodDeep, { res: 0.006 });
      S.box([sx * 0.62, 0.46, 0.365], [0.060, 0.030, 0.018], iron, { res: 0.005 });
    }

    // 后墙：旧木横板，不抢布棚；中央挂一小块蓝染布标。
    S.box([0, 0.55, -0.30], [0.66, 0.30, 0.06], woodDeep, { res: 0.02, rd: 0.03 });
    for (const y of [0.43, 0.55, 0.67]) {
      S.box([0, y, -0.265], [0.62, 0.020, 0.020], wood, { res: 0.005 });
    }
    S.box([0, 0.58, -0.245], [0.20, 0.22, 0.012], clothDeep, { res: 0.006, rd: 0.01 });
    S.box([0, 0.58, -0.238], [0.14, 0.16, 0.008], clothLight, { res: 0.004 });
    S.box([0.0, 0.58, -0.232], [0.065, 0.075, 0.006], cream, { res: 0.003 });

    // 台面货：左侧陶罐、右侧竹篮和一串干果；中段留给三件货。
    S.box([-0.38, 0.57, 0.05], [0.11, 0.10, 0.09], clay, { res: 0.007, rd: 0.01 });
    S.box([-0.38, 0.625, 0.05], [0.09, 0.018, 0.075], clayLight, { res: 0.004 });
    S.ball([0.34, 0.54, 0.08], [0.075, 0.075, 0.06], straw, { res: 0.006, rd: 0.01 });
    S.box([0.34, 0.60, 0.08], [0.12, 0.025, 0.06], strawDeep, { res: 0.004 });
    for (const [x, z] of [[0.18, 0.02], [0.24, 0.10], [0.30, 0.04]]) {
      S.ball([x, 0.49, z], [0.018, 0.018, 0.018], red, { res: 0.004, rd: 0.004 });
    }

    // 摊主：蓝袍 + 草帽，站在柜台后；脸用肤色块和深色眉眼，640 下也能认人。
    const zBody = 0.02, zHead = 0.46, zFace = 0.80;
    S.box([0, 0.55, zBody], [0.30, 0.20, 0.18], robe, { res: 0.020, rd: 0.02 });
    S.box([0, 0.55, zBody + 0.14], [0.20, 0.15, 0.020], robeLight, { res: 0.012 });
    S.box([0, 0.535, zBody + 0.155], [0.22, 0.050, 0.012], straw, { res: 0.006 });
    for (const sx of [-1, 1]) {
      S.box([sx * 0.22, 0.55, zBody + 0.15], [0.065, 0.12, 0.080], robe, { res: 0.008, rd: 0.01 });
      S.box([sx * 0.22, 0.50, zBody + 0.24], [0.055, 0.040, 0.040], skin, { res: 0.006, rd: 0.008 });
    }
    S.box([0, 0.735, zBody + 0.10], [0.13, 0.18, 0.12], robe, { res: 0.010, rd: 0.02 });
    S.box([0, 0.955, zHead], [0.235, 0.220, 0.125], dark, { res: 0.012, rd: 0.025 });
    // 草帽：宽檐 + 圆顶，帽檐压在额头上。
    S.box([0, 1.090, zHead + 0.02], [0.30, 0.024, 0.20], straw, { res: 0.010, rd: 0.02 });
    S.box([0, 1.112, zHead + 0.01], [0.22, 0.032, 0.16], strawDeep, { res: 0.008, rd: 0.02 });
    S.box([0, 1.140, zHead], [0.15, 0.026, 0.13], straw, { res: 0.006, rd: 0.01 });
    S.box([0, 1.025, zHead + 0.10], [0.235, 0.030, 0.025], clothDeep, { res: 0.005 });
    // 脸：方脸、深色眉眼、鼻影、短须。
    S.box([0, 0.940, zFace], [0.185, 0.125, 0.030], skinLight, { res: 0.006, rd: 0.018 });
    S.box([0, 0.985, zFace + 0.020], [0.150, 0.020, 0.012], skin, { res: 0.004 });
    for (const sx of [-1, 1]) {
      S.box([sx * 0.058, 0.952, zFace + 0.026], [0.035, 0.020, 0.010], dark, { res: 0.003 });
      S.box([sx * 0.058, 0.985, zFace + 0.026], [0.055, 0.010, 0.008], clothDeep, { res: 0.003 });
    }
    S.box([0, 0.910, zFace + 0.026], [0.030, 0.028, 0.010], skin, { res: 0.003 });
    S.box([0, 0.880, zFace + 0.024], [0.080, 0.018, 0.012], dark, { res: 0.003 });
    // 领口与腰带。
    S.box([0, 0.700, zBody + 0.12], [0.28, 0.055, 0.018], straw, { res: 0.006 });
    S.box([0, 0.780, zBody + 0.08], [0.20, 0.10, 0.14], robe, { res: 0.010, rd: 0.02 });

    // 蓝白布棚：7 条竖布，蓝色 / 米白交替；前檐做下垂的扇贝边。
    for (let i = 0; i < 7; i += 1) {
      const x = -0.33 + i * 0.11;
      const c = i % 2 === 0 ? cloth : cream;
      const e = i % 2 === 0 ? clothLight : straw;
      S.box([x, 1.200, 0.02], [0.105, 0.060, 0.40], c, { res: 0.008, rd: 0.01 });
      S.box([x, 1.155, 0.225], [0.105, 0.065, 0.025], e, { res: 0.006, rd: 0.012 });
      S.box([x, 1.125, 0.240], [0.070, 0.025, 0.014], i % 2 === 0 ? cream : clothDeep, { res: 0.004 });
    }
    S.box([0, 1.238, 0.02], [0.78, 0.020, 0.40], woodDeep, { res: 0.010 });
    S.box([0, 1.252, 0.02], [0.74, 0.010, 0.36], clothDeep, { res: 0.006 });

    // 四根木柱：前后各一对；棚下形成明确的摊位空间。
    for (const sx of [-1, 1]) {
      for (const z of [0.24, -0.18]) {
        S.box([sx * 0.60, 0.84, z], [0.032, 0.64, 0.048], woodDeep, { res: 0.008 });
        S.box([sx * 0.60, 1.135, z + 0.02], [0.060, 0.030, 0.070], iron, { res: 0.006 });
      }
    }
    // 棚角挂两盏小陶灯，给蓝棚一点暖色。
    for (const sx of [-1, 1]) {
      S.tube([[sx * 0.48, 1.15, 0.24], [sx * 0.48, 1.08, 0.24]], 0.014, 0.006, iron, { res: 0.003 });
      S.ball([sx * 0.48, 1.03, 0.26], [0.055, 0.065, 0.055], clayLight, { res: 0.006, rd: 0.01 });
      S.box([sx * 0.48, 0.985, 0.26], [0.035, 0.018, 0.035], strawDeep, { res: 0.003 });
    }

    // 左侧一捆备用木牌，右侧一只木箱，压住“杂货摊”的来路。
    S.box([-0.48, 0.16, 0.34], [0.14, 0.18, 0.10], woodLight, { res: 0.006, rd: 0.01 });
    S.box([0.48, 0.17, 0.30], [0.16, 0.20, 0.15], woodDeep, { res: 0.008, rd: 0.01 });
    S.box([0.48, 0.28, 0.30], [0.17, 0.025, 0.16], woodPale, { res: 0.004 });

    S.bake();
    return B.finish({
      cam: { target: [0, 0.64, 0.04], dist: 4.55, pitch: 0.17, yaw: 0.08 },
      detail: 17, dither: 0.16, radius: 4,
    });
  }
  return { id: 'g5-generic-shop', name: '通用杂货摊', seed: 7103, build };
};
