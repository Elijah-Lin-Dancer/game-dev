/* 启动场景：加载素材、建动画、跳 Play */
import { DIRS } from '../core/config.js';
import { applyBalance, balanceDigest } from '../systems/data.js';
export class Boot extends Phaser.Scene {
  constructor() { super('boot'); }

  preload() {
    const A = window.ASSET_DATA;
    // 一次请求拿整张图集，切片在 create 里按区域还原成原来的 spritesheet
    this.load.image('__pack', A.pack);
    // 数值/文案/武器/天赋/角色全部用构建期内嵌副本：不再等 5 个外部 JSON。
    // 线上 CDN 偶发单文件卡住时，loader 会一直等，导致停在启动画面。
    // web/data/*.json 仍是构建源，改完重跑 build 即可。
    Object.entries(A.sfx).forEach(([k, uri]) => this.load.audio(k, uri));
  }

  /* 图集 → 与原素材一一对应的 spritesheet，帧号语义不变 */
  unpackAtlas(meta) {
    const src = this.textures.get('__pack').getSourceImage();
    for (const [key, r] of Object.entries(meta.sheets)) {
      const cv = document.createElement('canvas');
      cv.width = r.w; cv.height = r.h;
      const ctx = cv.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(src, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
      this.textures.addSpriteSheet(key, cv, { frameWidth: r.fw, frameHeight: r.fh });
    }
    this.textures.remove('__pack');
  }

  create() {
    const A = window.ASSET_DATA;
    const applied = applyBalance(A.gameData);
    window.__storyData = A.storyData;
    window.__weaponsData = A.weaponsData;
    window.__talentsData = A.talentsData;
    window.__charsData = A.charsData;
    window.__chaptersData = A.chaptersData;
    window.__enemiesData = A.enemiesData;
    window.__bossesData = A.bossesData;
    window.__worldData = A.worldData;
    if (location.search.indexOf('debug') >= 0) window.__balance = { source: 'embedded', applied };
    this.unpackAtlas(A.packMeta);
    Object.entries(DIRS).forEach(([dir, col]) => {
      this.anims.create({
        key: 'walk-' + dir,
        frames: [0, 4, 8, 12].map((row) => ({ key: 'walk', frame: row + col })),
        frameRate: 9, repeat: -1,
      });
      ['beast', 'cyclope', 'eye', 'larva', 'slime', 'spider', 'owl', 'mush', 'mole', 'skull', 'racoon',
        'snake', 'reptile', 'lizard', 'mollusc', 'mouse', 'fish', 'octopus', 'kappa', 'axolot',
        'flam', 'dragon', 'demon', 'lantern', 'spirit'].forEach((k) => {
        this.anims.create({
          key: k + '-' + dir,
          frames: [0, 4, 8, 12].map((row) => ({ key: k, frame: row + col })),
          frameRate: 8, repeat: -1,
        });
      });
    });
    // G5-69：摊前路人的四向行走帧。villager 是 4×4 图集，列是朝向、行是步帧；
    // 不能复用 walk 的动画键，因为那套键绑的是玩家贴图 walk，不是 villager。
    Object.entries(DIRS).forEach(([dir, col]) => {
      this.anims.create({
        key: 'villager-walk-' + dir,
        frames: [0, 4, 8, 12].map((row) => ({ key: 'villager', frame: row + col })),
        frameRate: 9, repeat: -1,
      });
    });
    // G5-75 / G5-76：六套摊前顾客的专属 3D 立绘。20 帧横条：
    // 0-3 站立四向（前 / 左 / 后 / 右），4-19 行走（前 4-7 / 左 8-11 / 后 12-15 / 右 16-19，每向四相步态）。
    // 立绘横条的数据顺序是 前/左/后/右，而 DIRS 是 down/up/left/right；这里显式映射，
    // 避免用 DIRS 列号导致 left 取到背面、up 取到左侧（G5-76 修复）。
    const CUSTOMER_DIR = { down: 0, left: 1, up: 2, right: 3 };
    ['bamboo', 'desert', 'fort', 'lava', 'sunken', 'generic'].forEach((ch) => {
      const key = ch + 'Customer';
      Object.entries(CUSTOMER_DIR).forEach(([dir, d]) => {
        this.anims.create({
          key: key + '-walk-' + dir,
          frames: [0, 1, 2, 3].map((p) => ({ key, frame: 4 + d * 4 + p })),
          frameRate: 9, repeat: -1,
        });
      });
    });
    // 批 5：三套角色皮肤（忍者沿用 walk/idle，法师与骑士各自一套）
    const SKIN = { ninja: ['walk', 'idle'], mage: ['walkMage', 'idleMage'], knight: ['walkKnight', 'idleKnight'] };
    Object.entries(SKIN).forEach(([skin, [wk, ik]]) => {
      Object.entries(DIRS).forEach(([dir, col]) => {
        this.anims.create({
          key: 'p-' + skin + '-walk-' + dir,
          frames: [0, 4, 8, 12].map((row) => ({ key: wk, frame: row + col })),
          frameRate: 9, repeat: -1,
        });
        this.anims.create({
          key: 'p-' + skin + '-idle-' + dir,
          frames: [{ key: ik, frame: col }],
          frameRate: 1, repeat: -1,
        });
      });
    });
    this.anims.create({
      key: 'idle-down',
      frames: this.anims.generateFrameNumbers('idle', { start: 0, end: 3 }),
      frameRate: 5, repeat: -1,
    });
    this.anims.create({
      key: 'slash-play',
      frames: this.anims.generateFrameNumbers('slash', { start: 0, end: 3 }),
      frameRate: 13, repeat: 0,
    });
    // 批 1：四套斩击（每把近战武器各一套）+ 火球
    ['slA', 'slB', 'slC'].forEach((k) => {
      this.anims.create({
        key: k + '-play',
        frames: this.anims.generateFrameNumbers(k, { start: 0, end: 3 }),
        frameRate: 14, repeat: 0,
      });
    });
    this.anims.create({
      key: 'slD-play',
      frames: this.anims.generateFrameNumbers('slD', { start: 0, end: 4 }),
      frameRate: 16, repeat: 0,
    });
    // 批 2：篝火 4 帧循环、精英光环 4 帧循环
    this.anims.create({
      key: 'campfire-burn',
      frames: this.anims.generateFrameNumbers('campfire', { start: 0, end: 3 }),
      frameRate: 8, repeat: -1,
    });
    // G5-7：旧堡休息房石环篝火，4 帧火焰循环
    this.anims.create({
      key: 'fort-rest-burn',
      frames: this.anims.generateFrameNumbers('fortRest', { start: 0, end: 3 }),
      frameRate: 8, repeat: -1,
    });
    // G5-9：熔炉核心火盆点燃后的 4 帧火焰循环
    this.anims.create({
      key: 'forge-brazier-burn',
      frames: this.anims.generateFrameNumbers('forgeBrazierLit', { start: 0, end: 3 }),
      frameRate: 8, repeat: -1,
    });
    // G5-12：熔岩地心休息篝火，4 帧火焰循环
    this.anims.create({
      key: 'lava-rest-burn',
      frames: this.anims.generateFrameNumbers('lavaRest', { start: 0, end: 3 }),
      frameRate: 8, repeat: -1,
    });
    // G5-18：竹林休息房竹炉茶摊，4 帧蒸汽 / 炉火循环
    this.anims.create({
      key: 'bamboo-rest-burn',
      frames: this.anims.generateFrameNumbers('bambooRest', { start: 0, end: 3 }),
      frameRate: 8, repeat: -1,
    });
    // G5-54：沙海沙炕 / 沉水暖泉 / 终章星火堆，各 4 帧循环
    this.anims.create({
      key: 'desert-rest-burn',
      frames: this.anims.generateFrameNumbers('desertRest', { start: 0, end: 3 }),
      frameRate: 8, repeat: -1,
    });
    this.anims.create({
      key: 'sunken-rest-burn',
      frames: this.anims.generateFrameNumbers('sunkenRest', { start: 0, end: 3 }),
      frameRate: 8, repeat: -1,
    });
    this.anims.create({
      key: 'sky-rest-burn',
      frames: this.anims.generateFrameNumbers('skyRest', { start: 0, end: 3 }),
      frameRate: 8, repeat: -1,
    });
    this.anims.create({
      key: 'aura-pulse',
      frames: this.anims.generateFrameNumbers('aura', { start: 0, end: 3 }),
      frameRate: 6, repeat: -1,
    });
    // 批 4：蓝武士（第二只 Boss）的待机/走路/横斩/突进
    this.anims.create({
      key: 'sam-idle', frames: this.anims.generateFrameNumbers('samIdle', { start: 0, end: 5 }),
      frameRate: 7, repeat: -1,
    });
    this.anims.create({
      key: 'sam-walk', frames: this.anims.generateFrameNumbers('samWalk', { start: 0, end: 5 }),
      frameRate: 11, repeat: -1,
    });
    ['L', 'R'].forEach((d) => {
      this.anims.create({
        key: 'sam-atk' + d, frames: this.anims.generateFrameNumbers('samAtk' + d, { start: 0, end: 3 }),
        frameRate: 18, repeat: 0,
      });
      this.anims.create({
        key: 'sam-chg' + d, frames: this.anims.generateFrameNumbers('samChg' + d, { start: 0, end: 2 }),
        frameRate: 12, repeat: 0,
      });
    });
    // 批 10：赤武士沿用武士状态机，换一套贴图与动画前缀
    ['rsam'].forEach((q) => {
      this.anims.create({
        key: q + '-idle', frames: this.anims.generateFrameNumbers(q + 'Idle', { start: 0, end: 5 }),
        frameRate: 7, repeat: -1,
      });
      this.anims.create({
        key: q + '-walk', frames: this.anims.generateFrameNumbers(q + 'Walk', { start: 0, end: 5 }),
        frameRate: 11, repeat: -1,
      });
      ['L', 'R'].forEach((d) => {
        this.anims.create({
          key: q + '-atk' + d, frames: this.anims.generateFrameNumbers(q + 'Atk' + d, { start: 0, end: 3 }),
          frameRate: 18, repeat: 0,
        });
        this.anims.create({
          key: q + '-chg' + d, frames: this.anims.generateFrameNumbers(q + 'Chg' + d, { start: 0, end: 2 }),
          frameRate: 12, repeat: 0,
        });
      });
    });
    // 批 10：巨浣熊（待机 / 抓击 / 跃扑 / 蓄力）
    this.anims.create({
      key: 'racoon-idle', frames: this.anims.generateFrameNumbers('racoonIdle', { start: 0, end: 5 }),
      frameRate: 8, repeat: -1,
    });
    this.anims.create({
      key: 'racoon-atk', frames: this.anims.generateFrameNumbers('racoonAtk', { start: 0, end: 3 }),
      frameRate: 16, repeat: 0,
    });
    this.anims.create({
      key: 'racoon-jump', frames: this.anims.generateFrameNumbers('racoonJump', { start: 0, end: 4 }),
      frameRate: 10, repeat: 0,
    });
    this.anims.create({
      key: 'racoon-chg', frames: this.anims.generateFrameNumbers('racoonChg', { start: 0, end: 1 }),
      frameRate: 8, repeat: 0,
    });
    // 批 11：天狗双色共用状态机（Walk 10 帧当 idle+walk），魂灵/恶魔 50px 帧
    [['tengu', 'tenguBlueWalk'], ['rtengu', 'tenguRedWalk']].forEach(([q, tex]) => {
      this.anims.create({
        key: q + '-idle', frames: this.anims.generateFrameNumbers(tex, { start: 0, end: 3 }),
        frameRate: 6, repeat: -1,
      });
      this.anims.create({
        key: q + '-walk', frames: this.anims.generateFrameNumbers(tex, { start: 0, end: 9 }),
        frameRate: 10, repeat: -1,
      });
      this.anims.create({
        key: q + '-atk', frames: this.anims.generateFrameNumbers(tex, { start: 0, end: 9 }),
        frameRate: 18, repeat: 0,
      });
    });
    this.anims.create({
      key: 'spirit-idle', frames: this.anims.generateFrameNumbers('spiritIdle', { start: 0, end: 4 }),
      frameRate: 8, repeat: -1,
    });
    this.anims.create({
      key: 'demon-idle', frames: this.anims.generateFrameNumbers('demonIdle', { start: 0, end: 4 }),
      frameRate: 7, repeat: -1,
    });
    this.anims.create({
      key: 'demon-walk', frames: this.anims.generateFrameNumbers('demonWalk', { start: 0, end: 5 }),
      frameRate: 10, repeat: -1,
    });
    // 批 12A：炎狱巨灵（50px 单尺寸）+ 熔火独眼（换前缀复用恶魔状态机）
    this.anims.create({
      key: 'flam-idle', frames: this.anims.generateFrameNumbers('flamIdle', { start: 0, end: 4 }),
      frameRate: 7, repeat: -1,
    });
    this.anims.create({
      key: 'demon2-idle', frames: this.anims.generateFrameNumbers('demon2Idle', { start: 0, end: 4 }),
      frameRate: 7, repeat: -1,
    });
    this.anims.create({
      key: 'demon2-walk', frames: this.anims.generateFrameNumbers('demon2Walk', { start: 0, end: 5 }),
      frameRate: 10, repeat: -1,
    });
    this.anims.create({
      key: 'fireball-play',
      frames: this.anims.generateFrameNumbers('fireball', { start: 0, end: 3 }),
      frameRate: 14, repeat: -1,
    });
    this.anims.create({
      key: 'ball-fly',
      frames: this.anims.generateFrameNumbers('ball', { start: 0, end: 3 }),
      frameRate: 12, repeat: -1,
    });
    this.anims.create({
      key: 'coin-spin',
      frames: this.anims.generateFrameNumbers('coin', { start: 0, end: 3 }),
      frameRate: 10, repeat: -1,
    });
    this.anims.create({
      key: 'boss-idle',
      frames: this.anims.generateFrameNumbers('boss', { start: 0, end: 4 }),
      frameRate: 7, repeat: -1,
    });
    const w = /(?:\?|&)world(?:=1|=true)?(?:&|$)/.test(location.search);
    const m = /(?:\?|&)char=([a-z]+)/.exec(location.search);
    if (w) this.scene.start('world');
    else if (m && ['ninja', 'mage', 'knight'].includes(m[1])) this.scene.start('play', { char: m[1] });
    else this.scene.start('title');
  }
}
