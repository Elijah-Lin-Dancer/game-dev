/* G5-22 五章 Boss 场群系石台：垫在 G5-21 符印下方的低矮残破石台。
 * ink-studio 离线源，固定 seed；只产出透明 RGBA，不接运行时 3D。
 * 边界：不改变碰撞 / 刷怪 / 攻击；石台只是 Boss 房中央地面贴花。
 * 七个变体：bamboo 苔痕根须、desert 风蚀沙台、sunken 湿石珊瑚、lava 玄武岩裂纹、sky 星石轨道、fort 旧堡铁锈砖缝、trial 野地试炼台。
 */
module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const BASE = [
    0x040506, 0x0b0f10, 0x151b1c, 0x222a2a, 0x303a38, 0x46524e, 0x5c6a62, 0x78867a,
    0x9aa896, 0xc0c8b8, 0xe8e8d8, 0xffffff, 0x1a1208, 0x2e2010, 0x4a3218, 0xf0f0e0,
  ];
  const THEME = {
    bamboo: [0x1a2e1c, 0x274a28, 0x3a6634, 0x548246, 0x76a45e, 0xa8c882, 0xd0e0a0, 0x6a4a24],
    desert: [0x2e1a0a, 0x4a2a12, 0x6a3e1a, 0x8a5224, 0xaa6a30, 0xca8840, 0xe8b868, 0x6a2a12],
    sunken: [0x081c24, 0x0e2e38, 0x164852, 0x22626a, 0x328286, 0x52a8a0, 0x90d0c0, 0xc8f0e0],
    lava: [0x1e0603, 0x380c05, 0x561407, 0x7a2009, 0xa63410, 0xd45218, 0xff8a38, 0xffd080],
    sky: [0x100a24, 0x1c1238, 0x2e1e56, 0x46306e, 0x62468a, 0x8a68aa, 0xb898cc, 0xe8d8ff],
    fort: [0x140f0c, 0x241a15, 0x3a2820, 0x50382a, 0x6a4a34, 0x866446, 0xa8845c, 0x7a2a12],
    trial: [0x0e100a, 0x1a1e12, 0x2a301e, 0x3c4428, 0x54603a, 0x6e7c4a, 0x92a060, 0xc8c090],
  };
  const SEEDS = { bamboo: 7401, desert: 7402, sunken: 7403, lava: 7404, sky: 7405, fort: 7406, trial: 7407 };

  function matsFor(theme) {
    const t = THEME[theme] || THEME.lava;
    return {
      void: { r: [0, 1] },
      base: { r: [1, 2] },
      stone: { r: [3, 4] },
      stoneLight: { r: [5, 6] },
      stoneHi: { r: [7, 8] },
      pale: { r: [9, 10] },
      cream: { r: [11, 15], em: false },
      accent: { r: [12, 13], em: false },
      glow: { r: [14, 15], em: true },
      themeDark: { r: [16, 17] },
      themeMid: { r: [18, 19] },
      themeLight: { r: [20, 21] },
      themeHot: { r: [22, 23], em: true },
    };
  }

  function ring(S, radius, count, mat, width = 0.018, y = 0.09) {
    for (let i = 0; i < count; i += 1) {
      const a0 = (i / count) * Math.PI * 2 + 0.02;
      const a1 = ((i + 1) / count) * Math.PI * 2 - 0.02;
      S.tube([[Math.cos(a0) * radius, y, Math.sin(a0) * radius], [Math.cos(a1) * radius, y, Math.sin(a1) * radius]],
        width, width * 0.62, mat, { res: 0.008 });
    }
  }

  function arc(S, radius, start, end, mat, width = 0.022, y = 0.105) {
    const steps = Math.max(4, Math.ceil(Math.abs(end - start) * radius / 0.12));
    let prev = null;
    for (let i = 0; i <= steps; i += 1) {
      const a = start + (end - start) * (i / steps);
      const p = [Math.cos(a) * radius, y, Math.sin(a) * radius];
      if (prev) S.tube([prev, p], width, width * 0.7, mat, { res: 0.006 });
      prev = p;
    }
  }

  function radial(S, count, r0, r1, mat, width = 0.016, y = 0.12, offset = 0, keep = () => true) {
    for (let i = 0; i < count; i += 1) {
      if (!keep(i)) continue;
      const a = offset + (i / count) * Math.PI * 2;
      S.tube([[Math.cos(a) * r0, y, Math.sin(a) * r0], [Math.cos(a) * r1, y, Math.sin(a) * r1]],
        width, width * 0.55, mat, { res: 0.006 });
    }
  }

  function chip(S, x, z, s, mat, y = 0.04) {
    S.box([x, y, z], [s, s * 0.32, s * 0.72], mat, { res: 0.008 });
  }

  function dais(S, theme, M) {
    const { base, stone, stoneLight, stoneHi, pale, themeDark, themeMid, themeLight, themeHot, glow, void: dark } = M;

    // 三层低矮石台：底座、主台、中心薄台。中间留空给 G5-21 符印。
    S.ball([0, 0.028, 0], [1.13, 0.085, 1.13], base, { res: 0.035, rd: 0.02 });
    S.ball([0, 0.072, 0], [1.02, 0.062, 1.02], stone, { res: 0.035, rd: 0.02 });
    S.ball([0, 0.112, 0], [0.91, 0.034, 0.91], stone, { res: 0.030, rd: 0.01 });
    S.ball([0, 0.137, 0], [0.76, 0.020, 0.76], stoneLight, { res: 0.028, rd: 0.01 });

    // 台阶阴影与外圈断口：让石台不是一块完整的圆盘。
    ring(S, 1.035, 32, themeDark, 0.032, 0.058);
    ring(S, 0.955, 32, stoneHi, 0.014, 0.105);
    for (let i = 0; i < 4; i += 1) {
      const a = i * Math.PI / 2 + 0.18;
      S.box([Math.cos(a) * 1.10, 0.047, Math.sin(a) * 1.10], [0.30, 0.014, 0.16], dark, { res: 0.012 });
    }

    // 石板缝：从内圈向外的短裂纹，避免和中央符印的同心圆抢视线。
    radial(S, 12, 0.18, 0.88, themeDark, 0.012, 0.142, 0.08, (i) => i % 3 !== 1);
    radial(S, 8, 0.20, 0.72, stone, 0.009, 0.143, 0.39, (i) => i % 2 === 0);

    // 边缘碎屑，固定位置。
    const chips = [
      [1.08, 0.18, 0.10], [0.84, -0.90, 0.12], [-1.0, 0.56, 0.09], [-0.52, -1.04, 0.11],
      [1.12, -0.42, 0.08], [-1.08, -0.22, 0.10], [0.62, 1.0, 0.07], [-0.70, 0.94, 0.09],
    ];
    for (let i = 0; i < chips.length; i += 1) chip(S, chips[i][0], chips[i][1], chips[i][2], i % 3 ? stone : stoneHi, 0.030);

    if (theme === 'bamboo') {
      // 苔痕贴在台缘，根须从外圈向中心爬一小段；竹叶落在台阶上。
      for (let i = 0; i < 7; i += 1) {
        const a = i * Math.PI * 2 / 7 + 0.4;
        S.ball([Math.cos(a) * 0.98, 0.105, Math.sin(a) * 0.98], [0.10, 0.035, 0.075], themeMid, { res: 0.025 });
        S.ball([Math.cos(a) * 0.90, 0.112, Math.sin(a) * 0.90], [0.055, 0.020, 0.045], themeLight, { res: 0.018 });
      }
      for (let i = 0; i < 5; i += 1) {
        const a = i * Math.PI * 2 / 5 + 0.1;
        const r0 = 1.00, r1 = 0.58;
        S.tube([[Math.cos(a) * r0, 0.118, Math.sin(a) * r0], [Math.cos(a + 0.12) * 0.82, 0.126, Math.sin(a + 0.12) * 0.82],
          [Math.cos(a + 0.05) * r1, 0.132, Math.sin(a + 0.05) * r1]], 0.024, 0.008, themeDark, { res: 0.008 });
      }
      for (let i = 0; i < 6; i += 1) {
        const a = i * Math.PI * 2 / 6 + 0.65;
        const x = Math.cos(a) * 0.84, z = Math.sin(a) * 0.84;
        S.tube([[x, 0.130, z], [x + 0.12, 0.130, z + 0.18]], 0.032, 0.004, themeLight, { res: 0.006 });
        S.tube([[x, 0.130, z], [x - 0.10, 0.130, z + 0.14]], 0.027, 0.004, themeMid, { res: 0.006 });
      }
    } else if (theme === 'desert') {
      // 风蚀沙纹：三道半弧 + 被沙埋住的方石。
      for (let i = 0; i < 3; i += 1) arc(S, 0.88 - i * 0.06, 0.15 + i * 0.55, 1.45 + i * 0.55, themeMid, 0.022 - i * 0.003, 0.114 + i * 0.004);
      for (let i = 0; i < 5; i += 1) {
        const a = i * Math.PI * 2 / 5 + 0.3;
        S.box([Math.cos(a) * 0.96, 0.118, Math.sin(a) * 0.96], [0.11, 0.020, 0.09], stoneHi, { res: 0.010 });
      }
      for (let i = 0; i < 8; i += 1) {
        const a = i * Math.PI * 2 / 8 + 0.8;
        chip(S, Math.cos(a) * 0.82, Math.sin(a) * 0.82, 0.032, themeLight, 0.124);
      }
    } else if (theme === 'sunken') {
      // 湿石反光 + 珊瑚枝 + 贝壳点。
      for (let i = 0; i < 4; i += 1) arc(S, 0.82 - i * 0.045, 0.2 + i * 0.7, 1.2 + i * 0.7, themeMid, 0.018, 0.122);
      for (let i = 0; i < 6; i += 1) {
        const a = i * Math.PI * 2 / 6 + 0.35;
        const x = Math.cos(a) * 0.94, z = Math.sin(a) * 0.94;
        S.tube([[x, 0.118, z], [x + 0.06, 0.128, z + 0.08]], 0.034, 0.010, themeLight, { res: 0.008 });
        S.tube([[x + 0.06, 0.128, z + 0.08], [x + 0.13, 0.132, z + 0.03]], 0.026, 0.006, themeHot, { res: 0.006 });
        S.tube([[x + 0.06, 0.128, z + 0.08], [x + 0.02, 0.132, z + 0.16]], 0.022, 0.006, themeLight, { res: 0.006 });
      }
      for (let i = 0; i < 8; i += 1) {
        const a = i * Math.PI * 2 / 8 + 0.1;
        S.ball([Math.cos(a) * 0.78, 0.125, Math.sin(a) * 0.78], [0.035, 0.018, 0.025], pale, { res: 0.012 });
      }
    } else if (theme === 'lava') {
      // 玄武岩裂纹：六条主裂缝从台缘向中心，边缘炭点与熔光。
      radial(S, 6, 0.22, 0.99, themeHot, 0.018, 0.126, 0.18);
      radial(S, 12, 0.40, 0.92, themeDark, 0.010, 0.124, 0.33, (i) => i % 2 === 0);
      for (let i = 0; i < 6; i += 1) {
        const a = i * Math.PI / 3 + 0.12;
        S.box([Math.cos(a) * 1.01, 0.104, Math.sin(a) * 1.01], [0.10, 0.010, 0.14], themeMid, { res: 0.009 });
      }
      for (let i = 0; i < 9; i += 1) {
        const a = i * Math.PI * 2 / 9 + 0.5;
        chip(S, Math.cos(a) * 0.75, Math.sin(a) * 0.75, 0.030, themeHot, 0.130);
      }
    } else if (theme === 'fort') {
      // 旧堡：断裂石砖 + 铁锈边钉 + 暗红余烬；没有符印，中心保持低矮石眼。
      for (let i = 0; i < 8; i += 1) {
        const a = i * Math.PI / 4 + 0.22;
        S.box([Math.cos(a) * 1.00, 0.116, Math.sin(a) * 1.00], [0.12, 0.010, 0.085],
          i % 2 ? themeMid : themeLight, { res: 0.008 });
      }
      // 三段断开的旧砖缝，不闭合成法阵。
      for (let i = 0; i < 3; i += 1) {
        arc(S, 0.88 - i * 0.055, 0.18 + i * 1.85, 1.55 + i * 1.85, themeDark, 0.018 - i * 0.002, 0.116 + i * 0.003);
      }
      // 四条锈蚀裂缝，从内圈向外，短而断。
      radial(S, 8, 0.36, 0.72, themeHot, 0.010, 0.124, 0.42, (i) => i % 2 === 0);
      for (let i = 0; i < 4; i += 1) {
        const a = i * Math.PI / 2 + 0.35;
        S.box([Math.cos(a) * 0.60, 0.140, Math.sin(a) * 0.60], [0.040, 0.010, 0.040], themeHot, { res: 0.007 });
      }
      for (let i = 0; i < 10; i += 1) {
        const a = i * Math.PI * 2 / 10 + 0.5;
        chip(S, Math.cos(a) * (0.74 + (i % 3) * 0.06), Math.sin(a) * (0.74 + (i % 3) * 0.06), 0.026,
          i % 2 ? themeHot : pale, 0.128);
      }
    } else if (theme === 'trial') {
      // 野地试炼台：八块浅石楔、四段断开的白垩外环、六道短兵痕、四簇干草；
      // 不画法阵，只让它像一块被反复踩过的旧练武台。
      for (let i = 0; i < 8; i += 1) {
        const a = i * Math.PI / 4 + 0.15;
        S.box([Math.cos(a) * 1.00, 0.114, Math.sin(a) * 1.00], [0.14, 0.012, 0.10],
          i % 2 ? themeLight : pale, { res: 0.008 });
      }
      for (let i = 0; i < 4; i += 1) {
        const a0 = i * Math.PI / 2 + 0.22;
        arc(S, 0.86, a0, a0 + 1.02, pale, 0.012, 0.120);
      }
      // 兵痕：从外圈向内的短划痕，保留断口，不闭合成纹样。
      for (let i = 0; i < 6; i += 1) {
        const a = i * Math.PI / 3 + 0.28;
        const r0 = 0.84 - (i % 2) * 0.06;
        S.tube([[Math.cos(a) * r0, 0.132, Math.sin(a) * r0],
          [Math.cos(a + 0.16) * 0.60, 0.136, Math.sin(a + 0.16) * 0.60]],
          0.014 - (i % 3) * 0.002, 0.004, i % 2 ? themeDark : themeMid, { res: 0.006 });
      }
      // 干草束贴在台缘，给草地关一点接地感。
      for (let i = 0; i < 4; i += 1) {
        const a = i * Math.PI / 2 + 0.72;
        const x = Math.cos(a) * 0.94, z = Math.sin(a) * 0.94;
        S.tube([[x, 0.124, z], [x + 0.08, 0.138, z + 0.06]], 0.030, 0.006, themeMid, { res: 0.006 });
        S.tube([[x, 0.124, z], [x + 0.03, 0.140, z + 0.12]], 0.026, 0.005, themeLight, { res: 0.006 });
        S.tube([[x, 0.124, z], [x - 0.06, 0.136, z + 0.05]], 0.022, 0.005, themeDark, { res: 0.006 });
      }
      for (let i = 0; i < 8; i += 1) {
        const a = i * Math.PI * 2 / 8 + 0.4;
        chip(S, Math.cos(a) * (0.72 + (i % 3) * 0.07), Math.sin(a) * (0.72 + (i % 3) * 0.07),
          0.026, i % 2 ? pale : themeLight, 0.130);
      }
    } else {
      // 星石：外圈星点 + 两道轨道弧 + 冷白碎晶。
      arc(S, 0.90, 0.18, 2.75, themeMid, 0.018, 0.117);
      arc(S, 0.74, 0.8, 3.05, themeLight, 0.013, 0.122);
      for (let i = 0; i < 8; i += 1) {
        const a = i * Math.PI * 2 / 8 + 0.2;
        const x = Math.cos(a) * 0.97, z = Math.sin(a) * 0.97;
        S.box([x, 0.122, z], [0.035, 0.010, 0.035], themeHot, { res: 0.007 });
        S.box([x + 0.035, 0.122, z - 0.02], [0.020, 0.008, 0.020], pale, { res: 0.005 });
      }
      for (let i = 0; i < 12; i += 1) {
        const a = i * Math.PI * 2 / 12 + 0.7;
        chip(S, Math.cos(a) * 0.82, Math.sin(a) * 0.82, 0.022, glow, 0.126);
      }
    }

    // 中心留一枚低矮的暗色石眼，给符印一个“落座点”，但不做机关感。
    S.ball([0, 0.141, 0], [0.30, 0.012, 0.30], themeDark, { res: 0.022 });
    ring(S, 0.33, 16, themeMid, 0.012, 0.150);

    S.bake();
  }

  return {
    id: 'g5-boss-dais', name: '群系 Boss 场石台', seed: 7401,
    build(seed, part = 'bamboo') {
      const B = makeBuilder(seed, BASE.concat(THEME[part] || THEME.lava));
      const S = K.sculpt(makeSculpt(B));
      dais(S, part, matsFor(part));
      return B.finish({
        cam: { target: [0, 0, 0], dist: 4.55, pitch: 1.55, yaw: 0 },
        detail: 22, dither: 0.14, radius: 3,
      });
    },
  };
};
