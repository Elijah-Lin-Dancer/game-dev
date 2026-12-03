/* 旧堡 gate / rest 房生活痕迹：破旗、铺盖卷、营地锅。
 * ink-studio 3D 像素，64×64 透明 RGBA，固定 seed；只做 decor，不接碰撞 / 交互。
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
    wood: { r: [3, 4, 5] },
    woodLight: { r: [6, 7] },
    woodDark: { r: [2, 3] },
    iron: { r: [24, 25] },
    ironLight: { r: [25, 26] },
    rust: { r: [28, 29] },
    cloth: { r: [10, 11] },
    clothDark: { r: [10, 12] },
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

  function torch() {
    const B = makeBuilder(5704, P);
    const S = K.sculpt(makeSculpt(B));
    const { dark, shade, stone, stoneLight, wood, woodDark, iron, ironLight, rust, ember, flame, goldHot } = mats;
    // 门侧立式火把：石座 + 铁杆 + 四爪火篮 + 火舌；轮廓高而窄，和地面杂物区分开。
    S.box([0, 0.045, 0], [0.34, 0.07, 0.30], stone, { res: 0.010, rd: 0.02 });
    S.box([0.10, 0.070, 0.06], [0.14, 0.035, 0.12], stoneLight, { res: 0.006 });
    S.tube([[0, 0.07, 0], [0, 0.78, 0]], 0.048, 0.032, iron, { res: 0.010 });
    S.tube([[-0.10, 0.30, 0], [0.10, 0.30, 0]], 0.030, 0.018, rust, { res: 0.006 });
    S.tube([[-0.09, 0.56, 0], [0.09, 0.56, 0]], 0.028, 0.018, ironLight, { res: 0.006 });
    // 火篮：方口 + 四根外张的铁爪，避免读成一根顶端发光的柱子。
    S.box([0, 0.82, 0], [0.30, 0.12, 0.26], iron, { res: 0.008 });
    S.box([0, 0.755, 0], [0.24, 0.025, 0.20], dark, { res: 0.005 });
    for (const [x, z] of [[-0.14, -0.11], [0.14, -0.11], [-0.14, 0.11], [0.14, 0.11]]) {
      S.tube([[x, 0.86, z], [x * 1.25, 0.98, z * 1.25]], 0.022, 0.012, ironLight, { res: 0.005 });
    }
    // 火舌：外焰压暗、内焰偏金，底部留一块余烬。
    S.box([0, 0.90, 0], [0.22, 0.035, 0.18], ember, { res: 0.005 });
    S.ball([0, 1.00, 0], [0.16, 0.20, 0.13], flame, { res: 0.010 });
    S.box([0, 1.10, 0], [0.07, 0.15, 0.06], flame, { res: 0.006 });
    S.box([0, 1.03, 0.02], [0.05, 0.09, 0.04], goldHot, { res: 0.004 });
    // 杆底散落的火星与一块垫石。
    pebbles(S, [[-0.22, 0.18, 0.08, stone], [0.22, -0.14, 0.06, stoneLight]]);
    S.box([0.20, 0.045, 0.18], [0.10, 0.018, 0.03], ember, { res: 0.004 });
    S.bake();
    return B.finish({ cam: { target: [0, 0.56, 0.02], dist: 3.0, pitch: 0.50, yaw: 0.20 }, detail: 17, dither: 0.18, radius: 4 });
  }

  function bedroll() {
    const B = makeBuilder(5702, P);
    const S = K.sculpt(makeSculpt(B));
    const { dark, shade, wood, woodDark, woodLight, iron, rust, cloth, clothDark, stone, stoneLight } = mats;
    // 铺盖卷：横向布卷 + 两道细绳 + 两端卷芯；不加又高又宽的带扣，避免读成木凳。
    S.tube([[-0.58, 0.16, 0.02], [0.58, 0.16, 0.02]], 0.215, 0.215, cloth, { res: 0.012 });
    S.tube([[-0.58, 0.16, 0.02], [0.58, 0.16, 0.02]], 0.155, 0.155, clothDark, { res: 0.010 });
    for (const x of [-0.58, 0.58]) {
      // 卷芯：浅色外圈 + 暗色圆心，给一个能看出“卷”的端面。
      S.ball([x, 0.16, 0.02], [0.085, 0.20, 0.20], woodLight, { res: 0.008 });
      S.ball([x, 0.16, 0.02], [0.045, 0.12, 0.12], dark, { res: 0.005 });
      S.box([x, 0.16, 0.14], [0.022, 0.10, 0.028], stoneLight, { res: 0.004 });
    }
    // 两道细绳只压住布卷中段，不做成立柱。
    for (const x of [-0.24, 0.23]) {
      S.box([x, 0.16, 0.02], [0.045, 0.39, 0.39], woodDark, { res: 0.005 });
      S.box([x, 0.10, 0.23], [0.075, 0.045, 0.055], iron, { res: 0.004 });
    }
    // 左侧翻开的布角，补一点“摊开睡过”的痕迹。
    S.box([-0.52, 0.065, 0.34], [0.28, 0.035, 0.16], clothDark, { res: 0.005 });
    S.box([-0.36, 0.085, 0.30], [0.12, 0.025, 0.09], cloth, { res: 0.004 });
    pebbles(S, [[-0.62, -0.26, 0.07, stone], [0.52, -0.34, 0.05, stoneLight]]);
    S.bake();
    return B.finish({ cam: { target: [0, 0.16, 0.04], dist: 2.8, pitch: 0.58, yaw: 0.22 }, detail: 16, dither: 0.18, radius: 3 });
  }

  function pot() {
    const B = makeBuilder(5703, P);
    const S = K.sculpt(makeSculpt(B));
    const { dark, shade, stone, stoneLight, wood, woodDark, woodLight, iron, ironLight, rust, ember, flame } = mats;
    // 营地锅：三根木架腿 + 吊环黑锅 + 灶石 + 余烬；三腿是辨识关键。
    const legs = [
      [-0.40, 0.06, 0.30], [0.40, 0.06, 0.30], [0.00, 0.06, -0.42],
    ];
    for (const [x, y, z] of legs) {
      S.tube([[x, y, z], [0, 0.58, 0]], 0.045, 0.030, wood, { res: 0.008 });
    }
    S.tube([[-0.38, 0.34, 0.28], [0.38, 0.34, 0.28]], 0.030, 0.020, woodDark, { res: 0.007 });
    S.ball([0, 0.39, 0], [0.29, 0.20, 0.26], iron, { res: 0.014 });
    S.ball([0, 0.46, 0], [0.20, 0.045, 0.19], dark, { res: 0.008 });
    S.tube([[-0.25, 0.38, 0], [0.25, 0.38, 0]], 0.055, 0.030, ironLight, { res: 0.008 });
    S.tube([[-0.31, 0.44, 0], [-0.33, 0.58, 0], [0, 0.64, 0], [0.33, 0.58, 0], [0.31, 0.44, 0]], 0.036, 0.022, iron, { res: 0.008 });
    // 灶石围一圈，锅底塞余烬和一小簇火。
    S.box([0, 0.055, 0], [0.58, 0.055, 0.44], stone, { res: 0.010, rd: 0.03 });
    pebbles(S, [[-0.45, 0.28, 0.10, stone], [-0.34, -0.30, 0.08, stoneLight], [0.44, 0.22, 0.09, stone]]);
    S.box([-0.12, 0.095, 0.10], [0.26, 0.035, 0.18], ember, { res: 0.005 });
    S.box([0.04, 0.110, 0.12], [0.10, 0.022, 0.07], flame, { res: 0.004 });
    S.box([0.30, 0.075, -0.18], [0.20, 0.030, 0.05], woodLight, { res: 0.005 });
    S.bake();
    return B.finish({ cam: { target: [0, 0.26, 0.02], dist: 2.8, pitch: 0.54, yaw: 0.20 }, detail: 16, dither: 0.18, radius: 3 });
  }

  return {
    id: 'g5-fort-camp', name: '旧堡 gate / rest 生活痕迹', seed: 5701,
    build(seed, part = 'banner') {
      if (part === 'bedroll') return bedroll();
      if (part === 'pot') return pot();
      return torch();
    },
  };
};
