/* 旧堡普通 / 精英战斗房的低矮地面杂物：断兵、铁链、裂盔、碎砖。
 * ink-studio 离线源，固定 seed；只产出透明 RGBA。
 * 设计目标：贴地、无碰撞、无交互提示，只把大块空战场补出“打过仗 / 住过人”的痕迹。
 */
module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const P = [
    0x070404, 0x150c08, 0x241610, 0x332018, 0x422a1e, 0x523424,
    0x64402b, 0x7a4e34, 0x966247, 0xb8805a, 0x6a2418, 0xb84a2c,
    0x2a2018, 0xd8b48c, 0x4a4238, 0x807260, 0x322b24,
    0x6e4218, 0xc08a32, 0xffd479,
    0x8e2c10, 0xc85a1c, 0xf4a23c, 0xffdf8a,
    0x343731, 0x565a50, 0x7f8274, 0xa8aa96, 0x7a3a20, 0xb85a2a,
  ];
  const mats = {
    dark: { r: [0, 1] },
    shade: { r: [2, 3] },
    stone: { r: [14, 15, 4] },
    stoneLight: { r: [15, 14] },
    stoneHi: { r: [14, 15] },
    wood: { r: [3, 4, 5] },
    woodDark: { r: [2, 3] },
    iron: { r: [24, 25] },
    ironLight: { r: [25, 26] },
    rust: { r: [28, 29] },
    gold: { r: [17, 18], em: true },
    goldHot: { r: [18, 19], em: true },
    ember: { r: [20, 21], em: true },
    flame: { r: [21, 22], em: true },
  };

  function pebbles(S, arr) {
    for (const [x, z, s, mat] of arr) {
      S.rock([x, 0.030, z], [s, s * 0.28, s * 0.72], mat, { res: 0.010, rd: 0.02 });
    }
  }

  function blade() {
    const B = makeBuilder(5501, P);
    const S = K.sculpt(makeSculpt(B));
    const { dark, stone, wood, woodDark, iron, ironLight, rust, goldHot } = mats;
    // 断矛：一根斜跨长杆 + 叶形矛头 + 两道铁箍；没有十字护手，避免读成镐。
    S.tube([[-0.56, 0.075, 0.28], [0.38, 0.060, -0.12]], 0.046, 0.030, wood, { res: 0.012 });
    S.tube([[-0.18, 0.080, 0.11], [0.04, 0.075, 0.00]], 0.054, 0.032, iron, { res: 0.010 });
    S.tube([[-0.48, 0.078, 0.23], [-0.38, 0.076, 0.17]], 0.050, 0.028, rust, { res: 0.008 });
    S.box([0.38, 0.065, -0.12], [0.20, 0.026, 0.055], ironLight, { res: 0.008 });
    S.box([0.50, 0.070, -0.18], [0.11, 0.018, 0.040], goldHot, { res: 0.006 });
    S.box([-0.55, 0.078, 0.28], [0.06, 0.020, 0.025], dark, { res: 0.004 });
    // 旁边一段断刃 / 铁片，补“打过仗”的散落感。
    S.box([0.02, 0.055, 0.42], [0.24, 0.022, 0.06], iron, { res: 0.006 });
    S.box([0.16, 0.060, 0.36], [0.08, 0.018, 0.04], rust, { res: 0.004 });
    pebbles(S, [[-0.42, 0.42, 0.09, stone], [0.28, 0.26, 0.07, stone], [0.46, 0.16, 0.05, stone]]);
    S.bake();
    return B.finish({ cam: { target: [0, 0.12, 0.02], dist: 2.9, pitch: 0.78, yaw: 0.18 }, detail: 17, dither: 0.18, radius: 3 });
  }

  function chain() {
    const B = makeBuilder(5502, P);
    const S = K.sculpt(makeSculpt(B));
    const { shade, stone, iron, ironLight, rust, gold, ember } = mats;
    // 三圈半埋的铁链，圈与圈不等大，避免像规则圆环。
    const loops = [
      [0.02, 0.12, 0.32, 0.22, 0.9],
      [-0.29, 0.08, 0.24, 0.18, 0.65],
      [0.30, 0.20, 0.20, 0.15, 0.55],
    ];
    for (const [cx, cz, rx, rz, a] of loops) {
      for (let i = 0; i < 10; i += 1) {
        const a0 = i / 10 * Math.PI * 2, a1 = (i + 1) / 10 * Math.PI * 2;
        S.tube([[cx + Math.cos(a0) * rx, 0.075, cz + Math.sin(a0) * rz],
          [cx + Math.cos(a1) * rx, 0.075, cz + Math.sin(a1) * rz]], 0.035 * a, 0.020 * a, (i % 3 === 0 ? rust : iron), { res: 0.008 });
      }
    }
    // 钩子与两枚锈金链环，给一眼可辨的“链”轮廓。
    S.tube([[0.36, 0.085, 0.18], [0.46, 0.11, 0.26], [0.42, 0.12, 0.37], [0.33, 0.10, 0.39]], 0.032, 0.010, ironLight, { res: 0.006 });
    S.box([0.02, 0.10, -0.26], [0.18, 0.030, 0.035], rust, { res: 0.006 });
    S.box([-0.22, 0.09, 0.10], [0.14, 0.026, 0.030], ironLight, { res: 0.006 });
    pebbles(S, [[0.16, 0.30, 0.09, stone], [-0.38, -0.20, 0.07, stone]]);
    S.box([0.42, 0.06, -0.12], [0.045, 0.020, 0.035], ember, { res: 0.005 });
    S.bake();
    return B.finish({ cam: { target: [0, 0.12, 0.02], dist: 2.9, pitch: 0.78, yaw: 0.12 }, detail: 16, dither: 0.18, radius: 3 });
  }

  function helm() {
    const B = makeBuilder(5503, P);
    const S = K.sculpt(makeSculpt(B));
    const { dark, shade, stone, stoneLight, stoneHi, gold, ember, rust, ironLight } = mats;
    // 压扁的旧头盔：上半圆顶、面甲缝、断掉的护鼻、半截盔缨。
    S.ball([-0.06, 0.18, 0.02], [0.42, 0.30, 0.34], stone, { res: 0.020, rd: 0.04 });
    S.box([-0.06, 0.12, 0.28], [0.40, 0.16, 0.10], stoneLight, { res: 0.012 });
    S.box([-0.06, 0.18, 0.34], [0.28, 0.055, 0.028], dark, { res: 0.006 });
    S.box([-0.06, 0.10, 0.385], [0.05, 0.16, 0.025], stoneHi, { res: 0.006 });
    S.box([-0.06, 0.43, 0.02], [0.06, 0.12, 0.26], rust, { res: 0.008 });
    S.box([-0.06, 0.53, 0.02], [0.045, 0.06, 0.18], rust, { res: 0.006 });
    S.box([-0.06, 0.36, 0.02], [0.30, 0.020, 0.22], ironLight, { res: 0.006 });
    // 右侧破裂缺口和一枚掉出的金铆钉。
    S.box([0.26, 0.20, 0.08], [0.08, 0.10, 0.18], dark, { res: 0.006 });
    S.ball([0.37, 0.06, 0.20], [0.045, 0.018, 0.035], gold, { res: 0.005 });
    // 旁边一只翻倒的护手。
    S.box([0.46, 0.07, -0.22], [0.18, 0.06, 0.12], stoneLight, { res: 0.008 });
    S.box([0.55, 0.10, -0.22], [0.08, 0.04, 0.09], stone, { res: 0.006 });
    pebbles(S, [[-0.44, 0.22, 0.09, stone], [0.12, 0.34, 0.06, stoneLight]]);
    S.bake();
    return B.finish({ cam: { target: [0, 0.12, 0.02], dist: 2.9, pitch: 0.78, yaw: 0.10 }, detail: 17, dither: 0.18, radius: 3 });
  }

  function rubble() {
    const B = makeBuilder(5504, P);
    const S = K.sculpt(makeSculpt(B));
    const { dark, stone, stoneLight, stoneHi, wood, woodDark, ember, flame } = mats;
    // 塌砖堆：方形断砖 + 半根烧黑梁。刻意用直角轮廓，和铁链 / 头盔区分。
    S.box([-0.38, 0.070, 0.10], [0.26, 0.08, 0.16], stone, { res: 0.010, rd: 0.02 });
    S.box([-0.18, 0.105, -0.10], [0.24, 0.10, 0.18], stoneLight, { res: 0.010, rd: 0.02 });
    S.box([0.10, 0.075, 0.08], [0.28, 0.09, 0.18], stone, { res: 0.010, rd: 0.02 });
    S.box([0.34, 0.065, 0.24], [0.20, 0.08, 0.14], stoneLight, { res: 0.008, rd: 0.02 });
    S.box([0.02, 0.145, 0.26], [0.26, 0.07, 0.14], stoneHi, { res: 0.008, rd: 0.02 });
    S.box([0.24, 0.105, -0.20], [0.18, 0.07, 0.11], stone, { res: 0.007, rd: 0.02 });
    S.box([-0.10, 0.165, 0.02], [0.22, 0.040, 0.08], dark, { res: 0.005 });
    S.box([0.30, 0.145, 0.16], [0.10, 0.030, 0.06], dark, { res: 0.004 });
        S.box([-0.36, 0.145, -0.12], [0.16, 0.035, 0.07], ember, { res: 0.005 });
    S.box([0.06, 0.165, 0.18], [0.028, 0.020, 0.024], flame, { res: 0.004 });
    pebbles(S, [[-0.56, -0.16, 0.08, stoneLight], [0.54, 0.24, 0.07, stone]]);
    S.bake();
    return B.finish({ cam: { target: [0, 0.12, 0.02], dist: 2.9, pitch: 0.78, yaw: 0.08 }, detail: 17, dither: 0.18, radius: 3 });
  }

  return {
    id: 'g5-fort-debris', name: '旧堡地面杂物', seed: 5501,
    build(seed, part = 'blade') {
      if (part === 'blade') return blade();
      if (part === 'chain') return chain();
      if (part === 'helm') return helm();
      return rubble();
    },
  };
};
