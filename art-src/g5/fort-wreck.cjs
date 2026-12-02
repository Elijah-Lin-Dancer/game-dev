/* 旧堡战斗房重型残骸：翻倒的手推车 / 倒塌武器架 / 破石磨。
 * 96×96 透明 RGBA，固定 seed；只做低矮地面陈设，不接碰撞 / 交互。
 */
module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const P = [
    0x070404, 0x150c08, 0x241610, 0x332018, 0x422a1e, 0x523424,
    0x64402b, 0x7a4e34, 0x966247, 0xb8805a, 0x6a2418, 0xb84a2c,
    0x2a2018, 0xd8b48c, 0x4a4238, 0x807260, 0x322b24,
    0x6e4218, 0xc08a32, 0xffd479,
    0x8e2c10, 0xc85a1c, 0xf4a23c, 0xffdf8a,
    0x343731, 0x565a50, 0x7f8274, 0xa8aa96, 0x7a3a20, 0xb85a2a,
    0x4b2a1c, 0x2c1b14,
  ];
  const mats = {
    dark: { r: [0, 1] },
    shade: { r: [2, 3] },
    wood: { r: [3, 4, 5] },
    woodLight: { r: [6, 7] },
    woodDark: { r: [31, 2] },
    stone: { r: [14, 15, 4] },
    stoneLight: { r: [15, 14] },
    stoneHi: { r: [14, 15] },
    iron: { r: [24, 25] },
    ironLight: { r: [25, 26] },
    rust: { r: [28, 29] },
    gold: { r: [17, 18], em: true },
    goldHot: { r: [18, 19], em: true },
    ember: { r: [20, 21], em: true },
    flame: { r: [21, 22], em: true },
  };

  function ring(S, cx, cy, cz, r, thick, mat, count = 12, skip = []) {
    for (let i = 0; i < count; i += 1) {
      const a0 = i / count * Math.PI * 2;
      const a1 = (i + 1) / count * Math.PI * 2;
      if (skip.indexOf(i) >= 0) continue;
      S.tube([
        [cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, cz],
        [cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, cz],
      ], thick, thick * 0.72, mat, { res: 0.012, rd: 0.02 });
    }
  }

  function wheel(S, cx, cy, cz, broken) {
    const { iron, ironLight, rust, woodDark, wood, goldHot } = mats;
    ring(S, cx, cy, cz, 0.34, 0.070, iron, 12, broken ? [1, 2, 8] : []);
    // 六根辐条；断轮少两根，避免所有轮子长得一样。
    const spokes = broken ? [0, 2, 3, 9] : [0, 2, 4, 6, 8, 10];
    for (const i of spokes) {
      const a = i / 12 * Math.PI * 2;
      S.tube([
        [cx, cy, cz],
        [cx + Math.cos(a) * 0.285, cy + Math.sin(a) * 0.285, cz],
      ], 0.034, 0.022, i % 2 ? woodDark : rust, { res: 0.008 });
    }
    S.ball([cx, cy, cz], [0.075, 0.075, 0.055], ironLight, { res: 0.010 });
    if (!broken) {
      S.box([cx + 0.27, cy + 0.15, cz], [0.12, 0.030, 0.050], wood, { res: 0.006 });
      S.box([cx - 0.27, cy - 0.15, cz], [0.12, 0.028, 0.045], goldHot, { res: 0.005 });
    }
  }

  function cart() {
    const B = makeBuilder(5601, P);
    const S = K.sculpt(makeSculpt(B));
    const { dark, shade, wood, woodLight, woodDark, stone, stoneLight, iron, rust, gold, goldHot } = mats;
    // 废弃手推车：车斗、两只侧轮、断辕、车上石料；轮子放在车斗外沿，避免俯视时被车板盖住。
    S.box([0, 0.50, 0], [1.04, 0.10, 0.42], wood, { res: 0.018, rd: 0.02 });
    for (const x of [-0.38, -0.12, 0.14, 0.40]) {
      S.box([x, 0.56, 0.20], [0.20, 0.045, 0.055], x < 0 ? woodLight : woodDark, { res: 0.008 });
      S.box([x, 0.56, -0.20], [0.20, 0.045, 0.055], x < 0 ? woodDark : woodLight, { res: 0.008 });
    }
    for (const sx of [-1, 1]) {
      S.box([sx * 0.52, 0.56, 0], [0.08, 0.16, 0.38], shade, { res: 0.008 });
    }
    // 车斗前沿挡板，缺口露出里面的石料。
    S.box([0.50, 0.58, 0.09], [0.07, 0.18, 0.18], woodDark, { res: 0.008 });
    S.box([0.50, 0.56, -0.16], [0.07, 0.14, 0.12], wood, { res: 0.006 });
    // 两只侧轮：轴线沿 z 方向；右轮断掉三节。
    wheel(S, 0, 0.42, -0.50, false);
    wheel(S, 0, 0.42, 0.50, true);
    S.tube([[0, 0.42, -0.56], [0, 0.42, 0.56]], 0.050, 0.030, iron, { res: 0.008 });
    // 车辕一根完整、一根断在地上。
    S.tube([[0.54, 0.39, 0.02], [0.94, 0.30, 0.04]], 0.058, 0.038, woodDark, { res: 0.010 });
    S.tube([[-0.52, 0.30, 0.16], [-0.86, 0.16, 0.26]], 0.050, 0.030, wood, { res: 0.008 });
    // 车上石料 / 麻袋，形成不规则的顶部轮廓。
    S.box([-0.22, 0.64, -0.02], [0.24, 0.12, 0.18], stone, { res: 0.010, rd: 0.02 });
    S.box([0.10, 0.63, 0.04], [0.20, 0.10, 0.16], stoneLight, { res: 0.008, rd: 0.02 });
    S.ball([0.28, 0.62, -0.10], [0.16, 0.10, 0.14], shade, { res: 0.010, rd: 0.03 });
    S.box([-0.58, 0.09, -0.16], [0.22, 0.035, 0.06], woodDark, { res: 0.005 });
    S.ball([-0.58, 0.07, -0.32], [0.035, 0.022, 0.030], gold, { res: 0.004 });
    S.box([0.42, 0.10, 0.30], [0.10, 0.025, 0.04], goldHot, { res: 0.004 });
    S.bake();
    return B.finish({ cam: { target: [0, 0.32, 0.02], dist: 3.2, pitch: 0.52, yaw: 0.42 }, detail: 18, dither: 0.18, radius: 4 });
  }

  function rack() {
    const B = makeBuilder(5602, P);
    const S = K.sculpt(makeSculpt(B));
    const { dark, shade, wood, woodDark, woodLight, iron, ironLight, rust, gold, stone } = mats;
    // 倒塌的武器架：两根立柱 + 双横梁先立起框架，三根长矛斜靠、矛尖高过横梁；破盾平放在右下地面。
    S.tube([[-0.54, 0.08, 0.02], [-0.61, 0.62, 0.02]], 0.075, 0.050, wood, { res: 0.012 });
    S.tube([[0.55, 0.08, -0.02], [0.48, 0.43, -0.02]], 0.065, 0.045, shade, { res: 0.010 });
    S.tube([[-0.62, 0.52, 0.02], [0.50, 0.45, -0.02]], 0.072, 0.048, woodLight, { res: 0.012 });
    S.tube([[-0.58, 0.31, 0.06], [0.44, 0.27, 0.02]], 0.055, 0.038, woodDark, { res: 0.010 });
    // 三根长矛：从地面斜靠到横梁上，矛尖形成向上的三个明确方向。
    const spears = [
      [[-0.43, 0.11, 0.18], [-0.32, 0.70, 0.22], woodLight, ironLight],
      [[-0.10, 0.11, 0.28], [0.15, 0.63, 0.30], wood, iron],
      [[0.23, 0.11, 0.36], [0.44, 0.53, 0.38], woodLight, ironLight],
    ];
    for (const [a, b, shaftMat, headMat] of spears) {
      S.tube([a, b], 0.034, 0.022, shaftMat, { res: 0.008 });
      // 三角矛尖：两条细铁脊收束到一点，避免方块头读成锤子。
      S.tube([[b[0] - 0.050, b[1] + 0.025, b[2]], [b[0], b[1] + 0.245, b[2]]], 0.026, 0.012, headMat, { res: 0.004 });
      S.tube([[b[0] + 0.050, b[1] + 0.025, b[2]], [b[0], b[1] + 0.245, b[2]]], 0.026, 0.012, headMat, { res: 0.004 });
      S.box([b[0], b[1] + 0.010, b[2]], [0.066, 0.032, 0.040], woodDark, { res: 0.004 });
    }
    // 一面破盾平放在右下地面：压扁成盘状，避免立起来读成车轮。
    S.ball([0.45, 0.055, 0.26], [0.27, 0.060, 0.21], iron, { res: 0.012, rd: 0.03 });
    S.ball([0.45, 0.075, 0.27], [0.19, 0.035, 0.15], woodLight, { res: 0.009 });
    S.ball([0.45, 0.095, 0.27], [0.035, 0.025, 0.035], gold, { res: 0.004 });
    // 散落石弹 / 断木，压住底部。
    S.ball([-0.38, 0.075, 0.34], [0.10, 0.055, 0.08], stone, { res: 0.009 });
    S.ball([-0.05, 0.07, -0.40], [0.09, 0.05, 0.07], stone, { res: 0.008 });
    S.box([-0.20, 0.07, 0.44], [0.25, 0.035, 0.05], wood, { res: 0.005 });
    S.bake();
    return B.finish({ cam: { target: [0, 0.36, 0.04], dist: 2.35, pitch: 0.46, yaw: 0.20 }, detail: 18, dither: 0.18, radius: 4 });
  }

  function mill() {
    const B = makeBuilder(5603, P);
    const S = K.sculpt(makeSculpt(B));
    const { dark, shade, stone, stoneLight, stoneHi, woodDark, iron, rust, goldHot } = mats;
    // 立在碎石上的破石磨：磨盘正面朝镜头，缺上方一角；中央轴孔 + 磨槽能读成石磨而不是车轮。
    ring(S, 0, 0.52, 0.05, 0.58, 0.080, stone, 16, [11, 12, 13]);
    ring(S, 0, 0.52, 0.10, 0.38, 0.040, stoneLight, 12, [8, 9, 10]);
    ring(S, 0, 0.52, 0.13, 0.18, 0.035, stoneHi, 8, [5, 6]);
    // 中轴孔与底部石座；磨盘略向后倒，靠在一堆碎石上。
    S.ball([0, 0.52, 0.11], [0.12, 0.12, 0.08], dark, { res: 0.012 });
    S.box([0, 0.12, 0.18], [0.48, 0.16, 0.40], stone, { res: 0.014, rd: 0.03 });
    S.box([0, 0.23, 0.16], [0.34, 0.08, 0.30], stoneLight, { res: 0.010, rd: 0.02 });
    // 断掉的半圈磨石倒在右侧，和完整盘面形成缺口。
    S.box([0.72, 0.18, 0.28], [0.38, 0.12, 0.30], stoneLight, { res: 0.014, rd: 0.02 });
    S.box([0.86, 0.25, 0.12], [0.22, 0.07, 0.20], stoneHi, { res: 0.008, rd: 0.02 });
    S.tube([[0.20, 0.55, 0.15], [0.64, 0.30, 0.22]], 0.045, 0.028, rust, { res: 0.008 });
    // 木楔、铁轴残段、四块碎石。
    S.box([-0.62, 0.10, 0.38], [0.24, 0.035, 0.05], woodDark, { res: 0.005 });
    S.tube([[-0.18, 0.58, 0.14], [0.16, 0.62, 0.20]], 0.030, 0.018, iron, { res: 0.006 });
    S.ball([-0.76, 0.075, 0.28], [0.11, 0.060, 0.09], stone, { res: 0.010 });
    S.ball([0.18, 0.07, -0.50], [0.10, 0.050, 0.08], stoneLight, { res: 0.009 });
    S.ball([-0.14, 0.065, 0.60], [0.09, 0.045, 0.07], stone, { res: 0.009 });
    S.box([0.54, 0.055, -0.38], [0.05, 0.020, 0.04], goldHot, { res: 0.004 });
    S.bake();
    return B.finish({ cam: { target: [0, 0.36, 0.04], dist: 2.8, pitch: 0.44, yaw: 0.06 }, detail: 18, dither: 0.18, radius: 4 });
  }

  return {
    id: 'g5-fort-wreck', name: '旧堡战斗房重型残骸', seed: 5601,
    build(seed, part = 'cart') {
      if (part === 'cart') return cart();
      if (part === 'rack') return rack();
      return mill();
    },
  };
};
