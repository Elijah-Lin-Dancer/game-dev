/* G5-60：五章摊位悬挂招牌，48×48 透明单帧。
 * 结构统一：顶部铁钩/横杆 + 两根短链 + 木牌 + 牌面图标 + 下沿流苏；
 * 五章只换牌面色、边框和中央图标（叶 / 沙日 / 火 / 钥匙 / 贝波）。
 */
module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => ({
  id: 'g5-shop-sign', name: '摊位悬挂招牌', seed: 7601,
  build(seed, part = 'bamboo') {
    const P = [
      0x060402, 0x140d08, 0x24170e, 0x382516, 0x4f3620, 0x6a4a2c,
      0x8a6440, 0xa87c50, 0xc79a68, 0xe2bd8c,
      0x3a3a34, 0x565a50, 0x7a8074, 0xa4a89a,
      0x6e1c08, 0xa8320c, 0xc14a18, 0xe06a28,
      0x2a4a3a, 0x3f6a50, 0x6a8f68, 0x9cbf8e,
      0x8a5b12, 0xc99124, 0xf4c95c, 0xffe29a,
      0x2a5a6a, 0x3f8a96, 0x6ab8c0, 0xa8e0e0,
      0xe8d8b0,
    ];
    const mats = {
      dark: { r: [0, 1] }, woodDeep: { r: [2, 3] }, wood: { r: [4, 5] },
      woodLight: { r: [6, 7, 8] }, woodPale: { r: [9] },
      iron: { r: [10, 11] }, ironLight: { r: [12, 13] },
      rustDeep: { r: [14, 15] }, rust: { r: [16, 17] },
      mossDeep: { r: [18, 19] }, moss: { r: [20, 21] },
      brass: { r: [22, 23], em: true }, gold: { r: [24, 25], em: true },
      tealDeep: { r: [26, 27] }, teal: { r: [28, 29] }, cream: { r: [30] },
    };
    const M = mats;
    const variant = {
      bamboo: { face: M.mossDeep, edge: M.moss, icon: M.leaf || M.moss, accent: M.cream, post: M.wood },
      desert: { face: M.woodPale, edge: M.rustDeep, icon: M.gold, accent: M.rust },
      lava: { face: M.iron, edge: M.rust, icon: M.gold, accent: M.rustDeep },
      fort: { face: M.woodDeep, edge: M.iron, icon: M.brass, accent: M.rust },
      sunken: { face: M.tealDeep, edge: M.teal, icon: M.cream, accent: M.gold },
    }[part] || {};
    const B = makeBuilder(7601, P);
    const S = K.sculpt(makeSculpt(B));

    // 吊牌：顶部小檐帽 + 两侧铁钩；进游戏后用两根短绳挂到摊棚横梁。
    S.box([0, 1.38, 0.03], [0.92, 0.045, 0.14], M.woodDeep, { res: 0.010, rd: 0.01 });
    S.box([0, 1.405, 0.04], [0.86, 0.020, 0.10], M.woodLight, { res: 0.006 });
    for (const sx of [-1, 1]) {
      S.box([sx * 0.26, 1.455, 0.03], [0.032, 0.10, 0.05], M.ironLight, { res: 0.006 });
      S.ball([sx * 0.26, 1.505, 0.03], [0.028, 0.024, 0.022], M.iron, { res: 0.005 });
    }

    // 牌体：深木框 + 章色牌面 + 内描边；牌面朝前，读成一块竖挂木牌。
    S.box([0, 1.10, 0.03], [0.90, 0.66, 0.12], M.woodDeep, { res: 0.014, rd: 0.02 });
    S.box([0, 1.10, 0.135], [0.80, 0.56, 0.03], variant.face || M.wood, { res: 0.010, rd: 0.01 });
    S.box([0, 1.10, 0.160], [0.74, 0.50, 0.012], variant.edge || M.woodLight, { res: 0.006 });
    S.box([0, 1.10, 0.175], [0.66, 0.42, 0.010], variant.face || M.wood, { res: 0.005 });
    // 牌面四角铆钉 / 绑绳色点。
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      S.ball([sx * 0.36, 1.10 + sy * 0.26, 0.185], [0.028, 0.028, 0.010], M.ironLight, { res: 0.004 });
    }

    // 中央图标：五章各自的「货」。
    if (part === 'bamboo') {
      // 茶摊：粗陶茶碗 + 茶托 + 碗口茶汤 + 把手 + 两道热气。
      S.box([0, 0.90, 0.19], [0.32, 0.030, 0.045], M.cream, { res: 0.005, rd: 0.01 });
      S.box([0, 0.99, 0.19], [0.24, 0.13, 0.045], M.cream, { res: 0.006, rd: 0.02 });
      S.box([0, 1.055, 0.225], [0.19, 0.032, 0.020], M.moss, { res: 0.004 });
      S.tube([[0.12, 1.03, 0.235], [0.20, 1.03, 0.235], [0.20, 0.96, 0.235], [0.10, 0.96, 0.235]], 0.022, 0.018, M.cream, { res: 0.004 });
      for (const sx of [-1, 1]) {
        S.tube([[sx * 0.055, 1.14, 0.245], [sx * 0.085, 1.21, 0.245], [sx * 0.040, 1.28, 0.245]], 0.014, 0.008, M.cream, { res: 0.003 });
      }
    } else if (part === 'desert') {
      S.ball([0, 1.10, 0.19], [0.18, 0.18, 0.012], M.gold, { res: 0.006, rd: 0.01 });
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        S.box([Math.cos(a) * 0.28, 1.10 + Math.sin(a) * 0.28, 0.19], [0.055, 0.022, 0.012], M.gold, { res: 0.003 });
      }
      S.box([0, 0.88, 0.19], [0.30, 0.035, 0.014], M.rust, { res: 0.004 });
    } else if (part === 'lava') {
      S.ball([0, 0.98, 0.19], [0.16, 0.20, 0.012], M.rust, { res: 0.006, rd: 0.01 });
      S.ball([-0.08, 1.16, 0.19], [0.09, 0.15, 0.012], M.gold, { res: 0.005, rd: 0.01 });
      S.ball([0.09, 1.22, 0.19], [0.07, 0.13, 0.012], M.gold, { res: 0.005, rd: 0.01 });
      S.box([0, 0.88, 0.19], [0.30, 0.030, 0.014], M.rustDeep, { res: 0.004 });
    } else if (part === 'fort') {
      // 旧堡杂物铺：一把立着的旧铜钥匙（环 + 直杆 + 双齿）。
      S.ball([0, 1.24, 0.19], [0.095, 0.105, 0.014], M.brass, { res: 0.005, rd: 0.01 });
      S.ball([0, 1.24, 0.20], [0.045, 0.050, 0.012], variant.face, { res: 0.004 });
      S.box([0, 1.03, 0.19], [0.050, 0.26, 0.016], M.brass, { res: 0.004 });
      S.box([0.07, 0.95, 0.19], [0.13, 0.040, 0.016], M.brass, { res: 0.004 });
      S.box([0.11, 0.98, 0.19], [0.035, 0.06, 0.016], M.brass, { res: 0.004 });
    } else {
      // sunken：两道分离的水波，别挤成一团白。
      for (const wy of [1.02, 1.20]) {
        S.tube([[-0.20, wy, 0.19], [-0.06, wy + 0.075, 0.19], [0.06, wy - 0.010, 0.19], [0.20, wy + 0.065, 0.19]], 0.030, 0.018, M.cream, { res: 0.004 });
      }
    }
    // 下沿两条短流苏，给招牌一点"挂"的重量。
    for (const sx of [-1, 1]) {
      S.tube([[sx * 0.30, 0.76, 0.08], [sx * 0.30, 0.66, 0.08]], 0.022, 0.010, variant.accent || M.rust, { res: 0.004 });
      S.box([sx * 0.30, 0.64, 0.08], [0.055, 0.035, 0.030], M.cream, { res: 0.004 });
    }

    S.bake();
    return B.finish({
      cam: { target: [0, 1.12, 0.06], dist: 3.4, pitch: 0.05, yaw: 0 },
      detail: 18, dither: 0.18, radius: 3,
    });
  },
});
