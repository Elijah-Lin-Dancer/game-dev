/* G5-21 四章 Boss 场印记：平铺在 Boss 房中央的群系符印。
 * ink-studio 离线源，固定 seed；只产出透明 RGBA，不接运行时 3D。
 * 设计目标：不改变碰撞 / 刷怪 / 攻击，只给每个 Boss 房一个一眼能认出的地面符号。
 * 七个变体：bamboo 竹节环、desert 日盘沙纹、sunken 潮汐螺线、lava 熔核裂纹、sky 星火环、fort 铁箍断环、trial 试炼断链。
 */
module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const BASE = [
    0x050607, 0x101416, 0x1c2426, 0x2a3436, 0x3e4a4a, 0x5a6866, 0x7a8a86, 0xa0b0aa,
    0xd0d8d0, 0xf0f0e0, 0x1a1208, 0x2e2010, 0x4a3218, 0x6a4a24, 0x000000, 0xffffff,
  ];
  const THEME = {
    bamboo: [0x1e3a22, 0x2e5a32, 0x4a7a42, 0x6a9a52, 0x94b86a, 0xc8d894, 0x3a2a18, 0xe0b060],
    desert: [0x3a220e, 0x5a3416, 0x7a4a20, 0xa0602a, 0xc87a34, 0xe8a850, 0xffd080, 0x7a2a10],
    sunken: [0x0c2630, 0x123a46, 0x1e5666, 0x2e7a88, 0x4aa0a8, 0x80c8c8, 0xc8f0e8, 0xe0ffff],
    lava: [0x2a0a04, 0x4a1206, 0x6e1c08, 0x9a2a0c, 0xc84612, 0xf06a20, 0xffb050, 0xffe0a0],
    sky: [0x14102a, 0x241a44, 0x3a2a66, 0x5a3a8a, 0x7a52b0, 0xa078d0, 0xd0b0f0, 0xf0e0ff],
    fort: [0x1a1411, 0x2a211a, 0x4a3020, 0x7a4020, 0xa84a20, 0xd8662a, 0xf0a060, 0xffd090],
    trial: [0x20262a, 0x364248, 0x6a7a78, 0xa8b8b0, 0xa83a18, 0xe06a2a, 0xd8c090, 0xf5e6b8],
  };
  const SEEDS = { bamboo: 7301, desert: 7302, sunken: 7303, lava: 7304, sky: 7305, fort: 7306, trial: 7307 };

  function matsFor(theme) {
    const t = THEME[theme] || THEME.lava;
    return {
      dark: { r: [0, 1] },
      stone: { r: [2, 3] },
      stoneLight: { r: [4, 5] },
      stoneHi: { r: [6, 7] },
      cream: { r: [8, 9] },
      ring: { r: [16, 17] },
      ringHot: { r: [18, 19], em: true },
      accent: { r: [20, 21], em: true },
      glow: { r: [22, 23], em: true },
      white: { r: [9, 15], em: true },
    };
  }

  function ring(S, radius, count, mat, width = 0.018, y = 0.035) {
    for (let i = 0; i < count; i += 1) {
      const a0 = (i / count) * Math.PI * 2 + 0.025;
      const a1 = ((i + 1) / count) * Math.PI * 2 - 0.025;
      S.tube([[Math.cos(a0) * radius, y, Math.sin(a0) * radius], [Math.cos(a1) * radius, y, Math.sin(a1) * radius]],
        width, width * 0.72, mat, { res: 0.006 });
    }
  }

  function radial(S, count, r0, r1, mat, width = 0.026, y = 0.04, offset = 0) {
    for (let i = 0; i < count; i += 1) {
      const a = offset + (i / count) * Math.PI * 2;
      S.tube([[Math.cos(a) * r0, y, Math.sin(a) * r0], [Math.cos(a) * r1, y, Math.sin(a) * r1]],
        width, width * 0.55, mat, { res: 0.006 });
    }
  }

  function arc(S, radius, start, end, mat, width = 0.022, y = 0.04) {
    const steps = Math.max(4, Math.ceil(Math.abs(end - start) * radius / 0.10));
    let prev = null;
    for (let i = 0; i <= steps; i += 1) {
      const a = start + (end - start) * (i / steps);
      const p = [Math.cos(a) * radius, y, Math.sin(a) * radius];
      if (prev) S.tube([prev, p], width, width * 0.7, mat, { res: 0.005 });
      prev = p;
    }
  }

  function emblem(S, theme, M) {
    const { dark, stone, ringHot, accent, glow, cream, stoneHi, white } = M;
    if (theme === 'bamboo') {
      // 三根竹节从中心向外，末端压三片竹叶；中心留一枚浅色竹节钉。
      for (let i = 0; i < 3; i += 1) {
        const a = -Math.PI / 2 + i * Math.PI * 2 / 3;
        const x = Math.cos(a), z = Math.sin(a);
        S.tube([[x * 0.12, 0.05, z * 0.12], [x * 0.52, 0.05, z * 0.52]], 0.055, 0.042, ringHot, { res: 0.010 });
        for (let j = 0; j < 3; j += 1) {
          const d = 0.18 + j * 0.13;
          S.box([x * d, 0.064, z * d], [0.070, 0.016, 0.070], cream, { res: 0.008 });
        }
        // 叶：从竹梢斜着挑出两片，叶尖收窄。
        const tipX = x * 0.58, tipZ = z * 0.58;
        const sx = -z * 0.26, sz = x * 0.26;
        S.tube([[tipX, 0.058, tipZ], [tipX + sx + x * 0.20, 0.058, tipZ + sz + z * 0.20]], 0.036, 0.006, accent, { res: 0.006 });
        S.tube([[tipX, 0.058, tipZ], [tipX - sx + x * 0.15, 0.058, tipZ - sz + z * 0.15]], 0.030, 0.005, cream, { res: 0.006 });
      }
      S.ball([0, 0.065, 0], [0.115, 0.018, 0.115], white, { res: 0.012 });
      S.ball([0, 0.078, 0], [0.060, 0.012, 0.060], accent, { res: 0.008 });
    } else if (theme === 'desert') {
      // 日盘 + 十二道光刺 + 两条沙纹弧。
      S.ball([0, 0.055, 0], [0.24, 0.022, 0.24], accent, { res: 0.012 });
      S.ball([0, 0.070, 0], [0.16, 0.016, 0.16], glow, { res: 0.010 });
      S.ball([0, 0.082, 0], [0.065, 0.010, 0.065], white, { res: 0.006 });
      radial(S, 12, 0.30, 0.52, glow, 0.024, 0.05);
      for (let i = 0; i < 4; i += 1) {
        const a = i * Math.PI / 2 + Math.PI / 4;
        S.box([Math.cos(a) * 0.44, 0.045, Math.sin(a) * 0.44], [0.055, 0.012, 0.055], ringHot, { res: 0.008 });
      }
      arc(S, 0.66, 0.18, 1.15, ring, 0.020);
      arc(S, 0.78, 2.14, 3.20, ringHot, 0.016);
    } else if (theme === 'sunken') {
      // 同心潮汐螺线 + 三片珊瑚 + 中央珍珠。
      arc(S, 0.20, 0.0, 4.8, accent, 0.032);
      arc(S, 0.34, 1.2, 5.8, ringHot, 0.026);
      arc(S, 0.50, 2.2, 6.5, glow, 0.020);
      S.ball([0, 0.060, 0], [0.085, 0.020, 0.085], white, { res: 0.010 });
      for (let i = 0; i < 3; i += 1) {
        const a = -Math.PI / 2 + i * Math.PI * 2 / 3;
        const x = Math.cos(a), z = Math.sin(a);
        S.tube([[x * 0.48, 0.05, z * 0.48], [x * 0.62, 0.05, z * 0.62], [x * 0.56, 0.05, z * 0.76]], 0.032, 0.010, ringHot, { res: 0.006 });
        S.tube([[x * 0.54, 0.05, z * 0.54], [x * 0.72, 0.05, z * 0.62]], 0.022, 0.008, accent, { res: 0.005 });
      }
      arc(S, 0.72, 0.35, 1.35, glow, 0.018);
      arc(S, 0.72, 3.50, 4.50, ring, 0.018);
    } else if (theme === 'lava') {
      // 六边熔核 + 六道裂纹，外圈断续，中心最亮。
      const pts = [];
      for (let i = 0; i < 6; i += 1) {
        const a = Math.PI / 6 + i * Math.PI / 3;
        pts.push([Math.cos(a) * 0.34, 0.05, Math.sin(a) * 0.34]);
      }
      for (let i = 0; i < 6; i += 1) S.tube([pts[i], pts[(i + 1) % 6]], 0.030, 0.022, accent, { res: 0.006 });
      for (let i = 0; i < 6; i += 1) {
        const a = Math.PI / 6 + i * Math.PI / 3;
        const mid = 0.62 + (i % 2) * 0.10;
        S.tube([[Math.cos(a) * 0.38, 0.045, Math.sin(a) * 0.38],
          [Math.cos(a + 0.08) * mid, 0.045, Math.sin(a + 0.08) * mid],
          [Math.cos(a + 0.16) * 0.92, 0.045, Math.sin(a + 0.16) * 0.92]], 0.028, 0.006, ringHot, { res: 0.006 });
      }
      S.ball([0, 0.065, 0], [0.185, 0.022, 0.185], glow, { res: 0.010 });
      S.ball([0, 0.080, 0], [0.085, 0.014, 0.085], white, { res: 0.008 });
      for (let i = 0; i < 8; i += 1) {
        const a = i * Math.PI / 4 + 0.2;
        S.box([Math.cos(a) * 0.82, 0.04, Math.sin(a) * 0.82], [0.035, 0.010, 0.035], accent, { res: 0.006 });
      }
    } else if (theme === 'fort') {
      // 旧堡铁印：四段断开的黑铁环、四枚斜角铁钉、中央锈红方孔。
      // 不做完整法阵，像从旧门板上拆下来的一块铁箍。
      for (let i = 0; i < 4; i += 1) {
        const a0 = i * Math.PI / 2 + 0.10;
        arc(S, 0.72, a0, a0 + 0.92, ringHot, 0.026, 0.045);
        const a = i * Math.PI / 2 + Math.PI / 4 + 0.18;
        S.box([Math.cos(a) * 0.60, 0.053, Math.sin(a) * 0.60], [0.075, 0.020, 0.075],
          i % 2 ? accent : glow, { res: 0.008 });
      }
      // 四枚朝内的铁钉，短而断，避开中心方孔。
      radial(S, 4, 0.50, 0.31, glow, 0.034, 0.060, 0.10);
      // 中央暗铁方板、锈红边、黑孔；两道余烬裂缝。
      S.box([0, 0.056, 0], [0.36, 0.018, 0.36], stone, { res: 0.010 });
      S.box([0, 0.069, 0], [0.24, 0.014, 0.24], glow, { res: 0.008 });
      S.box([0, 0.080, 0], [0.11, 0.010, 0.11], dark, { res: 0.006 });
      S.tube([[-0.13, 0.083, 0.02], [0.13, 0.083, -0.02]], 0.014, 0.005, glow, { res: 0.005 });
      S.tube([[0.02, 0.083, -0.13], [-0.02, 0.083, 0.13]], 0.012, 0.005, accent, { res: 0.005 });
      // 四角浅铁钉帽，作为 128px 缩放后的读点。
      for (let i = 0; i < 4; i += 1) {
        const a = i * Math.PI / 2 + 0.78;
        S.box([Math.cos(a) * 0.86, 0.048, Math.sin(a) * 0.86], [0.038, 0.012, 0.038], cream, { res: 0.006 });
      }
    } else if (theme === 'trial') {
      // 试炼印：六段断链 + 六枚朝内矛钉 + 中央空心菱核。
      // 和六章符印分开：它不是群系印记，是所有特殊关共用的“试炼”标记。
      for (let i = 0; i < 6; i += 1) {
        const a0 = i * Math.PI / 3 + 0.12;
        arc(S, 0.72, a0, a0 + 0.34, ringHot, 0.024, 0.045);
        const a = i * Math.PI / 3 + Math.PI / 6;
        S.box([Math.cos(a) * 0.86, 0.048, Math.sin(a) * 0.86], [0.055, 0.012, 0.055], cream, { res: 0.006 });
        S.tube([[Math.cos(a) * 0.58, 0.052, Math.sin(a) * 0.58],
          [Math.cos(a) * 0.32, 0.052, Math.sin(a) * 0.32]], 0.030, 0.006, accent, { res: 0.006 });
        S.box([Math.cos(a) * 0.30, 0.060, Math.sin(a) * 0.30], [0.045, 0.012, 0.045], glow, { res: 0.006 });
      }
      // 中央空心菱核：四段骨白描边，内部留黑孔，中心一枚余烬点。
      const d = [[0, 0.22], [0.22, 0], [0, -0.22], [-0.22, 0], [0, 0.22]];
      for (let i = 0; i < 4; i += 1) {
        S.tube([[d[i][0], 0.058, d[i][1]], [d[i + 1][0], 0.058, d[i + 1][1]]],
          0.024, 0.006, glow, { res: 0.005 });
      }
      S.box([0, 0.064, 0], [0.10, 0.006, 0.10], dark, { res: 0.006 });
      S.ball([0, 0.078, 0], [0.042, 0.010, 0.042], accent, { res: 0.006 });
      // 六道短刻痕，补足 128px 缩放后的方向感。
      radial(S, 6, 0.44, 0.52, stoneHi, 0.012, 0.056, Math.PI / 6);
    } else {
      // 星火：八道长短星芒 + 外圈轨道 + 中心白核。
      radial(S, 8, 0.40, 0.92, ringHot, 0.024, 0.05, Math.PI / 8);
      radial(S, 8, 0.18, 0.46, glow, 0.034, 0.058, 0);
      S.ball([0, 0.070, 0], [0.15, 0.018, 0.15], white, { res: 0.010 });
      S.ball([0, 0.084, 0], [0.07, 0.012, 0.07], accent, { res: 0.007 });
      arc(S, 0.66, 0.2, 1.6, ring, 0.016);
      arc(S, 0.66, 2.9, 4.3, ring, 0.016);
      arc(S, 0.78, 3.8, 5.4, accent, 0.014);
    }
  }

  function build(theme) {
    const P = BASE.concat(THEME[theme] || THEME.lava);
    const B = makeBuilder(SEEDS[theme] || 7304, P);
    const S = K.sculpt(makeSculpt(B));
    const M = matsFor(theme);
    const { dark, stone, stoneLight, stoneHi, ringHot, accent, glow } = M;
    const y = 0.035;

    // 底色不铺满：只做一圈暗石压边，让符印浮在 Boss 房深色地面上。
    ring(S, 1.02, 28, dark, 0.050, 0.025);
    ring(S, 0.94, 32, stone, 0.040, 0.032);
    ring(S, 0.88, 32, stoneHi, 0.024, 0.034);
    ring(S, 0.80, 48, accent, 0.014, 0.036);
    ring(S, 0.68, 32, stoneLight, 0.018, 0.038);
    // 内圈刻痕：短刻线朝外，给 128px 缩到 1.5 倍时保留方向感。
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2 + 0.06;
      S.tube([[Math.cos(a) * 0.74, 0.041, Math.sin(a) * 0.74], [Math.cos(a) * 0.84, 0.041, Math.sin(a) * 0.84]],
        0.012, 0.008, i % 2 ? ringHot : stoneHi, { res: 0.005 });
    }
    // 四向缺口：不是完整封闭环，避免读成传送阵 / 关卡机关。
    for (let i = 0; i < 4; i += 1) {
      const a = i * Math.PI / 2;
      S.box([Math.cos(a) * 1.0, 0.030, Math.sin(a) * 1.0], [0.12, 0.012, 0.05], dark, { res: 0.008 });
    }

    emblem(S, theme, M);

    // 边缘碎屑：随机感的固定位置，把符印和地面接起来。
    const chips = [
      [0.94, 0.12, 0.03], [0.72, -0.78, 0.038], [-0.88, 0.52, 0.026], [-0.40, -0.96, 0.032],
      [0.18, 0.98, 0.024], [0.98, -0.34, 0.028], [-0.96, -0.18, 0.026], [0.54, 0.86, 0.018],
    ];
    for (let i = 0; i < chips.length; i += 1) {
      const [x, z, s] = chips[i];
      S.box([x, 0.030, z], [s, 0.010, s * 0.72], i % 3 ? stone : stoneHi, { res: 0.005 });
    }

    S.bake();
    return B.finish({
      cam: { target: [0, 0, 0], dist: 4.15, pitch: 1.55, yaw: 0 },
      detail: 20, dither: 0.14, radius: 3,
    });
  }

  return {
    id: 'g5-boss-seal', name: '群系 Boss 场印记', seed: 7301,
    build(seed, part = 'bamboo') { return build(part); },
  };
};
