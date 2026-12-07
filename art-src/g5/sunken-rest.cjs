/* 沉水休息房：暖泉石池 —— 抬高的石盆 + 发亮泉水 + 四帧水汽。
 * 刻意做成「立起来的石盆」而不是贴地的水洼：48px 下平水洼会和湿石地板糊在一起，
 * 抬高一截才能一眼读出「这里有热水」，也和其他五套低矮火塘区分开。
 */
module.exports = ({ makeBuilder, makeSculpt, KIT: K }) => {
  const P = [
    0x03080a, 0x08161a, 0x0e2530, 0x153744, 0x1e4a58, 0x2a616f,
    0x3a7d88, 0x5098a0, 0x74b6ba, 0xa2d6d4, 0xd0ece8,
    0x2a3230, 0x3e4a46, 0x556660, 0x6e827a,
    0x6a5a3a, 0x8f7a4c, 0xb89a62, 0xd8bc86,
    0x2a6a60, 0x3f8f7e, 0x5cb49c, 0x86d2b4, 0xb8ecce,
    0xd8b8a0, 0xf0d8c0, 0xfff0e0,
  ];
  const mats = {
    dark: { r: [0, 1] },
    wetDeep: { r: [2, 3] },
    wet: { r: [4, 5] },
    wetLight: { r: [6, 7] },
    wetHigh: { r: [8, 9] },
    foam: { r: [10], em: true },
    stone: { r: [11, 12] },
    stoneLight: { r: [13, 14] },
    brassDeep: { r: [15, 16] },
    brass: { r: [17, 18] },
    warmDeep: { r: [19, 20] },
    warm: { r: [21, 22], em: true },
    warmHigh: { r: [23], em: true },
    shell: { r: [24, 25] },
    shellHigh: { r: [26] },
  };

  function build(frame) {
    const B = makeBuilder(8201, P);
    const S = K.sculpt(makeSculpt(B));
    const { dark, wetDeep, wet, wetLight, wetHigh, foam, stone, stoneLight,
      brassDeep, brass, warm, warmHigh, shell, shellHigh } = mats;
    const f = ((frame % 4) + 4) % 4;
    const sx = [-0.05, 0.04, 0.01, -0.04][f];
    const steamH = [0.55, 0.66, 0.60, 0.48][f];

    // 基座：一圈被水泡黑的湿石，略低于盆底。
    S.ball([0, 0.07, 0], [0.44, 0.055, 0.34], dark, { res: 0.02 });
    for (let i = 0; i < 5; i += 1) {
      const a = i * Math.PI * 2 / 5 + 0.4;
      S.rock([Math.cos(a) * 0.40, 0.11, Math.sin(a) * 0.30], [0.16, 0.075, 0.13],
        i % 2 ? wetDeep : stone, { res: 0.018, rd: 0.04 });
    }

    // 石盆：车削出来的矮鼓形，底部收一点，口沿外翻。
    S.lathe([0, 0.10, 0], 0.34, t => 0.255 + 0.012 * Math.sin(t * 3.1416), wet, { res: 0.014 });
    // 盆沿用一圈石块围出来，而不是车削实心：实心会把盆里的水面整个盖住。
    for (let i = 0; i < 9; i += 1) {
      const a = i * Math.PI * 2 / 9 + 0.18;
      S.box([Math.cos(a) * 0.275, 0.47, Math.sin(a) * 0.275], [0.115, 0.060, 0.085],
        i % 2 ? stoneLight : wetHigh, { res: 0.006, rd: 0.02 });
    }
    // 盆身四道竖缝，避免整块圆柱发死。
    for (let i = 0; i < 4; i += 1) {
      const a = i * Math.PI / 2 + 0.3;
      S.box([Math.cos(a) * 0.25, 0.26, Math.sin(a) * 0.25], [0.05, 0.22, 0.05], wetDeep, { res: 0.006 });
    }

    // 盆里的泉水：外圈暗、内圈亮、中心发光；四帧轻微涨落。
    const rise = [0.0, 0.012, 0.02, 0.008][f];
    S.ball([0, 0.455 + rise, 0], [0.245, 0.016, 0.195], wetDeep, { res: 0.010 });
    S.ball([0, 0.462 + rise, 0], [0.205, 0.014, 0.160], wetHigh, { res: 0.009 });
    S.ball([0, 0.469 + rise, 0], [0.145, 0.012, 0.110], foam, { res: 0.007 });
    S.ball([0, 0.476 + rise, 0], [0.078, 0.010, 0.058], warmHigh, { res: 0.006 });

    // 盆沿搭一块叠好的布巾，旁边一只贝壳碗；比水舀更容易在 48px 读成「歇脚」。
    for (let i = 0; i < 3; i += 1) {
      S.box([0.30 + i * 0.010, 0.415 + i * 0.014, 0.18], [0.13, 0.014, 0.09], i % 2 ? shell : shellHigh, { res: 0.005 });
    }
    S.ball([-0.32, 0.36, 0.20], [0.075, 0.045, 0.060], shell, { res: 0.007 });
    S.ball([-0.32, 0.388, 0.20], [0.055, 0.014, 0.045], shellHigh, { res: 0.005 });

    // 水汽：三段细柱，四帧不同弯向；只占盆口上方，不挡住盆身。
    S.tube([[0.02, 0.48, 0.01], [0.00 + sx, 0.56, 0.01], [0.03 + sx, 0.64, 0.01]], 0.012, 0.006, foam, { res: 0.004 });
    S.tube([[0.03 + sx, 0.64, 0.01], [0.07 + sx, 0.70, 0.01], [0.02 + sx, 0.76, 0.01]], 0.010, 0.005, wetHigh, { res: 0.004 });
    S.box([0.01 + sx, 0.48 + steamH * 0.5, 0.01], [0.030, 0.030, 0.014], foam, { res: 0.004 });

    // 池边两颗暖色小灯石，把「暖」这件事说清楚。
    S.box([0.22, 0.50, -0.10], [0.040, 0.040, 0.030], warm, { res: 0.004 });
    S.box([-0.20, 0.49, -0.14], [0.032, 0.032, 0.026], warm, { res: 0.004 });

    S.bake();
    return B.finish({
      cam: { target: [0, 0.52, 0.02], dist: 3.55, pitch: 0.30, yaw: 0.08 },
      detail: 16, dither: 0.18, radius: 4,
    });
  }

  return {
    id: 'g5-sunken-rest', name: '暖泉石池', seed: 8201,
    build(seed, part = 0) { return build(Number(part)); },
  };
};
