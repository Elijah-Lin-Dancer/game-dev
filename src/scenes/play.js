/* 主场景：移动 / 战斗 / 房间 / 门 / 掉落 / Boss / HUD */
import { CFG, DIRS, ANGLE, VEC, OPPOSITE, TILE, COLS, ROWS, RW, RH, S } from '../core/config.js';
import { playAct, hitStop as fxHitStop, resumeStop } from '../systems/fx.js';
import { makeDungeon } from '../systems/dungeon.js';
import { setMood, stopMusic, toggleMute, isMuted, unlockMusic, musicState, setMuted } from '../systems/music.js';
import { loadSave, patchSave, resetSave, saveVersion } from '../systems/save.js';
import { normalizeWeapons, rollWeapon } from '../systems/weapons.js';
import { applyForgeLevels } from '../systems/forge.js';
import { normalizeTalents, rollTalents, mergeMods, RARITY_NAME } from '../systems/talents.js';
import { normalizeChars, pickChar } from '../systems/chars.js';
import { loadOptions } from '../systems/options.js';
import { normalizeTier, difficultyMods, tierMeta, tierStarsOf } from '../systems/difficulty.js';
import { stageSpec, specialSpec, starsOf, starRating, specialRewardLabel } from '../systems/stages.js';
import { storyAfterBoss, storyCanTrigger } from '../systems/story.js';
import { evaluateAchievements } from '../systems/ach.js';
import { TouchControls, isTouchDevice } from '../systems/input.js';
import { NAV } from '../systems/nav.js';
import { UI } from '../systems/ui/tokens.js';
import { makePanel, makeCard, makeText } from '../systems/ui/primitives.js';

const ROOM_COLOR = {
  battle: 0x7a6a52, elite: 0xffd479, treasure: 0xe8c15a,
  shop: 0x7fd8ff, shrine: 0x9fd8d0, rest: 0xff9a5a, gate: 0xc9a45a, boss: 0xff6b5a,
};
const UPG_ICON = { power: 'upgPower', speed: 'upgSpeed', atk: 'upgAtk' };
const UPG_NAME = { power: '攻击', speed: '移速', atk: '攻速' };
const TYPE_NAME = { battle: '战斗', elite: '精英', treasure: '宝箱', shop: '行脚商', shrine: '石龛', rest: '篝火', gate: '机关', boss: '首领' };

/* G5-38：各章石龛专属件。图集里早就画好了 snowShrine / mireShrine / volcanoForge，
 * 之前只有 desert / sunken 接线，其余章节一直回退通用雕像。竹林暂无专属件，仍走雕像。 */
/* G5-41 / G5-42：章节地形套件（地面板 / 16 帧墙体 / 墙脚阴影），按 chapterId 索引。
 * 注意：竹林的主题是 field，普通地牢前半段也用 field，所以不能按 theme 选套件，
 * 否则非章节模式的草地房会被误换成竹林。未列入的章节继续走 floorDungeon + 染色。 */
const TERRAIN_KIT = {
  fort: { floor: 'floor-fort', wall: 'fortWall', shadow: 'fortShadow', lockTint: 0xc08a6a },
  desert: { floor: 'floor-desert', wall: 'desertWall', shadow: 'desertShadow', lockTint: 0xd9a86e },
  bamboo: { floor: 'floor-bamboo', wall: 'bambooWall', shadow: 'bambooShadow', lockTint: 0xa8b870 },
  sunken: { floor: 'floor-sunken', wall: 'sunkenWall', shadow: 'sunkenShadow', lockTint: 0x8ad0e0 },
  lava: { floor: 'floor-lava', wall: 'lavaWall', shadow: 'lavaShadow', lockTint: 0xffa050 },
  final: { floor: 'floor-final', wall: 'skyWall', shadow: 'skyShadow', lockTint: 0xa8b4dc },
};

/* G5-54：休息点专属件的名字 / 文案。美术贴图按 artChapter 选，文案也一并跟母章，
 * 避免支线里出现「沙炕长得像沙炕、却写着篝火」的割裂。 */
const REST_PROFILE = {
  fort: { tex: 'fortRest', anim: 'fort-rest-burn', scale: 1.6, name: '旧堡石环', text: '石环里的火还烧着，坐一会儿再走。', spent: '火堆熄了，坐不下了' },
  lava: { tex: 'lavaRest', anim: 'lava-rest-burn', scale: 1.5, name: '火山岩火塘', text: '火塘还烫着，坐一会儿再走。', spent: '火塘冷了，坐不下了' },
  bamboo: { tex: 'bambooRest', anim: 'bamboo-rest-burn', scale: 1.5, name: '竹炉茶灶', text: '茶灶还热着，坐一会儿再走。', spent: '茶灶凉了，坐不下了' },
  desert: { tex: 'desertRest', anim: 'desert-rest-burn', scale: 1.7, name: '沙炕暖灶', text: '沙炕还温着，坐一会儿再走。', spent: '沙炕凉了，坐不下了' },
  sunken: { tex: 'sunkenRest', anim: 'sunken-rest-burn', scale: 1.7, name: '暖泉石池', text: '泉水还温着，坐一会儿再走。', spent: '泉水凉了，坐不下了' },
  final: { tex: 'skyRest', anim: 'sky-rest-burn', scale: 1.5, name: '星火堆', text: '星火没熄，坐一会儿再走。', spent: '星火暗了，坐不下了' },
};

const SHRINE_PROFILE = {
  desert: { tex: 'desertShrine', scale: 1.35, w: 65, h: 86 },
  sunken: { tex: 'sunkenShrine', scale: 1.35, w: 65, h: 86 },
  bamboo: { tex: 'bambooShrine', scale: 1.35, w: 65, h: 86 },
  lava: { tex: 'lavaShrine', scale: 1.35, w: 65, h: 86 },
};

/* G5-66：商店摊前的一位路人。复用既有 villager2 立绘，只换章节色、朝向和一句短台词；
 * 不新增图集切片，目的是让「摊主 + 三件货」不再像一座孤零零的功能台。
 * dx 是相对摊主中心点的横移；顾客站在货架外侧，避免压住价签。 */
/* G5-75：六套摊前顾客改用专属 3D 像素立绘（64×64×8 帧：四向站立 + 四向迈步）。
 * 竹林挑茶客 / 沙海歇脚人 / 旧堡拾荒客 / 熔岩守炉人 / 沉水水客 / 通用路人；
 * 不再共用 tinted villager 底图。dx/dy 站位、名字、台词语气与碰撞盒全部沿用。 */
const SHOP_CUSTOMER = {
  bamboo: { sheet: 'bambooCustomer', dx: 84, dy: 46, scale: 0.84, name: '挑茶客', line: '这茶摊的钥匙比村口便宜五枚，我每回都捎一把。', sold: '茶摊空了，挑茶客也该回去看灶了。' },
  desert: { sheet: 'desertCustomer', dx: -84, dy: 46, scale: 0.84, name: '歇脚人', line: '行商的水囊不卖，只卖货；别问他水在哪。', sold: '水囊还在，货没了；歇脚人也该走了。' },
  fort: { sheet: 'fortCustomer', dx: 84, dy: 46, scale: 0.80, name: '拾荒客', line: '拾荒摊的灯油味重，东西倒是真。', sold: '灯油卖完了，拾荒客要去别处捡。' },
  lava: { sheet: 'lavaCustomer', dx: -84, dy: 46, scale: 0.82, name: '守炉人', line: '炉铺的价签一热就发红，别看花了眼。', sold: '炉铺空了，守炉人还得回去添煤。' },
  sunken: { sheet: 'sunkenCustomer', dx: 84, dy: 46, scale: 0.84, name: '水客', line: '货摊的老板耳朵背，价签写多少就是多少。', sold: '摊子空了，水客要下潜了。' },
  generic: { sheet: 'genericCustomer', dx: 84, dy: 46, scale: 0.84, name: '路人', line: '路边摊，三件货，银货两讫。', sold: '货卖完了，路人也该赶路了。' },
};

/* G5-68：没有章色套件的通用小摊（隐藏 / 条件关的 villager2 摊）也要有摊名与补货口吻。
 * 吊牌 / 店名走 G5-68 新增的 shopSignGeneric / shopNameGeneric；店名两字「杂货」，
 * 面板标题用三字「杂货摊」。售罄后摊主不报价目，只交代明早补货。 */
const SHOP_GENERIC = {
  name: '杂货摊',
  vendorName: '杂货摊主',
  text: '三件杂货摆在旧木板上，价钱用炭笔写在木牌上，不还价。',
  sold: '摊主把空木架收了收：今日就这些了，明早去镇上补货。',
  restock: '货架空了，明早去镇上补一批。',
};

/* G5-74：摊位边界实体化（二阶段）——整座摊棚（棚顶 + 立柱 + 摊主 + 柜台）的碰撞盒。
 * 取代 G5-72 的柜台正面小盒：底边保持不变（y1 与旧柜台盒相同，摊前站位 / 交互距离不变），
 * 上沿补满到棚顶、左右补到棚体外沿，玩家不能再从左右或背后穿进摊主身后。
 * 坐标取 64×64 贴图不透明像素的外接框（像素边坐标），运行时乘摊主缩放落到世界坐标；
 * 只挡玩家（不写进 walls / 寻路），顾客路线仍走 shopFoot。 */
const SHOP_STALL = {
  fortShop: { x0: 8, x1: 56, y0: 7, y1: 51 },
  desertShop: { x0: 8, x1: 56, y0: 7, y1: 51 },
  bambooShop: { x0: 7, x1: 58, y0: 10, y1: 55 },
  lavaShop: { x0: 9, x1: 55, y0: 8, y1: 51 },
  sunkenShop: { x0: 8, x1: 56, y0: 7, y1: 51 },
  genericShop: { x0: 14, x1: 50, y0: 13, y1: 48 },
};

/* G5-74：摊前顾客站定后的身体碰撞盒（世界像素，随摊贩缩放固定，中心在脚底上方 13px）。
 * 覆盖立绘的躯干与腿（villager 16×16 帧 × 2.0–2.05 缩放约 32×33px），入场 / 离场途中不启用。 */
const CUSTOMER_BOX = { w: 24, h: 26, cy: -13 };

/* G5-20：各章首房引路人的既有立绘 / 名字 / 首句；立绘全部来自世界 NPC，不新增图集切片。 */
const GUIDE_PROFILE = {
  bamboo: { asset: 'bambooHermit', scale: 1.8, name: '竹隐', intro: '雾里有脚步声，跟紧竹节。' },
  desert: { asset: 'desertNomad', scale: 1.8, name: '沙婆阿砾', intro: '沙海的风会抹平脚印。' },
  sunken: { asset: 'mireKeeper', scale: 1.8, name: '守泽人阿芦', intro: '水底的声音慢半拍。' },
  lava: { asset: 'volcanoSmith', scale: 1.8, name: '熔匠赤砧', intro: '炉火只认铁，不认路。' },
  fort: { asset: 'fortGuide', scale: 1.8, name: '守堡人老栓', intro: '墙根的风会割人，跟紧我的灯。' },
};

/* G5-21：各章 Boss 房中央的地面符印；只做视觉，不占用碰撞格。final 用 sky 星火环。
 * G5-27：特殊关共用一个“试炼印”，不按来源章节套用六章符印。 */
const BOSS_SEAL = {
  bamboo: 'bossSealBamboo',
  fort: 'bossSealFort',
  desert: 'bossSealDesert',
  sunken: 'bossSealSunken',
  lava: 'bossSealLava',
  final: 'bossSealSky',
};
const BOSS_SEAL_TRIAL = 'bossSealTrial';

/* G5-22：各章 Boss 房符印下方的群系石台；同样只做视觉，不占碰撞格。 */
const BOSS_DAIS = {
  bamboo: 'bossDaisBamboo',
  fort: 'bossDaisFort',
  desert: 'bossDaisDesert',
  sunken: 'bossDaisSunken',
  lava: 'bossDaisLava',
  final: 'bossDaisSky',
};
/* 特殊关没有独立章节 id，按来源章节或主题回退到同一套群系石台；
 * field 主题在主线里是竹林村，但特殊关里只有苦无试炼落在野地，用试炼台区分。 */
const BOSS_DAIS_BY_THEME = {
  bamboo: 'bossDaisBamboo',
  fort: 'bossDaisFort',
  desert: 'bossDaisDesert',
  water: 'bossDaisSunken',
  lava: 'bossDaisLava',
  sky: 'bossDaisSky',
  field: 'bossDaisTrial',
  dungeon: 'bossDaisTrial',
};
// G5-51：纹理键 → 懒加载文件名（构建期按同一套命名拷贝到 web/atlas/）
const BOSS_ART_FILE = {
  bossDaisBamboo: 'boss-dais-bamboo', bossDaisFort: 'boss-dais-fort', bossDaisDesert: 'boss-dais-desert',
  bossDaisSunken: 'boss-dais-sunken', bossDaisLava: 'boss-dais-lava', bossDaisSky: 'boss-dais-sky', bossDaisTrial: 'boss-dais-trial',
  bossSealBamboo: 'boss-seal-bamboo', bossSealFort: 'boss-seal-fort', bossSealDesert: 'boss-seal-desert',
  bossSealSunken: 'boss-seal-sunken', bossSealLava: 'boss-seal-lava', bossSealSky: 'boss-seal-sky', bossSealTrial: 'boss-seal-trial',
};

/* G5-52：支线（sp_*）的 chapterId 是伪 id，所有按 chapterId 取美术的地方都会落到通用件。
 * 这里解析出一个「美术身份」：主线就是自己；有母章的支线沿用母章；
 * 隐藏关 / 条件关没有母章，返回 null，继续走 theme 兜底（通用件、试炼印）。
 * 注意：难度、数值、奖励一律仍按真实 chapterId 判定，不要拿美术身份去改平衡。 */
function artChapterOf(spec) {
  if (!spec) return null;
  if (TERRAIN_KIT[spec.chapterId]) return spec.chapterId;
  const parent = spec.special && spec.special.chapter;
  return parent && TERRAIN_KIT[parent] ? parent : null;
}

function bossDaisKeyFor(spec) {
  if (!spec) return null;
  if (BOSS_DAIS[spec.chapterId]) return BOSS_DAIS[spec.chapterId];
  if (spec.special && spec.special.chapter && BOSS_DAIS[spec.special.chapter]) {
    return BOSS_DAIS[spec.special.chapter];
  }
  return BOSS_DAIS_BY_THEME[spec.chapter.theme] || null;
}

/* 赤手空拳：不读 weapons.json，也不参与掉落；仅给 attack() 一套短拳参数 */
const FIST_WEAPON = {
  id: 'fist', name: '赤手', kind: 'melee', icon: 'wKatana', inhand: 'hKatana',
  dmgMul: 0.5, cd: 320, reach: 24, box: [26, 24], knock: 70,
  fx: 'slA', fxScale: 1.8, hitHeavy: 0, sfx: 'sword',
};

/* HUD / 覆盖层统一走组件层；滚动锁定与深度在这里收口。 */
function hudText(scene, x, y, text, role = 'body', opts = {}) {
  const { depth = 800, background = UI.hud.bg, padding = { x: 6, y: 4 }, ...style } = opts;
  const t = makeText(scene, x, y, text, role, {
    ...style,
    ...(background ? { backgroundColor: background, padding } : {}),
  });
  return t.setScrollFactor(0).setDepth(depth);
}

function screenPanel(scene, opts) {
  const p = makePanel(scene, opts);
  p.container.setScrollFactor(0);
  return p;
}

function destroyPanelRow(row) {
  if (!row) return;
  if (row.card) { row.card.container.destroy(); row.card.hit.destroy(); return; }
  row.destroy();
}

/* 批 10：怪物与 Boss 的名称/贴图/前缀全部读 web/data/*.json，代码只留行为 */
const ENEMY_META = () => ((window.__enemiesData && window.__enemiesData.list) || []);
const BOSS_META = () => ((window.__bossesData && window.__bossesData.list) || []);
const bossMeta = (id) => BOSS_META().find((b) => b.id === id) || null;
const bossMetaByKind = (kind) => BOSS_META().find((b) => b.id === kind || b.kind === kind) || null;

export class Play extends Phaser.Scene {
  constructor() { super('play'); }

  /* G5-50：六章地板改为按章懒加载。init 先算出 spec，preload 只拉这一章的一张 256×256 地板，
   * 首屏图集不再背六张地板（省 ~128KB）；单文件版从 __ASSET_DATA.floors 走内联 data URL。 */
  init(data) {
    // scene.restart() 不带参数时要沿用当前关，否则重开会把章节关退化成自由局
    this._bootStage = (data && data.stage) || this.stageData || null;
    this._bootSpec = this._bootStage
      ? (this._bootStage.special ? specialSpec(this._bootStage.special) : stageSpec(this._bootStage.chapter, this._bootStage.index))
      : null;
  }

  preload() {
    const spec = this._bootSpec;
    const id = artChapterOf(spec);
    // G5-50：章节地面板按章懒加载（G5-52 起支线按母章的美术身份取）
    const kit = id ? TERRAIN_KIT[id] : null;
    if (kit && !this.textures.exists(kit.floor)) {
      const inline = window.__SINGLE__ && window.ASSET_DATA && window.ASSET_DATA.floors
        ? window.ASSET_DATA.floors[id] : null;
      this.load.image(kit.floor, inline || `web/atlas/${kit.floor}.png`);
    }
    // G5-51：Boss 石台/符印只在 Boss 房用，跟地板一样按章懒加载
    if (spec) {
      const daisKey = bossDaisKeyFor(spec);
      const sealKey = BOSS_SEAL[spec.chapterId] || (spec.special ? BOSS_SEAL_TRIAL : null);
      const single = window.__SINGLE__ && window.ASSET_DATA && window.ASSET_DATA.bossArt;
      for (const key of [daisKey, sealKey]) {
        if (!key || this.textures.exists(key)) continue;
        const file = BOSS_ART_FILE[key];
        if (!file) continue;
        this.load.image(key, (single && window.ASSET_DATA.bossArt[key]) || `web/atlas/${file}.png`);
      }
    }
  }

  create(data) {
    this.meta = loadSave();
    this.options = loadOptions();
    this.tier = normalizeTier((data && data.difficulty) || 'normal');
    this.diff = difficultyMods(this.tier);
    this.tierName = tierMeta(this.tier).name;
    this.paused = false;
    setMuted(this.meta.muted || this.options.muted);
    this.meta = patchSave({ runs: this.meta.runs + 1 });
    this.fireEnchant = !!(this.meta.flags && this.meta.flags.fireEnchant);
    // 批 5：角色决定起始血量/伤害/移速/武器/技能；数值来自 chars.json
    this.chars = normalizeChars(window.__charsData);
    this.charId = (data && data.char) || this.meta.lastChar || 'ninja';
    this.char = pickChar(this.chars, this.charId);
    this.charId = this.char.id;
    patchSave({ lastChar: this.char.id });
    this.skillAt = -9999;
    this.skill2At = -9999;
    this.skill2Unlocked = (this.meta.skills2 || []).indexOf(this.char.id) >= 0;
    this.newAch = [];
    this.guardUntil = 0;
    this.skillInvulnUntil = 0;
    this.guardAura = null;
    this.story = window.__storyData || {};
    // 批 9：章节关卡。没有 stage 参数时退回老的"随机一局"（?char= 调试仍走这条）
    this.stageData = (data && data.stage) || null;
    this.spec = this._bootSpec || (this.stageData
      ? (this.stageData.special ? specialSpec(this.stageData.special) : stageSpec(this.stageData.chapter, this.stageData.index))
      : null);
    this.stageMul = this.spec ? this.spec.diff : 1;
    // 旧堡 2–6 关没有永久成长，7 房长线只靠 20 血硬扛；每深一关 +2 最大生命，
    // 让第 2 关 22、第 6 关 30，和第 1 关的 20 血教学档拉开可玩的梯度。
    this.fortHpBonus = this.spec && this.spec.chapterId === 'fort' ? (this.spec.index - 1) * 2 : 0;
    // 旧堡 2–6 的怪池更硬，第 2 关起武器淬火 +1 平伤；第 1 关保持 3 伤教学。
    this.fortDmgBonus = this.spec && this.spec.chapterId === 'fort' && this.spec.index >= 2 ? 1 : 0;
    this.usedRest = false;
    this.hitsTaken = 0;
    // 熔炉核心：本关 3 处火盆，当前房未点燃则锁门；点满后 Boss 门才开
    this.brazierTotal = this.spec && this.spec.special && this.spec.special.id === 'forge'
      ? Math.max(0, Math.round(Number(this.spec.special.braziers) || 0)) : 0;
    this.braziersLit = 0;
    this.chapterTheme = this.spec ? this.spec.chapter.theme : null;
    this.artChapter = artChapterOf(this.spec);
    this.cycle = this.meta.cycle;
    this.talking = false;
    this.panelOpen = false;
    this.props = [];
    this.shopBlock = null;    // G5-72：商店房柜台正面碰撞盒，离开本房即清空
    this.decor = [];
    this.zones = [];          // 毒雾等地面持续区域
    this.fireRain = [];       // 熔岩火雨预警圈
    this.fireRainT = 0;
    this.rainOn = false;
    this.rainCount = 2;       // 普通火雨 2 圈；终章第三幕 4 圈
    this.rainTint = 0xff7a2a;
    this.rainEdge = 0xfff0b0;
    this.rainBoom = 0xff6a20;
    this.rainDmg = 2;
    this.slowUntil = 0;       // 被蜘蛛网打中的减速截止时间
    // maxHp() 依赖 mods，先放一份零修正，天赋表在下面读完再覆盖
    this.mods = mergeMods(normalizeTalents(null), []);
    this.hp = this.maxHp();
    this.kills = 0;
    this.coins = 0;
    this.gems = 0;        // 本局宝石：Boss 1–3、通关 +5，结算时写进存档
    this.resourceCount = 0; // 本局拾取的资源：强化道具 / 钥匙 / 回血
    this.dead = false;
    this.won = false;
    this.committed = false; // 同一 Scene 实例会被复用，重开/换关必须复位
    this.iframe = 0;
    this.lastHurtAt = -9999;
    this.atkAt = -9999;
    this.freeze = 0;
    this.freezePaused = false;
    this.facing = 'down';
    this.press = null;
    this.stick = { active: false, ox: 0, oy: 0, dx: 0, dy: 0 };

    this.cameras.main.setBackgroundColor('#2f3b2a');
    this.cameras.main.setBounds(0, 0, RW, RH);
    this.cameras.main.setRoundPixels(true);
    window.__playScene = this;


    // 音效实例表：键必须与 build.mjs 的 sfx 表一致，少一个就会在调用点静默失败
    this.sfx = {};
    const SFX_KEYS = ['sword', 'hit', 'hurt', 'kill', 'gameover', 'coin', 'ui', 'bonus', 'boom', 'alarm', 'magic'];
    const SFX_VOL = { gameover: 0.45, boom: 0.55, alarm: 0.5, ui: 0.4, bonus: 0.5, magic: 0.45 };
    SFX_KEYS.forEach((k) => {
      this.sfx[k] = this.sound.add(k, { volume: SFX_VOL[k] || 0.5 });
    });

    const SKIN_TEX = { ninja: 'walk', mage: 'walkMage', knight: 'walkKnight' };
    this.player = this.add.sprite(RW / 2, RH / 2, SKIN_TEX[this.char.skin] || 'walk', 0).setScale(2).setDepth(500);
    this.player.play('p-' + this.char.skin + '-idle-' + this.facing);
    this.camLook = { x: 0, y: 0 };
    this.cameras.main.startFollow(this.player, true, CFG.camLerp, CFG.camLerp);

    this.enemies = [];
    this.shots = [];          // 敌人射出的弹（会伤害玩家）
    this.bolts = [];          // 玩家射出的弹（会伤害敌人）
    this.W = normalizeWeapons(window.__weaponsData);
    applyForgeLevels(this.W, this.meta);
    this.weapon = this.W.byId[this.char.weapon] || this.W.byId[this.W.global.startWeapon];
    // 批 7：只有已解锁的武器进掉落池；职业起始武器永远保底，别让空池把掉落打崩
    const unlockedW = this.meta.unlockedWeapons || [];
    const keep = (w) => unlockedW.indexOf(w.id) >= 0 || w.id === this.char.weapon || w.id === this.W.global.startWeapon;
    const pool = this.W.list.filter(keep);
    this.W.list = pool.length ? pool : [this.weapon];
    // 特殊关卡规则：空武器 = 赤手空拳；timer = 限时；noCoinPickup = 本关不掉金币
    const sp = this.spec && this.spec.special;
    const rule = (sp && sp.rule) || '';
    const forced = sp && sp.loadout && Array.isArray(sp.loadout.weapons) ? sp.loadout.weapons : null;
    this.fistMode = !!(forced && forced.length === 0);
    this.noCoinRule = rule === 'noCoinPickup';
    this.timeLimit = rule === 'timer' ? Math.max(1, Math.round(Number(sp.seconds) || 300)) : 0;
    this.timeLeft = this.timeLimit;
    if (this.fistMode) {
      this.weapon = FIST_WEAPON;
      this.W.list = [];
    } else if (forced && forced.length) {
      const fw = this.W.byId[forced[0]];
      if (fw) this.weapon = fw;
    }
    // 天赋：本局三选一，重开清零；与 upg 分开算（flat 先、mul 后）
    this.T = normalizeTalents(window.__talentsData);
    this.talents = [];
    this.mods = mergeMods(this.T, this.talents);
    this.roomsEntered = 0;
    this.talentOpen = false;
    this.hand = this.add.image(0, 0, this.weapon.inhand || this.weapon.icon).setScale(2).setDepth(519);
    const legacy = Math.min(3, Math.max(0, (this.cycle - 1) * CFG.cycle.legacyPower));
    this.upg = { power: legacy, speed: 0, atk: 0 };
    this.drops = [];
    this.keyCount = 0;        // 本局钥匙：宝箱 1 把，精英必掉，商店可买（注意别叫 this.keys，那是 WASD 键位表）
    this.seenRooms = {};
    this.doorLocks = {};
    this.walls = new Set();
    this.roomWrap = null;

    this.dungeon = makeDungeon(this.spec ? { rooms: this.spec.rooms, template: this.spec.template } : null);
    this.roomTotal = this.dungeon.path.length;
    this.bossKind = '';
    this.bossId = '';
    this.enterRoom(this.dungeon.start, null);

    this.buildHud();
    if (this.fistMode) this.floatText(this.player.x, this.player.y - 34, '赤手空拳', '#ffb0a0');
    if (this.noCoinRule) this.floatText(this.player.x, this.player.y - 50, '本关不掉金币', '#ffd479');
    if (this.timeLimit) {
      this.timeEvent = this.time.addEvent({ delay: 1000, loop: true, callback: () => this.tickTimer() });
      this.updateTimerHud();
    }
    setMood(this.room.isBoss ? 'fight' : 'dungeon');
    this.bindInput();

    if (location.search.indexOf('debug') >= 0) {
      window.__cfg = CFG;
      window.__dbg = {
        clear: () => this.enemies.filter((e) => e.hp > 0).forEach((e) => this.killEnemy(e)),
        hp: (v) => { this.hp = v; },
        exit: (dir) => this.tryExit(dir, true),
        next: () => {
          for (const dir of ['r', 'l', 'd', 'u']) {
            const key = this.room.doors[dir];
            if (!key) continue;
            const r = this.dungeon.rooms.get(key);
            if (r && r.idx > this.room.idx) { this.tryExit(dir, true); return dir; }
          }
          return false;
        },
        tp: (x, y) => this.player.setPosition(x, y),
        music: () => musicState(),
        playMood: (m, once) => { setMood(m, { loop: !once }); return musicState(); },
        sfxTest: (n) => { const a = this.sfx[n]; if (!a) return 'missing:' + n; a.play(); return 'ok:' + n; },
        save: () => loadSave(),
        plan: () => Array.from(this.dungeon.rooms.values()).sort((a, b) => a.idx - b.idx).map((r) => r.idx + ':' + r.type),
        die: () => this.gameOver(),
        win: () => this.win(),
        reset: () => resetSave(),
        bal: () => (window.__balance || null),
        spawn: (kind, x, y) => this.spawnFoe(kind, 0, { x, y }).kind,
        wipe: () => { this.enemies.forEach((e) => { if (e.ring) e.ring.destroy(); if (e.spr) e.spr.destroy(); }); this.enemies = []; },
        bosshp: (v) => { const b = this.enemies.find((e) => e.type === 'boss'); if (b) b.hp = v; },
        shots: () => this.shots.length,
        foes: () => this.enemies.map((e) => ({ k: e.kind || e.type, hp: e.hp, max: e.maxHp, el: !!e.elite, x: Math.round(e.spr.x), y: Math.round(e.spr.y), s: Math.round(e.speed), ph: e.phase, inv: !!e.invuln, sh: e.shield || 0, af: e.affix || '', d: e.dmg, wm: e.windupMul || 1 })),
        shotPos: () => this.shots.map((b) => [Math.round(b.spr.x), Math.round(b.spr.y)]),
        upgGive: (k, n) => { this.upg[k] += (n || 1); },
        atk: () => this.attack(),
        // 截图用：出招后 ms 毫秒把场景冻住，保证每次抓到的都是同一帧
        atkHold: (ms) => { this.attack(); this.time.delayedCall(ms || 80, () => this.scene.pause()); },
        resume: () => this.scene.resume(),
        stats: () => ({ dmg: this.wdmg(), cd: Math.round(this.wcd()), spd: Math.round(this.moveSpeed()), w: this.weapon.id, fire: !!this.fireEnchant, fireBonus: this.fireEnchant ? CFG.fireEnchantDmg : 0, firePops: this.firePops || 0 }),
        weapon: () => ({ id: this.weapon.id, name: this.weapon.name, kind: this.weapon.kind, dmg: this.wdmg(), cd: Math.round(this.wcd()) }),
        give: (id) => { this.equipWeapon(id, true); return this.weapon.id; },
        dropW: (id) => this.dropItem(this.player.x + 22, this.player.y + 8, 'weapon', null, id || 'bigsword'),
        bolts: () => this.bolts.map((b) => [Math.round(b.spr.x), Math.round(b.spr.y), b.pierce]),
        props: () => this.props.map((p) => ({ k: p.kind, t: p.type, x: Math.round(p.spr.x), y: Math.round(p.spr.y), used: p.used })),
        decor: () => this.decor.map((d) => ({ k: d.key, x: Math.round(d.x), y: Math.round(d.y), s: d.scale })),
        dlg: () => (this.dlg ? { i: this.dlg.i, n: this.dlg.lines.length, line: this.dlg.lines[this.dlg.i], done: !this.dlg.timer } : null),
        panel: () => (this.panel ? { type: (this.panel.prop && this.panel.prop.type) || (this.panel.cards ? 'talent' : '?'), opts: this.panel.options.map((o) => o.label) } : null),
        advance: () => this.dlgAdvance(),
        chooseIdx: (i) => this.choose(i),
        toProp: (i) => { const p = this.props[i]; if (p) this.player.setPosition(p.spr.x, p.spr.y + 30); },
        cycle: () => this.cycle,
        forceEvent: (k) => {
          this.room.eventKind = k; this.room.cleared = false;
          this.props.forEach((p) => { p.spr && p.spr.destroy(); p.tag && p.tag.destroy(); }); this.props = [];
          this.shopBlock = null;
          this.spawnRoomProps(this.room);
        },
        slowmo: (k) => { this.tweens.timeScale = k || 1; },
        pframe: () => (this.player.anims.currentFrame ? this.player.anims.currentFrame.index : -1),
        fxCount: () => this.children.list.filter((c) => c.depth >= 620 && c.depth < 900).length,
        slam: () => { const b = this.enemies.find((e) => e.type === 'boss'); if (b) this.slamImpact(b); },
        coins: (n) => { this.coins = n; },
        gems: (n) => { if (typeof n === 'number') this.gems = n; return this.gems; },
        weapons: () => this.W.list.map((w) => w.id),
        seen: () => { const m = loadSave(); return m.seen || {}; },
        jump: (i) => {
          const rooms = [...this.dungeon.rooms.values()];
          const target = typeof i === 'string' ? [...this.dungeon.rooms.values()].find((r) => r.isBoss)
            : rooms[Math.max(0, Math.min(rooms.length - 1, i))];
          if (!target) return;
          this.enemies.forEach((e) => e.spr.destroy());
          this.enemies = [];
          this.enterRoom(target.x + ',' + target.y, null);
        },
        hpv: () => this.hp,
        hearts: () => this.hearts.map((h) => ({ x: h.x, y: h.y, v: h.visible, a: h.alpha, d: h.depth, f: h.frame.name })),
        dropUpg: (k) => this.dropItem(this.player.x + 10, this.player.y + 6, 'upg', k),
        // 批 2：房间编排
        roomTypes: () => this.dungeon.path.map(([x, y]) => {
          const r = this.dungeon.rooms.get(x + ',' + y);
          return { i: r.idx, x, y, t: r.type, seen: !!r.built };
        }),
        roomType: () => this.room.type || 'battle',
        gate: () => ({ type: this.room.type, open: !!this.room.gateOpen, cleared: !!this.room.cleared,
          props: (this.props || []).filter((p) => p.kind === 'gate').length }),
        pull: () => { const p = (this.props || []).find((x) => x.kind === 'gate'); if (p) this.pullGate(p); return p ? 'ok' : 'none'; },
        // 批 3：层间天赋
        talents: () => ({ ids: this.talents.slice(), mods: Object.assign({}, this.mods),
          maxHp: this.maxHp(), dmg: this.dmg(), cd: Math.round(this.atkCd()), spd: Math.round(this.moveSpeed()) }),
        talentPool: (depth) => rollTalents(this.T, this.talents, depth || this.room.idx + 1, 3)
          .map((t) => [t.id, t.rarity]),
        openTalent: () => { this.offerTalent(); return !!this.panel; },
        pick: (i) => { this.pickTalent(i); return this.talents.slice(); },
        talentList: () => this.T.list.map((t) => [t.id, t.rarity]),
        addTalent: (id) => {
          if (!this.T.byId[id] || this.talents.indexOf(id) >= 0) return this.talents.slice();
          this.talents.push(id);
          this.mods = mergeMods(this.T, this.talents);
          this.hp = Math.min(this.hp, this.maxHp());
          this.rebuildHearts();
          this.updateHud();
          return this.talents.slice();
        },
        // 按房型直接跳（截图/验收用）：jumpType('shop')
        jumpType: (t) => {
          const r = [...this.dungeon.rooms.values()].find((x) => x.type === t);
          if (!r) return false;
          this.enemies.forEach((e) => { e.spr.destroy(); if (e.aura) e.aura.destroy(); });
          this.enemies = [];
          this.enterRoom(r.x + ',' + r.y, null);
          return true;
        },
        keys: (n) => { if (typeof n === 'number') this.keyCount = n; return this.keyCount; },
        keyDrop: () => this.dropItem(this.player.x + 20, this.player.y + 6, 'key'),
        use: () => this.interact(),
        tex: (k) => { const t = this.textures.get(k); return { ok: t.key !== '__MISSING', frames: t.getFrameNames().length }; },
        auraTest: () => {
          const s = this.add.sprite(this.player.x + 40, this.player.y, 'aura', 0)
            .setScale(2).setAlpha(0.9).setDepth(3).play('aura-pulse');
          s.setTint(0xffcc66);
          return 'ok';
        },
        shopStock: () => (this.room.shopStock || []).map((o) => [o.kind, o.label, o.price]),
        chestOpen: () => this.openChest((this.props || []).find((p) => p.kind === 'chest') || { spr: null, used: true }),
        clearDead: () => { this.enemies = this.enemies.filter((e) => e.hp > 0); },
        // 批 4
        newFoe: (kind) => { const at = { x: this.player.x + 70, y: this.player.y }; const e = this.spawnFoe(kind, 0, at); return e ? e.kind : 'cap'; },
        eliteFoe: (kind, affix) => {
          const at = { x: this.player.x + 80, y: this.player.y };
          const e = this.spawnFoe(kind || 'beast', 0, at);
          this.makeElite(e);
          if (affix) {
            e.affix = affix;
            e.shield = 0;
            if (affix === 'shield') { e.shield = 1; e.aura && e.aura.setTint(0x9fd8ff); }
            if (affix === 'split') { e.shield = 0; e.aura && e.aura.setTint(0x9be27a); }
          }
          return { kind: e.kind, affix: e.affix, hp: e.hp, shield: e.shield };
        },
        zonesList: () => this.zones.map((z) => [Math.round(z.x), Math.round(z.y), Math.round(z.radius), z.spr.alpha]),
        zoneKinds: () => this.zones.map((z) => z.kind + ':' + (z.spr && z.spr.type)),
        // BATCH116 / G5-78：危险区（流沙 / 余烬 / 毒雾 / 火雨落点）位置，给自动试玩机器人躲用。
        hazards: () => {
          const out = [];
          (this.zones || []).forEach((z) => { if (z.spr && z.spr.active !== false) out.push({ k: z.kind, x: Math.round(z.x), y: Math.round(z.y), r: Math.round(z.radius || 32) }); });
          (this.fireRain || []).forEach((r) => out.push({ k: 'rain', x: Math.round(r.x), y: Math.round(r.y), r: Math.round(r.r || 34) }));
          return out;
        },
        pressure: () => ({ waterSlow: this.waterSlow || 0, envSpeed: this.envSpeedMul(), currents: (this.currents || []).map((c) => [c.y, c.vx]), zones: this.zones.filter((z) => z.kind === 'quicksand').length, burn: this.zones.filter((z) => z.kind === 'burn').length, fireRain: (this.fireRain || []).length, rainT: Math.round(this.fireRainT || 0) }),
        bossKind: () => this.bossKind || '',
        boss: (k) => { this.forceKind = k; this.spawnBoss(); return this.bossKind; },
        forceBoss: (k) => { this.bossKind = k; return this.bossKind; },
        clock: () => Math.round(this.time.now),
        char: () => ({ id: this.char.id, hp: this.maxHp(), dmg: this.dmg(), spd: Math.round(this.moveSpeed()), w: this.weapon.id, skill: this.char.skill.id }),
        theme: () => this.theme || '',
        seal: () => {
          const s = this.bossSeal;
          return s ? {
            key: s.texture.key, x: Math.round(s.x), y: Math.round(s.y),
            scale: s.scaleX, alpha: Math.round(s.alpha * 100) / 100,
            visible: s.visible, depth: s.depth,
          } : null;
        },
        dais: () => {
          const d = this.bossDais;
          return d ? {
            key: d.texture.key, x: Math.round(d.x), y: Math.round(d.y),
            scale: d.scaleX, alpha: Math.round(d.alpha * 100) / 100,
            visible: d.visible, depth: d.depth,
          } : null;
        },
        obstacles: () => {
          const blocks = (this.bossObstacles || []).map((b) => ({ ...b }));
          const d = this.bossDais;
          if (!d) return { count: blocks.length, blocks, overlap: 0, overlaps: [] };
          const db = d.getBounds();
          const overlaps = blocks.filter((b) => !(b.x + b.w <= db.left || b.x >= db.right
            || b.y + b.h <= db.top || b.y >= db.bottom));
          return { count: blocks.length, blocks, overlap: overlaps.length, overlaps, daisBounds: {
            left: Math.round(db.left), top: Math.round(db.top), right: Math.round(db.right), bottom: Math.round(db.bottom),
          } };
        },
        banner: () => this.children.list
          .filter((o) => o.depth === 830 && o.type === 'Text')
          .map((o) => ({ text: o.text, alpha: Math.round(o.alpha * 100) / 100, y: Math.round(o.y) })),
        light: (on) => {
          if (this.roomFx) this.roomFx.setVisible(!!on);
          if (this.vig) this.vig.setVisible(!!on);
          return !!on;
        },
        dustCount: () => (this.dust ? this.dust.getAliveParticleCount() : 0),
        dust: (on) => { if (this.dust) { on ? this.dust.start() : this.dust.stop(); } return !!on; },
        fxChild: (i, on) => { if (!this.roomFx) return false; const c = this.roomFx.getAt ? this.roomFx.getAt(i) : null; if (!c) return false; c.setVisible(!!on); return true; },
        chars: () => this.chars.map((c) => [c.id, c.hp, c.dmg, c.speed, c.weapon, c.skill.id, c.skill2 && c.skill2.id]),
        skill: () => this.castSkill(),
        skillState: () => ({
          id: this.char.skill.id,
          left: Math.max(0, Math.round(this.char.skill.cd - (this.time.now - this.skillAt))),
          guard: Math.max(0, Math.round(this.guardUntil - this.time.now)),
          invuln: Math.max(0, Math.round(this.skillInvulnUntil - this.time.now)),
        }),
        skill2: () => this.castSkill2(),
        skill2State: () => ({
          id: this.char.skill2 && this.char.skill2.id,
          unlocked: !!this.skill2Unlocked,
          left: this.char.skill2 ? Math.max(0, Math.round(this.char.skill2.cd - (this.time.now - this.skill2At))) : 0,
          invuln: Math.max(0, Math.round(this.skillInvulnUntil - this.time.now)),
        }),
        pickChar: (id) => this.scene.restart({ char: id }),
        wallAt: (x, y, h) => this.isWall(x, y, h || 10),
        solid: () => this.solidTiles(),
        bossInfo: () => { const b = this.enemies.find((e) => e.type === 'boss'); return b ? { x: Math.round(b.spr.x), y: Math.round(b.spr.y), ph: b.phase, hp: b.hp, maxHp: b.maxHp, p2: !!b.phase2, ring: b.ring ? { x: Math.round(b.ring.x), y: Math.round(b.ring.y), r: b.ring.radius } : null, dist: Math.round(Phaser.Math.Distance.Between(b.spr.x, b.spr.y, this.player.x, this.player.y)), px: Math.round(this.player.x), py: Math.round(this.player.y), speed: b.speed, blockedW: this.isWall(b.spr.x, b.spr.y, b.half) } : null; },
        slowNow: () => (this.time.now < this.slowUntil ? Math.round(this.slowUntil - this.time.now) : 0),
        webAt: () => { this.slowUntil = this.time.now + CFG.spider.webSlowMs; return Math.round(this.slowUntil - this.time.now); },
      };
    }
  }

  /* ---------- 房间 ---------- */
  enterRoom(key, fromDir) {
    const room = this.dungeon.rooms.get(key);
    // 离开上一间时，把它没捡的掉落记在房间上，回来还在
    if (this.room && this.drops) {
      this.room.dropState = this.drops.map((d) => ({ kind: d.kind, x: d.baseX, y: d.baseY, up: d.up, id: d.id }));
      this.drops.forEach((d) => d.spr.destroy());
    }
    this.room = room;
    this.roomKey = key;
    if (this.roomWrap) this.roomWrap.destroy(true);
    if (this.roomFx) { this.roomFx.destroy(true); this.roomFx = null; }
    if (this.dust) { this.dust.destroy(); this.dust = null; }
    this.roomWrap = this.add.container(0, 0).setDepth(0);
    this.enemies = [];
    this.drops = [];
    this.doorLocks = {};
    this.walls = new Set();
    // 批 11：跨房清理毒雾/流沙/水流，避免上一间的区域残留
    (this.zones || []).forEach((z) => { if (z.spr) z.spr.destroy(); });
    this.zones = [];
    (this.currents || []).forEach((c) => { if (c.spr) c.spr.destroy(); });
    this.currents = [];
    (this.fireRain || []).forEach((r) => { if (r.spr) r.spr.destroy(); });
    this.fireRain = [];
    this.fireRainT = 0;
    this.rainOn = false;
    this.rainCount = 2;
    this.rainTint = 0xff7a2a;
    this.rainEdge = 0xfff0b0;
    this.rainBoom = 0xff6a20;
    this.rainDmg = 2;
    this.waterSlow = 0;

    const t = room.type || 'battle';
    setMood(room.isBoss ? 'fight' : (t === 'shop' ? 'shop' : (t === 'rest' ? 'cave' : 'dungeon')));
    this.props.forEach((p) => { p.spr && p.spr.destroy(); p.tag && p.tag.destroy(); });
    this.props = [];
    this.shopBlock = null;
    this.decor = [];
    this.closePanel();

    this.entry = fromDir ? OPPOSITE[fromDir] : null;
    // G5-69：本房若会在 240ms 后弹天赋，先挂住顾客入场；否则路人会在弹窗前跑完。
    const nextRoomsEntered = (this.roomsEntered || 0) + 1;
    this.talentPending = nextRoomsEntered > 1 && nextRoomsEntered % 2 === 0 && !room.isBoss;
    this.paintFloorAndWalls(room);
    if (this.markSeen) this.markSeen('rooms', t);
    this.spawnRoomEnemies(room);
    this.spawnRoomProps(room, fromDir);
    (room.dropState || []).forEach((d) => this.dropItem(d.x, d.y, d.kind, d.up, d.id));

    // 从哪个门进来，就落在对面的门口
    if (fromDir) {
      const back = OPPOSITE[fromDir];
      const p = this.player;
      if (back === 'l') p.setPosition(TILE * 2.5, RH / 2);
      else if (back === 'r') p.setPosition(RW - TILE * 2.5, RH / 2);
      else if (back === 'u') p.setPosition(RW / 2, TILE * 2.5);
      else p.setPosition(RW / 2, RH - TILE * 2.5);
    } else {
      this.player.setPosition(RW / 2, RH / 2);
    }
    if (this.spec) this.applyRoomPressure(room);
    this.cameras.main.setBounds(0, 0, RW, RH);
    this.cameras.main.centerOn(this.player.x, this.player.y);
    this.room.built = true;
    if (room.isBoss) this.iframe = 700;   // 进门先给一口气，避免贴脸秒杀
    this.refreshDoorLocks();
    this.drawMinimap();
    this.trackRoom(room);

    // 层间天赋：每进 2 间给一次三选一；进房回血的天赋在这里生效
    this.roomsEntered = (this.roomsEntered || 0) + 1;
    this.talentDeferred = null;   // 换房即作废旧待办（G5-48）
    if (this.roomsEntered > 1 && this.mods.healOnRoom) {
      this.hp = Math.min(this.maxHp(), this.hp + this.mods.healOnRoom);
      this.floatText(this.player.x, this.player.y - 30, '+' + this.mods.healOnRoom + ' HP', '#9be27a');
    }
    if (this.talentPending) {
      this.time.delayedCall(240, () => {
        this.talentPending = false;
        this.offerTalent();
      });
    }
    const RD = (this.story.rooms || {})[t] || {};

    // 转场：120ms 黑场淡入 + 屏幕中央房名横幅（Boss 房用红字）
    this.cameras.main.fadeIn(120, 0, 0, 0);
    // G5-54：休息点的房名横幅也按母章走，别在温泉/沙炕房里飘一个「篝火」。
    const restBanner = (t === 'rest' && REST_PROFILE[this.artChapter]) ? REST_PROFILE[this.artChapter].name : null;
    this.roomBanner(restBanner || RD.name || TYPE_NAME[t] || '', room.isBoss);
  }

  /* 房名横幅：屏幕中央淡入淡出，不挡 HUD */
  roomBanner(name, boss) {
    if (!name) return;
    const txt = hudText(this, S.W / 2, S.H * 0.3, name, 'h1', {
      color: boss ? UI.text.danger : UI.text.heading,
      origin: [0.5, 0], background: UI.hud.bgClear, padding: { x: 10, y: 6 }, depth: 830,
    }).setAlpha(0);
    this.tweens.add({ targets: txt, alpha: 1, y: S.H * 0.3 - 6, duration: 260, ease: 'Quad.easeOut' });
    // G5-22：房名横幅用 tween 的 delay 收尾；旧 delayedCall 在 Boss 房实测未触发，会留下常驻“深处”。
    this.tweens.add({ targets: txt, alpha: 0, delay: 1100, duration: 300, onComplete: () => txt.destroy() });
  }

  /* 房型进过一次就记一笔（只写不读，给批 7 的图鉴用） */
  trackRoom(room) {
    const t = room.type || 'battle';
    if (this.seenRooms[this.roomKey]) return;
    this.seenRooms[this.roomKey] = true;
    const seen = Object.assign({}, this.meta.roomsSeen || {});
    seen[t] = (seen[t] || 0) + 1;
    this.meta = patchSave({ roomsSeen: seen });
  }

  /* 3×3 小地图：未进过的点暗，进过的点按房型上色，当前房间白框 */
  drawMinimap() {
    if (!this.mini) this.mini = this.add.graphics().setScrollFactor(0).setDepth(800);
    const g = this.mini;
    g.clear();
    const px = S.W - 56, py = 46, cell = 11, gap = 2;
    this.dungeon.rooms.forEach((r) => {
      const x = px + r.x * (cell + gap);
      const y = py + r.y * (cell + gap);
      const seen = r.built || r === this.room;
      const color = seen ? (ROOM_COLOR[r.type] || ROOM_COLOR.battle) : 0x2b3226;
      g.fillStyle(color, seen ? 0.95 : 0.45);
      g.fillRect(x, y, cell, cell);
      if (r === this.room) {
        g.lineStyle(2, 0xffffff, 0.95);
        g.strokeRect(x - 1, y - 1, cell + 2, cell + 2);
      } else if (seen) {
        g.lineStyle(1, 0x000000, 0.55);
        g.strokeRect(x, y, cell, cell);
      }
    });
  }

  /* 暗角改用 UI 层下面的贴图：postFX 会把 HUD 一起压黑，熔岩强暗角下连血量都看不清 */
  buildVignette(theme) {
    if (this.vig) { this.vig.destroy(); this.vig = null; }
    if (!this.textures.exists('roomVig')) {
      const w = 640, h = 360;
      const tex = this.textures.createCanvas('roomVig', w, h);
      const ctx = tex.getContext();
      const grd = ctx.createRadialGradient(w / 2, h / 2, h * 0.34, w / 2, h / 2, w * 0.66);
      grd.addColorStop(0, 'rgba(0,0,0,0)');
      grd.addColorStop(0.55, 'rgba(0,0,0,0.06)');
      grd.addColorStop(1, 'rgba(0,0,0,0.34)');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, w, h);
      tex.refresh();
    }
    const alpha = { field: 0.5, fort: 0.78, desert: 0.78, water: 0.88, lava: 1, sky: 1, dungeon: 0.9 };
    this.vig = this.add.image(0, 0, 'roomVig').setOrigin(0)
      .setDisplaySize(S.W, S.H).setScrollFactor(0).setDepth(790)
      .setAlpha(alpha[theme] || 0.85);
  }

  /* G5-3 / G5-6 / G5-41：章节墙体贴图。16 帧四邻接 autotile，不改碰撞 / 门锁 / 刷怪。 */
  paintTerrainWalls(wrap, cells, kit) {
    // G5-6：16 帧四邻接墙体。N=1 E=2 S=4 W=8，与 art-src/g5/fort-terrain.cjs 的顺序一致。
    for (const [x, y] of cells) {
      const n = this.walls.has(x + ',' + (y - 1)) ? 1 : 0;
      const e = this.walls.has((x + 1) + ',' + y) ? 2 : 0;
      const s = this.walls.has(x + ',' + (y + 1)) ? 4 : 0;
      const w = this.walls.has((x - 1) + ',' + y) ? 8 : 0;
      wrap.add(this.add.image(x * TILE + TILE / 2, y * TILE + TILE / 2, kit.wall, n | e | s | w));
    }
    // 墙体南侧投到下一格地面；门洞未锁前也算空地，和实际可走区域一致。
    for (const [x, y] of cells) {
      if (y + 1 >= ROWS || this.walls.has(x + ',' + (y + 1))) continue;
      wrap.add(this.add.image(x * TILE, (y + 1) * TILE, kit.shadow)
        .setOrigin(0, 0).setAlpha(0.55).setDepth(0.52));
    }
  }

  paintFloorAndWalls(room) {
    const wrap = this.roomWrap;
    this.bossSeal = null;
    this.bossDais = null;
    this.bossObstacles = [];
    // 主题：前半程草地、后半程石砖；Boss 房与二周目起强制石砖
    // 章节模式：沙漠/水殿沿用石砖底板，靠染色 + 环境粒子/光柱区分（包内没有整屏专属地板）
    const THEME_SET = ['field', 'fort', 'desert', 'water', 'lava', 'sky'];
    const theme = this.spec
      ? (THEME_SET.indexOf(this.chapterTheme) >= 0 ? this.chapterTheme : 'dungeon')
      : ((room.isBoss || room.idx >= Math.ceil(this.roomTotal / 2) || this.cycle >= 2) ? 'dungeon' : 'field');
    this.theme = theme;
    const kit = this.artChapter ? (TERRAIN_KIT[this.artChapter] || null) : null;
    const fortTerrain = !!kit;
    // 懒加载失败（离线首进/网络抖动）时地板退回通用石砖，墙体与阴影仍用章节件
    const kitFloorReady = !!kit && this.textures.exists(kit.floor);
    const stone = theme !== 'field';
    let floor;
    if (kitFloorReady) {
      // G5-3 / G5-41：8×8 地面变体板，整块 256×256 作为可平铺纹理，32px 格子不变。
      floor = this.add.tileSprite(0, 0, RW, RH, kit.floor, 0).setOrigin(0);
    } else {
      const floorKey = stone ? 'floorDungeon' : 'field';
      // 石砖房用 Interior 花砖（322）作底；旧堡/沙海/水殿再压一层主题色
      const floorFrame = stone ? 322 : 21;
      floor = this.add.tileSprite(0, 0, RW, RH, floorKey, floorFrame).setOrigin(0);
    }
    wrap.add(floor);
    if (!fortTerrain && (theme === 'water' || theme === 'lava' || theme === 'sky')) {
      const TINT = { water: 0x9fd8e8, lava: 0xffb08a, sky: 0x7060a8 };
      const GLOW = { water: 0x3a9fd0, lava: 0xff4a20, sky: 0x7a5aff };
      floor.setTint(TINT[theme]);
      const warm = this.add.rectangle(0, 0, RW, RH, GLOW[theme], theme === 'water' ? 0.2 : (theme === 'lava' ? 0.24 : 0.14)).setOrigin(0)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(0.15);
      wrap.add(warm);
    }
    if (theme === 'fort') {
      // 只留很薄的一层暖光，避免新地板被旧主题染色洗平。
      wrap.add(this.add.rectangle(0, 0, RW, RH, 0xff8a50, 0.06).setOrigin(0)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(0.15));
    }

    // 地板贴花：石砖用裂纹/碎石/头骨，草地用草簇（全部取自 TilesetFloorDetail，半透明压在地面）
    const decals = theme === 'field' ? [32, 35, 39, 44, 46, 47]
      : (theme === 'fort' ? [0, 1, 6, 8, 12]
        : (theme === 'desert' ? [0, 6, 8, 9, 12]
          : (theme === 'water' ? [0, 1, 6, 8, 15]
            : (theme === 'lava' ? [0, 1, 6, 8, 9, 12] : (theme === 'sky' ? [0, 6, 8, 9, 12, 15] : [0, 1, 6, 8, 9, 12, 15])))));
    for (let i = 0; i < 16; i++) {
      const dx = Phaser.Math.Between(TILE * 3, RW - TILE * 3);
      const dy = Phaser.Math.Between(TILE * 3, RH - TILE * 3);
      wrap.add(this.add.image(dx, dy, 'floorDetail', decals[i % decals.length])
        .setAlpha(theme === 'field' ? (fortTerrain ? 0.28 : 0.4) : (fortTerrain ? (theme === 'desert' ? 0.34 : 0.32) : 0.55)).setTint(theme === 'lava' ? 0xff7a4a : 0xffffff).setDepth(0.4));
    }
    if (theme === 'lava' && !fortTerrain) {
      // 熔岩裂纹：用同一套地板贴花染橙并加法叠亮，避免再引一张外部底图。
      // G5-44：熔岩已有专属地形套件，这套「染橙 + ADD」的旧裂纹会放大成整块橙色圆环，必须停用。
      for (let i = 0; i < 7; i++) {
        const dx = Phaser.Math.Between(TILE * 3, RW - TILE * 3);
        const dy = Phaser.Math.Between(TILE * 3, RH - TILE * 3);
        wrap.add(this.add.image(dx, dy, 'floorDetail', [0, 6, 8, 12][i % 4])
          .setAlpha(0.34).setTint(0xff5a20).setBlendMode(Phaser.BlendModes.ADD).setDepth(0.35));
      }
    }
    if (theme === 'sky') {
      // 星空：用包内 Snow 粒子的单帧当星点，不改图集、不新绘素材
      const stars = [];
      for (let i = 0; i < 58; i++) {
        const star = this.add.image(
          Phaser.Math.Between(TILE * 2, RW - TILE * 2),
          Phaser.Math.Between(TILE * 2, RH - TILE * 2),
          'dust', Phaser.Math.Between(0, 6),
        ).setTint(Phaser.Math.RND.pick([0xe8d8ff, 0xffe8c8, 0xc8d8ff]))
          .setAlpha(Phaser.Math.FloatBetween(0.18, 0.65))
          .setScale(Phaser.Math.FloatBetween(0.5, 1.25))
          .setDepth(0.22).setBlendMode(Phaser.BlendModes.ADD);
        wrap.add(star);
        stars.push(star);
      }
      this.tweens.add({ targets: stars, alpha: '+=0.28', duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      // G5-45：星火之巅已有专属地面（自带星尘与冷光缝），这枚 4.2× 的紫色 aura
      // 在新地面上会读成一圈巨大的紫色光环；同 G5-44 的橙色圆环，有套件时必须停用。
      if (!fortTerrain) {
        const halo = this.add.image(RW / 2, RH * 0.16, 'aura', 0)
          .setScale(4.2).setTint(0xd8c8ff).setAlpha(0.1)
          .setDepth(0.3).setBlendMode(Phaser.BlendModes.ADD);
        wrap.add(halo);
      }
    }

    if (room.isBoss) {
      const BT = { dungeon: 0x223322, fort: 0x33221a, desert: 0x33220f, water: 0x0e2633, lava: 0x33100c, sky: 0x100820 };
      wrap.add(this.add.rectangle(0, 0, RW, RH, BT[theme] || 0x223322, 0.25).setOrigin(0));
      // G5-22：先垫群系石台，再叠 G5-21 符印；两层都不占碰撞格、不参与刷怪。
      /* G5-53：石台原来 1.2× 缩放，256 源图在 640×360 逻辑画布上是 307px（占宽 48%），
       * 960 视口下接近半屏，Boss 的起手预警与弹幕都压在花纹上。收到 0.85×（218px / 34%），
       * 既保住「中央祭台」的读法，又给打斗留出上下走位空间；符印同步从 1.6× 收到 1.0×。 */
      const daisKey = this.spec ? bossDaisKeyFor(this.spec) : null;
      if (daisKey && this.textures.exists(daisKey)) {
        const dais = this.add.image(RW / 2, RH / 2, daisKey)
          .setScale(0.85).setAlpha(theme === 'fort' ? 0.74 : 0.88).setDepth(0.36);
        wrap.add(dais);
        this.bossDais = dais;
      }
      // G5-21：Boss 场中央符印，压在深色底之上、墙体/角色之下；只做视觉，不占碰撞格。
      // 主线按 chapterId 取章节符印；特殊关没有章节身份，统一使用试炼印。
      const sealKey = this.spec
        ? (BOSS_SEAL[this.spec.chapterId] || (this.spec.special ? BOSS_SEAL_TRIAL : null))
        : null;
      if (sealKey && this.textures.exists(sealKey)) {
        const trialSeal = sealKey === BOSS_SEAL_TRIAL;
        const seal = this.add.image(RW / 2, RH / 2, sealKey)
          .setScale(1.0).setAlpha(trialSeal ? 0.56 : (theme === 'fort' ? 0.60 : 0.52)).setDepth(0.45);
        wrap.add(seal);
        this.bossSeal = seal;
        this.tweens.add({
          targets: seal, alpha: trialSeal ? 0.76 : (theme === 'fort' ? 0.78 : 0.72), duration: 1700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
        });
      }
    }

    const midX = Math.floor(COLS / 2), midY = Math.floor(ROWS / 2);
    const doorGap = (x, y) => {
      if (x === 0) return !!room.doors.l && Math.abs(y - midY) <= 1;
      if (x === COLS - 1) return !!room.doors.r && Math.abs(y - midY) <= 1;
      if (y === 0) return !!room.doors.u && Math.abs(x - midX) <= 1;
      if (y === ROWS - 1) return !!room.doors.d && Math.abs(x - midX) <= 1;
      return false;
    };

    const wallRect = (parent, x, y, color) => parent.add(this.add.rectangle(
      x * TILE + TILE / 2, y * TILE + TILE / 2, TILE, TILE, color
    ).setStrokeStyle(2, 0x0b120a, 0.45));

    const WALL_TONE = theme === 'field' ? 0x2b3a20
      : (theme === 'fort' ? 0x3a2822
        : (theme === 'desert' ? 0x5a4128
          : (theme === 'water' ? 0x22364a
            : (theme === 'lava' ? 0x4a2018 : (theme === 'sky' ? 0x1a1830 : 0x2a2426)))));
    const fortWallCells = [];
    const wallAt = (x, y) => {
      if (fortTerrain) {
        // G5-3：先只登记碰撞，等门洞 / 障碍全部落位后再按邻居画墙体。
        this.walls.add(x + ',' + y);
        fortWallCells.push([x, y]);
      } else {
        wallRect(wrap, x, y, WALL_TONE);
        this.walls.add(x + ',' + y);
      }
    };

    for (let x = 0; x < COLS; x++) {
      if (!doorGap(x, 0)) wallAt(x, 0);
      if (!doorGap(x, ROWS - 1)) wallAt(x, ROWS - 1);
    }
    for (let y = 0; y < ROWS; y++) {
      if (!doorGap(0, y)) wallAt(0, y);
      if (!doorGap(COLS - 1, y)) wallAt(COLS - 1, y);
    }

    // 门洞：沙地底 + 锁着的墙
    ['l', 'r', 'u', 'd'].forEach((dir) => {
      if (!room.doors[dir]) return;
      const cells = [];
      if (dir === 'l' || dir === 'r') {
        const x = dir === 'l' ? 0 : COLS - 1;
        for (let dy = -1; dy <= 1; dy++) cells.push([x, midY + dy]);
      } else {
        const y = dir === 'u' ? 0 : ROWS - 1;
        for (let dx = -1; dx <= 1; dx++) cells.push([midX + dx, y]);
      }
      if (!fortTerrain) {
        cells.forEach(([x, y]) => wrap.add(
          this.add.image(x * TILE + TILE / 2, y * TILE + TILE / 2, 'field', 3).setScale(2)
        ));
      }

      const lock = this.add.container(0, 0);
      cells.forEach(([x, y]) => {
        if (fortTerrain) {
          lock.add(this.add.image(x * TILE + TILE / 2, y * TILE + TILE / 2, kit.wall,
            ((x * 7 + y * 11) % 4 + 4) % 4).setTint(kit.lockTint));
        } else {
          wallRect(lock, x, y, 0x5c5648);
        }
      });
      wrap.add(lock);
      lock.cells = cells;
      this.doorLocks[dir] = lock;
      cells.forEach(([x, y]) => this.walls.add(x + ',' + y));
    });

    // 内部障碍：2×2 深绿块
    let placed = 0, guard = 0;
    while (placed < 4 && guard++ < 80) {
      const bx = Phaser.Math.Between(3, COLS - 5);
      const by = Phaser.Math.Between(3, ROWS - 5);
      // Boss 在正中央线上生成；2×2 障碍压到中线会把 Boss 与玩家隔成两个封闭半场，
      // 近战玩家/机器人只能顶墙罚站。Boss 房整条中线留空，普通房仍只避让出生点。
      if (room.isBoss && Math.abs(bx - midX) <= 3) continue;
      /* G5-23 原本按 1.2× 石台的可见范围写死成 x 6–16 / y 7–17 格；G5-53 把石台收到 0.85× 后，
       * 这个死框比石台大出一圈，加上中线避让，四个 2×2 障碍全被挤到左侧，读起来像「半边墙堆」。
       * 改成按石台实际包围盒判定：只避让真正会压到石台/符印的位置，左右两侧都能放。
       * 只挪障碍位置，不改数量与碰撞规则。 */
      if (room.isBoss && this.bossDais) {
        const db = this.bossDais.getBounds();
        const block = new Phaser.Geom.Rectangle(bx * TILE, by * TILE, TILE * 2, TILE * 2);
        const dais = new Phaser.Geom.Rectangle(db.x - 6, db.y - 6, db.width + 12, db.height + 12);
        if (Phaser.Geom.Intersects.RectangleToRectangle(block, dais)) continue;
      }
      if (Math.abs(bx - midX) <= 3 && Math.abs(by - midY) <= 3) continue;      // 别堵住出生点
      if (Math.abs(by - midY) <= 3 && (bx < 4 || bx > COLS - 5)) continue;     // 别堵左右门
      if (Math.abs(bx - midX) <= 3 && (by < 4 || by > ROWS - 5)) continue;     // 别堵上下门
      for (let ix = 0; ix < 2; ix++) for (let iy = 0; iy < 2; iy++) wallAt(bx + ix, by + iy);
      this.bossObstacles.push({ bx, by, x: bx * TILE, y: by * TILE, w: TILE * 2, h: TILE * 2 });
      placed++;
    }
    if (fortTerrain) this.paintTerrainWalls(wrap, fortWallCells, kit);
    /* 伪光照：屏幕暗角（贴图压在 HUD 下面，避免把血量/文字也压黑）+ 墙角火把 + 石砖房光柱 + 灰尘粒子 */
    this.buildVignette(theme);
    const fx = this.add.container(0, 0).setDepth(615);
    this.roomFx = fx;

    const corners = [[TILE * 3, TILE * 3], [RW - TILE * 3, TILE * 3], [TILE * 3, RH - TILE * 3], [RW - TILE * 3, RH - TILE * 3]];
    for (let i = 0; i < 2; i++) {
      const [tx, ty] = corners[i === 0 ? 0 : 3];
      const torch = this.add.image(tx, ty, 'aura', 0)
        .setScale(2.6).setAlpha(0.32).setBlendMode(Phaser.BlendModes.ADD)
        .setTint(theme === 'field' ? 0xffc27a
          : theme === 'fort' ? 0xff8a5a
            : theme === 'desert' ? 0xffb060
              : theme === 'water' ? 0x8ad8ff
                : theme === 'lava' ? 0xff6a30 : (theme === 'sky' ? 0xc8a0ff : 0xff9a4a));
      fx.add(torch);
      this.tweens.add({ targets: torch, alpha: 0.18, scale: 3.2, duration: 520 + i * 90, yoyo: true, repeat: -1 });
    }

    if (theme === 'dungeon' || theme === 'water' || theme === 'desert' || theme === 'lava' || theme === 'sky') {
      const BEAM_TINT = { dungeon: 0xffe0b0, water: 0x9fe4ff, desert: 0xffd08a, lava: 0xff8a4a, sky: 0xd8c8ff };
      const beam = this.add.image(RW * 0.32, RH * 0.36, 'ray', 0)
        .setScale(theme === 'water' ? 1.9 : (theme === 'sky' ? 2.1 : 1.6)).setRotation(theme === 'water' ? 0.2 : (theme === 'sky' ? -0.18 : 0.42))
        .setAlpha(theme === 'water' ? 0.14 : (theme === 'lava' ? 0.12 : (theme === 'sky' ? 0.16 : 0.1)))
        .setBlendMode(Phaser.BlendModes.ADD).setTint(BEAM_TINT[theme]);
      fx.add(beam);
      this.tweens.add({ targets: beam, alpha: theme === 'sky' ? 0.08 : (theme === 'water' ? 0.07 : 0.05), duration: 1600, yoyo: true, repeat: -1 });
    }

    this.dust = this.add.particles(0, 0, 'dust', {
      x: { min: TILE * 2, max: RW - TILE * 2 },
      y: { min: TILE * 2, max: RH - TILE * 2 },
      lifespan: { min: 2400, max: 4600 },
      speedX: { min: -8, max: 8 }, speedY: { min: -12, max: -3 },
      scale: { min: 0.35, max: 0.8 },
      alpha: { start: 0.28, end: 0 },
      quantity: 1, frequency: 520, maxAliveParticles: 14,
      tint: theme === 'field' ? 0xf2ecc8
        : (theme === 'fort' ? 0xe8c4a8
          : (theme === 'desert' ? 0xf0d8a8 : (theme === 'water' ? 0xb8ecff
            : (theme === 'lava' ? 0xff9a5a : (theme === 'sky' ? 0xe8d8ff : 0xd8c8a8))))),
      blendMode: 'ADD',
    }).setDepth(614);

  }

  /* 批 11 环境压力：沙海流沙 / 水殿水沟。
   * 只作用于战斗与精英房，Boss 房保持干净读招；进房时旧区域已被 enterRoom 清空。 */
  applyRoomPressure(room) {
    if (!this.spec) return;
    const t = room.type || 'battle';
    if (t !== 'battle' && t !== 'elite') return;
    const press = (this.spec.chapter && this.spec.chapter.pressure) || [];

    if (press.indexOf('quicksand') >= 0) {
      for (let i = 0; i < 2; i++) {
        let x = 0, y = 0, ok = false;
        for (let tries = 0; tries < 30 && !ok; tries++) {
          x = Phaser.Math.Between(TILE * 4, RW - TILE * 4);
          y = Phaser.Math.Between(TILE * 4, RH - TILE * 4);
          // isWall 只查四角，长条墙 / 立柱能从中间穿过去 → 流沙坑会盖在墙上，改用面积采样
          ok = !this.isWallArea(x, y, 52)
            && Phaser.Math.Distance.Between(x, y, this.player.x, this.player.y) > 120;
        }
        if (!ok) continue;
        const radius = 58;
        /* G5-46：原来是 add.circle(58) + 3px 亮沙色描边 + 同心内圈，在 G5-41 的新沙地贴图上
           读作「一圈白环套一个圆盘」，与 G5-44 橙色圆环 / G5-45 紫色 aura 同一个病。
           改成不规则沙坑：16 边半径抖动铺暗沙底、内圈再压一层更暗的同心陷坑、边缘只留
           四段断续短弧；命中判定仍是半径 58 的正圆（zones.radius 不变，手感零变化）。 */
        const spr = this.add.graphics().setDepth(0.8);
        // 16 边基础轮廓：只抖一次，后面每层都按同一轮廓缩放，避免出现同心噪声环
        const base = [];
        for (let k = 0; k < 16; k += 1) {
          const ang = (k / 16) * Math.PI * 2;
          base.push({ x: Math.cos(ang), y: Math.sin(ang) * 0.82, r: Phaser.Math.FloatBetween(0.86, 1.0) });
        }
        /* 九层同心多边形叠加，每层 alpha 很低 → 边缘软、中心深，读作「沙在往下陷」的浅坑，
           而不是一块贴纸。最外圈收到 radius 以内，视觉体积不超过实际判定范围。 */
        for (let l = 0; l < 9; l += 1) {
          const k = 1 - l * 0.105;
          spr.fillStyle(0x4a3418, 0.075);
          spr.fillPoints(base.map((p) => ({ x: x + p.x * radius * p.r * k, y: y + p.y * radius * p.r * k })), true);
        }
        // 沙纹：三道断续弧，只做上缘与左下，避免又变成整圈描边
        for (let k = 0; k < 4; k += 1) {
          const r0 = radius * [0.3, 0.52, 0.72, 0.9][k];
          const a0 = [-2.6, 0.55, 2.1, 3.5][k];
          const span = [1.5, 1.1, 1.3, 1.0][k];
          spr.lineStyle(2, 0xe8cfa0, 0.32);
          spr.beginPath();
          for (let s = 0; s <= 12; s += 1) {
            const a = a0 + (span * s) / 12;
            const px = x + Math.cos(a) * r0;
            const py = y + Math.sin(a) * r0 * 0.82;
            if (s === 0) spr.moveTo(px, py); else spr.lineTo(px, py);
          }
          spr.strokePath();
        }
        // 坑心一点极淡的暖色，提示「底下是空的」
        spr.fillStyle(0x2a1a08, 0.46);
        spr.fillCircle(x, y + radius * 0.06, radius * 0.17);
        this.tweens.add({ targets: spr, alpha: 0.84, scale: 1.035, duration: 1100 + i * 140, yoyo: true, repeat: -1 });
        this.zones.push({
          kind: 'quicksand', x, y, radius, pull: 52, slow: 0.62,
          until: Number.MAX_SAFE_INTEGER, tickAt: 0, tick: 1, dmg: 0, spr,
        });
        this.roomWrap.add(spr);
      }
      // 沙尘横吹，给一张"风在动"的底
      const haze = this.add.rectangle(0, 0, RW, RH, 0xd8a860, 0.06).setOrigin(0)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(0.2);
      this.roomWrap.add(haze);
    }

    if (press.indexOf('waterSlow') >= 0) {
      this.waterSlow = 0.85;
      for (let i = 0; i < 2; i++) {
        const y = Math.round(RH * (i ? 0.64 : 0.36));
        const h = TILE * 2.4;
        const dir = i ? -1 : 1;
        const spr = this.add.rectangle(RW / 2, y, RW - TILE * 4, h, 0x4aa8d8, 0.10)
          .setDepth(0.9).setStrokeStyle(1, 0x8ad8ff, 0.25);
        this.roomWrap.add(spr);
        for (let k = 0; k < 4; k++) {
          const ax = RW * (0.18 + k * 0.2);
          const tri = this.add.triangle(ax, y, 0, 0, 16, 8, 0, 16, 0x8ad8ff, 0.28)
            .setDepth(1).setAngle(dir > 0 ? 0 : 180);
          this.roomWrap.add(tri);
        }
        this.currents.push({ x: RW / 2, y, w: RW - TILE * 4, h, vx: dir * 34, spr });
      }
    }

    // 批 12A：熔岩地心 —— 灼烧地裂 + 火雨预警
    if (press.indexOf('burn') >= 0) {
      // 有专属地形套件的章节（熔岩）地裂要压暗一档，否则在暗岩板上过亮
      const hasKit = !!this.artChapter;
      for (let i = 0; i < 3; i++) {
        let x = 0, y = 0, ok = false;
        for (let tries = 0; tries < 30 && !ok; tries++) {
          x = Phaser.Math.Between(TILE * 4, RW - TILE * 4);
          y = Phaser.Math.Between(TILE * 4, RH - TILE * 4);
          // 同上：isWall 只查四角，地裂会盖进墙体，改面积采样
          ok = !this.isWallArea(x, y, 44)
            && Phaser.Math.Distance.Between(x, y, this.player.x, this.player.y) > 120;
        }
        if (!ok) continue;
        const radius = 44;
        /* G5-44：原来是一枚正圆 + 亮橙描边，在新熔岩地面上读作「空心光圈」，不像地裂。
           改成 14 边不规则多边形（半径 0.74~1.12 抖动）铺暗红底，再叠放射状短裂纹；
           命中判定仍按半径 44 的正圆（zones 里 radius 不变），只换外观。 */
        const spr = this.add.graphics().setDepth(0.78);
        const pts = [];
        for (let k = 0; k < 16; k++) {
          const ang = (k / 16) * Math.PI * 2;
          const rr = radius * Phaser.Math.FloatBetween(0.62, 1.18);
          pts.push({ x: x + Math.cos(ang) * rr, y: y + Math.sin(ang) * rr * 0.82 });
        }
        // 中心暗渍压一层，避免整块亮成一片「贴纸」
        spr.fillStyle(0x6e1804, hasKit ? 0.52 : 0.46);
        spr.fillPoints(pts, true);
        // 轮廓只留很淡的一圈；放射线会读成蜘蛛网，改成岔口处的短裂纹
        spr.lineStyle(1.5, 0xff5f26, hasKit ? 0.46 : 0.66);
        spr.strokePoints([...pts, pts[0]], false);
        spr.lineStyle(1.5, 0xffa24e, hasKit ? 0.2 : 0.3);
        for (let k = 0; k < 3; k++) {
          const a0 = Phaser.Math.FloatBetween(0, Math.PI * 2);
          const a1 = a0 + Phaser.Math.FloatBetween(-0.5, 0.5);
          const r0 = radius * Phaser.Math.FloatBetween(0.86, 1.06);
          const r1 = radius * Phaser.Math.FloatBetween(0.34, 0.6);
          spr.lineBetween(
            x + Math.cos(a0) * r0, y + Math.sin(a0) * r0 * 0.82,
            x + Math.cos(a1) * r1, y + Math.sin(a1) * r1 * 0.82,
          );
        }
        this.tweens.add({ targets: spr, alpha: 0.72, duration: 720 + i * 100, yoyo: true, repeat: -1 });
        this.roomWrap.add(spr);
        spr.setDepth(0.78);
        this.zones.push({
          kind: 'burn', x, y, radius, until: Number.MAX_SAFE_INTEGER,
          tickAt: 0, tick: 650, dmg: 1, spr,
        });
      }
      const heat = this.add.rectangle(0, 0, RW, RH, 0xff3a10, 0.05).setOrigin(0)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(0.18);
      this.roomWrap.add(heat);
    }
    if (press.indexOf('firerain') >= 0) {
      this.rainOn = true;
      this.fireRainT = 1800;
      const haze = this.add.rectangle(0, 0, RW, RH, 0xff5a20, 0.04).setOrigin(0)
        .setBlendMode(Phaser.BlendModes.ADD).setDepth(0.19);
      this.roomWrap.add(haze);
    }
  }

  envSpeedMul() {
    let m = this.waterSlow || 1;
    for (const z of this.zones) {
      if (z.kind !== 'quicksand') continue;
      const d = Phaser.Math.Distance.Between(z.x, z.y, this.player.x, this.player.y);
      if (d <= z.radius) m *= z.slow;
    }
    return m;
  }

  applyEnvForces(dt) {
    const p = this.player;
    for (const z of this.zones) {
      if (z.kind !== 'quicksand') continue;
      const d = Phaser.Math.Distance.Between(z.x, z.y, p.x, p.y);
      if (d > z.radius || d < 2) continue;
      const pull = z.pull * (dt / 1000);
      this.moveActor(p, (z.x - p.x) / d * pull, (z.y - p.y) / d * pull, 10);
    }
    for (const c of this.currents) {
      if (Math.abs(p.y - c.y) > c.h / 2) continue;
      this.moveActor(p, c.vx * (dt / 1000), 0, 10);
    }
  }

  refreshDoorLocks() {
    const alive = this.enemiesAlive();
    Object.entries(this.doorLocks).forEach(([dir, lock]) => {
      if (!lock) return;
      const gateShut = this.room.type === 'gate' && !this.room.gateOpen;
      // 熔炉核心：当前房有火盆且未点燃，门先锁住；点完才恢复常规门锁
      const brazierShut = this.brazierTotal > 0 && !this.room.isBoss && !this.room.brazierUsed;
      const open = !brazierShut && (this.room.cleared || (alive === 0 && !gateShut));
      lock.setVisible(!open);
      (lock.cells || []).forEach(([x, y]) => {
        if (open) this.walls.delete(x + ',' + y);
        else this.walls.add(x + ',' + y);
      });
    });
  }

  enemiesAlive() {
    return this.enemies.filter((e) => e.hp > 0).length;
  }

  /* 只数小怪，不把 Boss 算进召唤上限；否则“场上 <4”会在已有 2 只时再召 2 只。 */
  foeAlive() {
    return this.enemies.filter((e) => e.type === 'foe' && e.hp > 0).length;
  }

  spawnRoomEnemies(room) {
    if (room.cleared && room.built) return;
    if (room.isBoss) { this.spawnBoss(); return; }
    const t = room.type || 'battle';
    const fort = this.spec && this.spec.chapterId === 'fort';

    // 非战斗房直接算清场：门锁不拦路，玩家可以安心翻箱
    if (t === 'shop' || t === 'shrine' || t === 'rest') { room.cleared = true; return; }

    let firstFo = true;
    const spawn = (kind, dist) => {
      const e = this.spawnFoe(kind, dist);
      if (e) { this.applyCycleAffix(e, firstFo); firstFo = false; }
      return e;
    };
    if (t === 'elite') {
      const e = this.spawnFoe(this.pickKind(Math.max(1, room.idx)), 240);
      if (e) this.makeElite(e);
      for (let i = 0; i < 2; i++) spawn(this.pickKind(room.idx), 170);
      return;
    }
    if (t === 'treasure') {
      // 宝箱有 2 个守卫：想开箱子先清场（清完宝箱本体仍锁着，等钥匙）
      // G5-49：无精英 / 无商店的章节（旧堡、竹林）本来一辈子拿不到钥匙，箱子等于摆设。
      // 改成「守卫里有一个带钥匙的」，清场即得 1 把 —— 宝箱房的循环变成「杀守卫 → 拾钥匙 → 开箱」。
      const guards = [];
      for (let i = 0; i < 2; i++) guards.push(spawn(this.pickKind(room.idx), 150));
      const carrier = guards.filter(Boolean)[0];
      if (carrier) carrier.forceKey = true;
      return;
    }
    if (t === 'gate') {
      // 机关房：守卫 + 一尊机关石像；石像不拉，门不开。机关房是解谜不是歼灭。
      // 旧堡只放 1 个守卫：2 个守卫会把残血玩家磨死，还没摸到机关就先倒。
      const guards = fort ? 1 : 2;
      // 旧堡机关房守卫只出近战/钻地：拉机关时被蜘蛛隔墙风筝，会把残血玩家在
      // 石像前磨死（fort:3 真实键盘回归失败根因）。谜题房不再放远程风筝点。
      const fortGateMelee = ['larva', 'slime', 'mole'];
      for (let i = 0; i < guards; i++) {
        let kind = this.pickKind(room.idx);
        if (fort && ['spider', 'skull', 'eye', 'octopus', 'flam', 'demon', 'lantern', 'spirit', 'mush'].includes(kind)) {
          kind = fortGateMelee[room.idx % fortGateMelee.length];
        }
        spawn(kind, 170);
      }
      return;
    }
    // 竹林第一章是新手章：五关统一封顶 3 只。实机试点中 4 只（尤其 1–2 只眼怪）
    // 会把 20 血新手在第二战斗房磨死；Boss 血量仍随关深缩放，难度留在 Boss 与操作上。
    const early = this.spec && this.spec.chapterId === 'bamboo';
    const extra = early ? Math.min(1, room.idx) : Math.min(2, room.idx);
    let n = Phaser.Math.Between(CFG.roomEnemiesMin, CFG.roomEnemiesMax) + extra;
    // 第一章新手 3 只；旧堡怪更硬（蜘蛛/骷髅/钻地/分裂），2–6 关统一 2 只，
    // 难度靠组合、房间密度和 Boss，不靠数量围殴。3 只实测会在第二房把 20 血玩家围死。
    if (early) n = Math.min(3, n);
    else if (fort) n = Math.min(2, n);
    // 旧堡同房双远程（蜘蛛 + 骷髅）会把 26–30 血玩家卡在门口：
    // 一只在中距离放网、一只在远处转向弹，近战武器必须先吃两轮弹幕才能贴身。
    // 数量仍是 2 只，只把第二只远程换成近战/钻地，保证每房最多一个风筝点。
    const RANGED = ['spider', 'skull', 'eye', 'octopus', 'flam', 'demon', 'lantern', 'spirit', 'mush'];
    const MELEE = ['larva', 'slime', 'mole', 'beast'];
    for (let i = 0; i < n; i++) {
      let kind = this.pickKind(room.idx);
      if (fort && i > 0 && RANGED.includes(kind) && this.enemies.some((e) => RANGED.includes(e.kind))) {
        const fallback = MELEE.filter((k) => ((this.spec.chapter && this.spec.chapter.monsters) || []).includes(k));
        kind = fallback[(room.idx + i) % fallback.length] || kind;
      }
      spawn(kind, 200);
    }
  }

  /* 批 16：二周目普通怪词缀。只在房间生成时调用，不污染召唤物 / 分裂小号。 */
  applyCycleAffix(e, force) {
    const C = CFG.cycle;
    if (!e || e.type !== 'foe' || this.cycle < (C.affixAtCycle || 2)) return false;
    if (e.elite || e.mini || e.affix) return false;
    if (!force && Math.random() >= (C.affixChance || 0.55)) return false;
    const AFFIX = ['enrage', 'swift', 'shield', 'split'];
    const affix = AFFIX[Phaser.Math.Between(0, AFFIX.length - 1)];
    const A = (CFG.elite && CFG.elite.affix && CFG.elite.affix[affix]) || {};
    const NAME = { enrage: '狂暴', swift: '迅捷', shield: '护盾', split: '分裂' };
    const COLOR = { enrage: 0xff9a7a, swift: 0xffe08a, shield: 0x9fd8ff, split: 0x9be27a };
    e.affix = affix;
    e.cycleAffix = true;
    if (affix === 'enrage') {
      e.maxHp = e.hp = Math.max(1, Math.round(e.hp * 1.15));
      e.dmg = Math.max(1, Math.round(e.dmg * (A.dmg || 1.25)));
      e.speed = Math.round(e.speed * (A.speed || 1.08));
    } else if (affix === 'swift') {
      e.speed = Math.round(e.speed * (A.speed || 1.18));
      e.windupMul = A.windup || 0.7;
    } else if (affix === 'shield') {
      e.shield = 1;
    }
    e.spr.setTint(COLOR[affix]);
    if (force) this.floatText(e.spr.x, e.spr.y - 30, '周目 · ' + NAME[affix], '#ffe9b0');
    return true;
  }

  /* 精英：任意怪带 1 个词缀（狂暴/护盾/分裂/迅捷），外观放大 + 染色 + 脚下光环 */
  makeElite(e) {
    const E = CFG.elite;
    const AFFIX = ['enrage', 'shield', 'split', 'swift'];
    const affix = AFFIX[Phaser.Math.Between(0, AFFIX.length - 1)];
    const NAME = { enrage: '狂暴', shield: '护盾', split: '分裂', swift: '迅捷' };
    const COLOR = { enrage: 0xff9a7a, shield: 0x9fd8ff, split: 0x9be27a, swift: 0xffe08a };

    e.elite = true;
    e.affix = affix;
    e.maxHp = e.hp = Math.max(1, Math.round(e.hp * (E.hpMul || 1.8)));
    const A = (E.affix && E.affix[affix]) || {};
    if (affix === 'enrage') {
      e.maxHp = e.hp = Math.max(1, Math.round(e.hp * (A.hp || 1)));
      e.dmg = Math.max(1, Math.round(e.dmg * (A.dmg || 1)));
      e.speed = Math.round(e.speed * (A.speed || 1));
    }
    if (affix === 'swift') {
      e.speed = Math.round(e.speed * (A.speed || 1));
      e.windupMul = A.windup || 0.7;
    }
    if (affix === 'shield') e.shield = 1;

    e.spr.setScale(2.5).setTint(COLOR[affix]);
    e.aura = this.add.sprite(e.spr.x, e.spr.y + 10, 'aura', 0)
      .setScale(1.7).setAlpha(0.9).setDepth(1.2).play('aura-pulse').setTint(COLOR[affix]);
    this.floatText(e.spr.x, e.spr.y - 30, '精英 · ' + NAME[affix], '#ffd479');
    return e;
  }

  /* 与玩家所在格连通的格子集合：避免小怪生成在墙后夹层里，玩家永远打不到。 */
  reachableTiles() {
    const sx = Math.floor(this.player.x / TILE), sy = Math.floor(this.player.y / TILE);
    const seen = new Set([sx + ',' + sy]);
    const q = [[sx, sy]];
    while (q.length) {
      const [x, y] = q.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
        if (nx < 1 || ny < 1 || nx >= COLS - 1 || ny >= ROWS - 1) continue;
        if (seen.has(k) || this.walls.has(k)) continue;
        seen.add(k); q.push([nx, ny]);
      }
    }
    return seen;
  }

  /* 找一个不压墙、与玩家连通、且离玩家至少 minDist 的空地 */
  findFreeSpot(minDistFromPlayer, needOpen = 2, minY = 0) {
    const reach = this.reachableTiles();
    for (let i = 0; i < 90; i++) {
      const x = Phaser.Math.Between(TILE + 16, RW - TILE - 16);
      const y = Phaser.Math.Between(Math.max(TILE + 16, minY), RH - TILE - 16);
      if (this.isWall(x, y, 14)) continue;
      const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
      if (!reach.has(tx + ',' + ty)) continue;
      // 不要把远程怪刷进 1 格死角：它会隔着墙角放弹幕，近战玩家绕半天还砍不到。
      let open = 0;
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!this.walls.has((tx + ox) + ',' + (ty + oy))) open += 1;
      }
      if (open < needOpen) continue;
      if (Phaser.Math.Distance.Between(x, y, this.player.x, this.player.y) < minDistFromPlayer) continue;
      return { x, y };
    }
    return { x: RW / 2, y: Math.max(TILE * 3, minY) };
  }

  /* 大件摆件（宝箱 / 商店）随机落点可能压到顶部 HUD；用屏幕坐标再筛一遍。 */
  findHudSafeSpot(minDist = 120, minScreenY = 138, minScreenX = 0, maxScreenX = 0, maxScreenY = 0) {
    const cam = this.cameras.main;
    for (let i = 0; i < 40; i += 1) {
      const spot = this.findFreeSpot(minDist, 2, 132);
      const view = cam.worldView;
      const screenY = view.height ? (spot.y - view.y) * (cam.height / view.height) : 0;
      const screenX = view.width ? (spot.x - view.x) * (cam.width / view.width) : 0;
      if (screenY >= minScreenY && (!maxScreenY || screenY <= maxScreenY)
        && screenX >= minScreenX && (!maxScreenX || screenX <= maxScreenX)) return spot;
    }
    return { x: RW / 2, y: RH * 0.62 };
  }

  spawnBeast() { this.spawnFoe('beast', 200); }

  /* 小怪统一出生：行为差异全在 updateFoe 里分派 */
  spawnFoe(kind, minDist, at) {
    // 同屏上限 8：再多就打不过来了，分裂/召唤也不会无限铺场
    if (this.enemiesAlive() >= 8) return null;
    const needOpen = ['spider', 'skull', 'eye', 'octopus'].includes(kind) ? 3 : 2;
    const spot = at || this.findFreeSpot(minDist || 200, needOpen);
    const cfg = kind === 'beast' ? {
      hp: CFG.enemyHp, speed: CFG.enemySpeed, dmg: CFG.touchDmg, half: 12,
    } : CFG[kind];
    this.markSeen('enemies', kind);
    const spr = this.add.sprite(spot.x, spot.y, kind, 0).setScale(2).setDepth(2).setAlpha(0);
    spr.play(kind + '-down');
    this.tweens.add({ targets: spr, alpha: 1, duration: 240 });
    const mul = (1 + CFG.cycle.hpMul * (this.cycle - 1)) * (this.stageMul || 1);
    const hp = Math.max(1, Math.round(cfg.hp * mul * this.diff.hp));
    const e = {
      type: 'foe', kind, spr, hp, maxHp: hp,
      kb: new Phaser.Math.Vector2(), flash: 0, dir: 'down',
      speed: cfg.speed, dmg: cfg.dmg * (1 + (this.stageMul - 1) * 0.4), half: cfg.half || 12,
      stuckT: 0, slideT: 0, slide: new Phaser.Math.Vector2(),
      phase: 'walk', phaseT: 0, cdT: 0, mini: false,
      shield: 0, invuln: false, affix: '', cycleAffix: false, stunT: 0, windupMul: 1, baseScale: 2,
    };
    if (kind === 'owl') { e.phase = 'hover'; e.phaseT = cfg.hoverMs; }
    if (kind === 'mush') { e.phase = 'walk'; e.cdT = cfg.poisonCd; }
    if (kind === 'racoon') { e.hop = new Phaser.Math.Vector2(); e.cdT = cfg.hopCd; }
    if (kind === 'axolot') e.healT = cfg.healCd;
    if (kind === 'kappa') e.phaseT = 0;
    if (kind === 'flam' || kind === 'dragon' || kind === 'lantern' || kind === 'spirit') e.cdT = cfg.shotCd;
    if (kind === 'demon') e.cdT = cfg.chargeCd;
    this.enemies.push(e);
    return e;
  }

  /* 越往里走越可能遇到"带脾气"的怪：房间序号决定权重，保证前两间是纯近战教学 */
  pickKind(idx) {
    // 章节模式：只从本章怪池里抽；首间优先近战，别一进门就吃弹幕
    if (this.spec) {
      const pool = ((this.spec.chapter && this.spec.chapter.monsters) || [])
        .filter((k) => k === 'beast' || CFG[k]);
      if (pool.length) {
        if (this.spec.chapterId === 'fort' && (this.spec.index === 1 || idx <= 1)) {
          // 旧堡前两间只出“分裂 + 钻地 + 软泥”近战组。第 2 关起第二间仍可能
          // 同时抽到蜘蛛 + 骷髅两只远程，26 血机器人会在门口被双层弹幕磨死；
          // 远程风筝从第三间（idx 2）再上，保留后段压力。
          const intro = ['larva', 'slime', 'mole'].filter((k) => pool.includes(k));
          if (intro.length) return intro[this.enemies.length % intro.length];
        }
        if (idx <= 0) {
          // 首间只出低威胁怪，并按已生成数量交替，避免整间清一色同一种
          // 蜘蛛是 120px 外风筝的远程怪，不能进首间；首间保持近战/分裂/钻地教学。
          const easy = ['beast', 'larva', 'slime', 'racoon', 'mole', 'snake', 'lizard', 'mouse', 'fish', 'axolot', 'mollusc', 'flam', 'demon']
            .filter((k) => pool.includes(k));
          if (easy.length) return easy[this.enemies.length % easy.length];
          return pool[0];
        }
        return pool[Phaser.Math.Between(0, pool.length - 1)];
      }
    }
    if (idx <= 0) return 'beast';
    const pool = ['beast', 'beast'];
    if (idx >= 1) pool.push('cyclope', 'slime');
    if (idx >= 2) pool.push('eye', 'spider');
    if (idx >= 3) pool.push('larva', 'mush');
    if (idx >= 4) pool.push('owl', 'mole');
    if (idx >= 5) pool.push('skull', 'spider');
    return pool[Phaser.Math.Between(0, pool.length - 1)];
  }

  /* Boss 选择：返回 bosses.json 的 id；老模式仍是青蛙/蓝武士随机 */
  pickBossKind() {
    if (this.forceKind) {
      const f = bossMetaByKind(this.forceKind);
      return f ? f.id : 'frog';
    }
    if (!this.spec) return Math.random() < 0.5 ? 'frog' : 'samBlue';
    const pool = (this.spec.bossPool || []).filter((id) => bossMeta(id));
    if (!pool.length) return this.chapterTheme === 'field' ? 'frog' : 'samBlue';
    return pool[(this.spec.index - 1) % pool.length];
  }

  spawnBoss() {
    // 生成在对侧，别压在玩家进门的位置上；用相对距离而不是固定半场，
    // 这样从任何门进来 Boss 都在镜头附近，不会一开局就在屏幕外。
    const p = this.player;
    const bx = RW / 2;
    const by = Phaser.Math.Clamp(p.y + (p.y >= RH / 2 ? 150 : -150), TILE * 3, RH - TILE * 3);
    const id = this.pickBossKind();
    const def = bossMeta(id) || bossMeta('frog');
    this.forceKind = null;
    this.bossId = def.id;
    this.bossKind = def.kind;
    this.markSeen('bosses', def.seen || def.id);
    const cyc = 1 + CFG.cycle.bossMul * (this.cycle - 1);
    // 旧堡 2–6 的 Boss 仍随关深涨，但不按满额 stageMul：46→39 这一档实测会让
    // 7 房长线后的 22–30 血玩家在 Boss 前 1/3 血被磨死。保留 15% 递减。
    const fortBossMul = this.spec && this.spec.chapterId === 'fort' && this.spec.index >= 2 ? 0.85 : 1;
    const hp = Math.round((def.hp || CFG.bossHp) * cyc * this.diff.hp * this.stageMul * fortBossMul);
    const dmg = (def.dmg || CFG.bossDmg) * (1 + (this.stageMul - 1) * 0.3);
    const speed = def.speed || CFG.bossSpeed;
    const half = def.half || 24;

    if (def.kind === 'sam') {
      const B = CFG.bossB;
      const prefix = def.prefix || 'sam';
      const art3d = def.art3d || null;
      const baseScale = def.scale || 1.5;
      const spr = this.add.sprite(bx, by, art3d ? art3d + 'Idle' : prefix + 'Idle', 0)
        .setScale(baseScale).setDepth(2);
      if (!art3d) spr.play(prefix + '-idle');
      this.enemies.push({
        type: 'boss', bossKind: 'sam', bossId: def.id, prefix, art3d, baseScale, spr,
        samPose: 'Idle', samDir: 0,
        hp, maxHp: hp,
        kb: new Phaser.Math.Vector2(), flash: 0, dir: 'down',
        speed, dmg, half,
        phase: 'approach', phaseT: 0, moveCount: 0, sumT: B.summonCd,
        slashDir: new Phaser.Math.Vector2(0, 1),
      });
    } else if (def.kind === 'racoon') {
      const R = CFG.racoonBoss;
      const spr = this.add.sprite(bx, by, 'racoonIdle', 0).setScale(def.scale || 1.15).setDepth(2);
      spr.play('racoon-idle');
      this.enemies.push({
        type: 'boss', bossKind: 'racoon', bossId: def.id, spr,
        hp, maxHp: hp,
        kb: new Phaser.Math.Vector2(), flash: 0, dir: 'down',
        speed, dmg, half,
        phase: 'approach', phaseT: 0, moveCount: 0,
        lunge: new Phaser.Math.Vector2(0, 1),
      });
    } else if (def.kind === 'tengu') {
      const prefix = def.prefix || 'tengu';
      const spr = this.add.sprite(bx, by, def.sheet || 'tenguBlueWalk', 0)
        .setScale(def.scale || 1.45).setDepth(2);
      spr.play(prefix + '-idle');
      this.enemies.push({
        type: 'boss', bossKind: 'tengu', bossId: def.id, prefix, spr,
        hp, maxHp: hp,
        kb: new Phaser.Math.Vector2(), flash: 0, dir: 'down',
        speed, dmg, half,
        phase: 'hover', phaseT: 700, cdT: 620, dive: new Phaser.Math.Vector2(0, 1),
        baseScale: def.scale || 1.45,
      });
    } else if (def.kind === 'spirit') {
      const spr = this.add.sprite(bx, by, 'spiritIdle', 0)
        .setScale(def.scale || 2.2).setDepth(2).setAlpha(0.88);
      spr.play('spirit-idle');
      this.enemies.push({
        type: 'boss', bossKind: 'spirit', bossId: def.id, spr,
        hp, maxHp: hp,
        kb: new Phaser.Math.Vector2(), flash: 0, dir: 'down',
        speed, dmg, half,
        phase: 'hover', phaseT: 700, castT: 900, blinkT: CFG.spiritBoss.blinkCd,
        baseScale: def.scale || 2.2,
      });
    } else if (def.kind === 'demon') {
      const prefix = def.prefix || 'demon';
      const spr = this.add.sprite(bx, by, def.sheet || 'demonIdle', 0)
        .setScale(def.scale || 2.2).setDepth(2);
      spr.play(prefix + '-idle');
      this.enemies.push({
        type: 'boss', bossKind: 'demon', bossId: def.id, prefix, spr,
        hp, maxHp: hp,
        kb: new Phaser.Math.Vector2(), flash: 0, dir: 'down',
        speed, dmg, half,
        phase: 'approach', phaseT: 0, moveCount: 0, summonT: CFG.demonBoss.summonCd,
        lunge: new Phaser.Math.Vector2(0, 1), minion: def.minion || 'fish',
        baseScale: def.scale || 2.2,
      });
    } else if (def.kind === 'flam') {
      const spr = this.add.sprite(bx, by, 'flamIdle', 0)
        .setScale(def.scale || 2.0).setDepth(2);
      spr.play('flam-idle');
      this.enemies.push({
        type: 'boss', bossKind: 'flam', bossId: def.id, spr,
        hp, maxHp: hp,
        kb: new Phaser.Math.Vector2(), flash: 0, dir: 'down',
        speed, dmg, half,
        phase: 'hover', phaseT: 700, castT: 1000,
        baseScale: def.scale || 2.0,
      });
    } else if (def.kind === 'weaver') {
      const spr = this.add.sprite(bx, by, 'spiritIdle', 0)
        .setScale(def.scale || 2.2).setDepth(2).setAlpha(0.94).setTint(0xd8c0ff);
      spr.play('spirit-idle');
      this.enemies.push({
        type: 'boss', bossKind: 'weaver', bossId: def.id, spr,
        hp, maxHp: hp,
        kb: new Phaser.Math.Vector2(), flash: 0, dir: 'down',
        speed, dmg, half,
        fp: 1, phase: 'stalk', phaseT: 700, dashT: 900, castT: 1400,
        summonT: 2200, blinkT: 2200,
        dashDir: new Phaser.Math.Vector2(0, 1),
        baseScale: def.scale || 2.2,
      });
    } else {
      const spr = this.add.sprite(bx, by, 'boss', 0).setScale(def.scale || 1.6).setDepth(2);
      spr.play('boss-idle');
      this.enemies.push({
        type: 'boss', bossKind: 'frog', bossId: def.id, spr,
        hp, maxHp: hp,
        kb: new Phaser.Math.Vector2(), flash: 0, dir: 'down',
        speed, dmg, half,
        phase: 'approach', phaseT: 0, lunge: new Phaser.Math.Vector2(),
      });
    }

    this.bossBarBg = this.add.rectangle(0, S.H - 26, 220, 8, 0x000000, 0.6).setScrollFactor(0).setDepth(810);
    this.bossBar = this.add.rectangle(0, S.H - 26, 216, 4, 0xff6b5a, 1).setOrigin(0, 0.5).setScrollFactor(0).setDepth(811);
    if (def.kind === 'weaver') {
      this.bossBar.setFillStyle(0xc8b0ff, 1);
      this.weaverPips = [0, 1, 2].map((i) => this.add.rectangle(
        S.W / 2 - 14 + i * 14, S.H - 38, 8, 6, i === 0 ? 0xd8c0ff : 0x5a5460, 0.9,
      ).setScrollFactor(0).setDepth(812));
    }
  }

  /* ---------- 移动与碰撞 ---------- */
  /* 3D 蓝武士四向帧：0 前 / 1 左 / 2 后 / 3 右；水平差大走左右，否则走上下。 */
  samuraiFacing(dx, dy) {
    if (Math.abs(dx) > Math.abs(dy) * 0.9) return dx < 0 ? 1 : 3;
    return dy < 0 ? 2 : 0;
  }

  samuraiArt(e, pose, dx, dy) {
    if (!e.art3d) return;
    const dir = this.samuraiFacing(dx, dy);
    if (e.samPose === pose && e.samDir === dir) return;
    e.spr.setTexture(e.art3d + pose, dir);
    e.samPose = pose;
    e.samDir = dir;
  }

  isWall(px, py, r) {
    const pts = [[px - r, py - r], [px + r, py - r], [px - r, py + r], [px + r, py + r]];
    for (const [x, y] of pts) {
      const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
      if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return true;
      if (this.walls.has(tx + ',' + ty)) return true;
    }
    return false;
  }

  /* 96px 大物按整块面积查墙：isWall 只查四角，长条墙可能从侧边穿进来。 */
  isWallArea(px, py, half) {
    for (let ox = -half; ox <= half; ox += 16) {
      for (let oy = -half; oy <= half; oy += 16) {
        if (this.isWall(px + ox, py + oy, 8)) return true;
      }
    }
    return false;
  }

  /* 远程怪必须看得见玩家才开火：否则骷髅/蜘蛛会隔墙磨血，玩家却打不到它。 */
  lineOfSight(x1, y1, x2, y2) {
    const dist = Phaser.Math.Distance.Between(x1, y1, x2, y2);
    const steps = Math.max(1, Math.ceil(dist / 12));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (this.isWall(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 3)) return false;
    }
    return true;
  }

  /* G5-74：整座摊棚碰撞盒，只给玩家走位用；墙仍是 32px 格子，不写进 walls / 寻路。 */
  hitsShopBlock(px, py, r) {
    const b = this.shopBlock;
    if (!b) return false;
    return px + r > b.x - b.w / 2 && px - r < b.x + b.w / 2
      && py + r > b.y - b.h / 2 && py - r < b.y + b.h / 2;
  }

  /* G5-74：摊前顾客站定后也有实体（只挡玩家）。入场 tween / 离场（gone）途中不启用，
   * 避免顾客走路时推着玩家走，或售罄后还留一堵看不见的墙。 */
  hitsCustomer(px, py, r) {
    for (const p of this.props) {
      if (p.kind !== 'npc' || p.type !== 'shopCustomer' || p.gone || p.entryLeg !== 'done' || !p.spr) continue;
      const cx = p.x, cy = p.y + CUSTOMER_BOX.cy;
      const hw = CUSTOMER_BOX.w / 2, hh = CUSTOMER_BOX.h / 2;
      if (px + r > cx - hw && px - r < cx + hw && py + r > cy - hh && py - r < cy + hh) return true;
    }
    return false;
  }

  /* G5-77：调试用——把摊棚 / 已站定顾客的碰撞盒折算成 32px 格子，供机器人 BFS 绕行。
   * 只服务探针寻路（__dbg.solid），不写进 walls，也不改玩家 / 敌人运行时碰撞。
   * 半径取 11：玩家移动判定用 r=10，多留 1px 余量，格子中心落在盒边时也判为不可站。 */
  solidTiles(r = 11) {
    const out = new Set();
    const T = 32;
    const mark = (x0, y0, x1, y1) => {
      const tx0 = Math.floor((x0 - r) / T) - 1, tx1 = Math.floor((x1 + r) / T) + 1;
      const ty0 = Math.floor((y0 - r) / T) - 1, ty1 = Math.floor((y1 + r) / T) + 1;
      for (let ty = ty0; ty <= ty1; ty++) {
        for (let tx = tx0; tx <= tx1; tx++) {
          const cx = tx * T + T / 2, cy = ty * T + T / 2;
          if (cx > x0 - r && cx < x1 + r && cy > y0 - r && cy < y1 + r) out.add(tx + ',' + ty);
        }
      }
    };
    const b = this.shopBlock;
    if (b) mark(b.x - b.w / 2, b.y - b.h / 2, b.x + b.w / 2, b.y + b.h / 2);
    for (const p of this.props) {
      if (p.kind !== 'npc' || p.type !== 'shopCustomer' || p.gone || p.entryLeg !== 'done' || !p.spr) continue;
      const cx = p.x, cy = p.y + CUSTOMER_BOX.cy;
      mark(cx - CUSTOMER_BOX.w / 2, cy - CUSTOMER_BOX.h / 2, cx + CUSTOMER_BOX.w / 2, cy + CUSTOMER_BOX.h / 2);
    }
    return Array.from(out);
  }

  /* G5-74：玩家分轴移动前逐障碍判定——棚体 / 顾客各自「已重叠则放行」，互不阻塞（防换房 / 顾客落位后卡死）。 */
  canPlayerStep(spr, x, y, r) {
    if (spr !== this.player) return true;
    if (!this.hitsShopBlock(spr.x, spr.y, r) && this.hitsShopBlock(x, y, r)) return false;
    if (!this.hitsCustomer(spr.x, spr.y, r) && this.hitsCustomer(x, y, r)) return false;
    return true;
  }

  moveActor(spr, dx, dy, r) {
    // G5-74：棚体 / 顾客都只挡玩家；分轴判定，斜走时沿棚体或顾客边缘滑开。
    if (dx && !this.isWall(spr.x + dx, spr.y, r) && this.canPlayerStep(spr, spr.x + dx, spr.y, r)) spr.x += dx;
    if (dy && !this.isWall(spr.x, spr.y + dy, r) && this.canPlayerStep(spr, spr.x, spr.y + dy, r)) spr.y += dy;
    spr.x = Phaser.Math.Clamp(spr.x, 8, RW - 8);
    spr.y = Phaser.Math.Clamp(spr.y, 8, RH - 8);
  }

  /* G5-59：守堡人灯光的柔光贴图。用 Canvas 现生成 128×128 径向渐变，避免 aura 的圆环读成“法阵”。 */
  ensureGuideGlow() {
    if (this.textures.exists('guideGlow')) return;
    const size = 128;
    const tex = this.textures.createCanvas('guideGlow', size, size);
    if (!tex) return;
    const ctx = tex.getContext();
    const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2 - 2);
    g.addColorStop(0, 'rgba(255,205,140,0.95)');
    g.addColorStop(0.32, 'rgba(255,165,85,0.55)');
    g.addColorStop(0.68, 'rgba(240,120,50,0.18)');
    g.addColorStop(1, 'rgba(240,110,40,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    tex.refresh();
  }

  /* G5-71：顾客入场要等天赋 / 面板关掉再开始，避免走路被弹窗遮住。
     先沿摊位外侧向下走到摊前，再横一步站进摊位线；两段都走四帧，方向键分开。 */
  queueCustomerEntry(prop, profile) {
    const alive = () => !!(prop && prop.spr && prop.spr.scene && this.scene && this.scene.isActive());
    const start = () => {
      if (!alive()) return;
      prop.entryPending = false;
      prop.entryLeg = 'side';
      const spr = prop.spr;
      spr.play(prop.entryDownKey || 'villager-walk-down');
      this.tweens.add({
        targets: spr,
        x: prop.routeX, y: prop.y, alpha: 0.78,
        duration: 300, ease: 'Sine.easeOut',
        onComplete: () => {
          // 审计 / 换房会 stop(play)；延迟回调不能在已销毁的 Sprite 上再停动画。
          if (!alive() || !spr.anims) return;
          prop.entryLeg = 'front';
          spr.play(prop.entrySideKey || prop.walkKey);
          this.tweens.add({
            targets: spr,
            x: prop.x, y: prop.y, alpha: 1,
            duration: 380, ease: 'Sine.easeInOut',
            onComplete: () => {
              if (!alive() || !spr.anims) return;
              prop.entryLeg = 'done';
              spr.anims.stop();
              spr.setFrame(prop.idleFrame);
              this.idleNpc(prop, profile.scale, true);
            },
          });
        },
      });
    };
    const wait = () => {
      if (!alive()) return;
      if (this.talentPending || this.panelOpen || this.talentOpen) {
        this.time.delayedCall(60, wait);
        return;
      }
      start();
    };
    wait();
  }

  /* G5-59：引路人 / 商贩的待机微动。幅度只有 ±1.8%，只求“人活着”，不改交互判定。
     商贩原点在脚底，缩放 + 轻摆像呼吸；引路人原点在中心，缩放幅度再收一半。 */
  idleNpc(prop, baseScale, sway = false) {
    if (!prop || !prop.spr) return;
    const spr = prop.spr;
    const dur = 1500 + (Math.abs(Math.round(prop.x)) % 5) * 90;
    const delay = Math.abs(Math.round(prop.x * 7 + prop.y)) % 600;
    this.tweens.add({
      targets: spr,
      scaleX: baseScale * 1.018,
      scaleY: baseScale * 0.982,
      duration: dur, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay,
    });
    if (sway) {
      this.tweens.add({
        targets: spr, angle: 0.9, duration: dur * 1.7, yoyo: true, repeat: -1,
        ease: 'Sine.easeInOut', delay: delay + 200,
      });
    }
  }

  /* ---------- 叙事：NPC、房间事件、周目 ---------- */
  spawnRoomProps(room, fromDir = null) {
    const put = (kind, type, x, y, sprite, pb) => {
      const spr = this.add.sprite(x, y, sprite, 0).setScale(2).setDepth(2 + y / 1000);
      spr.setOrigin(0.5, pb ? 1 : 0.5);
      const prop = { kind, type, spr, x, y, used: false };
      this.props.push(prop);
      return prop;
    };

    // Boss 房不放引路人/商店/石龛等可交互物，避免终章 1 房关的 Boss 与 NPC 同场
    if (room.isBoss) return;

    // 熔炉核心：前 3 间各放一处火盆；本房未点燃时门锁住，点完才放行
    if (this.brazierTotal && room.idx < this.brazierTotal) {
      // G5-35：火盆也要按真实进门相机落屏，否则从下方门进熔炉房会看不到要点的那盏。
      const spot = this.findRoomPropSpot(room, fromDir, 96, 96, { needReach: true, padTop: 6 });
      const forgeBrazier = this.spec && this.spec.special && this.spec.special.id === 'forge';
      const lit = !!room.brazierUsed;
      const p = put('brazier', 'brazier', spot.x, spot.y,
        forgeBrazier ? (lit ? 'forgeBrazierLit' : 'forgeBrazier') : 'campfire', true);
      if (forgeBrazier) {
        p.spr.setScale(1.5);
        if (lit) p.spr.play('forge-brazier-burn');
      } else {
        p.spr.setScale(3).play('campfire-burn');
      }
      p.isBrazier = true;
      p.room = room;
      p.used = lit;
      p.spr.setTint(forgeBrazier ? 0xffffff : (lit ? 0xffd479 : 0x8f8a80));
    }

    // 第一间一定有引路人（开局就把规则讲清楚）
    // G5-20：兰竹 / 沙海 / 沉水 / 熔岩各用既有群系 NPC 立绘；G5-58 旧堡补守堡人；其他章节仍回退 villager。
    // G5-34：旧堡首房也按真实进门相机落屏，避免引路人被推到屏幕下方。
    const guideProfile = this.artChapter ? GUIDE_PROFILE[this.artChapter] : null;
    const fortRoom = this.artChapter === 'fort';
    // G5-28：主线旧堡与 cellar / fists 这类旧堡主题特殊关都补地面杂物；gate / rest 仍走 fortTheme 判定。
    const fortTheme = this.spec && this.spec.chapter && this.spec.chapter.theme === 'fort';
    if (room.idx === 0) {
      const guideSpot = fortTheme && !guideProfile
        ? this.findFortGuideSpot(room, fromDir)
        : null;
      // G5-36：没有 GUIDE_PROFILE 的章节（隐藏关 / 条件关）原来走 findFreeSpot(120)，
      // 完全不校验相机，实测灰烬墓引路人落到屏幕上方 y=-88。统一改用相机安全的通用落点。
      const spot = guideSpot || (guideProfile
        ? this.findHudSafeSpot(130, 170, this.cameras.main.width * 0.20, this.cameras.main.width * 0.78, this.cameras.main.height - 140)
        : this.findRoomPropSpot(room, fromDir, 48, 48, { needReach: true, padTop: 10, hudLeft: true }));
      const p = put('npc', 'guide', spot.x, spot.y, guideProfile ? guideProfile.asset : 'villager');
      if (guideProfile) {
        p.spr.setScale(guideProfile.scale);
        this.idleNpc(p, guideProfile.scale);
        // G5-59：守堡人的提灯在地面投一圈暖光，随灯芯呼吸；aura 挂在 roomWrap，换房随房间一起销毁。
        if (this.artChapter === 'fort') {
          this.ensureGuideGlow();
          const halo = this.add.image(spot.x + 18, spot.y + 48, 'guideGlow')
            .setScale(1.55).setAlpha(0.22).setTint(0xffc890)
            .setBlendMode(Phaser.BlendModes.ADD);
          this.roomWrap.add(halo);
          p.halo = halo;
          this.tweens.add({
            targets: halo, alpha: 0.12, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
          });
        }
      }
    }

    const t = room.type || 'battle';
    // G5-7 的旧堡专属摆件只应作用于 fort；其他章节的 rest / gate 仍用通用件。
    const lavaRoom = this.artChapter === 'lava';
    const sunkenRoom = this.artChapter === 'sunken';
    const desertRoom = this.artChapter === 'desert';
    const bambooRoom = this.artChapter === 'bamboo';
    const skyRoom = this.artChapter === 'final';

    if (t === 'treasure') {
      // 宝箱是 48×48 的大件；G5-35 起按真实进门相机把整件压进 HUD 以下与屏幕左右边内。
      // G5-49：竹林 / 沙海 / 旧堡也接回章节宝箱（G5-40 备好、当时不可达），四章各有各的箱子。
      // 支线（sp_*）的 chapterId 是伪 id，按母章 theme 兜一层，至少别退回通用木箱
      const sideTheme = this.spec && this.spec.special ? (this.spec.chapter && this.spec.chapter.theme) : null;
      const themeChest = sideTheme === 'field' ? 'bambooChest' : (sideTheme === 'fort' ? 'fortChest'
        : (sideTheme === 'desert' ? 'desertChest' : (sideTheme === 'water' ? 'sunkenChest' : (sideTheme === 'lava' ? 'lavaChest' : null))));
      const chestTex = lavaRoom ? 'lavaChest' : (sunkenRoom ? 'sunkenChest'
        : (bambooRoom ? 'bambooChest' : (desertRoom ? 'desertChest' : (fortRoom ? 'fortChest' : (themeChest || 'chest')))));
      const chapterChest = lavaRoom || sunkenRoom || bambooRoom || desertRoom || fortRoom || !!themeChest;
      const chestSide = lavaRoom ? 77 : (sunkenRoom ? 82 : (chapterChest ? 82 : 125));
      const spot = this.findRoomPropSpot(room, fromDir, chestSide, chestSide, { needReach: true, padTop: 6 });
      const p = put('chest', 'treasure', spot.x, spot.y, chestTex, true);
      p.spr.setScale(lavaRoom ? 1.6 : (chapterChest ? 1.7 : 2.6));
      return;
    }

    if (t === 'shop') {
      // 商店是「摊主 + 三件货」的整组：摊主 83–96px 高；G5-70 起通用摊也有完整棚体。
      // G5-17：竹林茶摊额外避开左侧武器栏 / 右侧累计金币，否则 960 下会钻到 HUD 下面。
      // G5-35：整组按真实进门相机落屏，不再只看摊主中心点。
      // G5-70：通用杂货摊也有完整棚体，和五章摊位一样占 176×96 的整组包围盒。
      const shelfShopSize = true;
      const vendorH = bambooRoom ? 96 : (fortRoom ? 104 : (sunkenRoom ? 100 : (lavaRoom || desertRoom ? 83 : 96)));
      const clusterW = 176;
      const spot = this.findRoomPropSpot(room, fromDir, clusterW, vendorH, {
        needReach: true,
        padTop: 8,
        padBottom: shelfShopSize ? 12 : 58,
        // G5-74 整棚碰撞盒顶到棚顶（比旧柜台高约 30–40px），落点也要避开棚顶高度的墙格。
        clearTop: 48,
        anchors: bambooRoom
          ? [[RW * 0.30, RH * 0.60], [RW * 0.70, RH * 0.60], [RW * 0.50, RH * 0.56]]
          : undefined,
      });
      // G5-14：熔岩地心用「熔渣铺」；G5-16：沙海用「沙海行商」；G5-17：竹林用「竹棚茶摊」；
      // G5-56：旧堡用「拾荒摊」；G5-70：其他无章色章节用通用杂货摊。
      if (fortRoom) {
        room.vendorProp = put('npc', 'vendor', spot.x, spot.y, 'fortShop', true); room.vendorProp.spr.setScale(1.6);
      } else if (sunkenRoom) {
        room.vendorProp = put('npc', 'vendor', spot.x, spot.y, 'sunkenShop', true); room.vendorProp.spr.setScale(1.5);
      } else if (lavaRoom) {
        room.vendorProp = put('npc', 'vendor', spot.x, spot.y, 'lavaShop', true); room.vendorProp.spr.setScale(1.3);
      } else if (desertRoom) {
        room.vendorProp = put('npc', 'vendor', spot.x, spot.y, 'desertShop', true); room.vendorProp.spr.setScale(1.3);
      } else if (bambooRoom) {
        room.vendorProp = put('npc', 'vendor', spot.x, spot.y, 'bambooShop', true); room.vendorProp.spr.setScale(1.5);
      } else {
        // G5-70：通用摊从“villager2 + 三件悬浮货”升级为蓝白布棚 + 旧木柜台 + 蓝袍摊主。
        room.vendorProp = put('npc', 'vendor', spot.x, spot.y, 'genericShop', true);
        room.vendorProp.spr.setScale(1.5);
        room.vendorProp.lineName = SHOP_GENERIC.vendorName;
        room.vendorProp.restockLine = SHOP_GENERIC.restock;
      }
      // G5-59：商贩待机时轻微呼吸 + 左右摆 0.9°，货品原有浮动不变。
      if (room.vendorProp) this.idleNpc(room.vendorProp, room.vendorProp.spr.scaleX, true);
      // G5-74：整座摊棚实体化（G5-72 柜台盒向上补满到棚顶、向两侧补到棚体外沿）。只挡玩家走位，不写进 walls / 寻路，也不改顾客的 shopFoot。
      if (room.vendorProp) {
        const vSpr = room.vendorProp.spr;
        const stall = SHOP_STALL[vSpr.texture.key];
        if (stall) {
          const sc = vSpr.scaleX;
          const left = spot.x - (32 - stall.x0) * sc;
          const right = spot.x + (stall.x1 - 32) * sc;
          const top = spot.y - (64 - stall.y0) * sc;
          const bottom = spot.y - (64 - stall.y1) * sc;
          this.shopBlock = { x: (left + right) / 2, y: (top + bottom) / 2, w: right - left, h: bottom - top };
        }
      }
      // G5-60：五章摊位在摊主头顶挂一块章色吊牌；只做装饰，不进交互 / 碰撞。
      // 吊牌用容器把转轴放在上沿，轻摆时是「挂着的牌」而不是「脚底摇晃的牌」。
      const shopSignTex = fortRoom ? 'shopSignFort' : (sunkenRoom ? 'shopSignSunken'
        : (lavaRoom ? 'shopSignLava' : (desertRoom ? 'shopSignDesert' : (bambooRoom ? 'shopSignBamboo' : 'shopSignGeneric'))));
      const shopNameTex = fortRoom ? 'shopNameFort' : (sunkenRoom ? 'shopNameSunken'
        : (lavaRoom ? 'shopNameLava' : (desertRoom ? 'shopNameDesert' : (bambooRoom ? 'shopNameBamboo' : 'shopNameGeneric'))));
      if (shopSignTex && room.vendorProp) {
        const vSpr = room.vendorProp.spr;
        const board = this.add.image(0, 0, shopSignTex).setOrigin(0.5, 0);
        // G5-63：竖排中文店名叠在吊牌中心，24×40 正好盖住旧图标；容器缩放统一 1.22×。
        const namePlate = shopNameTex ? this.add.image(0, board.displayHeight / 2, shopNameTex) : null;
        // G5-70：五章 / 通用摊都用同一套木臂 + 双绳吊挂；木臂先画在吊牌后面，
        // 绳子从横臂垂到牌顶，摆动时整组一起转，不再是一块悬空的牌。
        const rig = this.add.graphics();
        // 横臂只比牌顶高 10px，两端留短木节；两根绳垂到牌顶。
        // 不画高立柱，避免在 64px 摊位上方出现一副“球门框”。
        rig.lineStyle(2, 0x2a1c12, 0.95);
        rig.beginPath();
        rig.moveTo(-23, -10);
        rig.lineTo(23, -10);
        rig.strokePath();
        rig.lineStyle(1, 0x7a5730, 0.9);
        rig.beginPath();
        rig.moveTo(-23, -11);
        rig.lineTo(23, -11);
        rig.strokePath();
        rig.fillStyle(0x2a1c12, 0.95);
        rig.fillRect(-24, -12, 7, 4);
        rig.fillRect(18, -12, 7, 4);
        rig.lineStyle(2, 0x2a1c12, 0.95);
        rig.beginPath();
        rig.moveTo(-18, -10);
        rig.lineTo(-18, -1);
        rig.moveTo(18, -10);
        rig.lineTo(18, -1);
        rig.strokePath();
        rig.lineStyle(1, 0xd8b078, 0.95);
        rig.beginPath();
        rig.moveTo(-18, -11);
        rig.lineTo(-18, -1);
        rig.moveTo(18, -11);
        rig.lineTo(18, -1);
        rig.strokePath();
        rig.setData('shopSignRig', true);
        const holder = this.add.container(spot.x, vSpr.y - vSpr.displayHeight + 26 - board.displayHeight,
          namePlate ? [rig, board, namePlate] : [rig, board])
          .setDepth(vSpr.depth + 0.03).setScale(1.22);
        holder.setData('shopSignRig', rig);
        if (namePlate) holder.namePlate = namePlate;
        this.tweens.add({
          targets: holder, angle: 1.1,
          duration: 2300 + (Math.abs(Math.round(spot.x)) % 5) * 110,
          yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
        });
        this.decor.push({ key: 'shopSign', spr: holder, name: shopNameTex, x: spot.x, y: holder.y, scale: 1.22 });
        this.props.push({ kind: 'sign', type: shopSignTex, name: shopNameTex, spr: holder, x: spot.x, y: holder.y, used: true });
      }
      if (!room.shopStock) room.shopStock = this.rollShopStock();
      // 三件货就是三个悬浮图标：五章 + 通用摊都摆在柜台面上。
      // G5-70：通用摊也把三件货摆上柜台，不再落到地面；价签仍贴着货的下沿。
      const shelfShop = true;
      const spread = 44;
      const shelfY = spot.y - (fortRoom ? 22 : (sunkenRoom ? 18 : 6));
      room.shopStock.forEach((o, i) => {
        const x = spot.x - spread + i * spread;
        const y = shelfY;
        const iconScale = shelfShop
        ? (fortRoom ? (o.kind === 'key' ? 1.4 : 1.15)
          : sunkenRoom ? (o.kind === 'key' ? 1.4 : 1.2)
            : (o.kind === 'key' ? 1.8 : 1.5))
        : (o.kind === 'key' ? 2.6 : 2);
        const sold = !!o.sold;
        const spr = this.add.image(x, y, o.icon, o.frame || 0).setScale(iconScale).setDepth(3).setVisible(!sold);
        if (!sold) this.tweens.add({ targets: spr, y: y - 5, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        // G5-61：货架价签挂在图标下沿，和货一起做 5px 浮动。
        // G5-62：卖掉的货保留空位与「售罄」牌，重进房间也不刷新库存。
        // G5-64：价签本身也是触屏 / 鼠标热区，扩大 4px/5px 内边距，点牌等于点货。
        const tagY = sold ? y : y + (shelfShop ? 20 : 22);
        const tag = this.add.image(x, tagY, sold ? 'priceTagSold' : `priceTag${o.price}`, 0).setScale(1.15).setDepth(2.9);
        if (!sold) this.tweens.add({ targets: tag, y: tagY - 5, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        const shelf = { kind: 'shelf', type: o.kind, spr, tag, x, y, tagY, used: sold, sold, offer: o };
        if (!sold) {
          // 热区 38×28，围绕图心居中：宽 38×1.15≈43.7px，小于货架 44px 间距，不会串到隔壁价签。
          tag.setInteractive(new Phaser.Geom.Rectangle(-19, -14, 38, 28), Phaser.Geom.Rectangle.Contains);
          if (tag.input) tag.input.cursor = 'pointer';
          tag.on('pointerdown', (pointer, localX, localY, event) => {
            if (event && event.stopPropagation) event.stopPropagation();
            if (this.panelOpen || this.talking || this.paused) return;
            const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, shelf.x, shelf.y);
            if (d > 96) {
              this.floatText(this.player.x, this.player.y - 24, '走近些再看货', '#ff8a7a');
              return;
            }
            this.openShop(shelf);
          });
        }
        this.props.push(shelf);
      });
      // G5-71 / G5-74：顾客从摊位外侧绕到摊前；入场途中只作路径边界，站定后（entryLeg='done'）由 hitsCustomer 挡玩家。
      const customerProfile = SHOP_CUSTOMER[this.artChapter] || SHOP_CUSTOMER.generic;
      const customerY = spot.y + customerProfile.dy;
      const customerDir = spot.x < RW * 0.5 ? 1 : -1;
      const customerX = Phaser.Math.Clamp(spot.x + customerDir * Math.abs(customerProfile.dx), 46, RW - 46);
      const routeX = Phaser.Math.Clamp(customerX + customerDir * 36, 32, RW - 32);
      const routeY = customerY - 68;
      const customer = put('npc', 'shopCustomer', customerX, customerY, customerProfile.sheet, true);
      // G5-75：64×64 角色帧的脚底在 y=54/64；把原点放在脚底线上，站位 y 与碰撞盒不变。
      customer.spr.setScale(customerProfile.scale).setOrigin(0.5, 0.84375).setDepth(3.05);
      customer.baseScale = customerProfile.scale;
      customer.line = customerProfile.line;
      customer.soldLine = customerProfile.sold || '货都卖完了，摊主在数钱。';
      customer.lineName = customerProfile.name;
      customer.shopCustomer = true;
      customer.exitDir = customerDir;
      // 摊位边界：底部 64px 柜台区，宽按通用 clusterW。顾客路线始终从边界外侧绕。
      customer.shopFoot = { x: spot.x, y: spot.y - 32, w: 176, h: 64 };
      // G5-69：四帧走路；G5-71 入场先播 down，再横步切回左右。
      // prop 坐标先落在终点，交互判定不等动画。
      customer.entryDownKey = customerProfile.sheet + '-walk-down';
      customer.entrySideKey = customerProfile.sheet + '-walk-' + (customerDir > 0 ? 'left' : 'right');
      customer.walkKey = customerProfile.sheet + '-walk-' + (customerDir > 0 ? 'right' : 'left');
      customer.idleFrame = customerDir > 0 ? 1 : 3;
      customer.routeX = routeX;
      customer.routeY = routeY;
      customer.spawnDx = Math.round(routeX - customerX);
      customer.spr.setPosition(routeX, routeY).setAlpha(0.55);
      customer.spr.play(customer.entryDownKey);
      customer.entryPending = true;
      // G5-69：进房时可能刚好弹出天赋面板。先别让路人走完，等面板关掉再起步，
      // 否则整段走路都藏在弹窗后面，玩家只看到一个已经站好的路人。
      this.queueCustomerEntry(customer, customerProfile);
      room.customerProp = customer;
      if (room.shopStock.every((o) => o.sold)) this.markShopSold(room);
      return;
    }

    if (t === 'shrine') {
      // G5-11：沙漠 / 沉水神殿专属石龛；G5-38：补竹林竹龛与熔岩熔芯龛。旧堡 / 终章仍回退通用雕像。
      const shrine = this.artChapter ? SHRINE_PROFILE[this.artChapter] : null;
      // G5-35：石龛是大件，按真实进门相机整件落屏；96×128 的三件高度不同，尺寸分开传。
      const spot = shrine
        ? this.findRoomPropSpot(room, fromDir, shrine.w, shrine.h, { needReach: true, padTop: shrine.h > 100 ? 2 : 4 })
        : this.findRoomPropSpot(room, fromDir, 128, 128, { needReach: true, padTop: 6 });
      const p = put('event', 'shrine', spot.x, spot.y, shrine ? shrine.tex : 'statue', true);
      if (shrine) p.spr.setScale(shrine.scale);
      else p.spr.setTint(0x9fd8d0);
      return;
    }

    if (t === 'gate') {
      const spot = fortRoom ? this.findFortGateSpot(room, fromDir) : this.findFreeSpot(170);
      if (fortRoom) {
        const p = put('gate', 'gate', spot.x, spot.y, 'fortGate', true);
        p.spr.setScale(1.2);
        this.tweens.add({ targets: p.spr, alpha: 0.72, duration: 720, yoyo: true, repeat: -1 });
      } else {
        const p = put('gate', 'gate', spot.x, spot.y, 'statue', true);
        p.spr.setScale(2.6).setTint(0xffd479);
        this.tweens.add({ targets: p.spr, alpha: 0.72, duration: 720, yoyo: true, repeat: -1 });
      }
      if (fortRoom) this.spawnFortGateTorch(room, fromDir, spot);
      return;
    }

    if (t === 'rest') {
      // G5-35：非旧堡休息点也按真实进门相机落屏；旧堡继续走 G5-31 的营地专用落点。
      const spot = fortRoom
        ? this.findFortRestSpot(room, fromDir)
        : this.findRoomPropSpot(room, fromDir, 77, 102, { needReach: true, padTop: 8 });
      // G5-12：熔岩地心的休息篝火用低矮火山岩火塘；G5-18：竹林用竹炉茶摊；其他章节仍回退通用篝火。
      if (fortRoom) {
        const p = put('rest', 'rest', spot.x, spot.y, 'fortRest', true);
        p.spr.setScale(1.6).play('fort-rest-burn');
        this.spawnFortCamp(room, spot, fromDir, spot.camp);
      } else if (lavaRoom) {
        const p = put('rest', 'rest', spot.x, spot.y, 'lavaRest', true);
        p.spr.setScale(1.5).play('lava-rest-burn');
      } else if (bambooRoom) {
        const p = put('rest', 'rest', spot.x, spot.y, 'bambooRest', true);
        p.spr.setScale(1.5).play('bamboo-rest-burn');
      } else if (desertRoom) {
        const p = put('rest', 'rest', spot.x, spot.y, 'desertRest', true);
        p.spr.setScale(1.7).play('desert-rest-burn');
      } else if (sunkenRoom) {
        const p = put('rest', 'rest', spot.x, spot.y, 'sunkenRest', true);
        p.spr.setScale(1.7).play('sunken-rest-burn');
      } else if (skyRoom) {
        const p = put('rest', 'rest', spot.x, spot.y, 'skyRest', true);
        p.spr.setScale(1.5).play('sky-rest-burn');
      } else {
        const p = put('rest', 'rest', spot.x, spot.y, 'campfire', true);
        p.spr.setScale(3).play('campfire-burn');
      }
      return;
    }

    // G5-28：旧堡普通 / 精英战斗房补低矮地面杂物；G5-29 给旧堡最深战斗房再加一件 96px 重型残骸。
    if (fortTheme && (t === 'battle' || t === 'elite')) this.spawnFortDebris(room, fromDir);
    if (fortTheme && (t === 'battle' || t === 'elite') && room.idx === 3) this.spawnFortWreck(room, fromDir);
  }

  /* G5-32：按真实进门方向预测相机落点；道具必须完整落在 HUD 下方和屏幕边缘内。 */
  playerEntryPos(fromDir) {
    if (!fromDir) return { x: RW / 2, y: RH / 2 };
    const back = OPPOSITE[fromDir];
    if (back === 'l') return { x: TILE * 2.5, y: RH / 2 };
    if (back === 'r') return { x: RW - TILE * 2.5, y: RH / 2 };
    if (back === 'u') return { x: RW / 2, y: TILE * 2.5 };
    return { x: RW / 2, y: RH - TILE * 2.5 };
  }

  cameraScrollAt(pos) {
    const cam = this.cameras.main;
    return {
      x: Phaser.Math.Clamp(pos.x - cam.width / 2, 0, Math.max(0, RW - cam.width)),
      y: Phaser.Math.Clamp(pos.y - cam.height / 2, 0, Math.max(0, RH - cam.height)),
    };
  }

  screenBoxOk(x, y, w, h, fromDir, bottomOrigin = false) {
    const cam = this.cameras.main;
    const scroll = this.cameraScrollAt(this.playerEntryPos(fromDir));
    const left = x - w / 2 - scroll.x;
    const right = x + w / 2 - scroll.x;
    const top = (bottomOrigin ? y - h : y - h / 2) - scroll.y;
    const bottom = (bottomOrigin ? y : y + h / 2) - scroll.y;
    return left >= 34 && right <= cam.width - 34 && top >= 86 && bottom <= cam.height - 54;
  }

  /* G5-32：按真实包围盒避让已有摆件；只看中心距离会让高件（机关 / 篝火）和火把视觉重叠。 */
  bboxClearOfProps(x, y, w, h, bottomOrigin = false, pad = 4) {
    const top = (bottomOrigin ? y - h : y - h / 2) - pad;
    const rect = new Phaser.Geom.Rectangle(x - w / 2 - pad, top, w + pad * 2, h + pad * 2);
    return !this.props.some((p) => p.spr && p.spr.active &&
      Phaser.Geom.Intersects.RectangleToRectangle(rect, p.spr.getBounds()));
  }

  /* G5-33：战斗房杂物 / 重型残骸也必须避让已有 decor，避免 96px 大物压住小杂物。 */
  bboxClearOfDecor(x, y, w, h, pad = 4) {
    const rect = new Phaser.Geom.Rectangle(x - w / 2 - pad, y - h / 2 - pad, w + pad * 2, h + pad * 2);
    return !this.decor.some((d) => d.spr && d.spr.active &&
      Phaser.Geom.Intersects.RectangleToRectangle(rect, d.spr.getBounds()));
  }

  /* G5-34：旧堡首房引路人也按真实进门相机落屏；小屋 / 特殊关都走同一套锚点 + 网格兜底。 */
  findFortGuideSpot(room, fromDir = null) {
    const entry = this.playerEntryPos(fromDir);
    const cam = this.cameras.main;
    const scroll = this.cameraScrollAt(entry);
    const ok = (x, y) => {
      if (!this.screenBoxOk(x, y, 32, 32, fromDir)) return false;
      // 顶部 86px 只是硬边界；左侧武器 HUD 还会压住 x<120、y<150 的引路人。
      const sx = x - scroll.x;
      const sy = y - scroll.y;
      if (sx < 120 || sy < 150) return false;
      if (this.isWallArea(x, y, 28)) return false;
      if (Math.abs(x - entry.x) < 70 && Math.abs(y - entry.y) < 70) return false;
      if (!this.bboxClearOfProps(x, y, 32, 32)) return false;
      if (!this.bboxClearOfDecor(x, y, 32, 32)) return false;
      return true;
    };
    const anchors = [
      [RW * 0.30, RH * 0.55], [RW * 0.70, RH * 0.55],
      [RW * 0.28, RH * 0.62], [RW * 0.72, RH * 0.62],
      [RW * 0.50, RH * 0.50], [RW * 0.50, RH * 0.60],
    ];
    const start = (room.idx * 2 + 1) % anchors.length;
    for (let k = 0; k < anchors.length; k += 1) {
      const a = anchors[(start + k) % anchors.length];
      const x = a[0] + Phaser.Math.Between(-10, 10);
      const y = a[1] + Phaser.Math.Between(-8, 8);
      if (ok(x, y)) return { x, y };
    }
    for (let y = TILE * 3; y <= RH - TILE * 3; y += 16) {
      for (let x = TILE * 3; x <= RW - TILE * 3; x += 16) {
        if (ok(x, y)) return { x, y };
      }
    }
    return null;
  }

  /* G5-35：通用功能房摆件落点。和 G5-31/32/33/34 同一套口径：
   * 用真实进门方向的相机预测，把整件（含吊牌 / 货架 / 火苗）压进 HUD 下方与屏幕左右边内。 */
  findRoomPropSpot(room, fromDir = null, w = 64, h = 64, opts = {}) {
    const cam = this.cameras.main;
    const entry = this.playerEntryPos(fromDir);
    const scroll = fromDir ? this.cameraScrollAt(entry) : { x: cam.scrollX, y: cam.scrollY };
    const padTop = opts.padTop || 0;
    const padBottom = opts.padBottom || 0;
    const margin = opts.margin || 34;
    const gap = opts.entryGap || 96;
    const reach = opts.needReach ? this.reachableTiles() : null;
    const clearTop = opts.clearTop || 0;
    const halfClear = Math.max(28, Math.round(Math.min(w, h) / 2));
    const ok = (x, y) => {
      const sx = x - scroll.x;
      const sy = y - scroll.y;
      if (sx - w / 2 < margin || sx + w / 2 > cam.width - margin) return false;
      if (sy - h - padTop < 86) return false;
      // 引路人还要避开左上武器栏（x<120）与顶部 HUD 下的文字行（y<145）。
      if (opts.hudLeft && (sx < 120 || sy < 145)) return false;
      if (sy + padBottom > cam.height - 54) return false;
      if (this.isWallArea(x, y, halfClear)) return false;
      // G5-75 回归顺带补 G5-74 棚顶漏项：商店整棚盒比旧柜台高，上半截也按 16px 网格补扫墙。
      if (clearTop) {
        for (let ox = -halfClear; ox <= halfClear; ox += 16) {
          for (let oy = -halfClear - 16; oy >= -halfClear - clearTop; oy -= 16) {
            if (this.isWall(x + ox, y + oy, 8)) return false;
          }
        }
      }
      if (Math.abs(x - entry.x) < gap && Math.abs(y - entry.y) < gap) return false;
      if (!this.bboxClearOfProps(x, y, w, h, true)) return false;
      if (!this.bboxClearOfDecor(x, y, w, h)) return false;
      if (reach && !reach.has(Math.floor(x / TILE) + ',' + Math.floor(y / TILE))) return false;
      return true;
    };
    const anchors = opts.anchors || [
      [RW * 0.30, RH * 0.60], [RW * 0.70, RH * 0.60], [RW * 0.50, RH * 0.55],
      [RW * 0.26, RH * 0.74], [RW * 0.74, RH * 0.74], [RW * 0.50, RH * 0.78],
    ];
    const start = (room.idx * 3 + 1) % anchors.length;
    for (let k = 0; k < anchors.length; k += 1) {
      const a = anchors[(start + k) % anchors.length];
      if (ok(a[0], a[1])) return { x: a[0], y: a[1] };
    }
    // 锚点被墙 / 进门口 / 已有摆件占住时，按 16px 网格兜底；取靠下的候选，让摆件更贴地面。
    const candidates = [];
    for (let y = TILE * 3 + h; y <= RH - TILE * 3; y += 16) {
      for (let x = TILE * 3 + w / 2; x <= RW - TILE * 3 - w / 2; x += 16) {
        if (ok(x, y)) candidates.push({ x, y });
      }
    }
    if (candidates.length) {
      const pool = candidates.slice(-Math.max(1, Math.ceil(candidates.length * 0.35)));
      return pool[Phaser.Math.Between(0, pool.length - 1)];
    }
    return { x: RW / 2, y: RH * 0.55 };
  }

  /* G5-31 共用的 decor 落点：先试手工锚点，再按可见区域网格兜底；side<0 只取左半，side>0 只取右半。 */
  findFortDecorSpot(anchors, side, room, i, margin = 34, fromDir = null) {
    const entry = this.playerEntryPos(fromDir);
    const ok = (x, y) => {
      if (!this.screenBoxOk(x, y, 64, 64, fromDir)) return false;
      if (this.isWallArea(x, y, margin)) return false;
      if (Math.abs(x - entry.x) < 80 && Math.abs(y - entry.y) < 80) return false;
      if (!this.bboxClearOfProps(x, y, 64, 64)) return false;
      if (this.decor.some((d) => Phaser.Math.Distance.Between(x, y, d.x, d.y) < 84)) return false;
      return true;
    };
    const start = (room.idx * 3 + i) % Math.max(1, anchors.length);
    for (let k = 0; k < anchors.length; k += 1) {
      const a = anchors[(start + k) % anchors.length];
      const x = a[0] + Phaser.Math.Between(-8, 8);
      const y = a[1] + Phaser.Math.Between(-8, 8);
      if (ok(x, y)) return { x, y };
    }
    // 锚点全被墙 / 床铺 / 机关占住时，按 16px 网格收集候选；先按偏好侧找，再退回全房。
    for (const pass of [side, 0]) {
      const candidates = [];
      for (let y = TILE * 3; y <= RH - TILE * 3; y += 16) {
        for (let x = TILE * 3; x <= RW - TILE * 3; x += 16) {
          if (pass < 0 && x >= RW / 2) continue;
          if (pass > 0 && x <= RW / 2) continue;
          if (ok(x, y)) candidates.push({ x, y });
        }
      }
      if (candidates.length) return candidates[(room.idx * 5 + i * 3 + Phaser.Math.Between(0, 2)) % candidates.length];
    }
    return null;
  }

  /* G5-32：gate 机关本体也必须落在真实进门后的屏内；否则拉杆交互会看不到。 */
  findFortGateSpot(room, fromDir = null) {
    const cam = this.cameras.main;
    const entry = this.playerEntryPos(fromDir);
    const scroll = this.cameraScrollAt(entry);
    const reach = this.reachableTiles();
    const ok = (x, y) => {
      if (!this.screenBoxOk(x, y, 58, 77, fromDir, true)) return false;
      if (!reach.has(Math.floor(x / TILE) + ',' + Math.floor(y / TILE))) return false;
      if (this.isWallArea(x, y, 34)) return false;
      if (Phaser.Math.Distance.Between(x, y, entry.x, entry.y) < 96) return false;
      if (!this.bboxClearOfProps(x, y, 58, 77, true)) return false;
      if (this.decor.some((d) => Phaser.Math.Distance.Between(x, y, d.x, d.y) < 84)) return false;
      return true;
    };
    const back = fromDir ? OPPOSITE[fromDir] : null;
    const fy = back === 'd' ? 0.47 : 0.55;
    const fr = [[0.50, fy], [0.34, 0.55], [0.66, 0.55], [0.25, 0.58], [0.75, 0.58]];
    for (const [fx, yf] of fr) {
      const x = scroll.x + cam.width * fx;
      const y = scroll.y + cam.height * yf;
      if (ok(x, y)) return { x, y };
    }
    for (let y = TILE * 3; y <= RH - TILE * 3; y += 16) {
      for (let x = TILE * 3; x <= RW - TILE * 3; x += 16) {
        if (ok(x, y)) return { x, y };
      }
    }
    return { x: scroll.x + cam.width * 0.5, y: scroll.y + cam.height * 0.55 };
  }

  /* G5-32：rest 房篝火优先落在 HUD 下方、屏幕内的中心带；进房方向决定偏向哪一侧。
   * 先找一个能同时放下铺盖和吊锅的火点，避免火在屏内、两件陈设却被墙挤到屏外。 */
  findFortCampAt(fire, fromDir = null, reach = null) {
    const entry = this.playerEntryPos(fromDir);
    const open = reach || this.reachableTiles();
    const ok = (x, y) => {
      if (!this.screenBoxOk(x, y, 64, 64, fromDir)) return false;
      if (!open.has(Math.floor(x / TILE) + ',' + Math.floor(y / TILE))) return false;
      if (this.isWallArea(x, y, 34)) return false;
      if (Math.abs(x - entry.x) < 72 && Math.abs(y - entry.y) < 72) return false;
      if (!this.bboxClearOfProps(x, y, 64, 64)) return false;
      if (this.decor.some((d) => Phaser.Math.Distance.Between(x, y, d.x, d.y) < 84)) return false;
      if (Phaser.Math.Distance.Between(x, y, fire.x, fire.y) < 78) return false;
      return true;
    };
    const bedOffsets = [[-105, 4], [-86, 20], [-122, 2], [-70, 36], [-105, 34], [-82, -18],
      [105, 4], [86, 20], [122, 2], [70, 36], [105, 34], [82, -18]];
    const potOffsets = [[105, 2], [86, 18], [122, 0], [70, 34], [105, 30], [82, -18],
      [-105, 2], [-86, 18], [-122, 0], [-70, 34], [-105, 30], [-82, -18]];
    let bed = null;
    for (const [dx, dy] of bedOffsets) {
      if (ok(fire.x + dx, fire.y + dy)) { bed = { x: fire.x + dx, y: fire.y + dy }; break; }
    }
    if (!bed) return null;
    for (const [dx, dy] of potOffsets) {
      const p = { x: fire.x + dx, y: fire.y + dy };
      if (!ok(p.x, p.y)) continue;
      if (Phaser.Math.Distance.Between(p.x, p.y, bed.x, bed.y) < 92) continue;
      return { bed, pot: p };
    }
    return null;
  }

  findFortRestSpot(room, fromDir = null) {
    const cam = this.cameras.main;
    const entry = this.playerEntryPos(fromDir);
    const scroll = this.cameraScrollAt(entry);
    const reach = this.reachableTiles();
    const okFire = (x, y) => {
      if (!this.screenBoxOk(x, y, 77, 102, fromDir, true)) return false;
      if (!reach.has(Math.floor(x / TILE) + ',' + Math.floor(y / TILE))) return false;
      if (this.isWallArea(x, y, 40)) return false;
      if (Math.abs(x - entry.x) < 92 && Math.abs(y - entry.y) < 92) return false;
      if (!this.bboxClearOfProps(x, y, 77, 102, true)) return false;
      if (this.decor.some((d) => Phaser.Math.Distance.Between(x, y, d.x, d.y) < 88)) return false;
      return true;
    };
    const back = fromDir ? OPPOSITE[fromDir] : null;
    const prefX = back === 'r' ? 0.30 : (back === 'l' ? 0.70 : 0.50);
    const fr = [
      [prefX, 0.58], [1 - prefX, 0.58], [0.50, 0.62],
      [0.30, 0.55], [0.70, 0.55], [0.25, 0.68], [0.75, 0.68],
    ];
    for (const [fx, fy] of fr) {
      const x = scroll.x + cam.width * fx;
      const y = scroll.y + cam.height * fy;
      if (!okFire(x, y)) continue;
      const camp = this.findFortCampAt({ x, y }, fromDir, reach);
      if (camp) return { x, y, camp };
    }
    let fallback = null;
    for (let y = TILE * 3; y <= RH - TILE * 3; y += 16) {
      for (let x = TILE * 3; x <= RW - TILE * 3; x += 16) {
        if (!okFire(x, y)) continue;
        if (!fallback) fallback = { x, y, camp: null };
        const camp = this.findFortCampAt({ x, y }, fromDir, reach);
        if (camp) return { x, y, camp };
      }
    }
    if (fallback) return fallback;
    return { x: scroll.x + cam.width * 0.5, y: scroll.y + cam.height * 0.6, camp: null };
  }

  /* G5-31：旧堡 gate 房两侧的立式火把。只做 decor，不挡门、不接交互。 */
  spawnFortGateTorch(room, fromDir = null, gate = null) {
    const sides = gate ? [
      { side: -1, anchors: [[gate.x - 94, gate.y + 2], [gate.x - 84, gate.y + 6], [gate.x - 102, gate.y - 2], [gate.x - 88, gate.y + 16]] },
      { side: 1, anchors: [[gate.x + 94, gate.y + 2], [gate.x + 84, gate.y + 6], [gate.x + 102, gate.y - 2], [gate.x + 88, gate.y + 16]] },
    ] : [
      { side: -1, anchors: [[RW * 0.18, RH * 0.55], [RW * 0.26, RH * 0.55], [RW * 0.30, RH * 0.50], [RW * 0.22, RH * 0.48], [RW * 0.16, RH * 0.58], [RW * 0.12, RH * 0.52]] },
      { side: 1, anchors: [[RW * 0.82, RH * 0.55], [RW * 0.78, RH * 0.55], [RW * 0.74, RH * 0.50], [RW * 0.80, RH * 0.48], [RW * 0.82, RH * 0.58], [RW * 0.76, RH * 0.52]] },
    ];
    for (let i = 0; i < 2; i += 1) {
      const s = sides[i];
      const spot = this.findFortDecorSpot(s.anchors, s.side, room, i, 34, fromDir);
      if (!spot) continue;
      const spr = this.add.image(spot.x, spot.y, 'fortTorch').setDepth(0.45 + spot.y / 10000).setAlpha(0.94);
      spr.setScale(0.95);
      spr.setFlipX(i === 1);
      this.roomWrap.add(spr);
      this.decor.push({ key: 'fortTorch', spr, x: spot.x, y: spot.y, scale: 0.95 });
    }
  }

  /* G5-31：旧堡 rest 房的铺盖卷 + 吊锅。两件都只做 decor，篝火本身仍是可交互的 fortRest。
   * G5-32：优先使用找火点时已经算好的左右两侧落点，确保三件陈设都在屏内。 */
  spawnFortCamp(room, fire, fromDir = null, camp = null) {
    const add = (key, pos, side) => {
      const spr = this.add.image(pos.x, pos.y, key).setDepth(0.45 + pos.y / 10000).setAlpha(0.94);
      spr.setScale(0.95);
      if (side > 0) spr.setFlipX(true);
      this.roomWrap.add(spr);
      this.decor.push({ key, spr, x: pos.x, y: pos.y, scale: 0.95 });
    };
    const c = camp || this.findFortCampAt(fire, fromDir);
    if (c) {
      add('fortBedroll', c.bed, -1);
      add('fortCampPot', c.pot, 1);
      return;
    }
    // 兜底只放能通过屏幕、墙体和间距检查的一侧；宁可少一件，也不把陈设塞到屏外。
    const bed = this.findFortDecorSpot([[fire.x - 105, fire.y + 4]], -1, room, 0, 34, fromDir);
    if (bed) add('fortBedroll', bed, -1);
    const pot = this.findFortDecorSpot([[fire.x + 105, fire.y + 2]], 1, room, 1, 34, fromDir);
    if (pot) add('fortCampPot', pot, 1);
  }

  /* G5-29：旧堡最深战斗房的重型残骸；G5-33 按真实进门相机过滤屏幕位置。 */
  spawnFortWreck(room, fromDir = null) {
    const keys = ['fortWreckCart', 'fortWreckRack', 'fortWreckMill'];
    const scales = { fortWreckCart: 1.0, fortWreckRack: 1.0, fortWreckMill: 1.0 };
    const entry = this.playerEntryPos(fromDir);
    const anchors = [
      [RW * 0.34, RH * 0.40], [RW * 0.66, RH * 0.40],
      [RW * 0.30, RH * 0.44], [RW * 0.70, RH * 0.44],
      [RW * 0.24, RH * 0.40], [RW * 0.68, RH * 0.40],
      [RW * 0.26, RH * 0.34], [RW * 0.66, RH * 0.34],
      [RW * 0.24, RH * 0.50], [RW * 0.66, RH * 0.50],
      [RW * 0.20, RH * 0.56], [RW * 0.60, RH * 0.56],
    ];
    const key = keys[Phaser.Math.Between(0, keys.length - 1)];
    const ok = (x, y) => {
      if (!this.screenBoxOk(x, y, 96, 96, fromDir)) return false;
      if (this.isWallArea(x, y, 48)) return false;
      if (Math.abs(x - entry.x) < 100 && Math.abs(y - entry.y) < 100) return false;
      if (!this.bboxClearOfProps(x, y, 96, 96)) return false;
      if (!this.bboxClearOfDecor(x, y, 96, 96, 6)) return false;
      return true;
    };
    let spot = null;
    const start = (room.idx * 3 + 1) % anchors.length;
    for (let k = 0; k < anchors.length; k += 1) {
      const a = anchors[(start + k) % anchors.length];
      const x = a[0] + Phaser.Math.Between(-14, 14);
      const y = a[1] + Phaser.Math.Between(-10, 10);
      if (ok(x, y)) { spot = { x, y }; break; }
    }
    // 锚点全被墙 / 小杂物占住时，按 16px 网格找屏幕内、无包围盒冲突的兜底点。
    if (!spot) {
      const candidates = [];
      for (let y = TILE * 3; y <= RH - TILE * 3; y += 16) {
        for (let x = TILE * 3; x <= RW - TILE * 3; x += 16) {
          if (ok(x, y)) candidates.push({ x, y });
        }
      }
      if (candidates.length) spot = candidates[Phaser.Math.Between(0, candidates.length - 1)];
    }
    if (!spot) return;
    const spr = this.add.image(spot.x, spot.y, key).setDepth(0.44 + spot.y / 10000).setAlpha(0.94);
    spr.setScale(scales[key]);
    if (Phaser.Math.Between(0, 1)) spr.setFlipX(true);
    this.roomWrap.add(spr);
    this.decor.push({ key, spr, x: spot.x, y: spot.y, scale: scales[key], heavy: true });
  }

  /* G5-28：旧堡战斗房地面杂物；G5-33 按真实进门方向过滤屏幕 / HUD / 包围盒。 */
  spawnFortDebris(room, fromDir = null) {
    const keys = ['fortDebrisBlade', 'fortDebrisChain', 'fortDebrisHelm', 'fortDebrisRubble'];
    const scales = { fortDebrisBlade: 1.16, fortDebrisChain: 1.06, fortDebrisHelm: 0.96, fortDebrisRubble: 1.08 };
    // G5-29：最深战斗房已有 1 件 96px 大物，普通杂物压到 2 件，避免堆叠。
    const count = room.idx === 0 ? 1 : 2;
    const picked = [];
    const entry = this.playerEntryPos(fromDir);
    const ok = (x, y) => {
      if (!this.screenBoxOk(x, y, 64, 64, fromDir)) return false;
      if (this.isWallArea(x, y, 30)) return false;
      if (Math.abs(x - entry.x) < 70 && Math.abs(y - entry.y) < 70) return false;
      if (!this.bboxClearOfProps(x, y, 64, 64)) return false;
      if (!this.bboxClearOfDecor(x, y, 64, 64)) return false;
      return true;
    };
    for (let i = 0; i < count; i += 1) {
      const avail = keys.filter((k) => picked.indexOf(k) < 0);
      if (!avail.length) break;
      const anchors = [
        [RW * 0.28, RH * 0.60], [RW * 0.70, RH * 0.50], [RW * 0.30, RH * 0.48],
        [RW * 0.68, RH * 0.60],
        [RW * 0.24, RH * 0.52], [RW * 0.76, RH * 0.52],
      ];
      let spot = null;
      const start = (room.idx * 3 + i * 2) % anchors.length;
      for (let k = 0; k < anchors.length; k += 1) {
        const a = anchors[(start + k) % anchors.length];
        const x = a[0] + Phaser.Math.Between(-18, 18);
        const y = a[1] + Phaser.Math.Between(-12, 12);
        if (ok(x, y)) { spot = { x, y }; break; }
      }
      // 锚点被墙 / 大物占住时，在 16px 网格里补找；仍找不到才少放一件。
      if (!spot) {
        const candidates = [];
        for (let y = TILE * 3; y <= RH - TILE * 3; y += 16) {
          for (let x = TILE * 3; x <= RW - TILE * 3; x += 16) {
            if (ok(x, y)) candidates.push({ x, y });
          }
        }
        if (candidates.length) spot = candidates[Phaser.Math.Between(0, candidates.length - 1)];
      }
      if (!spot) continue;
      const key = avail[Phaser.Math.Between(0, avail.length - 1)];
      const spr = this.add.image(spot.x, spot.y, key).setDepth(0.46 + spot.y / 10000).setAlpha(0.94);
      spr.setScale(scales[key]);
      if (Phaser.Math.Between(0, 1)) spr.setFlipX(true);
      this.roomWrap.add(spr);
      this.decor.push({ key, spr, x: spot.x, y: spot.y, scale: scales[key] });
      picked.push(key);
    }
  }

  /* 商店货：武器 / 回血 / 钥匙，价格固定，写在 story.json 里做文案，数值留在这 */
  rollShopStock() {
    const w = rollWeapon(this.W, this.weapon.id) || this.W.list[0];
    return [
      { kind: 'weapon', id: w.id, icon: w.icon, price: 10, label: '武器 · ' + w.name },
      { kind: 'heal', icon: 'heart', frame: 4, price: 4, label: '回血 +6' },
      { kind: 'key', icon: 'key', price: 5, label: '钥匙 ×1' },
    ];
  }

  updatePrompt() {
    if (!this.promptT) return;
    const p = this.nearestProp(56);
    if (!p || this.dead || this.won) { this.promptT.setVisible(false); return; }
    const ui = this.story.ui || {};
    const HINT = {
      npc: ui.talkHint || 'E 交谈',
      chest: ui.chestHint || 'E 开箱',
      rest: ui.restHint || 'E 烤火',
      shelf: ui.shopHint || 'E 看货',
      gate: 'E 拉机关',
      brazier: 'E 点燃火盆',
      event: ui.eventHint || 'E 查看',
    };
    let label = HINT[p.kind] || ui.eventHint || 'E 查看';
    // G5-39：触屏上提示「点按」而不是按 E，否则玩家会去找不存在的键。
    if (this.touchCtl) label = label.replace(/^E /, '点按');
    // 用过的一次性物件：提示换成"已用"状态，别继续骗玩家按 E
    if (p.used && p.kind === 'chest') label = ui.chestUsedHint || 'E 空箱子';
    if (p.used && p.kind === 'rest') label = ui.restUsedHint || '火快灭了';
    if (p.used && p.kind === 'gate') label = '机关已启';
    if (p.used && p.kind === 'brazier') label = '火盆已燃';
    this.promptT.setText(label).setPosition(p.spr.x, p.spr.y - 40).setVisible(true);
  }

  nearestProp(maxDist) {
    let best = null, bd = maxDist;
    for (const p of this.props) {
      if (p.gone) continue;
      if (p.kind === 'sign') continue;
      if (p.kind === 'shelf' && p.sold) continue;
      if (p.used && p.kind === 'event' && p.type !== 'vendor') continue;
      const d = Phaser.Math.Distance.Between(p.spr.x, p.spr.y, this.player.x, this.player.y);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  /* G5-39：触屏「点本件即交互」。按屏幕命中框找最靠前的一件，且必须站在够得着的距离内。
     货架图标的命中框落在摊主立绘里，所以货优先——否则点货会变成再和摊主聊一遍。 */
  tapPropAt(x, y) {
    const cam = this.cameras.main;
    const sx = x + cam.scrollX, sy = y + cam.scrollY;
    const inside = [];
    for (const p of this.props || []) {
      if (p.gone) continue;
      if (!p.spr || !p.spr.active || p.kind === 'sign') continue;
      if (p.kind === 'shelf' && p.sold) continue;
      const b = p.spr.getBounds();
      if (sx < b.x - 8 || sx > b.right + 8 || sy < b.y - 8 || sy > b.bottom + 8) continue;
      inside.push({ p, d: Phaser.Math.Distance.Between(this.player.x, this.player.y, p.spr.x, p.spr.y - 10) });
    }
    if (!inside.length) return null;
    const vendor = this.room && this.room.vendorProp;
    const shelf = inside.find((c) => c.p.kind === 'shelf');
    if (shelf && vendor) {
      const dv = Phaser.Math.Distance.Between(this.player.x, this.player.y, vendor.spr.x, vendor.spr.y - 10);
      if (dv <= 96) return shelf.p;
    }
    inside.sort((a, b) => a.d - b.d);
    return inside[0].d <= 96 ? inside[0].p : null;
  }

  interact() {
    if (this.dead || this.won || this.talking || this.panelOpen) return;
    const p = this.nearestProp(56);
    if (!p) return;
    this.interactWith(p);
  }

  /* G5-39：键盘走 nearestProp，触屏点按直接把「被点中的那一件」传进来。 */
  interactWith(p) {
    if (!p || this.dead || this.won || this.talking || this.panelOpen) return;
    if (p.kind === 'gate') { this.pullGate(p); return; }
    if (p.kind === 'brazier') { this.lightBrazier(p); return; }
    if (p.kind === 'npc' && p.type === 'shopCustomer') {
      const sold = !!(this.room && this.room.shopStock && this.room.shopStock.every((o) => o.sold));
      const line = sold ? (p.soldLine || '货都卖完了。') : (p.line || '……');
      this.talk([line], p.lineName || '路人', sold ? () => this.customerLeave(p) : null);
      return;
    }
    if (p.kind === 'npc') {
      const npc = (this.story.npc || {})[p.type] || { name: '陌生人', lines: ['……'] };
      const seen = this.meta && this.meta.kills > 0;
      const guideProfile = p.type === 'guide' && this.artChapter ? GUIDE_PROFILE[this.artChapter] : null;
      const guideName = guideProfile ? guideProfile.name : npc.name;
      const lines = seen && npc.repeat
        ? [npc.repeat]
        : (guideProfile ? [guideProfile.intro, ...npc.lines] : npc.lines);
      // G5-68：通用小摊卖空后，摊主只交代补货，不再弹空价目面板。
      const shopSold = this.room.type === 'shop'
        && !!(this.room.shopStock || []).every((o) => o.sold);
      if (shopSold && p.restockLine) {
        this.talk([p.restockLine], p.lineName || guideName);
        return;
      }
      // 商店里的行脚商：说完开场白直接接价目面板，免得玩家还要再找一次"货架"
      const shop = (this.room.type === 'shop') ? () => this.openShop(p) : null;
      this.talk(lines, p.lineName || guideName, shop);
    } else if (p.kind === 'chest') {
      this.openChest(p);
    } else if (p.kind === 'rest') {
      this.openRest(p);
    } else if (p.kind === 'shelf') {
      this.openShop(p);
    } else {
      this.openEvent(p);
    }
  }

  lightBrazier(p) {
    if (!p || p.kind !== 'brazier' || p.used) return;
    p.used = true;
    if (p.room) p.room.brazierUsed = true;
    this.braziersLit = Math.min(this.brazierTotal, this.braziersLit + 1);
    if (p.spr.texture.key === 'forgeBrazier') {
      p.spr.setTexture('forgeBrazierLit').play('forge-brazier-burn');
      p.spr.clearTint().setAlpha(1);
    } else {
      p.spr.setTint(0xffd479).setAlpha(1);
    }
    this.sfx.bonus.play({ rate: 1.1, volume: 0.75 });
    playAct(this, 'upgrade', p.spr.x, p.spr.y - 4);
    this.floatText(p.spr.x, p.spr.y - 34, '火盆 ' + this.braziersLit + '/' + this.brazierTotal, '#ffd479');
    this.refreshDoorLocks();
    if (this.braziersLit >= this.brazierTotal) {
      this.floatText(this.player.x, this.player.y - 28, '熔炉已燃', '#ffb060');
    }
  }

  talk(lines, name, onDone) {
    if (this.talking || !lines || !lines.length) return;
    this.talking = true;
    if (this.promptT) this.promptT.setVisible(false);
    if (this.hint) this.hint.setVisible(false);
    const W = S.W, H = S.H;
    // G5-37：触屏下右下角有 Q / X / E / 攻 四个按键。中文没有空格，Phaser 默认只在空格处折行，
    // 所以既要收窄换行宽度，也要开 useAdvancedWrap 才会逐字折；面板同步加高，容得下两行。
    const touch = !!this.touchCtl;
    const panelH = touch ? 86 : 64;
    const panel = screenPanel(this, {
      x: 10, y: H - (touch ? 106 : 84), w: W - 20, h: panelH, variant: 'base', depth: 860,
    });
    const nameT = hudText(this, 20, H - (touch ? 102 : 80), name || '', 'body', {
      color: UI.text.gold, background: null, depth: 861,
    });
    const body = hudText(this, 20, H - (touch ? 84 : 62), '', 'body', {
      color: UI.text.primary, background: null, depth: 861,
      wordWrap: touch ? { width: W - 190, useAdvancedWrap: true } : { width: W - 40 },
    });
    // 键盘提示原本钉在右下角，正好被键簇压住；触屏改居中短句
    const hint = hudText(this, touch ? W / 2 : W - 20, touch ? H - 44 : H - 26,
      touch ? '点按任意处继续' : 'E / 空格 继续', 'body', {
        color: UI.text.muted, origin: [touch ? 0.5 : 1, 0], background: null, depth: 861,
      });

    this.dlg = { lines, i: 0, char: 0, name, onDone, ui: [panel.container, nameT, body, hint], timer: null };
    this.dlgLine();
  }

  dlgLine() {
    const d = this.dlg;
    const line = d.lines[d.i];
    d.char = 0;
    d.ui[2].setText('');
    if (d.timer) d.timer.remove();
    d.timer = this.time.addEvent({
      delay: 28, loop: true,
      callback: () => {
        if (this.dlg !== d) return;
        d.char += 1;
        d.ui[2].setText(line.slice(0, d.char));
        if (d.char >= line.length) {
          if (d.timer) d.timer.remove();
          d.timer = null;
        }
      },
    });
  }

  dlgAdvance() {
    const d = this.dlg;
    if (!d) return;
    const line = d.lines[d.i];
    if (d.timer) {
      // 还在打字：直接补全这一行
      d.timer.remove(); d.timer = null;
      d.ui[2].setText(line);
      d.char = line.length;
      return;
    }
    if (d.i + 1 < d.lines.length) { d.i += 1; this.dlgLine(); return; }
    this.closeTalk();
  }

  closeTalk() {
    const d = this.dlg;
    if (!d) return;
    if (d.timer) d.timer.remove();
    d.ui.forEach((o) => o.destroy());
    const cb = d.onDone;
    this.dlg = null;
    this.talking = false;
    if (this.hint) this.hint.setVisible(true);
    if (cb) cb();
  }

  /* G5-67：售罄后的顾客说完最后一句就往外走，不从屏幕里凭空消失。
     先把 prop 标成 gone，交互 / 提示都不再选中它；走完再销毁并移出 props。
     G5-69：离场改成两段并播放四帧行走。
     G5-71：先绕到摊侧，再斜向下走出摊前，不穿过柜台边界。 */
  customerLeave(p) {
    if (!p || p.gone || !p.spr) return;
    p.gone = true;
    const spr = p.spr;
    const dir = p.exitDir || 1;
    const routeX = p.routeX != null ? p.routeX : spr.x + dir * 36;
    this.tweens.killTweensOf(spr);
    spr.setFlipX(false).setAngle(0);
    if (p.baseScale) spr.setScale(p.baseScale);
    spr.play(p.walkKey || (dir > 0 ? 'villager-walk-right' : 'villager-walk-left'));
    p.leaveLeg = 'side';
    this.tweens.add({
      targets: spr,
      x: routeX, y: spr.y,
      duration: 220, ease: 'Sine.easeOut',
      onComplete: () => {
        if (!p.spr) return;
        p.leaveLeg = 'away';
        this.tweens.add({
          targets: spr,
          x: routeX + dir * 38,
          y: spr.y + 54,
          alpha: 0,
          duration: 460, ease: 'Sine.easeIn',
          onComplete: () => {
            if (spr.scene) spr.destroy();
            p.spr = null;
            this.props = this.props.filter((x) => x !== p);
            if (this.room && this.room.customerProp === p) this.room.customerProp = null;
          },
        });
      },
    });
  }

  /* 面板通用外壳：事件 / 商店 / 篝火 / 宝箱共用 */
  showPanel(title, text, options, prop) {
    const W = S.W, H = S.H;
    const bw = Math.min(400, W - 32);
    const bh = Math.max(168, 112 + options.length * 24);
    const top = H / 2 - bh / 2;
    this.panelOpen = true;
    this.sfx.ui.play({ rate: 1.0, volume: 0.8 });

    const dim = this.add.rectangle(0, 0, W, H, UI.color.overlay, UI.alpha.disabled)
      .setOrigin(0).setScrollFactor(0).setDepth(864);
    const bg = screenPanel(this, {
      x: W / 2 - bw / 2, y: top, w: bw, h: bh, variant: 'base', depth: 870,
    });
    const ttl = hudText(this, W / 2, top + 14, title, 'h1', {
      color: UI.text.heading, origin: [0.5, 0], background: null, depth: 871,
    });
    const body = hudText(this, W / 2, top + 46, text, 'body', {
      color: UI.text.body, origin: [0.5, 0], background: null, depth: 871,
      wordWrap: { width: bw - 40 }, align: 'center',
    });

    const rows = options.map((o, i) => {
      const card = makeCard(this, {
        x: W / 2 - (bw - 48) / 2, y: top + 88 + i * 28, w: bw - 48, h: 26,
        accent: o.dim ? UI.color.lineMuted : UI.color.gold,
        state: o.dim ? 'locked' : 'default', depth: 872,
        onClick: () => this.choose(i),
      });
      card.container.setScrollFactor(0);
      card.hit.setScrollFactor(0);
      const label = makeText(this, 12, 7, `${i + 1}. ${o.label}`, 'body', {
        color: o.dim ? UI.text.disabled : UI.text.primary,
      });
      card.add(label);
      return { card, label };
    });

    this.panel = { dim, bg: bg.container, title: ttl, text: body, rows, options, prop, hotkeys: [] };
    rows.forEach((row, i) => {
      const key = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'][i];
      if (key) this.panel.hotkeys.push(this.input.keyboard.on('keydown-' + key, () => this.choose(i)));
    });
  }

  openEvent(p) {
    const EV = (this.story.events || {})[p.type] || { title: '', text: '' };
    let options;
    if (p.type === 'shrine') {
      options = [
        { label: '攻击 +1', act: () => this.gainUpg('power') },
        { label: '移速 +1', act: () => this.gainUpg('speed') },
        { label: '攻速 +1', act: () => this.gainUpg('atk') },
      ];
    } else if (p.type === 'vendor') {
      options = [
        { label: '回血 +6（3 金币）', act: () => this.buy(3, () => this.heal(6)) },
        { label: '强化 +1（6 金币）', act: () => this.buy(6, () => this.gainUpg(this.rollUpgrade())) },
      ];
    } else {
      options = [{ label: '献祭 5 血换 +2 强化', act: () => this.sacrifice() }];
    }
    options.push({ label: (this.story.ui || {}).leave || '离开', act: () => {} });
    this.showPanel(EV.title, EV.text, options, p);
    if (p.type !== 'vendor') p.used = true;
    if (p.type === 'shrine' || p.type === 'curse') p.spr.setTint(0x777777);
  }

  /* G5-62：卖掉一件货后把货架空出来，牌子换成「售罄」；三件全卖光再把摊主 / 吊牌压暗。
     状态写在 offer.sold 上，房间对象在本次探索内复用，重进同一商店不会刷新库存。 */
  sellShelf(shelf) {
    if (!shelf || shelf.sold) return;
    shelf.sold = true;
    shelf.used = true;
    if (shelf.offer) shelf.offer.sold = true;
    if (shelf.spr) {
      this.tweens.killTweensOf(shelf.spr);
      shelf.spr.setVisible(false);
    }
    if (shelf.tag) {
      this.tweens.killTweensOf(shelf.tag);
      shelf.tag.removeAllListeners('pointerdown');
      shelf.tag.disableInteractive();
      shelf.tag.setTexture('priceTagSold').setY(shelf.y);
    }
    if (this.room && this.room.shopStock && this.room.shopStock.every((o) => o.sold)) {
      this.markShopSold(this.room);
    }
  }

  /* G5-65：价签随金币变灰——买得起保持原色，买不起压灰 + 降 alpha；
     钱够回来（拾取 / 卖出 / 重开面板）会 clearTint 复原。售罄牌不参与。 */
  syncShelfTags() {
    if (!this.props || !this.props.length) return;
    for (const p of this.props) {
      if (!p || p.kind !== 'shelf' || !p.tag || p.sold) continue;
      const price = p.offer ? p.offer.price : 0;
      if (this.coins < price) {
        p.tag.setTint(0x8f8a80);
        p.tag.setAlpha(0.72);
      } else {
        p.tag.clearTint();
        p.tag.setAlpha(1);
      }
    }
  }

  markShopSold(room) {
    room.shopSold = true;
    const vendor = room.vendorProp;
    if (vendor && vendor.spr) {
      vendor.spr.setTint(0x8f8a80);
      vendor.spr.setAlpha(0.72);
    }
    const sign = this.props.find((x) => x.kind === 'sign');
    if (sign && sign.spr) sign.spr.setAlpha(0.55);
  }

  /* 商店：三件货明码标价，金币不足 buy() 会提示且不扣钱；卖掉的不再出现在面板里 */
  openShop(p) {
    const R = (this.story.rooms || {}).shop || {};
    const stock = this.room.shopStock || [];
    const available = stock.filter((o) => !o.sold);
    const options = available.map((o) => {
      const poor = this.coins < o.price;
      return {
        label: `${o.label} · ${o.price} 金币${o.kind === 'key' ? '（本局持有 ' + this.keyCount + '）' : ''}${poor ? ' · 差 ' + (o.price - this.coins) : ''}`,
        dim: poor,
        act: () => {
          // G5-64：买不起的选项只置灰 + 反馈，不再扣钱失败；金币在面板打开后不会变，poor 只在打开时算一次。
          if (this.coins < o.price) {
            this.floatText(this.player.x, this.player.y - 24, '金币不足', '#ff8a7a');
            this.sfx.ui.play({ rate: 0.6, volume: 0.6 });
            return;
          }
          const shelf = this.props.find((x) => x.kind === 'shelf' && !x.sold && x.offer === o);
          const ok = this.buy(o.price, () => {
            if (o.kind === 'weapon') this.dropItem(p.spr.x + 28, p.spr.y - 4, 'weapon', null, o.id);
            else if (o.kind === 'heal') this.heal(6);
            else {
              this.keyCount += 1;
              this.floatText(this.player.x, this.player.y - 24, '钥匙 +1', '#ffd479');
              this.sfx.bonus.play({ rate: 1.1, volume: 0.8 });
            }
          });
          if (ok && shelf) this.sellShelf(shelf);
        },
      };
    });
    options.push({ label: (this.story.ui || {}).leave || '离开', act: () => {} });
    // G5-16：沙海行商有柜台 / 布棚，不能再沿用通用「把三件货摆在地上」的文案。
    const SHOP_NAME = {
      desert: '沙海行商', bamboo: '竹棚茶摊', lava: '熔渣铺', fort: '拾荒摊', sunken: '沉水货摊',
    };
    const SHOP_TEXT = {
      desert: '沙海的风很大，三件货摆在台上，价钱写在木牌上，不还价。',
      bamboo: '竹棚里很静，三件货摆在竹台上，价钱写在竹牌上，不还价。',
      lava: '柜台被炉火烤得发焦，三件货压在铁砣下，不还价。',
      fort: '旧堡的拾荒人把捡来的家伙摆在车板上，价钱刻在铁牌上，不还价。',
      sunken: '湿石板上的货用铜牌标价，水汽把字泡得发亮，不还价。',
    };
    const hasChapterShop = !!(SHOP_NAME[this.artChapter] || SHOP_TEXT[this.artChapter]);
    const shopTitle = SHOP_NAME[this.artChapter] || SHOP_GENERIC.name;
    const shopText = SHOP_TEXT[this.artChapter] || SHOP_GENERIC.text;
    if (!available.length) {
      this.showPanel(shopTitle, hasChapterShop
        ? (R.soldText || '摊主把空货架收了收：今日就这些了。')
        : SHOP_GENERIC.sold, options, p);
      return;
    }
    this.showPanel(shopTitle, shopText, options, p);
  }

  /* 宝箱：必须持 1 把钥匙；开完变敞开帧，不再可交互 */
  openChest(p) {
    const R = (this.story.rooms || {}).treasure || {};
    if (p.used) {
      this.floatText(p.spr.x, p.spr.y - 22, R.empty || '已经开过了', '#ffffffaa');
      return;
    }
    if (this.keyCount <= 0) {
      this.floatText(p.spr.x, p.spr.y - 22, R.locked || '需要 1 把钥匙', '#ff8a7a');
      this.sfx.ui.play({ rate: 0.6, volume: 0.6 });
      return;
    }
    p.used = true;
    this.keyCount -= 1;
    p.spr.setFrame(1);
    this.sfx.bonus.play({ volume: 0.95 });
    playAct(this, 'upgrade', p.spr.x, p.spr.y - 6);
    const w = rollWeapon(this.W, this.weapon.id);
    if (w) this.dropItem(p.spr.x + 44, p.spr.y - 6, 'weapon', null, w.id);
    this.dropItem(p.spr.x - 44, p.spr.y - 6, 'coin');
    this.dropItem(p.spr.x, p.spr.y + 26, 'upg', this.rollUpgrade());
    this.floatText(p.spr.x, p.spr.y - 30, R.opened || '宝箱开启', '#ffd479');
  }

  /* 篝火：付 2 金币回 6 血，一间一次 */
  openRest(p) {
    const R = (this.story.rooms || {}).rest || {};
    // G5-54：文案同样按母章美术身份取，覆盖旧堡 / 熔岩 / 竹林 / 沙海 / 沉水 / 终章六套。
    const restProfile = REST_PROFILE[this.artChapter] || null;
    const restName = restProfile ? restProfile.name : (R.name || '篝火');
    const restText = restProfile ? restProfile.text : (R.text || '火还在烧，坐一会儿再走。');
    const restSpent = restProfile ? restProfile.spent : (R.spent || '已经休息过了');
    const options = [];
    // 首领门前的最后一处篝火免费：这一关的消耗已经够长，不能再让“没带够 2 金币”变成必死。
    // 第 1 关只回 8 血；2–6 关普通篝火也免费回满，避免 7 房长线被经济卡死。
    const preBoss = this.room && this.room.type === 'rest' && this.spec
      && this.spec.chapterId === 'fort' && this.room.idx === (this.spec.rooms || 6) - 2;
    // 旧堡 2–6 关的战斗房密度高于第 1 关，金币又主要来自主怪；普通篝火若仍收 2 金币，
    // 低血玩家会带着 1 金币死在机关房前。第 2 关起篝火免费，避免经济卡死。
    const freeFortRest = this.room && this.room.type === 'rest' && this.spec
      && this.spec.chapterId === 'fort' && this.spec.index >= 2;
    if (p.used) {
      options.push({ label: restSpent, act: () => {}, dim: true });
    } else if (preBoss || freeFortRest) {
      // 旧堡 2–6 的篝火免费回满；第 1 关首领门前仍只回 8，保留原教学关节奏。
      const full = freeFortRest;
      options.push({
        label: `${preBoss ? '首领门前' : '旧堡'} · 免费回${full ? '满' : ' ' + (CFG.healAmount + 4) + ' 血'}`,
        act: () => {
          p.used = true;
          this.usedRest = true;
          p.spr.setTint(0x8f8a82);
          this.heal(full ? this.maxHp() : CFG.healAmount + 4);
        },
      });
    } else {
      options.push({
        label: `${R.pay || '付 2 金币'} · 回 ${CFG.healAmount + 2} 血`,
        act: () => this.buy(2, () => {
          p.used = true;
          this.usedRest = true;
          p.spr.setTint(0x8f8a82);
          this.heal(CFG.healAmount + 2);
        }),
      });
    }
    options.push({ label: (this.story.ui || {}).leave || '离开', act: () => {} });
    this.showPanel(restName, restText, options, p);
  }

  pullGate(p) {
    if (p.used) {
      this.floatText(p.spr.x, p.spr.y - 26, '机关已经开过了', '#ffffffaa');
      return;
    }
    p.used = true;
    this.room.gateOpen = true;
    p.spr.setTint(0x8f8a82);
    this.floatText(p.spr.x, p.spr.y - 28, '机关已启', '#ffd479');
    this.sfx.bonus.play({ volume: 0.9 });
    this.shake(110, 0.008);
    if (this.enemiesAlive() === 0) this.room.cleared = true;
    this.refreshDoorLocks();
    this.drawMinimap();
    this.updateHud();
  }

  heal(n) {
    this.hp = Math.min(this.maxHp(), this.hp + n);
    this.floatText(this.player.x, this.player.y - 26, '+' + n + ' HP', '#9be27a');
    this.sfx.bonus.play({ rate: 0.9, volume: 0.75 });
    this.updateHud();
  }

  /* ---------- 层间天赋 ---------- */
  offerTalent() {
    if (this.talentOpen || this.dead || this.won) return;
    if (this.panelOpen || this.talking) {
      /* G5-48：原来是直接 return，等于「这次三选一白丢」——玩家在看对话/开着面板进第 2、4、6 房，
         这一层就没有天赋可拿。改成挂一个 8 秒内有效的待办，等面板/对话关掉、且还在同一间房时补发。 */
      this.talentDeferred = {
        roomIdx: this.room && this.room.idx,
        key: this.spec && this.spec.key,
        until: this.time.now + 8000,
      };
      return;
    }
    const cards = rollTalents(this.T, this.talents, this.room.idx + 1, 3);
    if (!cards.length) return;
    this.talentOpen = true;
    this.showTalentPanel(cards);
  }

  /* 三张卡：稀有度描边 + 名字 + 代价说明，点卡或按 1-3 */
  showTalentPanel(cards) {
    const W = S.W, H = S.H;
    const cw = 108, gap = 10, ch = 116;
    const total = cards.length * cw + (cards.length - 1) * gap;
    const left = W / 2 - total / 2;
    const cy = H / 2 + 8;
    this.panelOpen = true;
    this.sfx.ui.play({ rate: 1.0, volume: 0.8 });

    const dim = this.add.rectangle(0, 0, W, H, UI.color.overlay, UI.alpha.disabled)
      .setOrigin(0).setScrollFactor(0).setDepth(864);
    const panel = screenPanel(this, {
      x: left - 20, y: H / 2 - (ch + 96) / 2, w: total + 40, h: ch + 96,
      variant: 'base', depth: 870,
    });
    const title = hudText(this, W / 2, H / 2 - (ch + 96) / 2 + 12, '天赋 · 选一张带到底', 'h1', {
      color: UI.text.heading, origin: [0.5, 0], background: null, depth: 871,
    });

    const options = [];
    const rows = cards.map((t, i) => {
      const cx = left + i * (cw + gap) + cw / 2;
      const stroke = parseInt(t.color.slice(1), 16);
      const card = makeCard(this, {
        x: cx - cw / 2, y: cy - ch / 2, w: cw, h: ch,
        accent: stroke, state: 'default', depth: 872,
        onClick: () => this.pickTalent(i),
      });
      card.container.setScrollFactor(0);
      card.hit.setScrollFactor(0);
      const name = makeText(this, cw / 2, 10, t.name, 'body', {
        color: t.color, origin: [0.5, 0],
      });
      const rar = makeText(this, cw / 2, 28, RARITY_NAME[t.rarity] || '', 'body', {
        color: t.color, origin: [0.5, 0],
      }).setAlpha(0.8);
      const desc = makeText(this, cw / 2, 46, t.desc, 'body', {
        color: UI.text.body, origin: [0.5, 0],
        wordWrap: { width: cw - 14 }, align: 'center',
      });
      const num = makeText(this, cw / 2, ch - 20, String(i + 1), 'body', {
        color: UI.text.muted, origin: [0.5, 0],
      });
      card.add(name, rar, desc, num);
      options.push({ label: t.name, act: () => this.pickTalent(i) });
      return { card, name, rar, desc, num };
    });

    this.panel = { dim, bg: panel.container, title, rows, options, cards, hotkeys: [] };
    ['ONE', 'TWO', 'THREE'].forEach((k, i) => {
      if (cards[i]) this.panel.hotkeys.push(this.input.keyboard.on('keydown-' + k, () => this.pickTalent(i)));
    });
  }

  pickTalent(i) {
    const t = this.panel && this.panel.cards && this.panel.cards[i];
    if (!t) return;
    this.talents.push(t.id);
    this.mods = mergeMods(this.T, this.talents);
    this.hp = Math.min(this.hp, this.maxHp());
    this.rebuildHearts();
    this.talentOpen = false;
    this.sfx.bonus.play({ volume: 0.9 });
    playAct(this, 'upgrade', this.player.x, this.player.y - 8);
    this.floatText(this.player.x, this.player.y - 34, t.name, t.color);
    this.closePanel();
    this.updateHud();
  }

  choose(i) {
    if (!this.panelOpen || !this.panel) return;
    const opt = this.panel.options[i];
    if (!opt) return;
    this.panelOpen = false;
    const cb = opt.act;
    this.closePanel();
    if (cb) cb();
    this.updateHud();
  }

  closePanel() {
    if (!this.panel) { this.panelOpen = false; return; }
    const pnl = this.panel;
    pnl.rows.forEach((r) => destroyPanelRow(r));
    ['dim', 'bg', 'title', 'text'].forEach((k) => pnl[k] && pnl[k].destroy());
    (pnl.hotkeys || []).forEach((h) => h && h.remove && h.remove());
    if (pnl.cards) this.talentOpen = false;
    this.panel = null;
    this.panelOpen = false;
  }

  gainUpg(k) {
    this.upg[k] += 1;
    this.floatText(this.player.x, this.player.y - 24, UPG_NAME[k] + ' +1', '#ffd479');
    playAct(this, 'upgrade', this.player.x, this.player.y - 10);
    this.sfx.bonus.play({ volume: 0.85 });
    if (k === 'power') this.hp = Math.min(this.maxHp(), this.hp);
  }

  buy(cost, effect) {
    if (this.coins < cost) {
      this.floatText(this.player.x, this.player.y - 24, '金币不足', '#ff8a7a');
      return false;
    }
    this.coins -= cost;
    effect();
    this.sfx.coin.play({ rate: 0.9 });
    return true;
  }

  sacrifice() {
    if (this.hp <= 5) {
      this.floatText(this.player.x, this.player.y - 24, '血不够', '#ff8a7a');
      return;
    }
    this.hp -= 5;
    this.gainUpg(this.rollUpgrade());
    this.gainUpg(this.rollUpgrade());
    this.shake(160, 0.012);
  }

  /* ---------- 战斗 ---------- */
  /* ---------- 武器与攻击（批 1） ----------
   * 近战：按武器的斩击帧 + 矩形判定；远程/投掷：生成 this.bolts 里的弹体。
   * 三系差异全部来自 web/data/weapons.json，这一段不写死任何一把武器。 */
  /* ---------- 批 5：角色主动技能（统一 8s 冷却，走 castSkill 入口） ---------- */
  castSkill() {
    if (this.paused || this.talking || this.panelOpen || this.dead || this.won) return;
    const K = this.char.skill;
    if (this.time.now - this.skillAt < K.cd) {
      const left = Math.ceil((K.cd - (this.time.now - this.skillAt)) / 1000);
      this.floatText(this.player.x, this.player.y - 30, '冷却 ' + left + 's', '#8fa0a8');
      return;
    }
    this.skillAt = this.time.now;
    if (K.id === 'dash') return this.skillDash(K);
    if (K.id === 'fireball') return this.skillFireball(K);
    if (K.id === 'guard') return this.skillGuard(K);
  }

  /* 批 16：第二技能。Q 是主技能，X 是已购买的第二技能；两套冷却独立。 */
  castSkill2() {
    if (this.paused || this.talking || this.panelOpen || this.dead || this.won) return;
    const K = this.char.skill2;
    if (!K) return;
    if (!this.skill2Unlocked) {
      this.floatText(this.player.x, this.player.y - 30, '尚未掌握第二技能', '#8fa0a8');
      return;
    }
    if (this.time.now - this.skill2At < K.cd) {
      const left = Math.ceil((K.cd - (this.time.now - this.skill2At)) / 1000);
      this.floatText(this.player.x, this.player.y - 30, '二技能冷却 ' + left + 's', '#8fa0a8');
      return;
    }
    this.skill2At = this.time.now;
    if (K.id === 'shadowFan') return this.skillShadowFan(K);
    if (K.id === 'frostRing') return this.skillFrostRing(K);
    if (K.id === 'shieldCharge') return this.skillShieldCharge(K);
  }

  /* 忍者 · 影返：向前方扇形掷出 3 枚苦无 */
  skillShadowFan(K) {
    const v = VEC[this.facing] || [0, 1];
    const base = Math.atan2(v[1], v[0]);
    const n = Math.max(1, K.count || 3);
    for (let i = 0; i < n; i++) {
      const angle = base + (i - (n - 1) / 2) * K.spread;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const spr = this.add.sprite(this.player.x + dx * 14, this.player.y + dy * 12, 'kunaiProj', 0)
        .setScale(2.2).setRotation(angle).setDepth(612);
      this.bolts.push({
        spr, vx: dx * K.speed, vy: dy * K.speed,
        life: K.life, dmg: K.dmg, pierce: K.pierce, knock: 70, hits: [],
      });
    }
    this.shake(60, 0.004);
    this.sfx.ui.play({ rate: 1.4, volume: 0.4 });
    playAct(this, 'pickup', this.player.x, this.player.y);
    this.floatText(this.player.x, this.player.y - 32, '影返', '#9fd8ff');
  }

  /* 法师 · 霜环：冻结身边的普通敌人并造成伤害 */
  skillFrostRing(K) {
    const ring = this.add.circle(this.player.x, this.player.y, K.radius, 0x9fe0ff, 0.28)
      .setDepth(505).setStrokeStyle(2, 0xd8f4ff, 0.9);
    this.tweens.add({ targets: ring, alpha: 0, scale: 1.22, duration: 360, onComplete: () => ring.destroy() });
    this.enemies.forEach((e) => {
      if (e.hp <= 0) return;
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, e.spr.x, e.spr.y) > K.radius + e.half) return;
      this.damageFoe(e, K.dmg, 0, 0);
      if (e.type !== 'boss' && e.hp > 0) {
        e.stunT = K.duration;
        e.spr.setTint(0x9fe0ff);
      }
    });
    this.shake(80, 0.005);
    this.sfx.magic.play({ rate: 0.65, volume: 0.5 });
    this.floatText(this.player.x, this.player.y - 34, '霜环', '#9fe0ff');
  }

  /* 骑士 · 盾冲：向前冲锋，撞开并击伤路径上的敌人 */
  skillShieldCharge(K) {
    const v = VEC[this.facing] || [0, 1];
    const sx = this.player.x, sy = this.player.y;
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      this.moveActor(this.player, (v[0] * K.distance) / steps, (v[1] * K.distance) / steps, 10);
    }
    const ex = this.player.x, ey = this.player.y;
    const dx = ex - sx, dy = ey - sy, len2 = dx * dx + dy * dy || 1;
    this.skillInvulnUntil = this.time.now + K.invuln;
    this.enemies.forEach((e) => {
      if (e.hp <= 0) return;
      // 撞的是路径，不是终点：贴边的小怪也要吃到盾冲
      const t = Math.max(0, Math.min(1, ((e.spr.x - sx) * dx + (e.spr.y - sy) * dy) / len2));
      const px = sx + dx * t, py = sy + dy * t;
      if (Phaser.Math.Distance.Between(px, py, e.spr.x, e.spr.y) > 38 + e.half) return;
      this.damageFoe(e, K.dmg, v[0] * K.push, v[1] * K.push);
    });
    this.shake(100, 0.007);
    this.sfx.hurt.play({ rate: 0.6, volume: 0.35 });
    this.floatText(this.player.x, this.player.y - 34, '盾冲', '#ffe08a');
  }

  /* 忍者：向前瞬移，落地 0.4s 无敌（无敌期间不受碰撞/弹体伤害） */
  skillDash(K) {
    const v = VEC[this.facing] || [0, 1];
    const steps = 5;
    for (let i = 0; i < steps; i++) {
      this.moveActor(this.player, (v[0] * K.distance) / steps, (v[1] * K.distance) / steps, 10);
      if (i === 1 || i === 3) {
        const ghost = this.add.image(this.player.x - v[0] * 7, this.player.y - v[1] * 7, this.player.texture.key, 0)
          .setScale(2).setAlpha(0.55).setDepth(499).setTint(0x9fd8ff);
        this.tweens.add({ targets: ghost, alpha: 0, duration: 260, onComplete: () => ghost.destroy() });
      }
    }
    this.skillInvulnUntil = this.time.now + K.invuln;
    this.floatText(this.player.x, this.player.y - 32, '疾影', '#9fd8ff');
    this.sfx.ui.play({ rate: 1.8, volume: 0.45 });
    playAct(this, 'pickup', this.player.x, this.player.y);
  }

  /* 法师：穿透火球，命中后小范围爆炸（爆炸只结算一次，不递归） */
  skillFireball(K) {
    const v = VEC[this.facing] || [0, 1];
    const spr = this.add.sprite(this.player.x + v[0] * 14, this.player.y + v[1] * 12, 'fireball', 0)
      .setScale(2.4).setDepth(612);
    spr.play('fireball-play');
    this.bolts.push({
      spr, vx: v[0] * K.speed, vy: v[1] * K.speed,
      life: K.life, dmg: K.dmg, pierce: K.pierce, knock: 90, hits: [],
      blast: K.blast, blastDmg: K.blastDmg,
    });
    this.shake(60, 0.004);
    this.sfx.magic.play({ rate: 0.8, volume: 0.6 });
  }

  /* 骑士：3s 受伤减半 + 把身边敌人震开 */
  skillGuard(K) {
    this.guardUntil = this.time.now + K.duration;
    if (this.guardAura) this.guardAura.destroy();
    this.guardAura = this.add.sprite(this.player.x, this.player.y + 6, 'aura', 0)
      .setScale(2.6).setAlpha(0.9).setDepth(498).setTint(0xffe08a).play('aura-pulse');
    this.guardAuraTween = this.tweens.add({
      targets: this.guardAura, alpha: 0.35, duration: 500, yoyo: true, repeat: 3,
    });
    this.enemies.forEach((e) => {
      if (e.hp <= 0 || e.type === 'boss') return;
      const d = new Phaser.Math.Vector2(e.spr.x - this.player.x, e.spr.y - this.player.y);
      if (d.length() > 90) return;
      if (d.lengthSq() < 1) d.set(0, 1);
      d.normalize().scale(K.push * 2);
      e.kb.copy(d);
    });
    this.shake(80, 0.006);
    this.floatText(this.player.x, this.player.y - 34, '壁垒', '#ffe08a');
    this.sfx.bonus.play({ rate: 0.6, volume: 0.5 });
  }

  attack() {
    if (this.paused || this.talking || this.panelOpen) return;
    if (this.dead || this.won) return;
    if (this.time.now - this.atkAt < this.wcd()) return;
    this.atkAt = this.time.now;
    const w = this.weapon;
    const v = VEC[this.facing];
    const s = this.sfx[w.sfx] || this.sfx.sword;
    s.play({ rate: Phaser.Math.FloatBetween(0.95, 1.08), volume: 0.5 });
    if (w.kind === 'melee') this.attackMelee(w, v);
    else this.attackRanged(w, v);
    this.swingHand(w);
  }

  /* 攻速强化对武器冷却同样生效，但每把武器有自己的基准节奏 */
  wcd() {
    const base = this.weapon.cd;
    return Math.max(base * CFG.upgrades.minAtkMul, base * (1 - CFG.upgrades.atkStep * this.upg.atk));
  }

  /* 伤害 = 角色基础 × 武器倍率（乘区 1） + 力量强化（乘区 2） */
  wdmg() {
    const base = Math.round(CFG.playerDmg * this.weapon.dmgMul + CFG.upgrades.powerStep * this.upg.power);
    return base + (this.fireEnchant ? CFG.fireEnchantDmg : 0);
  }

  attackMelee(w, v) {
    // 斩击帧直接套在人物身上（只往前偏 8px）：32×32 的弧在 2.x 倍下会扩到 70px，
    // 挂太远会"脱手"，观感像特效在人物外面独立播放
    const rot = ANGLE[this.facing] + (w.fx === 'slC' ? 0 : Math.PI / 4);
    const fx = this.add.sprite(this.player.x + v[0] * 12, this.player.y + v[1] * 9, w.fx)
      .setDepth(600).setRotation(rot).setScale(w.fxScale);
    if (this.fireEnchant) fx.setTint(0xffa451);
    fx.play(w.fx + '-play');
    this.tweens.add({
      targets: fx, scale: w.fxScale + 0.45, duration: 200, ease: 'Quad.easeOut',
      onComplete: () => fx.destroy(),
    });

    // 挥动时向前顶半步 + 压扁：重武器的顶得更远、压得更狠
    const push = w.hitHeavy >= 2 ? 6 : (w.hitHeavy ? 5 : 4);
    this.tweens.add({
      targets: this.player,
      x: this.player.x + v[0] * push, y: this.player.y + v[1] * push,
      duration: 90, yoyo: true, ease: 'Quad.easeOut',
    });
    const sq = w.hitHeavy >= 2 ? [2.05, 1.9] : (w.hitHeavy ? [2.3, 1.8] : [2.35, 1.75]);
    this.tweens.add({ targets: this.player, scaleX: sq[0], scaleY: sq[1], duration: 70, yoyo: true });

    const cx = this.player.x + v[0] * w.reach;
    const cy = this.player.y + v[1] * w.reach;
    const hw = w.box[0] / 2, hh = w.box[1] / 2;
    const dmg = this.wdmg();
    let firstHit = null;

    this.enemies.forEach((e) => {
      if (e.hp <= 0) return;
      if (Math.abs(e.spr.x - cx) > hw + e.half || Math.abs(e.spr.y - cy) > hh + e.half) return;
      if (!firstHit) firstHit = e;
      this.damageFoe(e, dmg, v[0] * w.knock, v[1] * w.knock);
    });

    if (firstHit) {
      this.sfx.hit.play({ rate: Phaser.Math.FloatBetween(0.9, 1.12) });
      playAct(this, 'hit', cx, cy, { target: firstHit.spr });
      // 重武器额外补一档震屏：锤子砸下来要能"听见"
      if (w.hitHeavy >= 2) this.shake(CFG.feel.shakeHeavyMs, CFG.feel.shakeHeavyMag);
      else if (w.hitHeavy) this.shake(CFG.feel.shakeHitMs, CFG.feel.shakeHitMag);
    }
  }

  attackRanged(w, v) {
    // 远程有一个极小的后坐：玩家往后缩 2px，表示"发出去的是东西"
    this.tweens.add({
      targets: this.player, x: this.player.x - v[0] * 2, y: this.player.y - v[1] * 2,
      duration: 80, yoyo: true, ease: 'Quad.easeOut',
    });
    const spr = this.add.sprite(this.player.x + v[0] * 14, this.player.y + v[1] * 12, w.proj, 0)
      .setDepth(610).setScale(w.proj === 'fireball' ? 2 : 2.2);
    if (this.fireEnchant) spr.setTint(0xffad5a);
    if (w.projAnim) spr.play(w.projAnim);
    else spr.setRotation(Math.atan2(v[1], v[0]));
    this.bolts.push({
      spr, vx: v[0] * w.projSpeed, vy: v[1] * w.projSpeed,
      life: w.projLife, dmg: this.wdmg(), pierce: w.pierce, knock: w.knock, hits: [],
    });
    playAct(this, 'pickup', spr.x, spr.y);
  }

  /* 玩家弹体：飞行 → 撞墙消失 → 逐个命中，pierce 允许多穿几个目标 */
  updateBolts(dt) {
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      b.spr.x += b.vx * (dt / 1000);
      b.spr.y += b.vy * (dt / 1000);
      if (b.life <= 0 || this.isWall(b.spr.x, b.spr.y, 3)) {
        b.spr.destroy();
        this.bolts.splice(i, 1);
        continue;
      }
      let spent = false;
      for (const e of this.enemies) {
        if (e.hp <= 0 || b.hits.indexOf(e) >= 0) continue;
        if (Phaser.Math.Distance.Between(b.spr.x, b.spr.y, e.spr.x, e.spr.y) > 10 + e.half) continue;
        b.hits.push(e);
        const n = Math.hypot(b.vx, b.vy) || 1;
        this.damageFoe(e, b.dmg, (b.vx / n) * b.knock, (b.vy / n) * b.knock);
        playAct(this, 'hit', b.spr.x, b.spr.y, { target: e.spr });
        this.sfx.hit.play({ rate: Phaser.Math.FloatBetween(1.05, 1.2), volume: 0.45 });
        if (b.blast) this.blastAt(b.spr.x, b.spr.y, b.blast, b.blastDmg);
        if (b.pierce > 0) b.pierce -= 1;
        else spent = true;
        break;
      }
      if (spent) { b.spr.destroy(); this.bolts.splice(i, 1); }
    }
  }

  /* 统一的"打到怪"：扣血、白闪、击退、死亡判定都在这里，武器只提供数值 */
  /* 火球爆炸：以命中点为中心的短半径伤害，不再连锁爆炸 */
  blastAt(x, y, radius, dmg) {
    const ring = this.add.circle(x, y, radius, 0xffb04a, 0.35).setDepth(611);
    this.tweens.add({ targets: ring, alpha: 0, scale: 1.25, duration: 240, onComplete: () => ring.destroy() });
    playAct(this, 'slam', x, y);
    this.enemies.forEach((e) => {
      if (e.hp <= 0) return;
      if (Phaser.Math.Distance.Between(x, y, e.spr.x, e.spr.y) > radius + e.half) return;
      this.damageFoe(e, dmg, 0, 0);
    });
  }

  firePop(x, y) {
    this.firePops = (this.firePops || 0) + 1;
    const ring = this.add.circle(x, y, 9, 0xff8a3a, 0.55).setDepth(620);
    ring.setStrokeStyle(2, 0xffc06a, 0.95);
    this.tweens.add({
      targets: ring, scale: 2.4, alpha: 0, duration: 190, ease: 'Quad.easeOut',
      onComplete: () => ring.destroy(),
    });
    for (let i = 0; i < 4; i++) {
      const ray = this.add.rectangle(x, y, 16, 2, 0xffa451, 0.95).setDepth(621)
        .setRotation(Math.PI / 4 * i + (i % 2 ? Math.PI / 8 : 0));
      this.tweens.add({
        targets: ray, scaleX: 1.7, alpha: 0, duration: 130, ease: 'Quad.easeOut',
        onComplete: () => ray.destroy(),
      });
    }
  }

  damageFoe(e, dmg, kx, ky) {
    if (e.invuln) { this.floatText(e.spr.x, e.spr.y - 20, '无敌', '#c8b48a'); return; }
    if (e.shield > 0) {
      e.shield = 0;
      e.aura && e.aura.clearTint();
      playAct(this, 'upgrade', e.spr.x, e.spr.y - 6);
      this.floatText(e.spr.x, e.spr.y - 26, '护盾破', '#9fd8ff');
      this.sfx.boom.play({ rate: 1.2, volume: 0.4 });
      return;
    }
    // 影织者的两幕门槛：最后一击只把血钉在门槛上，下一帧进转场，绝不跳过整幕
    if (e.bossKind === 'weaver' && e.fp < 3) {
      const T = CFG.weaverBoss;
      const gate = e.maxHp * (e.fp === 1 ? T.at1 : T.at2);
      if (e.hp > gate && e.hp - dmg <= gate) {
        e.hp = Math.max(1, Math.floor(gate));
        e.flash = 70;
        e.spr.setAlpha(0.45);
        e.kb.set(kx, ky);
        return;
      }
    }
    e.hp -= dmg;
    e.flash = 70;
    e.kb.set(kx, ky);
    if (this.fireEnchant) this.firePop(e.spr.x, e.spr.y - 2);
    if (e.type === 'boss') e.spr.setAlpha(0.45);
    else e.spr.setTintFill(0xffffff);
    if (e.hp <= 0) this.killEnemy(e);
  }

  /* 换武器：图标、手持贴图、HUD 一起换；旧武器由调用方决定要不要掉回地上 */
  /* 图鉴点亮：只写一个键，不改别的；localStorage 每只怪一次，量很小 */
  markSeen(kind, id) {
    if (!id) return;
    const m = loadSave();
    const seen = m.seen || {};
    const bucket = seen[kind] || {};
    if (bucket[id]) return;
    const next = Object.assign({}, seen, { [kind]: Object.assign({}, bucket, { [id]: 1 }) });
    this.meta = patchSave({ seen: next });
  }

  weaponLabel(name) {
    return this.fireEnchant ? name + ' · 火附魔' : name;
  }

  equipWeapon(id, silent) {
    if (this.fistMode) return;
    const w = this.W.byId[id];
    if (!w) return;
    this.markSeen('weapons', id);
    this.weapon = w;
    this.hand.setTexture(w.inhand || w.icon);
    if (this.fireEnchant) this.hand.setTint(0xffb066);
    if (this.weaponIcon) this.weaponIcon.setTexture(w.icon);
    if (this.weaponName) this.weaponName.setText(this.weaponLabel(w.name));
    if (!silent) this.floatText(this.player.x, this.player.y - 28, w.name, '#ffe9a8');
  }

  /* 手持武器只在出手瞬间出现：素材里每把武器只有"举着"的静态姿势，
     常驻挂在手边会像肩上插了把剑；挥动时露 240ms，配合斩击帧反而更像挥砍 */
  updateHand() {
    const p = this.player;
    const off = this.facing === 'right' ? [11, 1] : this.facing === 'left' ? [-11, 1]
      : this.facing === 'up' ? [7, -7] : [8, 4];
    this.hand.setPosition(p.x + off[0], p.y + off[1]);
    this.hand.setFlipX(this.facing === 'left');
    this.hand.setDepth(this.facing === 'up' ? 499 : 521);
    this.hand.setVisible(!this.fistMode && this.time.now < (this.swingUntil || 0));
  }

  swingHand(w) {
    const sign = this.facing === 'left' ? -1 : 1;
    this.swingUntil = this.time.now + 260;
    this.hand.setRotation(0);
    this.tweens.add({
      targets: this.hand, rotation: 0.75 * sign, duration: 120, yoyo: true,
      ease: 'Quad.easeOut', onComplete: () => { this.hand.setRotation(0); },
    });
    if (w.hitHeavy) this.tweens.add({ targets: this.hand, scale: 2.4, duration: 100, yoyo: true });
  }

  /* Boss：靠近 → 蓄力（红身抖动）→ 直线冲撞 → 缓 0.38 秒 → 循环 */
  /* Boss 一阶段：靠近 → 蓄力（红身抖动）→ 冲撞 → 缓 0.38 秒
     二阶段（半血后）：吼一嗓 → 移动更快、蓄力更短，并且每三次出手改砸地（带地面预警圈） */
  updateBoss(e, dt) {
    if (e.bossKind === 'sam') return this.updateSamurai(e, dt);
    if (e.bossKind === 'flam') return this.updateFlamBoss(e, dt);
    if (e.bossKind === 'weaver') return this.updateWeaver(e, dt);
    if (e.bossKind === 'racoon') return this.updateRaccoon(e, dt);
    if (e.bossKind === 'tengu') return this.updateTengu(e, dt);
    if (e.bossKind === 'spirit') return this.updateSpirit(e, dt);
    if (e.bossKind === 'demon') return this.updateDemon(e, dt);
    const s = e.spr, p = this.player;
    const B2 = CFG.boss2;
    e.phaseT -= dt;

    if (!e.phase2 && e.phase !== 'roar' && e.hp <= e.maxHp * B2.at) {
      e.phase = 'roar';
      e.phaseT = B2.roarMs;
      playAct(this, 'roar', s.x, s.y);
      this.sfx.alarm.play({ volume: 0.8 });
      this.sfx.hurt.play({ rate: 0.4, volume: 0.5 });
      this.floatText(s.x, s.y - 26, '狂暴', '#ff8a7a');
      if (this.bossBar) this.bossBar.setFillStyle(0xffb03a, 1);
      return;
    }

    if (e.phase === 'roar') {
      s.setScale(1.6 + 0.18 * Math.sin(this.time.now / 40)).setTint(0xff5a4a);
      if (e.phaseT <= 0) {
        e.phase2 = true;
        e.phase = 'approach';
        e.speed *= B2.speedMul;
        e.moveCount = 0;
        s.setScale(1.7).setTint(0xffb8a8);
      }
      return;
    }

    if (e.phase === 'windup') {
      const pulse = 1.7 + 0.07 * Math.sin(this.time.now / 55);
      s.setScale(1.7 * pulse).setTint(0xff8a7a);
      if (e.phaseT <= 0) {
        e.phase = 'lunge';
        e.phaseT = CFG.bossLungeTime;
        s.clearTint().setScale(1.7);
        this.shake(90, 0.008);
      }
      return;
    }
    if (e.phase === 'lunge') {
      const sp = CFG.bossLungeSpeed * (dt / 1000);
      this.moveActor(s, e.lunge.x * sp, e.lunge.y * sp, e.half);
      if (e.phaseT <= 0) { e.phase = 'recover'; e.phaseT = CFG.bossRecover; }
      return;
    }
    if (e.phase === 'slamWindup') {
      const pulse = 1.7 + 0.12 * Math.sin(this.time.now / 45);
      s.setScale(pulse).setTint(0xffe08a);
      if (!e.ring) {
        e.ring = this.add.circle(p.x, p.y, B2.slamRadius, 0xff5533, 0.22).setDepth(1);
        e.ring.setStrokeStyle(2, 0xff8866, 0.9);
      }
      if (e.phaseT <= 0) {
        e.phase = 'slamAir';
        e.phaseT = B2.slamAir;
        e.jumpFrom = { x: s.x, y: s.y };
        e.landAt = { x: e.ring ? e.ring.x : s.x, y: e.ring ? e.ring.y : s.y };
        s.clearTint().setScale(1.7);
      }
      return;
    }
    if (e.phase === 'slamAir') {
      const pr = 1 - Math.max(0, e.phaseT) / B2.slamAir;
      s.x = e.jumpFrom.x + (e.landAt.x - e.jumpFrom.x) * pr;
      s.y = e.jumpFrom.y + (e.landAt.y - e.jumpFrom.y) * pr - Math.sin(Math.PI * pr) * 36;
      if (e.phaseT <= 0) {
        s.setPosition(e.landAt.x, e.landAt.y);
        this.slamImpact(e);
        e.phase = 'recover';
        e.phaseT = CFG.bossRecover;
      }
      return;
    }
    if (e.phase === 'recover') {
      if (e.phaseT <= 0) e.phase = 'approach';
      return;
    }

    if (this.dead || this.won) return;
    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    if (dist > CFG.chaseRange) return;

    // 二阶段：每三次出手，第三次改成砸地
    if (e.phase2 && (e.moveCount || 0) % 3 === 2 && dist < 340) {
      e.moveCount += 1;
      e.phase = 'slamWindup';
      e.phaseT = B2.slamWindup;
      this.sfx.hurt.play({ rate: 0.45, volume: 0.4 });
      return;
    }

    const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
    const sp = e.speed * (dt / 1000);
    this.moveActor(s, dirv.x * sp, dirv.y * sp, e.half);
    s.setFlipX(dirv.x < 0);

    if (dist < CFG.bossLungeReach) {
      e.phase = 'windup';
      e.phaseT = CFG.bossWindup * (e.phase2 ? B2.windupMul : 1);
      e.lunge.copy(dirv);
      e.moveCount = (e.moveCount || 0) + 1;
      this.sfx.hurt.play({ rate: 0.55, volume: 0.35 });
    }
  }

  /* 蓝武士：横斩（前方扇形/矩形）→ 突进斩 → 召唤 2 小怪，三招轮换 */
  /* 巨浣熊：近身抓击 / 中距离跃扑；半血后更急 */
  updateRaccoon(e, dt) {
    const s = e.spr, p = this.player;
    const R = CFG.racoonBoss;
    e.phaseT -= dt;

    if (!e.phase2 && e.phase !== 'roar' && e.hp <= e.maxHp * R.at) {
      e.phase = 'roar';
      e.phaseT = 600;
      s.setTint(0xff8a6a);
      this.sfx.alarm.play({ volume: 0.8 });
      this.floatText(s.x, s.y - 30, '狂暴', '#ff8a7a');
      if (this.bossBar) this.bossBar.setFillStyle(0xffb03a, 1);
      return;
    }
    if (e.phase === 'roar') {
      s.setScale(1.15 + 0.12 * Math.sin(this.time.now / 40));
      if (e.phaseT <= 0) {
        e.phase2 = true;
        e.phase = 'approach';
        e.speed *= R.speedMul;
        s.clearTint().setScale(1.15);
      }
      return;
    }

    if (e.phase === 'pounceWindup') {
      const pulse = 1.15 + 0.08 * Math.sin(this.time.now / 45);
      s.setScale(pulse).setTint(0xff8a5a);
      if (!e.ring) {
        e.ring = this.add.circle(p.x, p.y, R.pounceRadius, 0xff5533, 0.18).setDepth(1);
        e.ring.setStrokeStyle(2, 0xff8866, 0.85);
      }
      if (e.phaseT <= 0) {
        e.phase = 'pounceAir';
        e.phaseT = R.pounceAir;
        e.jumpFrom = { x: s.x, y: s.y };
        e.landAt = { x: e.ring ? e.ring.x : s.x, y: e.ring ? e.ring.y : s.y };
        s.clearTint().setScale(1.15).play('racoon-jump');
        this.sfx.hurt.play({ rate: 0.5, volume: 0.4 });
      }
      return;
    }
    if (e.phase === 'pounceAir') {
      const pr = 1 - Math.max(0, e.phaseT) / R.pounceAir;
      s.x = e.jumpFrom.x + (e.landAt.x - e.jumpFrom.x) * pr;
      s.y = e.jumpFrom.y + (e.landAt.y - e.jumpFrom.y) * pr - Math.sin(Math.PI * pr) * 54;
      if (e.phaseT <= 0) {
        s.setPosition(e.landAt.x, e.landAt.y);
        s.stop().play('racoon-idle');
        this.racoonImpact(e);
        e.phase = 'recover';
        e.phaseT = 460;
      }
      return;
    }
    if (e.phase === 'swipeWindup') {
      s.setTint(0xffd479);
      if (e.phaseT <= 0) {
        e.phase = 'swipeHit';
        e.phaseT = R.swipeHit;
        s.clearTint().play('racoon-atk');
        this.racoonSwipe(e);
      }
      return;
    }
    if (e.phase === 'swipeHit') {
      if (e.phaseT <= 0) { e.phase = 'recover'; e.phaseT = 380; s.play('racoon-idle'); }
      return;
    }
    if (e.phase === 'recover') {
      if (e.phaseT <= 0) e.phase = 'approach';
      return;
    }

    if (this.dead || this.won) return;
    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    if (dist > CFG.chaseRange) return;
    const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
    if (dist > 96) {
      const sp = e.speed * (dt / 1000);
      this.moveActor(s, dirv.x * sp, dirv.y * sp, e.half);
      if (!s.anims.isPlaying) s.play('racoon-idle');
    }
    s.setFlipX(dirv.x < 0);

    if (dist < 320) {
      e.moveCount = (e.moveCount || 0) + 1;
      e.lunge.copy(dirv);
      if (dist > R.swipeReach + 8) {
        e.phase = 'pounceWindup';
        e.phaseT = R.pounceWindup * (e.phase2 ? 0.8 : 1);
      } else if (e.moveCount % 2 === 0) {
        e.phase = 'pounceWindup';
        e.phaseT = R.pounceWindup * (e.phase2 ? 0.8 : 1);
      } else {
        e.phase = 'swipeWindup';
        e.phaseT = R.swipeWindup * (e.phase2 ? 0.8 : 1);
      }
      this.sfx.hurt.play({ rate: 0.6, volume: 0.3 });
    }
  }

  racoonImpact(e) {
    const R = CFG.racoonBoss;
    if (e.ring) { e.ring.destroy(); e.ring = null; }
    this.shake(180, 0.014);
    this.sfx.boom.play({ volume: 0.85 });
    playAct(this, 'slam', e.spr.x, e.spr.y);
    if (this.dead || this.won) return;
    const d = Phaser.Math.Distance.Between(e.spr.x, e.spr.y, this.player.x, this.player.y);
    if (d < R.pounceRadius) {
      this.hurtPlayer(e.spr.x, e.spr.y, R.pounceDmg);
      this.player.kb = new Phaser.Math.Vector2(this.player.x - e.spr.x, this.player.y - e.spr.y)
        .normalize().scale(160);
    }
  }

  racoonSwipe(e) {
    const R = CFG.racoonBoss;
    const s = e.spr, p = this.player;
    this.sfx.sword.play({ rate: 0.9, volume: 0.6 });
    this.shake(70, 0.006);
    const d = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    if (d < R.swipeReach) this.hurtPlayer(s.x, s.y, R.swipeDmg);
    const fx = this.add.circle(s.x, s.y, R.swipeReach, 0xffb066, 0.25).setDepth(2.2);
    this.tweens.add({ targets: fx, alpha: 0, scale: 1.35, duration: 220, onComplete: () => fx.destroy() });
  }

  /* 天狗：飞行悬浮，扇射/俯冲轮换；半血后扇面更宽、间隔更短 */
  updateTengu(e, dt) {
    const s = e.spr, p = this.player, T = CFG.tenguBoss;
    if (this.dead || this.won) return;
    e.phaseT -= dt;
    e.cdT -= dt;
    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    const sc = e.baseScale || 1.45;

    if (!e.phase2 && e.phase !== 'roar' && e.hp <= e.maxHp * T.at) {
      e.phase = 'roar'; e.phaseT = T.roarMs;
      s.setTint(0xff8a7a);
      this.sfx.alarm.play({ volume: 0.8 });
      this.floatText(s.x, s.y - 40, '风起', '#ff8a7a');
      if (this.bossBar) this.bossBar.setFillStyle(0xffb03a, 1);
      return;
    }
    if (e.phase === 'roar') {
      s.setScale(sc + 0.12 * Math.sin(this.time.now / 40));
      if (e.phaseT <= 0) {
        e.phase2 = true; e.phase = 'hover'; e.phaseT = 500; e.cdT = 220;
        e.speed *= T.speedMul; s.clearTint().setScale(sc);
      }
      return;
    }
    if (e.phase === 'fanWindup') {
      s.setScale(sc + 0.06 * Math.sin(this.time.now / 45)).setTint(0x9fd8ff);
      s.y += Math.sin(this.time.now / 80) * 0.4;
      if (e.phaseT <= 0) {
        s.clearTint().setScale(sc);
        this.tenguFan(e);
        e.phase = 'recover'; e.phaseT = 420; e.cdT = T.fanCd;
      }
      return;
    }
    if (e.phase === 'diveWindup') {
      s.setScale(sc + 0.08 * Math.sin(this.time.now / 40)).setTint(0xffd479);
      s.y += Math.sin(this.time.now / 70) * 0.5;
      if (e.phaseT <= 0) {
        s.clearTint().setScale(sc).play(e.prefix + '-atk');
        e.phase = 'dive'; e.phaseT = T.diveTime;
        e.diveFrom = { x: s.x, y: s.y };
        e.diveAt = { x: p.x, y: p.y };
        this.sfx.hurt.play({ rate: 0.6, volume: 0.4 });
      }
      return;
    }
    if (e.phase === 'dive') {
      const pr = 1 - Math.max(0, e.phaseT) / T.diveTime;
      s.x = e.diveFrom.x + (e.diveAt.x - e.diveFrom.x) * pr;
      s.y = e.diveFrom.y + (e.diveAt.y - e.diveFrom.y) * pr;
      if (e.phaseT <= 0) {
        s.play(e.prefix + '-walk');
        this.shake(90, 0.01);
        playAct(this, 'slam', s.x, s.y);
        e.phase = 'recover'; e.phaseT = 460; e.cdT = 700;
      }
      return;
    }
    if (e.phase === 'recover') {
      if (e.phaseT <= 0) { e.phase = 'hover'; e.phaseT = 500; s.play(e.prefix + '-idle'); }
      return;
    }

    // hover：保持中距，太近退、太远追，两侧小幅绕行
    if (dist > T.keepMax) {
      const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
      this.moveActor(s, dirv.x * e.speed * (dt / 1000), dirv.y * e.speed * (dt / 1000), e.half);
      s.setFlipX(dirv.x < 0);
    } else if (dist < T.keepMin) {
      const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
      this.moveActor(s, -dirv.x * e.speed * (dt / 1000), -dirv.y * e.speed * (dt / 1000), e.half);
      s.setFlipX(dirv.x < 0);
    }
    s.y += Math.sin(this.time.now / 100) * 0.35;
    if (!s.anims.isPlaying || s.anims.currentAnim.key !== e.prefix + '-walk') s.play(e.prefix + '-walk');
    if (e.phaseT <= 0 && e.cdT <= 0) {
      if (dist < 150 || Math.random() < 0.55) {
        e.phase = 'fanWindup'; e.phaseT = T.fanWindup * (e.phase2 ? 0.8 : 1);
      } else {
        e.phase = 'diveWindup'; e.phaseT = T.diveWindup * (e.phase2 ? 0.82 : 1);
      }
      this.sfx.hurt.play({ rate: 0.7, volume: 0.3 });
    }
  }

  tenguFan(e) {
    const T = CFG.tenguBoss, s = e.spr, p = this.player;
    const base = Math.atan2(p.y - s.y, p.x - s.x);
    const n = e.phase2 ? T.fanCount2 : T.fanCount;
    const tint = e.prefix === 'rtengu' ? 0xffb08a : 0x9fd8ff;
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * T.fanSpread;
      const spr = this.add.sprite(s.x, s.y, 'ball', 0)
        .setScale(1.5).setTint(tint).setDepth(4).play('ball-fly');
      this.shots.push({
        spr, vx: Math.cos(a) * T.fanSpeed, vy: Math.sin(a) * T.fanSpeed,
        life: 2600, dmg: T.fanDmg,
      });
    }
    this.sfx.magic.play({ rate: 1.2, volume: 0.35 });
  }

  /* 魂灵：飘移保持中距 → 环形弹幕 → 淡出瞬移；半血弹数更多 */
  updateSpirit(e, dt) {
    const s = e.spr, p = this.player, T = CFG.spiritBoss;
    if (this.dead || this.won) return;
    e.phaseT -= dt;
    e.castT -= dt;
    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    const sc = e.baseScale || 2.2;

    if (!e.phase2 && e.phase !== 'roar' && e.hp <= e.maxHp * T.at) {
      e.phase = 'roar'; e.phaseT = 640;
      s.setTint(0xff9ad8);
      this.sfx.alarm.play({ volume: 0.8 });
      this.floatText(s.x, s.y - 36, '怨念', '#ff9ad8');
      if (this.bossBar) this.bossBar.setFillStyle(0xffb03a, 1);
      return;
    }
    if (e.phase === 'roar') {
      s.setScale(sc + 0.1 * Math.sin(this.time.now / 45));
      if (e.phaseT <= 0) {
        e.phase2 = true; e.phase = 'hover'; e.castT = 700; s.clearTint().setScale(sc); s.setAlpha(0.9);
      }
      return;
    }
    if (e.phase === 'castWindup') {
      s.setScale(sc + 0.07 * Math.sin(this.time.now / 38)).setTint(0xd8a0ff);
      s.setAlpha(0.72 + 0.15 * Math.sin(this.time.now / 60));
      if (e.phaseT <= 0) {
        s.clearTint().setScale(sc).setAlpha(0.9);
        this.spiritBurst(e);
        e.phase = 'cast'; e.phaseT = 220;
      }
      return;
    }
    if (e.phase === 'cast') {
      if (e.phaseT <= 0) {
        e.phase = 'blinkOut'; e.phaseT = T.blinkMs;
        e.invuln = true;
        s.setAlpha(0.18);
      }
      return;
    }
    if (e.phase === 'blinkOut') {
      if (e.phaseT <= 0) {
        let nx = s.x, ny = s.y;
        for (let tr = 0; tr < 12; tr++) {
          const a = Phaser.Math.FloatBetween(0, Math.PI * 2);
          const rr = Phaser.Math.Between(150, 220);
          nx = Phaser.Math.Clamp(p.x + Math.cos(a) * rr, TILE * 3, RW - TILE * 3);
          ny = Phaser.Math.Clamp(p.y + Math.sin(a) * rr, TILE * 3, RH - TILE * 3);
          if (!this.isWall(nx, ny, e.half)) break;
        }
        s.setPosition(nx, ny);
        e.invuln = false;
        e.phase = 'hover'; e.phaseT = 300;
        e.castT = T.castCd * (e.phase2 ? 0.8 : 1);
        s.setAlpha(0.9);
      }
      return;
    }

    if (dist > T.keepMax) {
      const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
      this.moveActor(s, dirv.x * e.speed * (dt / 1000), dirv.y * e.speed * (dt / 1000), e.half);
      s.setFlipX(dirv.x < 0);
    }
    s.y += Math.sin(this.time.now / 110) * 0.45;
    if (!s.anims.isPlaying) s.play('spirit-idle');
    if (e.castT <= 0 && e.phaseT <= 0) {
      e.phase = 'castWindup';
      e.phaseT = T.castWindup * (e.phase2 ? 0.82 : 1);
      this.sfx.magic.play({ rate: 0.8, volume: 0.3 });
    }
  }

  spiritBurst(e) {
    const T = CFG.spiritBoss, s = e.spr;
    const n = e.phase2 ? T.burst2 : T.burst;
    const base = Phaser.Math.FloatBetween(0, Math.PI * 2);
    for (let i = 0; i < n; i++) {
      const a = base + (Math.PI * 2 / n) * i;
      const spr = this.add.sprite(s.x, s.y, 'ball', 0)
        .setScale(1.6).setTint(0xd8a0ff).setDepth(4).play('ball-fly');
      this.shots.push({
        spr, vx: Math.cos(a) * T.orbSpeed, vy: Math.sin(a) * T.orbSpeed,
        life: 3000, dmg: T.orbDmg,
      });
    }
    this.sfx.magic.play({ rate: 0.7, volume: 0.4 });
    this.shake(60, 0.006);
  }

  /* 影织者：三幕终战
   * 第一幕追击（蓄力影袭）→ 第二幕影潮（瞬移 + 影仆 + 环形弹）→ 第三幕星火（全屏火雨 + 密集弹幕）。
   * 血量门槛由 damageFoe 钉住，不会一刀跨幕；转场期间无敌并清弹。 */
  updateWeaver(e, dt) {
    const s = e.spr, p = this.player, T = CFG.weaverBoss;
    if (this.dead || this.won) return;
    e.phaseT -= dt;
    const sc = e.baseScale || 2.2;
    const ratio = e.hp / e.maxHp;

    if (e.fp === 1 && e.phase !== 'shift' && ratio <= T.at1) { this.weaverShift(e, 2); return; }
    if (e.fp === 2 && e.phase !== 'shift' && ratio <= T.at2) { this.weaverShift(e, 3); return; }

    if (e.phase === 'shift') {
      s.setScale(sc * (1 + 0.12 * Math.sin(this.time.now / 42)));
      if (e.phaseT <= 0) {
        e.fp = e.nextFp;
        e.invuln = false;
        e.phase = e.fp === 2 ? 'hover' : 'storm';
        e.phaseT = 220;
        s.setScale(sc).setAlpha(0.94).setTint(e.fp === 2 ? 0xffb8e0 : 0xff8a9a);
        if (e.fp === 2) {
          e.summonT = 500; e.castT = 700; e.blinkT = T.blinkCd;
        } else {
          e.speed = T.speed3; e.castT = 650;
          this.rainOn = true; this.rainCount = T.rainCount;
          this.rainTint = 0xff6a9a; this.rainEdge = 0xffd8ea; this.rainBoom = 0xff4a7a;
          this.fireRainT = 500;
        }
        this.updateWeaverPips(e);
        this.floatText(s.x, s.y - 44, e.fp === 2 ? '第二幕 · 影潮' : '第三幕 · 星火', e.fp === 2 ? '#ffb8e0' : '#ff8a9a');
        if (this.bossBar) this.bossBar.setFillStyle(e.fp === 2 ? 0xffb8e0 : 0xff6a9a, 1);
      }
      return;
    }

    this.updateWeaverPips(e);
    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    if (e.fp === 1) return this.weaverPhase1(e, dt, dist);
    if (e.fp === 2) return this.weaverPhase2(e, dt, dist);
    this.weaverPhase3(e, dt, dist);
  }

  weaverPhase1(e, dt, dist) {
    const s = e.spr, p = this.player, T = CFG.weaverBoss, sc = e.baseScale || 2.2;
    const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
    if (e.phase === 'stalk') {
      e.dashT -= dt;
      if (dist > 90) this.moveActor(s, dirv.x * e.speed * dt / 1000, dirv.y * e.speed * dt / 1000, e.half);
      else if (dist < 48) this.moveActor(s, -dirv.x * e.speed * 0.55 * dt / 1000, -dirv.y * e.speed * 0.55 * dt / 1000, e.half);
      s.setFlipX(dirv.x < 0);
      s.y += Math.sin(this.time.now / 110) * 0.4;
      s.setTint(0xd8c0ff);
      if (!s.anims.isPlaying) s.play('spirit-idle');
      if (e.dashT <= 0) {
        e.dashDir.copy(dirv);
        e.phase = 'dashWindup'; e.phaseT = T.dashWindup;
        s.setTint(0xffffff);
        this.sfx.alarm.play({ rate: 0.8, volume: 0.5 });
        this.floatText(s.x, s.y - 38, '影袭', '#d8c0ff');
      }
      return;
    }
    if (e.phase === 'dashWindup') {
      s.setScale(sc + 0.09 * Math.sin(this.time.now / 38));
      if (e.phaseT <= 0) {
        s.setScale(sc).setTint(0xd8c0ff);
        e.phase = 'lunge'; e.phaseT = T.dashTime;
      }
      return;
    }
    if (e.phase === 'lunge') {
      this.moveActor(s, e.dashDir.x * T.dashSpeed * dt / 1000, e.dashDir.y * T.dashSpeed * dt / 1000, e.half);
      this.weaverGhost(e);
      if (e.phaseT <= 0) {
        e.phase = 'recover'; e.phaseT = 240; e.dashT = T.dashCd;
      }
      return;
    }
    if (e.phase === 'recover' && e.phaseT <= 0) {
      e.phase = 'stalk';
      s.setScale(sc).setTint(0xd8c0ff);
    }
  }

  weaverPhase2(e, dt, dist) {
    const s = e.spr, p = this.player, T = CFG.weaverBoss, sc = e.baseScale || 2.2;
    if (e.phase === 'hover') {
      e.summonT -= dt; e.blinkT -= dt; e.castT -= dt;
      const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
      if (dist > T.keepMax) this.moveActor(s, dirv.x * e.speed * dt / 1000, dirv.y * e.speed * dt / 1000, e.half);
      else if (dist < T.keepMin) this.moveActor(s, -dirv.x * e.speed * 0.7 * dt / 1000, -dirv.y * e.speed * 0.7 * dt / 1000, e.half);
      s.setFlipX(dirv.x < 0);
      s.y += Math.sin(this.time.now / 105) * 0.5;
      s.setTint(0xffb8e0);
      if (!s.anims.isPlaying) s.play('spirit-idle');
      if (e.castT <= 0) {
        e.phase = 'castWindup'; e.phaseT = T.castWindup;
        s.setTint(0xffffff);
        this.sfx.magic.play({ rate: 0.7, volume: 0.35 });
        return;
      }
      if (e.blinkT <= 0) {
        e.phase = 'blinkOut'; e.phaseT = T.blinkMs;
        e.invuln = true; s.setAlpha(0.15);
        return;
      }
      if (e.summonT <= 0) {
        this.weaverSummon(e);
        e.summonT = T.summonCd;
      }
      return;
    }
    if (e.phase === 'blinkOut') {
      if (e.phaseT <= 0) {
        this.weaverTeleport(e);
        e.invuln = false;
        s.setAlpha(0.94).setTint(0xffb8e0);
        e.phase = 'hover'; e.phaseT = 220; e.blinkT = T.blinkCd;
      }
      return;
    }
    if (e.phase === 'castWindup') {
      s.setScale(sc + 0.08 * Math.sin(this.time.now / 36));
      if (e.phaseT <= 0) {
        s.setScale(sc).setTint(0xffb8e0);
        this.weaverBurst(e, T.burst, T.orbSpeed, T.orbDmg, 0xff9ad8);
        e.phase = 'cast'; e.phaseT = 240;
      }
      return;
    }
    if (e.phase === 'cast' && e.phaseT <= 0) {
      e.phase = 'hover'; e.castT = T.castCd;
    }
  }

  weaverPhase3(e, dt, dist) {
    const s = e.spr, p = this.player, T = CFG.weaverBoss, sc = e.baseScale || 2.2;
    if (!this.rainOn) {
      this.rainOn = true; this.rainCount = T.rainCount;
      this.rainTint = 0xff6a9a; this.rainEdge = 0xffd8ea; this.rainBoom = 0xff4a7a;
    }
    if (e.phase === 'storm') {
      e.castT -= dt;
      const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
      if (dist > 190) this.moveActor(s, dirv.x * e.speed * dt / 1000, dirv.y * e.speed * dt / 1000, e.half);
      else if (dist < 100) this.moveActor(s, -dirv.x * e.speed * dt / 1000, -dirv.y * e.speed * dt / 1000, e.half);
      s.setFlipX(dirv.x < 0);
      s.y += Math.sin(this.time.now / 80) * 0.55;
      s.setTint(0xff8a9a);
      if (!s.anims.isPlaying) s.play('spirit-idle');
      if (e.castT <= 0) {
        e.phase = 'castWindup'; e.phaseT = T.castWindup;
        s.setTint(0xffffff);
        this.sfx.alarm.play({ rate: 0.7, volume: 0.45 });
      }
      return;
    }
    if (e.phase === 'castWindup') {
      s.setScale(sc + 0.1 * Math.sin(this.time.now / 32));
      if (e.phaseT <= 0) {
        s.setScale(sc).setTint(0xff8a9a);
        this.weaverBurst(e, T.burst3, 128, T.orbDmg, 0xff6a9a);
        e.phase = 'storm'; e.phaseT = 220; e.castT = T.rainCd;
      }
    }
  }

  weaverShift(e, n) {
    const s = e.spr, T = CFG.weaverBoss, sc = e.baseScale || 2.2;
    e.nextFp = n;
    e.phase = 'shift'; e.phaseT = 900; e.invuln = true;
    e.hp = Math.max(e.hp, Math.floor(e.maxHp * (n === 2 ? T.at1 : T.at2)));
    s.setTint(0xffffff).setScale(sc * 1.08);
    this.sfx.alarm.play({ volume: 0.9 });
    this.shake(260, 0.014);
    this.cameras.main.flash(160, 255, 220, 255);
    this.floatText(s.x, s.y - 46, n === 2 ? '第二幕 · 影潮' : '第三幕 · 星火', n === 2 ? '#ffb8e0' : '#ff8a9a');
    if (this.bossBar) this.bossBar.setFillStyle(n === 2 ? 0xffb8e0 : 0xff6a9a, 1);
    const ring = this.add.circle(s.x, s.y, 20, 0xd8a0ff, 0.3).setDepth(1.5).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: ring, scale: 4.5, alpha: 0, duration: 520, onComplete: () => ring.destroy() });
  }

  weaverBurst(e, n, speed, dmg, tint) {
    const s = e.spr;
    const base = Phaser.Math.FloatBetween(0, Math.PI * 2);
    for (let i = 0; i < n; i++) {
      const a = base + (Math.PI * 2 / n) * i;
      const spr = this.add.sprite(s.x, s.y, 'ball', 0)
        .setScale(1.7).setTint(tint).setDepth(4).play('ball-fly');
      this.shots.push({ spr, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: 3200, dmg });
    }
    this.sfx.magic.play({ rate: 0.75, volume: 0.45 });
    this.shake(80, 0.007);
  }

  weaverSummon(e) {
    const s = e.spr, T = CFG.weaverBoss;
    let made = 0;
    for (let i = 0; i < T.summonCount; i++) {
      let at = { x: s.x + (i === 0 ? -44 : 44), y: s.y + 10 };
      for (let tr = 0; tr < 8; tr++) {
        if (!this.isWall(at.x, at.y, 12)) break;
        at = { x: Phaser.Math.Between(TILE * 3, RW - TILE * 3), y: Phaser.Math.Between(TILE * 3, RH - TILE * 3) };
      }
      const mini = this.spawnFoe('spirit', 0, at);
      if (!mini) continue;
      mini.spr.setTint(0xb89aff);
      mini.hp = mini.maxHp = Math.max(2, Math.round(mini.maxHp * 0.45));
      mini.speed = 44;
      mini.dmg = 2;
      made++;
    }
    if (made) {
      this.sfx.magic.play({ rate: 0.65, volume: 0.35 });
      this.floatText(s.x, s.y - 34, '影仆 ×' + made, '#b89aff');
    }
  }

  weaverTeleport(e) {
    const s = e.spr, p = this.player, T = CFG.weaverBoss;
    let nx = s.x, ny = s.y;
    for (let tr = 0; tr < 14; tr++) {
      const a = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const rr = Phaser.Math.Between(150, 220);
      nx = Phaser.Math.Clamp(p.x + Math.cos(a) * rr, TILE * 3, RW - TILE * 3);
      ny = Phaser.Math.Clamp(p.y + Math.sin(a) * rr, TILE * 3, RH - TILE * 3);
      if (!this.isWall(nx, ny, e.half)) break;
    }
    this.weaverGhost(e);
    s.setPosition(nx, ny);
    this.floatText(nx, ny - 30, '影移', '#b89aff');
  }

  weaverGhost(e) {
    if (e.ghostT && this.time.now < e.ghostT) return;
    e.ghostT = this.time.now + 80;
    const s = e.spr, sc = e.baseScale || 2.2;
    const g = this.add.image(s.x, s.y, 'spiritIdle', 0)
      .setScale(sc).setTint(0x9a7aff).setAlpha(0.28).setDepth(1.8);
    this.tweens.add({ targets: g, alpha: 0, scale: sc * 0.85, duration: 240, onComplete: () => g.destroy() });
  }

  updateWeaverPips(e) {
    if (!this.weaverPips) return;
    const col = e.fp === 1 ? 0xd8c0ff : e.fp === 2 ? 0xffb8e0 : 0xff6a9a;
    this.weaverPips.forEach((pip, i) => pip.setFillStyle(i < e.fp ? col : 0x5a5460, 0.9));
  }

  /* 炎狱巨灵：飞行火灵，扇射与近身火环轮换；半血后火环更密 */
  updateFlamBoss(e, dt) {
    const s = e.spr, p = this.player, T = CFG.flamBoss;
    if (this.dead || this.won) return;
    e.phaseT -= dt;
    e.castT -= dt;
    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    const sc = e.baseScale || 2.0;

    if (!e.phase2 && e.phase !== 'roar' && e.hp <= e.maxHp * T.at) {
      e.phase = 'roar'; e.phaseT = 640;
      s.setTint(0xff6a30);
      this.sfx.alarm.play({ volume: 0.85 });
      this.floatText(s.x, s.y - 38, '火起', '#ff8a4a');
      if (this.bossBar) this.bossBar.setFillStyle(0xffb03a, 1);
      return;
    }
    if (e.phase === 'roar') {
      s.setScale(sc + 0.14 * Math.sin(this.time.now / 40));
      if (e.phaseT <= 0) {
        e.phase2 = true; e.phase = 'hover'; e.phaseT = 500; e.castT = 500;
        e.speed *= T.speedMul; s.clearTint().setScale(sc);
      }
      return;
    }
    if (e.phase === 'castWindup') {
      s.setScale(sc + 0.08 * Math.sin(this.time.now / 42)).setTint(0xffd08a);
      if (e.phaseT <= 0) {
        s.clearTint().setScale(sc);
        if (dist < T.ringRadius + 30) this.flamNova(e);
        else this.flamFan(e);
        e.phase = 'recover'; e.phaseT = 380;
        e.castT = T.castCd * (e.phase2 ? 0.8 : 1);
      }
      return;
    }
    if (e.phase === 'recover') {
      if (e.phaseT <= 0) e.phase = 'hover';
      return;
    }

    // hover：保持中距，太近退、太远追，轻微上下浮动
    if (dist > T.keepMax) {
      const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
      this.moveActor(s, dirv.x * e.speed * (dt / 1000), dirv.y * e.speed * (dt / 1000), e.half);
      s.setFlipX(dirv.x < 0);
    } else if (dist < T.keepMin) {
      const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
      this.moveActor(s, -dirv.x * e.speed * (dt / 1000), -dirv.y * e.speed * (dt / 1000), e.half);
      s.setFlipX(dirv.x < 0);
    }
    s.y += Math.sin(this.time.now / 100) * 0.4;
    if (!s.anims.isPlaying) s.play('flam-idle');
    if (e.castT <= 0 && e.phaseT <= 0) {
      e.phase = 'castWindup';
      e.phaseT = T.castWindup * (e.phase2 ? 0.8 : 1);
      this.sfx.magic.play({ rate: 0.6, volume: 0.3 });
    }
  }

  flamFan(e) {
    const T = CFG.flamBoss, s = e.spr, p = this.player;
    const base = Math.atan2(p.y - s.y, p.x - s.x);
    const n = e.phase2 ? T.burst2 : T.burst;
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * 0.30;
      const spr = this.add.sprite(s.x, s.y, 'ball', 0)
        .setScale(1.65).setTint(0xff7a3a).setDepth(4).play('ball-fly');
      this.shots.push({
        spr, vx: Math.cos(a) * T.orbSpeed, vy: Math.sin(a) * T.orbSpeed,
        life: 2800, dmg: T.orbDmg,
      });
    }
    this.sfx.magic.play({ rate: 0.8, volume: 0.35 });
  }

  flamNova(e) {
    const T = CFG.flamBoss, s = e.spr, p = this.player;
    const n = e.phase2 ? T.burst2 + 2 : T.burst + 2;
    const base = Phaser.Math.FloatBetween(0, Math.PI * 2);
    for (let i = 0; i < n; i++) {
      const a = base + (Math.PI * 2 / n) * i;
      const spr = this.add.sprite(s.x, s.y, 'ball', 0)
        .setScale(1.75).setTint(0xff6a30).setDepth(4).play('ball-fly');
      this.shots.push({
        spr, vx: Math.cos(a) * T.orbSpeed, vy: Math.sin(a) * T.orbSpeed,
        life: 2600, dmg: T.orbDmg,
      });
    }
    this.shake(150, 0.014);
    this.sfx.boom.play({ volume: 0.8 });
    if (this.dead || this.won) return;
    const d = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    if (d < T.ringRadius) this.hurtPlayer(s.x, s.y, T.ringDmg);
  }

  /* 恶魔独眼：冲撞 → 震地 → 召唤鱼人；半血后蓄力更短 */
  updateDemon(e, dt) {
    const s = e.spr, p = this.player, T = CFG.demonBoss;
    const Q = e.prefix || 'demon';
    if (this.dead || this.won) return;
    e.phaseT -= dt;
    e.summonT -= dt;
    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    const sc = e.baseScale || 2.2;

    if (!e.phase2 && e.phase !== 'roar' && e.hp <= e.maxHp * T.at) {
      e.phase = 'roar'; e.phaseT = 640;
      s.setTint(0xff8a6a);
      this.sfx.alarm.play({ volume: 0.85 });
      this.floatText(s.x, s.y - 40, '狂怒', '#ff8a6a');
      if (this.bossBar) this.bossBar.setFillStyle(0xffb03a, 1);
      return;
    }
    if (e.phase === 'roar') {
      s.setScale(sc + 0.14 * Math.sin(this.time.now / 40));
      if (e.phaseT <= 0) {
        e.phase2 = true; e.phase = 'approach'; e.speed *= T.speedMul; e.summonT = T.summonCd;
        s.clearTint().setScale(sc);
      }
      return;
    }
    if (e.phase === 'chargeWindup') {
      s.setTint(0xffe08a);
      s.setScale(sc + 0.06 * Math.sin(this.time.now / 42));
      if (e.phaseT <= 0) {
        s.clearTint().setScale(sc);
        e.phase = 'charge'; e.phaseT = T.chargeTime;
        this.shake(100, 0.01);
      }
      return;
    }
    if (e.phase === 'charge') {
      const blockX = s.x, blockY = s.y;
      this.moveActor(s, e.lunge.x * T.chargeSpeed * (dt / 1000), e.lunge.y * T.chargeSpeed * (dt / 1000), e.half);
      const stopped = Math.abs(s.x - blockX) < 1 && Math.abs(s.y - blockY) < 1;
      if (e.phaseT <= 0 || stopped) { e.phase = 'recover'; e.phaseT = 420; }
      return;
    }
    if (e.phase === 'slamWindup') {
      s.setTint(0xffb06a);
      s.setScale(sc + 0.1 * Math.sin(this.time.now / 38));
      if (!e.ring) {
        e.ring = this.add.circle(p.x, p.y, T.slamRadius, 0xff5533, 0.2).setDepth(1);
        e.ring.setStrokeStyle(2, 0xff8866, 0.9);
      }
      if (e.phaseT <= 0) {
        s.clearTint().setScale(sc);
        this.demonSlam(e);
        e.phase = 'recover'; e.phaseT = 480;
      }
      return;
    }
    if (e.phase === 'summon') {
      if (e.phaseT <= 0) {
        for (let i = 0; i < T.summonCount; i++) {
          const at = { x: s.x + (i ? 44 : -44), y: s.y + 18 };
          if (this.isWall(at.x, at.y, 10)) { at.x = s.x; at.y = s.y + (i ? -38 : 38); }
          this.spawnFoe(e.minion || 'fish', 0, at);
        }
        playAct(this, 'roar', s.x, s.y - 4);
        this.sfx.alarm.play({ rate: 1.1, volume: 0.4 });
        e.phase = 'recover'; e.phaseT = 460;
      }
      return;
    }
    if (e.phase === 'recover') {
      if (e.phaseT <= 0) e.phase = 'approach';
      return;
    }

    if (dist > 70) {
      const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
      this.moveActor(s, dirv.x * e.speed * (dt / 1000), dirv.y * e.speed * (dt / 1000), e.half);
      s.setFlipX(dirv.x < 0);
      if (!s.anims.isPlaying || s.anims.currentAnim.key !== Q + '-walk') s.play(Q + '-walk');
    } else if (s.anims.currentAnim && s.anims.currentAnim.key === Q + '-walk') {
      s.play(Q + '-idle');
    }

    if (e.summonT <= 0 && this.enemiesAlive() < 5 && dist < 300) {
      e.summonT = T.summonCd;
      e.phase = 'summon'; e.phaseT = 360;
      this.floatText(s.x, s.y - 36, '召唤', '#ffd479');
      return;
    }
    if (dist < 260) {
      const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
      e.moveCount = (e.moveCount || 0) + 1;
      if (e.moveCount % 3 === 0) {
        e.phase = 'slamWindup';
        e.phaseT = T.slamWindup * (e.phase2 ? T.windupMul : 1);
      } else {
        e.phase = 'chargeWindup';
        e.phaseT = T.chargeWindup * (e.phase2 ? T.windupMul : 1);
        e.lunge.copy(dirv);
      }
      this.sfx.hurt.play({ rate: 0.55, volume: 0.35 });
    }
  }

  demonSlam(e) {
    const T = CFG.demonBoss;
    if (e.ring) { e.ring.destroy(); e.ring = null; }
    this.shake(220, 0.018);
    this.sfx.boom.play({ volume: 0.9 });
    playAct(this, 'slam', e.spr.x, e.spr.y);
    const ring = this.add.circle(e.spr.x, e.spr.y, T.slamRadius * 0.5, 0xffb06a, 0.25).setDepth(2.2);
    this.tweens.add({ targets: ring, radius: T.slamRadius, alpha: 0, duration: 260, onComplete: () => ring.destroy() });
    if (this.dead || this.won) return;
    const d = Phaser.Math.Distance.Between(e.spr.x, e.spr.y, this.player.x, this.player.y);
    if (d < T.slamRadius) {
      this.hurtPlayer(e.spr.x, e.spr.y, T.slamDmg);
      this.player.kb = new Phaser.Math.Vector2(this.player.x - e.spr.x, this.player.y - e.spr.y)
        .normalize().scale(150);
    }
  }

  updateSamurai(e, dt) {
    const s = e.spr, p = this.player;
    const B = CFG.bossB;
    const Q = e.prefix || 'sam';
    e.phaseT -= dt;
    e.sumT = (e.sumT || 0) - dt;
    const bscale = e.baseScale || 1.5;

    if (!e.phase2 && e.phase !== 'roar' && e.hp <= e.maxHp * B.at) {
      e.phase = 'roar';
      e.phaseT = 600;
      playAct(this, 'roar', s.x, s.y);
      this.sfx.alarm.play({ volume: 0.8 });
      this.floatText(s.x, s.y - 30, '刀势转急', '#ff8a7a');
      s.setTint(0xffb8a8);
      if (this.bossBar) this.bossBar.setFillStyle(0xffb03a, 1);
      return;
    }
    if (e.phase === 'roar') {
      this.samuraiArt(e, 'Roar', p.x - s.x, p.y - s.y);
      s.setScale(bscale + 0.16 * Math.sin(this.time.now / 40));
      if (e.phaseT <= 0) {
        e.phase2 = true;
        e.phase = 'approach';
        e.speed *= 1.3;
        s.setScale(bscale).setTint(0xffc8b8);
      }
      return;
    }

    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y);
    if (dirv.lengthSq() < 0.001) dirv.set(0, 1);
    dirv.normalize();

    if (e.phase === 'slashWindup') {
      this.samuraiArt(e, 'Idle', p.x - s.x, p.y - s.y);
      s.setTint(0xffe08a);
      s.setScale(bscale + 0.06 * Math.sin(this.time.now / 45));
      if (e.phaseT <= 0) {
        e.phase = 'slashHit';
        e.phaseT = 220;
        s.clearTint().setScale(bscale);
        this.samuraiSlash(e);
      }
      return;
    }
    if (e.phase === 'slashHit') {
      this.samuraiArt(e, 'Slash', e.slashDir.x, e.slashDir.y);
      if (e.phaseT <= 0) { e.phase = 'recover'; e.phaseT = 360; }
      return;
    }
    if (e.phase === 'chargeWindup') {
      this.samuraiArt(e, 'Charge', p.x - s.x, p.y - s.y);
      s.setTint(0x9fd8ff);
      if (e.phaseT <= 0) {
        e.phase = 'charge';
        e.phaseT = B.chargeTime;
        s.clearTint();
        this.shake(90, 0.008);
      }
      return;
    }
    if (e.phase === 'charge') {
      this.samuraiArt(e, 'Charge', e.lunge.x, e.lunge.y);
      const sp = B.chargeSpeed * (dt / 1000);
      this.moveActor(s, e.lunge.x * sp, e.lunge.y * sp, e.half);
      if (e.phaseT <= 0) { e.phase = 'recover'; e.phaseT = 420; }
      return;
    }
    if (e.phase === 'summon') {
      this.samuraiArt(e, 'Roar', p.x - s.x, p.y - s.y);
      if (e.phaseT <= 0) {
        // 召唤上限按“小怪数量”算，不把 Boss 自己算进去；否则已有 2 只时还会再召 2 只。
        const cap = B.summonCap || B.summonCount;
        const n = Math.min(B.summonCount, Math.max(0, cap - this.foeAlive()));
        if (n <= 0) { e.phase = 'recover'; e.phaseT = 320; return; }
        for (let i = 0; i < n; i++) {
          let at = { x: s.x + (i ? 40 : -40), y: s.y + 20 };
          if (this.isWall(at.x, at.y, 14)) at = this.findFreeSpot(0, 2);
          this.spawnFoe('beast', 0, at);
        }
        playAct(this, 'roar', s.x, s.y - 6);
        this.sfx.alarm.play({ rate: 1.2, volume: 0.4 });
        e.phase = 'recover';
        e.phaseT = 420;
      }
      return;
    }
    if (e.phase === 'recover') {
      this.samuraiArt(e, 'Idle', p.x - s.x, p.y - s.y);
      if (e.phaseT <= 0) e.phase = 'approach';
      return;
    }

    if (this.dead || this.won) return;

    // 靠近玩家
    if (dist > 90) {
      const sp = e.speed * (dt / 1000);
      this.moveActor(s, dirv.x * sp, dirv.y * sp, e.half);
      if (e.art3d) this.samuraiArt(e, 'Walk', dirv.x, dirv.y);
      else if (!s.anims.isPlaying || s.anims.currentAnim.key !== Q + '-walk') s.play(Q + '-walk');
    } else {
      if (e.art3d) this.samuraiArt(e, 'Idle', dirv.x, dirv.y);
      else if (s.anims.currentAnim && s.anims.currentAnim.key === Q + '-walk') s.play(Q + '-idle');
    }
    if (!e.art3d) s.setFlipX(dirv.x < 0);

    if (dist < 110) {
      e.slashDir.copy(dirv);
      if (e.sumT <= 0 && this.foeAlive() < (B.summonCap || B.summonCount)) {
        e.sumT = B.summonCd;
        e.phase = 'summon'; e.phaseT = 300;
        return;
      }
      e.moveCount = (e.moveCount || 0) + 1;
      if (e.moveCount % 3 === 0) {
        e.phase = 'chargeWindup';
        e.phaseT = B.chargeWindup * (e.phase2 ? 0.8 : 1);
        e.lunge = dirv.clone();
      } else {
        e.phase = 'slashWindup';
        e.phaseT = B.slashWindup * (e.phase2 ? 0.8 : 1);
      }
      this.sfx.hurt.play({ rate: 0.6, volume: 0.3 });
    }
  }

  /* 横斩判定：武士前方一个矩形，命中一次 */
  samuraiSlash(e) {
    const s = e.spr, p = this.player;
    const B = CFG.bossB;
    const Q = e.prefix || 'sam';
    const d = e.slashDir;
    const cx = s.x + d.x * (B.slashReach / 2);
    const cy = s.y + d.y * (B.slashReach / 2);
    if (e.art3d) {
      this.samuraiArt(e, 'Slash', d.x, d.y);
    } else {
      // 攻击帧本身带身体（96×96），和本体同尺寸同中心叠加，避免出现"两个武士"
      const overlay = this.add.sprite(s.x, s.y, d.x < 0 ? Q + 'AtkL' : Q + 'AtkR', 0)
        .setOrigin(0.5, 0.5).setScale(1.5).setDepth(2.2);
      overlay.play(d.x < 0 ? Q + '-atkL' : Q + '-atkR');
      this.time.delayedCall(320, () => overlay.destroy());
    }
    this.shake(80, 0.007);
    this.sfx.sword.play({ rate: 0.8, volume: 0.6 });
    const hw = Math.abs(d.x) > Math.abs(d.y) ? B.slashWidth / 2 : 22;
    const hh = Math.abs(d.x) > Math.abs(d.y) ? 22 : B.slashWidth / 2;
    if (Math.abs(p.x - cx) < hw + 10 && Math.abs(p.y - cy) < hh + 10) {
      this.hurtPlayer(cx, cy, B.slashDmg);
    }
  }

  /* 砸地落点：只判定一次，预警圈消失，落点范围内的玩家吃伤害并被推开 */
  slamImpact(e) {
    const B2 = CFG.boss2;
    this.sfx.boom.play({ volume: 0.9 });
    playAct(this, 'slam', e.spr.x, e.spr.y);
    if (e.ring) { e.ring.destroy(); e.ring = null; }
    if (this.dead || this.won) return;
    const d = Phaser.Math.Distance.Between(e.spr.x, e.spr.y, this.player.x, this.player.y);
    if (d < B2.slamRadius) {
      this.hurtPlayer(e.spr.x, e.spr.y, B2.slamDmg);
      this.player.kb = new Phaser.Math.Vector2(this.player.x - e.spr.x, this.player.y - e.spr.y)
        .normalize().scale(150);
    }
  }

  /* 小怪：直线追人，卡住超过阈值就顺侧向滑一段再继续 */
  updateBeast(e, dt) {
    const s = e.spr, p = this.player;
    if (this.dead || this.won) return;

    if (e.slideT > 0) {
      e.slideT -= dt;
      const sp = e.speed * (dt / 1000);
      this.moveActor(s, e.slide.x * sp, e.slide.y * sp, e.half);
      return;
    }

    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    if (dist > CFG.chaseRange) return;

    const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
    const sp = e.speed * (dt / 1000);
    const bx = s.x, by = s.y;
    this.moveActor(s, dirv.x * sp, dirv.y * sp, e.half);

    const moved = Phaser.Math.Distance.Between(bx, by, s.x, s.y);
    e.stuckT = moved < sp * 0.4 ? e.stuckT + dt : 0;
    if (e.stuckT > CFG.beastStuckMs) {
      e.stuckT = 0;
      e.slideT = CFG.beastSlideMs;
      const side = Math.random() < 0.5 ? 1 : -1;
      e.slide.set(-dirv.y * side, dirv.x * side);
    }

    const dir = Math.abs(dirv.x) > Math.abs(dirv.y)
      ? (dirv.x > 0 ? 'right' : 'left') : (dirv.y > 0 ? 'down' : 'up');
    if (dir !== e.dir) { e.dir = dir; s.play(e.kind + '-' + dir); }
    else if (!s.anims.isPlaying) s.play(e.kind + '-' + dir);
  }

  /* 小浣熊：追人，近了先缩一下再侧跳扑过来 */
  updateRacoonFoe(e, dt) {
    const s = e.spr, p = this.player;
    const C = CFG.racoon;
    if (this.dead || this.won) return;
    if (e.phase === 'hop') {
      e.phaseT -= dt;
      const sp = C.hopSpeed * (dt / 1000);
      this.moveActor(s, e.hop.x * sp, e.hop.y * sp, e.half);
      if (e.phaseT <= 0) { e.phase = 'walk'; s.setScale(e.baseScale || 2); }
      return;
    }
    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    if (dist > CFG.chaseRange) return;
    const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
    if (dist < C.hopRange && e.cdT <= 0) {
      e.cdT = C.hopCd;
      e.phase = 'hop';
      e.phaseT = 180;
      e.hop.copy(dirv);
      e.baseScale = e.baseScale || s.scaleX;
      s.setScale(e.baseScale * 1.15);
      this.floatText(s.x, s.y - 18, '!', '#ffd479');
      return;
    }
    const sp = e.speed * (dt / 1000);
    this.moveActor(s, dirv.x * sp, dirv.y * sp, e.half);
    const dir = Math.abs(dirv.x) > Math.abs(dirv.y)
      ? (dirv.x > 0 ? 'right' : 'left') : (dirv.y > 0 ? 'down' : 'up');
    if (dir !== e.dir) { e.dir = dir; s.play('racoon-' + dir); }
    else if (!s.anims.isPlaying) s.play('racoon-' + dir);
  }

  /* ---------- 小怪行为：四种脾气 ---------- */
  updateFoe(e, dt) {
    if (e.stunT > 0) {
      e.stunT -= dt;
      if (e.stunT <= 0) {
        e.stunT = 0;
        if (e.affix) e.spr.setTint({ enrage: 0xff9a7a, swift: 0xffe08a, shield: 0x9fd8ff, split: 0x9be27a }[e.affix] || 0xffffff);
        else e.spr.clearTint();
      }
      return;
    }
    e.cdT -= dt;
    if (e.windupMul && e.windupMul < 1) e.cdT -= dt * (1 / e.windupMul - 1);   // 迅捷：出手更勤
    if (e.kind === 'cyclope') return this.updateCyclope(e, dt);
    if (e.kind === 'eye') return this.updateEye(e, dt);
    if (e.kind === 'slime') return this.updateBeast(e, dt);
    if (e.kind === 'spider') return this.updateSpider(e, dt);
    if (e.kind === 'owl') return this.updateOwl(e, dt);
    if (e.kind === 'mush') return this.updateMush(e, dt);
    if (e.kind === 'mole') return this.updateMole(e, dt);
    if (e.kind === 'skull') return this.updateSkull(e, dt);
    if (e.kind === 'racoon') return this.updateRacoonFoe(e, dt);
    if (e.kind === 'snake') return this.updateSnake(e, dt);
    if (e.kind === 'lizard') return this.updateLizard(e, dt);
    if (e.kind === 'mouse') return this.updateMouse(e, dt);
    if (e.kind === 'fish') return this.updateFish(e, dt);
    if (e.kind === 'octopus') return this.updateOctopus(e, dt);
    if (e.kind === 'kappa') return this.updateKappa(e, dt);
    if (e.kind === 'axolot') return this.updateAxolot(e, dt);
    if (e.kind === 'flam') return this.updateFlam(e, dt);
    if (e.kind === 'dragon') return this.updateDragon(e, dt);
    if (e.kind === 'demon') return this.updateDemonFoe(e, dt);
    if (e.kind === 'lantern') return this.updateLantern(e, dt);
    if (e.kind === 'spirit') return this.updateSpiritFoe(e, dt);
    return this.updateBeast(e, dt);          // beast / larva / reptile / mollusc：追击
  }

  /* 蛇：左右摆动着逼近，贴脸咬人 */
  updateSnake(e, dt) {
    const s = e.spr, p = this.player, C = CFG.snake;
    if (this.dead || this.won) return;
    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    if (dist > CFG.chaseRange) return;
    const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
    const side = new Phaser.Math.Vector2(-dirv.y, dirv.x);
    const w = Math.sin(this.time.now / 1000 * C.weaveHz * Math.PI * 2) * C.weave;
    const sp = e.speed * (dt / 1000);
    this.moveActor(s, (dirv.x * e.speed + side.x * w) * (dt / 1000), (dirv.y * e.speed + side.y * w) * (dt / 1000), e.half);
    s.setFlipX(dirv.x < 0);
    if (!s.anims.isPlaying) this.faceAnim(e, dirv);
  }

  /* 蜥蜴：短蓄力后直线冲刺；冲刺结束会僵一下 */
  updateLizard(e, dt) {
    const s = e.spr, p = this.player, C = CFG.lizard;
    if (this.dead || this.won) return;
    e.phaseT -= dt;
    if (e.phase === 'windup') {
      const base = e.baseScale || 2;
      s.setScale(base + 0.1 * Math.sin(this.time.now / 40)).setTint(0xffd479);
      if (e.phaseT <= 0) {
        e.phase = 'dash'; e.phaseT = C.dashTime;
        s.clearTint().setScale(base);
      }
      return;
    }
    if (e.phase === 'dash') {
      this.moveActor(s, e.dash.x * C.dashSpeed * (dt / 1000), e.dash.y * C.dashSpeed * (dt / 1000), e.half);
      if (e.phaseT <= 0) { e.phase = 'walk'; e.cdT = C.dashCd; }
      return;
    }
    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    if (dist > CFG.chaseRange) return;
    const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
    this.moveActor(s, dirv.x * e.speed * (dt / 1000), dirv.y * e.speed * (dt / 1000), e.half);
    s.setFlipX(dirv.x < 0);
    this.faceAnim(e, dirv);
    if (dist < C.dashRange && e.cdT <= 0) {
      e.phase = 'windup'; e.phaseT = C.windup;
      e.dash = dirv.clone();
      this.sfx.hurt.play({ rate: 0.65, volume: 0.25 });
    }
  }

  /* 老鼠：高频小跳突进，靠走位而不是硬碰 */
  updateMouse(e, dt) {
    const s = e.spr, p = this.player, C = CFG.mouse;
    if (this.dead || this.won) return;
    e.phaseT -= dt;
    if (e.phase === 'dash') {
      this.moveActor(s, e.dash.x * C.dashSpeed * (dt / 1000), e.dash.y * C.dashSpeed * (dt / 1000), e.half);
      if (e.phaseT <= 0) e.phase = 'walk';
      return;
    }
    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    if (dist > CFG.chaseRange) return;
    const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
    this.moveActor(s, dirv.x * e.speed * (dt / 1000), dirv.y * e.speed * (dt / 1000), e.half);
    s.setFlipX(dirv.x < 0);
    this.faceAnim(e, dirv);
    if (dist < C.dashRange && e.cdT <= 0) {
      e.phase = 'dash'; e.phaseT = C.dashTime;
      e.dash = dirv.clone();
      e.cdT = C.dashCd;
      const base = e.baseScale || 2;
      s.setScale(base * 1.08);
      this.time.delayedCall(C.dashTime, () => { if (s.active) s.setScale(base); });
    }
  }

  /* 鱼人：在陆上也像在水里，短距直线冲刺 */
  updateFish(e, dt) {
    const s = e.spr, p = this.player, C = CFG.fish;
    if (this.dead || this.won) return;
    e.phaseT -= dt;
    if (e.phase === 'windup') {
      s.setTint(0x9fd8ff);
      if (e.phaseT <= 0) { e.phase = 'dash'; e.phaseT = C.dashTime; s.clearTint(); }
      return;
    }
    if (e.phase === 'dash') {
      this.moveActor(s, e.dash.x * C.dashSpeed * (dt / 1000), e.dash.y * C.dashSpeed * (dt / 1000), e.half);
      if (e.phaseT <= 0) { e.phase = 'walk'; e.cdT = C.dashCd; }
      return;
    }
    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    if (dist > CFG.chaseRange) return;
    const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
    this.moveActor(s, dirv.x * e.speed * (dt / 1000), dirv.y * e.speed * (dt / 1000), e.half);
    s.setFlipX(dirv.x < 0);
    this.faceAnim(e, dirv);
    if (dist < C.dashRange && e.cdT <= 0) {
      e.phase = 'windup'; e.phaseT = C.windup;
      e.dash = dirv.clone();
    }
  }

  /* 章鱼：保持中距，喷墨减速 */
  updateOctopus(e, dt) {
    const s = e.spr, p = this.player, C = CFG.octopus;
    if (this.dead || this.won) return;
    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    if (dist > C.range) return;
    const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
    if (dist < C.keepMin) {
      this.moveActor(s, -dirv.x * e.speed * (dt / 1000), -dirv.y * e.speed * (dt / 1000), e.half);
    } else if (dist > C.keepMax) {
      this.moveActor(s, dirv.x * e.speed * (dt / 1000), dirv.y * e.speed * (dt / 1000), e.half);
    }
    s.setFlipX(dirv.x < 0);
    this.faceAnim(e, dirv);
    if (e.cdT <= 0) {
      const spr = this.add.sprite(s.x, s.y, 'ball', 0)
        .setScale(1.7).setTint(0x3a3a5a).setDepth(4).play('ball-fly');
      this.shots.push({
        spr, vx: dirv.x * C.shotSpeed, vy: dirv.y * C.shotSpeed,
        life: 2600, dmg: C.shotDmg, slow: C.inkSlow, slowMs: C.inkSlowMs,
      });
      e.cdT = C.shotCd;
      this.sfx.magic.play({ rate: 0.55, volume: 0.25 });
    }
  }

  /* 河童：周期性缩壳护盾（破盾前不掉血），其余时间追人 */
  updateKappa(e, dt) {
    const s = e.spr, p = this.player, C = CFG.kappa;
    if (this.dead || this.won) return;
    e.phaseT -= dt;
    if (e.shield > 0) {
      if (e.phaseT <= 0) { e.shield = 0; s.clearTint(); }
      return;
    }
    if (e.cdT <= 0) {
      e.shield = 1; e.phaseT = C.shieldMs; e.cdT = C.shieldCd;
      s.setTint(0x9fd8ff);
      this.floatText(s.x, s.y - 18, '缩壳', '#9fd8ff');
      return;
    }
    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    if (dist > CFG.chaseRange) return;
    const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
    this.moveActor(s, dirv.x * e.speed * (dt / 1000), dirv.y * e.speed * (dt / 1000), e.half);
    s.setFlipX(dirv.x < 0);
    this.faceAnim(e, dirv);
  }

  /* 蝾螈：保持距离吐泡，并缓慢自愈；压血线要先打断回复 */
  updateAxolot(e, dt) {
    const s = e.spr, p = this.player, C = CFG.axolot;
    if (this.dead || this.won) return;
    e.healT -= dt;
    if (e.healT <= 0 && e.hp < e.maxHp) {
      e.hp = Math.min(e.maxHp, e.hp + C.heal);
      e.healT = C.healCd;
      this.floatText(s.x, s.y - 18, '+' + C.heal, '#9be27a');
    }
    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    if (dist > C.range) return;
    const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
    if (dist < 90) {
      this.moveActor(s, -dirv.x * e.speed * (dt / 1000), -dirv.y * e.speed * (dt / 1000), e.half);
    }
    s.setFlipX(dirv.x < 0);
    this.faceAnim(e, dirv);
    if (e.cdT <= 0) {
      const spr = this.add.sprite(s.x, s.y, 'ball', 0)
        .setScale(1.3).setTint(0x9fe8ff).setDepth(4).play('ball-fly');
      this.shots.push({
        spr, vx: dirv.x * C.shotSpeed, vy: dirv.y * C.shotSpeed,
        life: 2400, dmg: C.shotDmg,
      });
      e.cdT = C.shotCd;
      this.sfx.ui.play({ rate: 1.5, volume: 0.2 });
    }
  }

  /* 火焰精灵：保持中距，短前摇后喷单发火球；贴脸就退 */
  updateFlam(e, dt) {
    const s = e.spr, p = this.player, C = CFG.flam;
    if (this.dead || this.won) return;
    e.phaseT -= dt;
    if (e.phase === 'windup') {
      s.setTint(0xffd08a);
      if (e.phaseT <= 0) {
        s.clearTint();
        this.enemyShot(e, e.aim, 0xff8a3a, C.shotSpeed, C.shotDmg, { scale: 1.45 });
        e.phase = 'hover'; e.cdT = C.shotCd;
        this.sfx.magic.play({ rate: 1.3, volume: 0.25 });
      }
      return;
    }
    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    if (dist > C.range) return;
    const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
    if (dist < C.keepMin) {
      this.moveActor(s, -dirv.x * e.speed * (dt / 1000), -dirv.y * e.speed * (dt / 1000), e.half);
    } else if (dist > C.keepMax) {
      this.moveActor(s, dirv.x * e.speed * (dt / 1000), dirv.y * e.speed * (dt / 1000), e.half);
    }
    s.setFlipX(dirv.x < 0);
    this.faceAnim(e, dirv);
    if (e.cdT <= 0) {
      e.phase = 'windup'; e.phaseT = C.windup; e.aim = dirv.clone();
      this.sfx.ui.play({ rate: 0.7, volume: 0.2 });
    }
  }

  /* 熔岩龙：远距三连扇形火球，前摇长，绕侧/贴墙能躲 */
  updateDragon(e, dt) {
    const s = e.spr, p = this.player, C = CFG.dragon;
    if (this.dead || this.won) return;
    e.phaseT -= dt;
    if (e.phase === 'breath') {
      s.setTint(0xffb060);
      if (e.phaseT <= 0) {
        s.clearTint();
        const base = Math.atan2(e.aim.y, e.aim.x);
        for (let i = 0; i < C.spread; i++) {
          const a = base + (i - (C.spread - 1) / 2) * 0.3;
          this.enemyShot(e, { x: Math.cos(a), y: Math.sin(a) }, 0xff6a30, C.shotSpeed, C.shotDmg, { scale: 1.5 });
        }
        e.phase = 'hover'; e.cdT = C.shotCd;
        this.sfx.magic.play({ rate: 0.7, volume: 0.3 });
      }
      return;
    }
    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    if (dist > C.range) return;
    const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
    if (dist < C.keepMin) {
      this.moveActor(s, -dirv.x * e.speed * (dt / 1000), -dirv.y * e.speed * (dt / 1000), e.half);
    } else if (dist > C.keepMax) {
      this.moveActor(s, dirv.x * e.speed * (dt / 1000), dirv.y * e.speed * (dt / 1000), e.half);
    }
    s.setFlipX(dirv.x < 0);
    this.faceAnim(e, dirv);
    if (e.cdT <= 0) {
      e.phase = 'breath'; e.phaseT = C.windup; e.aim = dirv.clone();
      this.sfx.alarm.play({ rate: 0.6, volume: 0.22 });
    }
  }

  /* 炎魔：慢速逼近，近身短蓄力后直线冲撞；侧闪后它要喘一口气 */
  updateDemonFoe(e, dt) {
    const s = e.spr, p = this.player, C = CFG.demon;
    if (this.dead || this.won) return;
    e.phaseT -= dt;
    if (e.phase === 'windup') {
      s.setTint(0xff6a30);
      if (e.phaseT <= 0) {
        s.clearTint(); e.phase = 'charge'; e.phaseT = C.chargeTime;
        this.shake(55, 0.006);
      }
      return;
    }
    if (e.phase === 'charge') {
      this.moveActor(s, e.aim.x * C.chargeSpeed * (dt / 1000), e.aim.y * C.chargeSpeed * (dt / 1000), e.half);
      if (e.phaseT <= 0) { e.phase = 'walk'; e.cdT = C.chargeCd; }
      return;
    }
    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    if (dist > CFG.chaseRange) return;
    const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
    this.moveActor(s, dirv.x * e.speed * (dt / 1000), dirv.y * e.speed * (dt / 1000), e.half);
    s.setFlipX(dirv.x < 0);
    this.faceAnim(e, dirv);
    if (dist < C.chargeRange && e.cdT <= 0) {
      e.phase = 'windup'; e.phaseT = C.windup; e.aim = dirv.clone();
      this.sfx.hurt.play({ rate: 0.55, volume: 0.25 });
    }
  }

  /* 鬼灯：漂浮慢追，放追踪火；靠近就后退，逼玩家绕弹 */
  updateLantern(e, dt) {
    const s = e.spr, p = this.player, C = CFG.lantern;
    if (this.dead || this.won) return;
    e.phaseT -= dt;
    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    if (dist > C.range) return;
    const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
    s.y += Math.sin(this.time.now / 90) * 0.5;
    if (dist < C.keepMin) {
      this.moveActor(s, -dirv.x * e.speed * (dt / 1000), -dirv.y * e.speed * (dt / 1000), e.half);
    } else if (dist > C.keepMax) {
      this.moveActor(s, dirv.x * e.speed * (dt / 1000), dirv.y * e.speed * (dt / 1000), e.half);
    }
    if (e.cdT <= 0) {
      this.enemyShot(e, dirv, 0xffb08a, C.shotSpeed, C.shotDmg, { scale: 1.25, life: 3200, homing: C.homing, speed: C.shotSpeed });
      e.cdT = C.shotCd;
      this.sfx.magic.play({ rate: 1.5, volume: 0.2 });
    }
  }

  /* 火魂：半透明飘移，三向扇形火弹；近身就后撤，保持"打不到"的距离 */
  updateSpiritFoe(e, dt) {
    const s = e.spr, p = this.player, C = CFG.spirit;
    if (this.dead || this.won) return;
    e.phaseT -= dt;
    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    if (dist > C.range) return;
    const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
    s.setAlpha(0.78 + 0.12 * Math.sin(this.time.now / 70));
    if (dist < C.keepMin) {
      this.moveActor(s, -dirv.x * e.speed * (dt / 1000), -dirv.y * e.speed * (dt / 1000), e.half);
    } else if (dist > C.keepMax) {
      this.moveActor(s, dirv.x * e.speed * (dt / 1000), dirv.y * e.speed * (dt / 1000), e.half);
    }
    s.setFlipX(dirv.x < 0);
    this.faceAnim(e, dirv);
    if (e.cdT <= 0) {
      const base = Math.atan2(dirv.y, dirv.x);
      for (let i = 0; i < C.burst; i++) {
        const a = base + (i - (C.burst - 1) / 2) * 0.42;
        this.enemyShot(e, { x: Math.cos(a), y: Math.sin(a) }, 0xffb8d8, C.shotSpeed, C.shotDmg, { scale: 1.3 });
      }
      e.cdT = C.shotCd;
      this.sfx.magic.play({ rate: 1.0, volume: 0.25 });
    }
  }

  /* 蜘蛛：保持中距离，吐网（命中减速 40% / 1.5s），绕侧就能躲 */
  updateSpider(e, dt) {
    const s = e.spr, p = this.player;
    if (this.dead || this.won) return;
    const C = CFG.spider;
    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    if (dist > C.range) return;
    const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
    if (dist < C.keepMin) {
      const sp = e.speed * (dt / 1000);
      this.moveActor(s, -dirv.x * sp, -dirv.y * sp, e.half);
    }
    s.setFlipX(dirv.x < 0);
    this.faceAnim(e, dirv);
    if (e.cdT <= 0) { this.shootWeb(e, dirv); e.cdT = C.webCd; }
  }

  shootWeb(e, dirv) {
    const spr = this.add.sprite(e.spr.x, e.spr.y, 'ball', 0)
      .setScale(1.2).setTint(0xcfd8ff).setDepth(4).play('ball-fly');
    this.shots.push({
      spr, vx: dirv.x * CFG.spider.webSpeed, vy: dirv.y * CFG.spider.webSpeed,
      life: 2400, dmg: CFG.spider.dmg, slow: CFG.spider.webSlow, slowMs: CFG.spider.webSlowMs,
    });
    this.sfx.ui.play({ rate: 1.6, volume: 0.25 });
  }

  /* 猫头鹰：先悬停（影子落在脚下），再锁玩家当前位置俯冲；看影子挪开就行 */
  updateOwl(e, dt) {
    const s = e.spr, p = this.player;
    if (this.dead || this.won) return;
    const C = CFG.owl;
    e.phaseT -= dt;
    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    if (e.phase === 'hover') {
      if (dist > 6) {
        const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
        const sp = e.speed * (dt / 1000);
        this.moveActor(s, dirv.x * sp, dirv.y * sp, e.half);
        s.setFlipX(dirv.x < 0);
      }
      s.y += Math.sin(this.time.now / 90) * 0.6;
      if (e.phaseT <= 0 && dist < C.diveRange) {
        e.phase = 'windup'; e.phaseT = 360;
        e.diveAt = { x: p.x, y: p.y };
        e.shadow = this.add.ellipse(p.x, p.y + 6, 34, 14, 0x000000, 0.45).setDepth(1);
        s.setTint(0xffe08a);
      } else if (e.phaseT <= 0) e.phaseT = C.hoverMs;
      return;
    }
    if (e.phase === 'windup') {
      s.setScale(2 + 0.15 * Math.sin(this.time.now / 40));
      if (e.phaseT <= 0) {
        e.phase = 'dive'; e.phaseT = 260;
        s.clearTint().setScale(2);
        e.diveFrom = { x: s.x, y: s.y };
        this.sfx.hurt.play({ rate: 1.7, volume: 0.3 });
      }
      return;
    }
    if (e.phase === 'dive') {
      const pr = 1 - Math.max(0, e.phaseT) / 260;
      s.x = e.diveFrom.x + (e.diveAt.x - e.diveFrom.x) * pr;
      s.y = e.diveFrom.y + (e.diveAt.y - e.diveFrom.y) * pr;
      if (e.shadow) e.shadow.setScale(1 + pr * 0.4);
      if (e.phaseT <= 0) {
        if (e.shadow) { e.shadow.destroy(); e.shadow = null; }
        e.phase = 'recover'; e.phaseT = 420;
      }
      return;
    }
    if (e.phase === 'recover') {
      if (e.phaseT <= 0) { e.phase = 'hover'; e.phaseT = C.hoverMs; }
      return;
    }
  }

  /* 蘑菇：几乎不动，隔一会儿在脚下放毒雾；想近战就得打一下退出来 */
  updateMush(e, dt) {
    const s = e.spr, p = this.player;
    if (this.dead || this.won) return;
    const C = CFG.mush;
    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    if (dist > C.poisonRange) return;
    if (e.cdT <= 0) { this.spawnPoison(s.x, s.y); e.cdT = C.poisonCd; }
  }

  spawnPoison(x, y) {
    const C = CFG.mush;
    const spr = this.add.circle(x, y, C.poisonRadius, 0x7bff8a, 0.18)
      .setDepth(1).setStrokeStyle(2, 0x6ad47a, 0.45);
    this.tweens.add({ targets: spr, alpha: 0.28, duration: 700, yoyo: true, repeat: -1 });
    this.zones.push({ x, y, radius: C.poisonRadius, until: this.time.now + C.poisonLife, tickAt: 0, dmg: C.poisonDmg, tick: C.poisonTick, spr });
    this.sfx.ui.play({ rate: 0.5, volume: 0.25 });
  }

  /* 地鼠：钻地（无敌）→ 在玩家脚下冒头；看到土堆就挪窝 */
  updateMole(e, dt) {
    const s = e.spr, p = this.player;
    if (this.dead || this.won) return;
    const C = CFG.mole;
    e.phaseT -= dt;
    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    if (e.phase === 'walk') {
      if (dist > 6) {
        const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
        const sp = e.speed * (dt / 1000);
        this.moveActor(s, dirv.x * sp, dirv.y * sp, e.half);
        s.setFlipX(dirv.x < 0);
        this.faceAnim(e, dirv);
      }
      if (dist < C.diveRange && e.cdT <= 0) {
        e.phase = 'dive';
        e.phaseT = C.diveMs;
        e.invuln = true;
        s.setAlpha(0.35).setTint(0x9a8a6a);
        this.floatText(s.x, s.y - 22, '钻地', '#c8b48a');
      }
      return;
    }
    if (e.phase === 'dive') {
      const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
      const sp = e.speed * 1.6 * (dt / 1000);
      this.moveActor(s, dirv.x * sp, dirv.y * sp, e.half);
      if (e.phaseT <= 0) {
        e.phase = 'emerge';
        e.phaseT = C.emergeMs;
        e.invuln = false;
        s.setAlpha(1).clearTint();
        playAct(this, 'slam', s.x, s.y);
        this.shake(70, 0.006);
        this.floatText(s.x, s.y - 26, '冒头', '#ffd479');
      }
      return;
    }
    if (e.phase === 'emerge') {
      if (e.phaseT <= 0) { e.phase = 'walk'; e.cdT = 1800; }
    }
  }

  /* 骷髅：放追踪弹（会转向），贴墙或急转能甩掉 */
  updateSkull(e, dt) {
    const s = e.spr, p = this.player;
    if (this.dead || this.won) return;
    const C = CFG.skull;
    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    if (dist > C.range) return;
    const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
    s.setFlipX(dirv.x < 0);
    this.faceAnim(e, dirv);
    if (e.cdT <= 0) {
      const spr = this.add.sprite(s.x, s.y, 'ball', 0)
        .setScale(1.3).setTint(0xb8a0ff).setDepth(4).play('ball-fly');
      this.shots.push({
        spr, vx: dirv.x * C.shotSpeed, vy: dirv.y * C.shotSpeed,
        life: 3200, dmg: C.shotDmg, homing: C.turn, speed: C.shotSpeed,
      });
      e.cdT = C.shotCd;
      this.sfx.magic.play({ rate: 1.4, volume: 0.3 });
    }
  }

  /* 独眼：走近到一定距离就蓄力扑一个直线冲刺，冲完瘫一下 */
  updateCyclope(e, dt) {
    const s = e.spr, p = this.player;
    if (this.dead || this.won) return;
    const C = CFG.cyclope;
    e.phaseT -= dt;

    if (e.phase === 'windup') {
      const pulse = 1 + 0.09 * Math.sin(this.time.now / 48);
      s.setScale(2 * pulse).setTint(0xffc98a);
      if (e.phaseT <= 0) {
        e.phase = 'dash'; e.phaseT = C.dashTime;
        s.clearTint().setScale(2);
        this.shake(70, 0.004);
      }
      return;
    }
    if (e.phase === 'dash') {
      const sp = C.dashSpeed * (dt / 1000);
      this.moveActor(s, e.dash.x * sp, e.dash.y * sp, e.half);
      if (e.phaseT <= 0) { e.phase = 'walk'; e.cdT = C.dashCd; }
      return;
    }

    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    if (dist > CFG.chaseRange) return;
    const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
    const sp = e.speed * (dt / 1000);
    this.moveActor(s, dirv.x * sp, dirv.y * sp, e.half);
    s.setFlipX(dirv.x < 0);
    this.faceAnim(e, dirv);

    if (dist < C.dashRange && e.cdT <= 0) {
      e.phase = 'windup'; e.phaseT = 400;
      e.dash = dirv.clone();
      this.sfx.hurt.play({ rate: 0.7, volume: 0.3 });
    }
  }

  /* 眼怪：保持中距离，每 1.6 秒吐一颗能量球 */
  updateEye(e, dt) {
    const s = e.spr, p = this.player;
    if (this.dead || this.won) return;
    const E = CFG.eye;
    const dist = Phaser.Math.Distance.Between(s.x, s.y, p.x, p.y);
    if (dist > E.range) return;

    const dirv = new Phaser.Math.Vector2(p.x - s.x, p.y - s.y).normalize();
    let move = new Phaser.Math.Vector2(0, 0);
    if (dist < E.keepMin) move.set(-dirv.x, -dirv.y);        // 太近就退
    else if (dist > E.keepMax) move.set(dirv.x, dirv.y);     // 太远就追
    if (move.lengthSq() > 0) {
      const sp = e.speed * (dt / 1000);
      this.moveActor(s, move.x * sp, move.y * sp, e.half);
    }
    s.setFlipX(dirv.x < 0);
    this.faceAnim(e, dirv);

    if (e.cdT <= 0) {
      this.shoot(e, dirv);
      e.cdT = E.shotCd;
    }
  }

  faceAnim(e, dirv) {
    const dir = Math.abs(dirv.x) > Math.abs(dirv.y)
      ? (dirv.x > 0 ? 'right' : 'left') : (dirv.y > 0 ? 'down' : 'up');
    if (dir !== e.dir) { e.dir = dir; e.spr.play(e.kind + '-' + dir); }
  }

  shoot(e, dirv) {
    const spr = this.add.sprite(e.spr.x, e.spr.y, 'ball', 0)
      .setScale(1.8).setDepth(4).play('ball-fly');
    this.shots.push({
      spr, vx: dirv.x * CFG.eye.shotSpeed, vy: dirv.y * CFG.eye.shotSpeed,
      life: 2600, dmg: CFG.eye.shotDmg,
    });
    this.sfx.hurt.play({ rate: 1.5, volume: 0.22 });
  }

  /* 敌人弹体统一出口：颜色/速度/追踪可按怪单独调 */
  enemyShot(e, dirv, tint, speed, dmg, opt) {
    if (!this.lineOfSight(e.spr.x, e.spr.y, this.player.x, this.player.y)) return null;
    const spr = this.add.sprite(e.spr.x, e.spr.y, 'ball', 0)
      .setScale((opt && opt.scale) || 1.35).setTint(tint).setDepth(4).play('ball-fly');
    this.shots.push(Object.assign({
      spr, vx: dirv.x * speed, vy: dirv.y * speed, life: (opt && opt.life) || 2600, dmg,
    }, opt || {}));
  }

  /* 毒雾：站在圈里每 tick 掉血；圈没了自动清 */
  updateZones(dt) {
    if (!this.zones.length) return;
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      if (this.time.now >= z.until) { z.spr.destroy(); this.zones.splice(i, 1); continue; }
      if (this.dead || this.won) continue;
      const d = Phaser.Math.Distance.Between(z.x, z.y, this.player.x, this.player.y);
      if (d > z.radius) continue;
      if (z.kind === 'quicksand') continue;     // 流沙只减速/吸附，不结算伤害
      if (this.time.now < z.tickAt) continue;
      z.tickAt = this.time.now + z.tick;
      this.hurtPlayer(z.x, z.y, z.dmg);
      if (z.kind === 'burn') this.floatText(this.player.x, this.player.y - 30, '灼烧 -' + z.dmg, '#ff8a4a');
      else this.floatText(this.player.x, this.player.y - 30, '中毒 -' + z.dmg, '#9be27a');
    }
  }

  /* 熔岩火雨：先落预警圈，0.85s 后砸下；命中才掉血，镜头不抖到影响读招 */
  updateFireRain(dt) {
    if (!this.rainOn) return;
    if (this.dead || this.won) return;
    this.fireRainT -= dt;
    const now = this.time.now;
    for (let i = this.fireRain.length - 1; i >= 0; i--) {
      const m = this.fireRain[i];
      if (now < m.until) continue;
      if (!m.hit) {
        m.hit = true;
        const dmg = this.rainDmg || 2;
        const boom = this.add.circle(m.x, m.y, m.r, this.rainBoom || 0xff6a20, 0.55)
          .setDepth(1.35).setBlendMode(Phaser.BlendModes.ADD);
        this.tweens.add({ targets: boom, alpha: 0, scale: 1.5, duration: 240, onComplete: () => boom.destroy() });
        this.shake(90, 0.008);
        this.sfx.boom.play({ rate: 1.35, volume: 0.35 });
        const d = Phaser.Math.Distance.Between(m.x, m.y, this.player.x, this.player.y);
        if (d < m.r) {
          this.hurtPlayer(m.x, m.y, dmg);
          this.floatText(this.player.x, this.player.y - 30, '火雨 -' + dmg, '#ff8a4a');
        }
      }
      if (now > m.until + 420) {
        m.spr.destroy();
        this.fireRain.splice(i, 1);
      }
    }
    if (this.fireRainT > 0) return;
    if (this.fireRain.length >= 8) { this.fireRainT = 900; return; }
    this.fireRainT = 2800;
    const p = this.player;
    const count = this.rainCount || 2;
    const base = Phaser.Math.FloatBetween(0, Math.PI * 2);
    for (let i = 0; i < count; i++) {
      // 火雨落在玩家四周，保证预警圈始终在镜头内；撞墙时换半径/角度重试。
      let x = p.x, y = p.y;
      let ok = false;
      for (let tr = 0; tr < 10; tr++) {
        const a = base + (Math.PI * 2 / count) * i + (tr ? Phaser.Math.FloatBetween(-0.4, 0.4) : 0);
        const rad = Phaser.Math.Between(56, 132);
        x = Phaser.Math.Clamp(p.x + Math.cos(a) * rad, TILE * 2, RW - TILE * 2);
        y = Phaser.Math.Clamp(p.y + Math.sin(a) * rad, TILE * 2, RH - TILE * 2);
        if (!this.isWall(x, y, 16)) { ok = true; break; }
      }
      if (!ok) {
        x = Phaser.Math.Clamp(x, p.x - 140, p.x + 140);
        y = Phaser.Math.Clamp(y, p.y - 120, p.y + 120);
      }
      const spr = this.add.circle(x, y, 28, this.rainTint || 0xff7a2a, 0.2)
        .setDepth(1.25).setStrokeStyle(4, this.rainEdge || 0xfff0b0, 1);
      this.roomWrap.add(spr);
      this.fireRain.push({ x, y, r: 34, until: now + 850, hit: false, spr });
    }
    this.sfx.alarm.play({ rate: 0.75, volume: 0.22 });
  }

  updateShots(dt) {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const b = this.shots[i];
      b.life -= dt;
      // 骷髅弹会转向：越拖越难甩，靠墙/急转能骗它撞墙
      if (b.homing) {
        const dx = this.player.x - b.spr.x, dy = this.player.y - b.spr.y;
        const len = Math.max(1, Math.sqrt(dx * dx + dy * dy));
        const tx = (dx / len) * b.speed, ty = (dy / len) * b.speed;
        const k = Math.min(1, b.homing * (dt / 100));
        b.vx += (tx - b.vx) * k;
        b.vy += (ty - b.vy) * k;
      }
      b.spr.x += b.vx * (dt / 1000);
      b.spr.y += b.vy * (dt / 1000);
      const dead = b.life <= 0 || this.isWall(b.spr.x, b.spr.y, 4);
      const hit = !this.dead && !this.won
        && Phaser.Math.Distance.Between(b.spr.x, b.spr.y, this.player.x, this.player.y) < 16;
      if (dead || hit) {
        if (hit) {
          if (b.slow) {
            this.slowUntil = this.time.now + b.slowMs;
            this.floatText(this.player.x, this.player.y - 26, '被网住', '#cfd8ff');
          }
          this.hurtPlayer(b.spr.x, b.spr.y, b.dmg);
        }
        b.spr.destroy();
        this.shots.splice(i, 1);
      }
    }
  }

  /* 强化：翻倍吃到就叠层，直接改伤害/攻速/移速 */
  maxHp() { return Math.max(1, (this.char ? this.char.hp : CFG.maxHp) + this.mods.maxHp + (this.fortHpBonus || 0)); }
  atkCd() {
    const base = Math.max(CFG.atkCd * CFG.upgrades.minAtkMul, CFG.atkCd * (1 - CFG.upgrades.atkStep * this.upg.atk));
    return Math.max(120, base * (1 + this.mods.atkCd));
  }
  dmg() {
    const flat = (this.char ? this.char.dmg : CFG.playerDmg) + (this.fortDmgBonus || 0)
      + CFG.upgrades.powerStep * this.upg.power + this.mods.atk;
    return Math.max(1, Math.round(flat * this.mods.dmgMul));
  }
  moveSpeed() { return (this.char ? this.char.speed : 96) * Math.max(0.4, 1 + CFG.upgrades.speedStep * this.upg.speed + this.mods.speed); }

  rollUpgrade() {
    const pool = ['power', 'speed', 'atk', 'power', 'speed'];
    return pool[Phaser.Math.Between(0, pool.length - 1)];
  }

  killEnemy(e) {
    e.hp = 0;
    if (e.ring) { e.ring.destroy(); e.ring = null; }
    this.kills += 1;
    if (this.mods.healOnKill) {
      this.hp = Math.min(this.maxHp(), this.hp + this.mods.healOnKill);
      this.floatText(e.spr.x, e.spr.y - 18, '+' + this.mods.healOnKill + ' HP', '#9be27a');
    }
    this.sfx.kill.play({ rate: Phaser.Math.FloatBetween(0.95, 1.1) });
    playAct(this, 'kill', e.spr.x, e.spr.y - 4);
    const isBoss = e.type === 'boss';
    this.tweens.add({
      targets: e.spr,
      alpha: 0, scaleX: e.spr.scaleX * 1.3, scaleY: e.spr.scaleY * 0.4,
      y: e.spr.y - (isBoss ? 24 : 8),
      duration: isBoss ? 520 : 240, ease: 'Quad.easeOut',
    });

    const spot = { x: e.spr.x, y: e.spr.y };

    // 幼虫：死了裂成两只小号幼虫（小号不再分裂，防止无限爆兵）
    if (e.kind === 'larva' && !e.mini) {
      const L = CFG.larva;
      for (let i = 0; i < L.splitCount; i++) {
        const off = (i === 0 ? -18 : 18);
        const at = { x: spot.x + off, y: spot.y };
        if (this.isWall(at.x, at.y, 10)) { at.x = spot.x; at.y = spot.y + off; }
        const mini = this.spawnFoe('larva', 0, at);
        if (!mini) continue;
        mini.mini = true;
        mini.hp = mini.maxHp = L.miniHp;
        mini.speed = L.miniSpeed;
        mini.half = L.miniHalf;
        mini.spr.setScale(1.4);
      }
      this.floatText(spot.x, spot.y - 14, '分裂', '#9be27a');
    }

    // 史莱姆：死亡裂成 2 只更小的（小号不再裂）
    if (e.kind === 'slime' && !e.mini) {
      const C = CFG.slime;
      for (let i = 0; i < C.splitCount; i++) {
        const off = i === 0 ? -16 : 16;
        const at = { x: spot.x + off, y: spot.y };
        if (this.isWall(at.x, at.y, 10)) { at.x = spot.x; at.y = spot.y + off; }
        const mini = this.spawnFoe('slime', 0, at);
        if (!mini) continue;
        mini.mini = true;
        mini.hp = mini.maxHp = C.splitHp;
        mini.speed = C.splitSpeed;
        mini.spr.setScale(1.3);
      }
      this.floatText(spot.x, spot.y - 14, '分裂', '#9be27a');
    }
    // 精英"分裂"词缀：死后裂 2 只 30% 血的小号
    if ((e.elite || e.cycleAffix) && e.affix === 'split' && !e.mini) {
      for (let i = 0; i < 2; i++) {
        const off = i === 0 ? -18 : 18;
        const at = { x: spot.x + off, y: spot.y };
        const mini = this.spawnFoe(e.kind, 0, at);
        if (!mini) continue;
        mini.mini = true;
        mini.elite = false;
        mini.cycleAffix = false;
        mini.affix = null;
        mini.hp = mini.maxHp = Math.max(1, Math.round(e.maxHp * 0.3));
        mini.spr.setScale(1.3).clearTint();
      }
      this.floatText(spot.x, spot.y - 20, '分裂', '#9be27a');
    }

    if (isBoss) {
      if (e.ring) { e.ring.destroy(); e.ring = null; }
      if (e.bossKind === 'weaver') {
        this.rainOn = false;
        (this.fireRain || []).forEach((r) => { if (r.spr) r.spr.destroy(); });
        this.fireRain = [];
      }
      const got = Phaser.Math.Between(1, 3);
      this.gems += got;
      this.floatText(spot.x, spot.y - 34, '宝石 +' + got, '#9fe0ff');
      this.dropItem(spot.x, spot.y, 'coin');
      this.dropItem(spot.x + 20, spot.y, 'heart');
      this.dropItem(spot.x - 20, spot.y, 'upg', this.rollUpgrade());
      for (let i = 0; i < this.W.global.bossExtra; i++) {
        const w = rollWeapon(this.W, this.weapon.id);
        if (w) this.dropItem(spot.x + (i ? 24 : -44), spot.y - 14, 'weapon', null, w.id);
      }
    } else {
      if (Math.random() < CFG.coinChance) this.dropItem(spot.x, spot.y, 'coin');
      if (Math.random() < CFG.heartChance) this.dropItem(spot.x + 12, spot.y, 'heart');
      if (Math.random() < this.W.global.dropChance + this.mods.dropLuck) {
        const w = rollWeapon(this.W, this.weapon.id);
        if (w) this.dropItem(spot.x - 14, spot.y, 'weapon', null, w.id);
      }
    }
    if (e.forceKey) {
      // G5-49：宝箱房守卫里的"带钥匙那个"，死了必掉 1 把（只掉一次，防止鞭尸重复掉）
      e.forceKey = false;
      this.dropItem(spot.x, spot.y + 12, 'key');
      this.floatText(spot.x, spot.y - 26, '守卫掉落 · 钥匙', '#ffd479');
    }
    if (e.elite) {
      this.dropItem(spot.x, spot.y + 12, 'key');
      const w2 = rollWeapon(this.W, this.weapon.id);
      if (w2) this.dropItem(spot.x + 22, spot.y, 'weapon', null, w2.id);
      this.floatText(spot.x, spot.y - 26, '精英击破 · 钥匙', '#ffd479');
      if (e.aura) {
        this.tweens.add({ targets: e.aura, alpha: 0, duration: 320 });
      }
    }
    if (isBoss) this.time.delayedCall(1200, () => this.win());
  }

  dropItem(x, y, kind, up, id) {
    if (this.fistMode && kind === 'weapon') return;
    if (this.noCoinRule && kind === 'coin') return;
    let spr;
    if (kind === 'coin') {
      spr = this.add.sprite(x, y, 'coin', 0).setScale(2.4).setDepth(3).play('coin-spin');
    } else if (kind === 'upg') {
      spr = this.add.image(x, y, UPG_ICON[up], 0).setScale(2).setDepth(3);
    } else if (kind === 'weapon') {
      const w = this.W.byId[id] || this.W.list[0];
      id = w.id;
      spr = this.add.image(x, y, w.icon, 0).setScale(2.4).setDepth(3);
    } else if (kind === 'key') {
      spr = this.add.image(x, y, 'key', 0).setScale(2).setDepth(3);
    } else {
      spr = this.add.image(x, y, 'heart', 4).setScale(1.6).setDepth(3);
    }
    this.tweens.add({ targets: spr, y: y - 6, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // lock：刚因换武器掉在地上的旧枪，别在同一帧又被自己捡回去
    this.drops.push({ kind, up, id, spr, baseX: x, baseY: y, lock: 0 });
  }

  /* 伤害数字一样的飘字，拾取/击杀反馈用 */
  floatText(x, y, text, color) {
    const t = makeText(this, x, y, text, 'body', {
      color: color || UI.text.primary,
      backgroundColor: UI.hud.bgSoft, padding: { x: 4, y: 2 },
      origin: [0.5, 0],
    }).setDepth(640);
    this.tweens.add({
      targets: t, y: y - 18, alpha: 0, duration: 820, ease: 'Quad.easeOut',
      onComplete: () => t.destroy(),
    });
  }

  /* 遮罩：白图 1×1 拉满再染成近黑，比 Graphics 形状在本场景管线里稳 */
  dim(on) {
    if (on) {
      if (!this.dimShade) {
        this.dimShade = this.add.image(0, 0, '__WHITE').setOrigin(0).setScrollFactor(0)
          .setDisplaySize(S.W, S.H).setTint(0x0a0d12).setAlpha(0.86).setDepth(890);
      }
      return;
    }
    if (this.dimShade) { this.dimShade.destroy(); this.dimShade = null; }
  }

  /* 暂停：批 8 外壳。ESC 打开，物理与 AI 全部停在 update 第一行，不额外 pause 场景 */
  togglePause() {
    if (this.dead || this.won || this.talking) return;
    this.paused = !this.paused;
    if (!this.paused) {
      if (this.pausePanel) {
        this.pausePanel.container.destroy();
        this.pausePanel.title.destroy();
        this.pausePanel.rows.forEach((r) => destroyPanelRow(r));
        this.pausePanel.hint.destroy();
        this.pausePanel = null;
      }
      this.dim(false);
      return;
    }
    this.dim(true);
    const pw = 320, ph = 176;
    const panel = screenPanel(this, {
      x: (S.W - pw) / 2, y: (S.H - ph) / 2, w: pw, h: ph, variant: 'base', depth: 920,
    });
    const title = hudText(this, S.W / 2, (S.H - ph) / 2 + 12, '暂停', 'h1', {
      color: UI.text.heading, origin: [0.5, 0], background: null, depth: 921,
    });
    const rowData = [
      { label: '继续游戏', accent: UI.color.gold, onClick: () => this.togglePause() },
      { label: '回到小屋（本局作废）', accent: UI.color.danger, onClick: () => this.backToHall() },
    ];
    const rows = rowData.map((r, i) => {
      const card = makeCard(this, {
        x: (S.W - 280) / 2, y: (S.H - ph) / 2 + 48 + i * 38, w: 280, h: 32,
        accent: r.accent, state: 'default', depth: 921.5,
        onClick: r.onClick,
      });
      card.container.setScrollFactor(0);
      card.hit.setScrollFactor(0);
      const label = makeText(this, 14, 9, r.label, 'body', { color: UI.text.primary });
      card.add(label);
      return { card, label };
    });
    const hint = hudText(this, S.W / 2, (S.H - ph) / 2 + 144,
      this.touchCtl ? '点按上方卡片 · 继续 / 回小屋' : 'ESC / Enter 继续 · H 回小屋', 'caption', {
      color: UI.text.muted, origin: [0.5, 0], background: null, depth: 921,
    });
    this.pausePanel = { container: panel.container, title, rows, hint };
    this.input.keyboard.once('keydown-ENTER', () => { if (this.paused) this.togglePause(); });
    this.input.keyboard.once('keydown-H', () => { if (this.paused) this.backToHall(); });
  }

  backToHall() {
    this.paused = false;
    this.scene.start('hall');
  }

  /* 震屏开关：设置里关掉后一处都不抖，数值本身不变 */
  shake(ms, mag) {
    if (this.options && this.options.shake === false) return;
    this.cameras.main.shake(ms, mag);
  }

  hurtPlayer(fromX, fromY, dmg) {
    if (window.__GOD) return;   // 验收/截图用：只在手动设置全局时生效
    if (this.dead || this.won) return;
    if (this.time.now < this.skillInvulnUntil) return;   // 疾影冲刺的落地无敌
    // 冷却按时钟算，不按帧累积：掉帧时也不会被连击打穿
    if (this.time.now - this.lastHurtAt < CFG.iFrame) return;
    this.lastHurtAt = this.time.now;
    let taken = Math.max(1, Math.round(dmg * this.mods.takenMul * this.diff.dmg));
    if (this.time.now < this.guardUntil) taken = Math.max(1, Math.round(taken * this.char.skill.takenMul));
    this.hp = Math.max(0, this.hp - taken);
    this.hitsTaken += 1;
    this.iframe = CFG.iFrame;
    this.sfx.hurt.play({ rate: Phaser.Math.FloatBetween(0.9, 1.1) });
    playAct(this, 'hurt', this.player.x, this.player.y);
    const dir = new Phaser.Math.Vector2(this.player.x - fromX, this.player.y - fromY);
    if (dir.lengthSq() < 0.01) dir.set(0, 1);
    dir.normalize().scale(150);
    this.player.kb = dir;
    if (this.hp <= 0) this.gameOver();
  }

  updateTimerHud() {
    if (!this.timerText) return;
    const left = Math.max(0, Math.ceil(this.timeLeft));
    const m = Math.floor(left / 60), ss = String(left % 60).padStart(2, '0');
    this.timerText.setText('剩余 ' + m + ':' + ss);
    this.timerText.setColor(left <= 30 ? UI.text.danger : UI.text.heading);
  }

  tickTimer() {
    if (this.dead || this.won || this.timeLeft <= 0) return;
    if (this.paused || this.panelOpen || this.talking) return;
    this.timeLeft = Math.max(0, this.timeLeft - 1);
    this.updateTimerHud();
    if (this.timeLeft <= 0) this.timeUp();
  }

  timeUp() {
    if (this.dead || this.won) return;
    if (this.timeEvent) { this.timeEvent.remove(false); this.timeEvent = null; }
    this.dead = true;
    stopMusic();
    this.commitRun(false);
    this.sfx.gameover.play();
    this.player.setAlpha(0.7);
    this.showOverlay('时间到',
      this.roomLabel() + ' · 击杀 ' + this.kills + ' · 金币 ' + this.coins + ' · 宝石 ' + this.gems,
      '点击 / Enter 回地图',
      this.spec && this.spec.special ? { special: this.spec.special.id } : null);
  }

  gameOver() {
    this.dead = true;
    stopMusic();
    this.commitRun(false);
    this.sfx.gameover.play();
    this.player.setAlpha(0.7);
    this.showOverlay('你倒了',
      this.roomLabel() + ' · 击杀 ' + this.kills
      + ' · 金币 ' + this.coins + ' · 宝石 ' + this.gems,
      this.spec ? '点击 / Enter 回地图' : '点击或按 R 重开',
      this.spec ? (this.spec.special ? { special: this.spec.special.id } : { chapterId: this.spec.chapterId, stage: this.spec.index }) : null);
  }

  /* 结算时收走 Boss 脚下剩余的战利品：1.2 秒拾取窗口过后直接入账，
     避免远程击杀时金币/心/强化来不及捡、结算界面又停掉拾取逻辑。 */
  collectLootOnWin() {
    if (!this.drops || !this.drops.length) return;
    let coinGain = 0;
    for (const it of this.drops) {
      if (it.kind === 'coin') {
        coinGain += Math.max(0, (1 + this.mods.coinBonus) * this.mods.coinMul);
      } else if (it.kind === 'upg') {
        this.upg[it.up] += 1;
        this.resourceCount += 1;
      } else if (it.kind === 'key') {
        this.keyCount += 1;
        this.resourceCount += 1;
      } else if (it.kind === 'heart') {
        this.hp = Math.min(this.maxHp(), this.hp + CFG.healAmount);
        this.resourceCount += 1;
      }
    }
    if (coinGain > 0) {
      this.coinAcc = (this.coinAcc || 0) + coinGain;
      const whole = Math.floor(this.coinAcc);
      this.coinAcc -= whole;
      this.coins += whole;
    }
    this.drops.forEach((d) => d.spr.destroy());
    this.drops = [];
  }

  win() {
    if (this.won) return;
    this.collectLootOnWin();
    this.won = true;
    setMood('victory', { loop: false });
    if (this.spec) {
      // 特殊关：单独记 sp_<id>:1，不参与主线解锁；首通发一次宝石奖励
      if (this.spec.special) {
        const got = starRating({ hp: this.hp, maxHp: this.maxHp(), usedRest: this.usedRest });
        const prev = starsOf(this.meta, this.spec.chapterId, 1);
        const stars = Math.max(prev, got);
        const map = Object.assign({}, this.meta.stars || {});
        map[this.spec.key] = stars;
        this.meta = patchSave({ stars: map });
        const reward = Math.max(0, Number(this.spec.special.reward && this.spec.special.reward.gem) || 0);
        const first = prev === 0;
        if (first) this.applySpecialReward(this.spec.special.reward);
        if (first && reward) this.gems += reward;
        this.commitRun(false);
        const marks = '★'.repeat(stars) + '☆'.repeat(3 - stars);
        this.starMarks = marks;
        const rewardText = specialRewardLabel(this.spec.special);
        const rewardLine = first
          ? (rewardText === '无首通奖励' ? rewardText : '首通奖励 ' + rewardText)
          : '奖励已领取';
        const backSpec = { special: this.spec.special.id };
        const storySpec = storyAfterBoss(this.spec, this.bossId);
        if (storySpec && storyCanTrigger(this.meta, storySpec)) backSpec.story = storySpec;
        this.showOverlay(
          this.spec.chapterName + ' 完成' + (this.tier !== 'normal' ? ' · ' + this.tierName : ''),
          marks + ' · ' + rewardLine
            + ' · 击杀 ' + this.kills + ' · 金币 ' + this.coins,
          '点击 / Enter 回地图',
          backSpec,
        );
        return;
      }
      // 章节关：结算星级（通关 / 剩血 >=70% / 未用休整房），取历史最高
      const got = starRating({ hp: this.hp, maxHp: this.maxHp(), usedRest: this.usedRest });
      let stars = got;
      if (this.tier === 'normal') {
        // 普通：写主线星级，参与章节/关卡解锁
        const prev = starsOf(this.meta, this.spec.chapterId, this.spec.index);
        stars = Math.max(prev, got);
        const map = Object.assign({}, this.meta.stars || {});
        map[this.spec.key] = stars;
        this.meta = patchSave({ stars: map });
      } else {
        // 噩梦/地狱：单独记星，不覆盖普通星级，也不影响主线解锁
        const prev = tierStarsOf(this.meta, this.spec.chapterId, this.spec.index, this.tier);
        stars = Math.max(prev, got);
        const slot = Object.assign({}, (this.meta.tierStars && this.meta.tierStars[this.spec.key]) || {});
        slot[this.tier] = stars;
        const map = Object.assign({}, this.meta.tierStars || {});
        map[this.spec.key] = slot;
        this.meta = patchSave({ tierStars: map });
      }
      if (this.spec.chapterId === 'final') {
        // 终章：结局演出 + 周目写盘。普通章节关不涨周目，只有这里 commitRun(true)。
        this.gems += 5;
        this.commitRun(true);
        this.finalFx();
        const marks = '★'.repeat(stars) + '☆'.repeat(3 - stars);
        this.starMarks = marks;
        const cyc = this.meta.cycle || 1;
        const backFinal = { chapterId: this.spec.chapterId, stage: this.spec.index };
        const storyFinal = storyAfterBoss(this.spec, this.bossId);
        if (storyFinal && storyCanTrigger(this.meta, storyFinal)) backFinal.story = storyFinal;
        this.showOverlay(
          '星火之巅 完成' + (this.tier !== 'normal' ? ' · ' + this.tierName : ''),
          marks + ' · 影织者散去 · 第 ' + cyc + ' 周目',
          '点击 / Enter 回地图（下一周目）',
          backFinal,
        );
        return;
      }
      this.gems += 2;
      this.commitRun(false);
      const marks = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      this.starMarks = marks;
      const backChapter = { chapterId: this.spec.chapterId, stage: this.spec.index };
      const storyChapter = storyAfterBoss(this.spec, this.bossId);
      if (storyChapter && storyCanTrigger(this.meta, storyChapter)) backChapter.story = storyChapter;
      this.showOverlay(
        this.spec.chapterName + ' ' + this.spec.index + ' 关 通关' + (this.tier !== 'normal' ? ' · ' + this.tierName : ''),
        marks + ' · 击杀 ' + this.kills + ' · 金币 ' + this.coins + ' · 宝石 +' + this.gems,
        '点击 / Enter 回地图',
        backChapter,
      );
      return;
    }
    this.gems += 5;
    this.commitRun(true);
    this.showOverlay('通关',
      '击杀 ' + this.kills + ' · 金币 ' + this.coins + ' · 宝石 +' + this.gems + ' · 剩 ' + this.hp + ' 血');
  }

  /* 特殊关首通的非宝石奖励：图纸 / 称号 / 支线标记，统一走 patchSave 的白名单清洗 */
  applySpecialReward(reward) {
    if (!reward) return;
    const patch = {};
    if (reward.blueprint) {
      const list = (this.meta.blueprints || []).slice();
      if (!list.includes(reward.blueprint)) list.push(reward.blueprint);
      patch.blueprints = list;
    }
    if (reward.title) {
      const list = (this.meta.titles || []).slice();
      if (!list.includes(reward.title)) list.push(reward.title);
      patch.titles = list;
    }
    if (reward.flag) {
      const flags = Object.assign({}, this.meta.flags || {});
      flags[reward.flag] = 1;
      patch.flags = flags;
    }
    if (Object.keys(patch).length) this.meta = patchSave(patch);
  }

  /* 终章收束：星火炸开 + 白闪，粒子压在结算压暗层之上 */
  finalFx() {
    this.cameras.main.flash(620, 255, 240, 210);
    this.shake(520, 0.018);
    for (let i = 0; i < 22; i++) {
      const a = (Math.PI * 2 / 22) * i + Phaser.Math.FloatBetween(-0.08, 0.08);
      const rr = Phaser.Math.Between(70, 190);
      const star = this.add.image(S.W / 2, S.H / 2, 'dust', i % 7)
        .setScrollFactor(0).setScale(Phaser.Math.FloatBetween(0.8, 1.8))
        .setTint(Phaser.Math.RND.pick([0xffe8b0, 0xffd8ff, 0xc8e8ff]))
        .setDepth(895).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({
        targets: star,
        x: S.W / 2 + Math.cos(a) * rr,
        y: S.H / 2 + Math.sin(a) * rr,
        alpha: 0,
        duration: Phaser.Math.Between(700, 1050),
        delay: i * 18,
        ease: 'Quad.easeOut',
        onComplete: () => star.destroy(),
      });
    }
  }

  showOverlay(title, sub, hint, back) {
    this.dim(true);
    this.overlayBack = back || null;
    const ow = 460, oh = 150;
    const panel = screenPanel(this, {
      x: (S.W - ow) / 2, y: (S.H - oh) / 2, w: ow, h: oh, variant: 'base', depth: 900,
    });
    const t1 = hudText(this, S.W / 2, S.H / 2 - 45, title, 'h1', {
      color: UI.text.heading, origin: [0.5, 0], background: null, depth: 901,
    });
    const t2 = hudText(this, S.W / 2, S.H / 2 - 2, sub, 'body', {
      color: UI.text.body, origin: [0.5, 0], background: null, depth: 901,
      wordWrap: { width: ow - 40 }, align: 'center',
    });
    const t3 = hudText(this, S.W / 2, S.H / 2 + 30, hint || '点击或按 R 重开', 'body', {
      color: UI.text.muted, origin: [0.5, 0], background: null, depth: 901,
    });
    this.overlay = [panel.container, t1, t2, t3];
    this.showAchToasts();
  }

  /* 结算后新解锁的成就：顶部右侧逐条浮出，不挡结算按钮 */
  showAchToasts() {
    if (this.achToastShown) return;
    this.achToastShown = true;
    const list = this.newAch || [];
    const shown = list.slice(0, 6);
    shown.forEach((a, i) => {
      const t = hudText(this, S.W - 12, 58 + i * 20, '成就 · ' + a.name, 'body', {
        color: '#ffe9b0', origin: [1, 0], background: UI.hud.bgSoft,
        padding: { x: 6, y: 3 }, depth: 940,
      });
      t.setAlpha(0);
      this.tweens.add({ targets: t, alpha: 1, duration: 220, delay: 160 + i * 120 });
      this.time.delayedCall(2100 + i * 160, () => {
        this.tweens.add({ targets: t, alpha: 0, duration: 260, onComplete: () => t.destroy() });
      });
    });
    if (list.length > shown.length) {
      const t = hudText(this, S.W - 12, 58 + shown.length * 20, '成就 +' + (list.length - shown.length) + ' 条', 'body', {
        color: '#ffe9b0', origin: [1, 0], background: UI.hud.bgSoft,
        padding: { x: 6, y: 3 }, depth: 940,
      });
      this.time.delayedCall(2400, () => t.destroy());
    }
  }

  /* 一局结束才写盘：金币与击杀累加，最深取大值，通关次数单独计 */
  commitRun(cleared) {
    if (this.committed) return;
    this.committed = true;
    const m = this.meta || loadSave();
    const depth = Math.max(m.bestRoom, this.room.idx + 1);
    const marks = {};
    if (this.spec && this.won) {
      if (this.hitsTaken === 0) marks.noHit = Object.assign({}, m.noHit || {}, { [this.spec.key]: 1 });
      if (!this.usedRest) marks.noRest = Object.assign({}, m.noRest || {}, { [this.spec.key]: 1 });
    }
    this.meta = patchSave({
      coins: m.coins + this.coins,
      kills: m.kills + this.kills,
      resources: (m.resources || 0) + this.resourceCount,
      bestRoom: depth,
      // 章节关不涨周目：只有终章通关（或无章节的老模式）才 +1
      wins: m.wins + (cleared && (!this.spec || this.spec.chapterId === 'final') ? 1 : 0),
      cycle: m.cycle + (cleared && (!this.spec || this.spec.chapterId === 'final') ? 1 : 0),
      gem: (m.gem || 0) + this.gems,
      ...marks,
    });
    const A = evaluateAchievements(this.meta);
    this.meta = A.meta;
    this.newAch = A.unlocked;
    this.achToastShown = false;
    this.updateHud();
  }

  restart() {
    this.committed = false;
    this.bolts.forEach((b) => b.spr.destroy());
    this.scene.restart({ char: this.charId, stage: this.stageData, difficulty: this.tier });
  }

  /* ---------- 过门 ---------- */
  tryExit(dir, force) {
    const room = this.room;
    if (!room.doors[dir]) return false;
    if (!room.cleared && this.enemiesAlive() > 0 && !force) return false;
    room.cleared = true;
    this.enterRoom(room.doors[dir], dir);
    return true;
  }

  checkDoors() {
    const p = this.player, m = 22;
    const midY = Math.abs(p.y - RH / 2) < TILE * 1.7;
    const midX = Math.abs(p.x - RW / 2) < TILE * 1.7;
    if (p.x < m && midY) this.tryExit('l');
    else if (p.x > RW - m && midY) this.tryExit('r');
    else if (p.y < m && midX) this.tryExit('u');
    else if (p.y > RH - m && midX) this.tryExit('d');
  }

  /* ---------- HUD 与输入 ---------- */
  /* 章节模式显示"章 关-房"，老模式显示"第 x/y 间"；两者都短到不挤出 640 宽 */
  roomLabel() {
    if (this.spec && this.spec.special) {
      return this.spec.chapterName + ' · 房 ' + (this.room.idx + 1) + '/' + this.roomTotal;
    }
    if (this.spec) {
      return this.spec.chapterName + ' ' + this.spec.index + ' · 房 ' + (this.room.idx + 1) + '/' + this.roomTotal;
    }
    return '第 ' + (this.room.idx + 1) + '/' + this.roomTotal + ' 间';
  }

  buildHud() {
    this.rebuildHearts();
    this.info = hudText(this, 8, 34, '', 'body', {
      color: UI.text.primary, background: UI.hud.bg, padding: { x: 6, y: 4 }, depth: 800,
    });
    this.hint = hudText(this, 10, S.H - 22, 'WASD 移动 · 空格 攻击 · Q 技能 · 拾取武器自动换装 · M 静音', 'body', {
      color: UI.text.body, background: UI.hud.bgClear, padding: { x: 5, y: 3 }, depth: 800,
    });
    this.skillText = hudText(this, 10, S.H - 46, '', 'body', {
      color: UI.text.info, background: UI.hud.bgSoft, padding: { x: 5, y: 3 }, depth: 800,
    });
    this.skill2Text = hudText(this, 10, S.H - 68, '', 'body', {
      color: UI.text.muted, background: UI.hud.bgSoft, padding: { x: 5, y: 3 }, depth: 800,
    });
    this.upgText = hudText(this, S.W - 10, 36, '', 'body', {
      color: UI.text.gold, origin: [1, 0], background: UI.hud.bgClear,
      padding: { x: 4, y: 2 }, depth: 800,
    });
    this.metaText = hudText(this, S.W - 10, 12, '', 'body', {
      color: UI.text.muted, origin: [1, 0], background: UI.hud.bgSoft,
      padding: { x: 5, y: 3 }, depth: 800,
    });
    this.timerText = this.timeLimit ? hudText(this, S.W - 10, 54, '', 'body', {
      color: UI.text.heading, origin: [1, 0], background: UI.hud.bg,
      padding: { x: 6, y: 3 }, depth: 801,
    }) : null;
    // 武器行：图标 2× 保证在 16px 图标上也认得出形状，底色加深以免压在墙上糊掉
    this.weaponIcon = this.add.image(20, 78, this.weapon.icon)
      .setScrollFactor(0).setDepth(800).setScale(2);
    if (this.fistMode) this.weaponIcon.setVisible(false);
    this.weaponName = hudText(this, 32, 70, this.weaponLabel(this.weapon.name), 'body', {
      color: UI.text.primary, background: UI.hud.bg, padding: { x: 6, y: 3 }, depth: 800,
    });
    if (this.fireEnchant) {
      this.hand.setTint(0xffb066);
      this.weaponName.setColor('#ffb36b');
    }
    this.promptT = hudText(this, 0, 0, '', 'body', {
      color: UI.text.heading, origin: [0.5, 1], background: UI.hud.bgSoft,
      padding: { x: 4, y: 2 }, depth: 850,
    }).setVisible(false);
    this.fitHint();
    this.fitInfo();
    this.scale.on('resize', (gs) => {
      this.hint.setPosition(10, gs.height - 20);
      this.fitHint();
      this.fitInfo();
    });
  }

  /* 心数跟着血量上限走：上限 17 是 5 颗（最后一颗半格），上限 24 是 6 颗 */
  rebuildHearts() {
    if (this.hearts) this.hearts.forEach((h) => h.destroy());
    this.hearts = [];
    const n = Math.max(1, Math.ceil(this.maxHp() / 4));
    for (let i = 0; i < n; i++) {
      this.hearts.push(this.add.image(10 + i * 18, 10, 'heart', 4)
        .setScrollFactor(0).setOrigin(0).setScale(1.1).setDepth(800));
    }
  }

  /* 窄屏时把提示条等比缩进去，别被裁掉 */
  fitHint() {
    const w = this.scale.width || S.W;
    this.hint.setScale(this.hint.width > w - 20 ? (w - 20) / this.hint.width : 1);
  }

  /* 竖屏 360 宽时信息条比屏幕还长：先缩字，不裁内容 */
  fitInfo() {
    if (!this.info) return;
    const w = this.scale.width || S.W;
    this.info.setScale(this.info.width > w - 16 ? (w - 16) / this.info.width : 1);
  }

  bindInput() {
    this.input.keyboard.on('keydown-ESC', () => {
      // 事件 / 商店 / 篝火面板先关面板，避免暂停叠在面板上；天赋必须选一张，不响应 ESC
      if (this.panelOpen) {
        if (this.panel && this.panel.cards) return;
        this.closePanel();
        return;
      }
      this.togglePause();
    });
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('W,A,S,D');
    this.input.keyboard.on('keydown-SPACE', () => {
      if (this.talking) { this.dlgAdvance(); return; }
      if (this.panelOpen) return;
      this.attack();
    });
    this.input.keyboard.on('keydown-E', () => {
      if (this.talking) { this.dlgAdvance(); return; }
      if (this.panelOpen) return;
      this.interact();
    });
    this.input.keyboard.on('keydown-Q', () => this.castSkill());
    this.input.keyboard.on('keydown-X', () => this.castSkill2());
    this.input.keyboard.on('keydown-J', () => this.attack());
    this.input.keyboard.on('keydown-K', () => this.attack());
    this.input.keyboard.on('keydown-R', () => { if ((this.dead || this.won) && !this.spec) this.restart(); });
    this.input.keyboard.on('keydown-ENTER', () => {
      if (this.spec && (this.dead || this.won)) { NAV.reset('map'); this.scene.start('map', this.overlayBack); }
    });
    this.input.keyboard.on('keydown-M', () => {
      const m = toggleMute();
      this.meta = patchSave({ muted: m });
      this.updateHud();
    });
    const unlockOnce = () => {
      unlockMusic();
      this.input.keyboard.off('keydown', unlockOnce);
      this.input.off('pointerdown', unlockOnce);
    };
    this.input.keyboard.on('keydown', unlockOnce);
    this.input.on('pointerdown', unlockOnce);

    this.ring = this.add.graphics().setScrollFactor(0).setDepth(700);
    this.input.on('pointerdown', (p) => {
      if (this.touchCtl && this.touchCtl.hitTest(p.x, p.y)) return;
      if (this.talking) { this.dlgAdvance(); return; }
      if (this.panelOpen || this.paused) return;
      if (this.dead || this.won) { if (this.spec) { NAV.reset('map'); this.scene.start('map', this.overlayBack); } else this.restart(); return; }
      // G5-39：触屏点可交互件 = 按 E。判定走屏幕命中框 + 玩家距离，隔空点按不会生效。
      if (this.touchCtl) {
        const hit = this.tapPropAt(p.x, p.y);
        if (hit) { this.interactWith(hit); return; }
      }
      this.press = { x: p.x, y: p.y, t: this.time.now };
      this.stick = { active: true, ox: p.x, oy: p.y, dx: 0, dy: 0 };
    });
    this.input.on('pointermove', (p) => {
      if (!this.stick.active) return;
      const v = new Phaser.Math.Vector2(p.x - this.stick.ox, p.y - this.stick.oy);
      const limit = Math.min(this.scale.width, this.scale.height) * 0.18;
      const len = v.length();
      if (len > 10) {
        const mag = Math.min(len, limit);
        v.normalize();
        this.stick.dx = (v.x * mag) / limit;
        this.stick.dy = (v.y * mag) / limit;
      } else {
        this.stick.dx = 0; this.stick.dy = 0;
      }
    });
    const release = (p) => {
      if (this.press && !this.dead && !this.won && !this.paused) {
        const dt = this.time.now - this.press.t;
        const moved = Phaser.Math.Distance.Between(p.x, p.y, this.press.x, this.press.y);
        if (dt < 320 && moved < 26) this.attack();
      }
      this.press = null;
      this.stick = { active: false, ox: 0, oy: 0, dx: 0, dy: 0 };
      this.ring.clear();
    };
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
    this.input.addPointer(1);

    if (isTouchDevice()) {
      this.touchCtl = new TouchControls(this, {
        attack: () => {
          if (!this.talking && !this.panelOpen && !this.dead && !this.won) this.attack();
        },
        skill: () => {
          if (!this.talking && !this.panelOpen && !this.dead && !this.won) this.castSkill();
        },
        skill2: () => {
          if (!this.talking && !this.panelOpen && !this.dead && !this.won) this.castSkill2();
        },
        interact: () => {
          if (!this.talking && !this.panelOpen && !this.dead && !this.won) this.interact();
        },
        pause: () => this.togglePause(),
      });
      this.events.once('shutdown', () => {
        if (this.touchCtl) { this.touchCtl.destroy(); this.touchCtl = null; }
      });
    }
  }

  /* 顿帧入口：表现层（fx.js）通过它把世界、补间、动画一起冻住 */
  hitStop(ms) { fxHitStop(this, ms); }

  /* ---------- 主循环 ---------- */
  update(_t, dtRaw) {
    if (this.touchCtl) this.touchCtl.setEnabled(!this.paused && !this.talking && !this.panelOpen && !this.dead && !this.won);
    // G5-48：补发被面板/对话挡掉的三选一（见 offerTalent）
    const td = this.talentDeferred;
    if (td) {
      const sameRoom = this.room && this.room.idx === td.roomIdx
        && (!this.spec || this.spec.key === td.key);
      if (!sameRoom || this.time.now > td.until) this.talentDeferred = null;
      else if (!this.panelOpen && !this.talking && !this.paused) {
        this.talentDeferred = null;
        this.offerTalent();
      }
    }
    if (this.paused) return;
    // 卡帧保护：浏览器切后台/追帧时 delta 会飙到几百毫秒，不夹住会把无敌帧一帧烧完
    const dt = Math.min(dtRaw, 50);
    const d = new Phaser.Math.Vector2(0, 0);
    if (!this.dead && !this.won) {
      if (this.cursors.left.isDown || this.keys.A.isDown) d.x -= 1;
      if (this.cursors.right.isDown || this.keys.D.isDown) d.x += 1;
      if (this.cursors.up.isDown || this.keys.W.isDown) d.y -= 1;
      if (this.cursors.down.isDown || this.keys.S.isDown) d.y += 1;
      d.x += this.stick.dx;
      d.y += this.stick.dy;
    }

    if (this.talking || this.panelOpen) { this.updateHud(); return; }
    if (this.freeze > 0) {
      this.freeze -= dt;
      if (this.freeze <= 0) { this.freeze = 0; resumeStop(this); }
      this.updateHud();
      return;
    }

    this.player.setDepth(500 + this.player.y / 1000);

    if (this.player.kb) {
      this.moveActor(this.player, this.player.kb.x * (dt / 1000), this.player.kb.y * (dt / 1000), 10);
      this.player.kb.scale(Math.pow(0.0025, dt / 1000));
      if (this.player.kb.lengthSq() < 1) this.player.kb = null;
    }
    if (!this.dead && !this.won) this.applyEnvForces(dt);

    if (!this.dead && !this.won && d.lengthSq() > 0.01) {
      d.normalize();
      const slow = 1 - Math.max(0, this.atkAt + 160 - this.time.now) / 160 * 0.35;
      const webbed = this.time.now < this.slowUntil ? 0.6 : 1;   // 网住 -40%
      const spd = this.moveSpeed() * slow * webbed * this.envSpeedMul() * (dt / 1000);
      this.moveActor(this.player, d.x * spd, d.y * spd, 10);
      const dir = Math.abs(d.x) > Math.abs(d.y) ? (d.x > 0 ? 'right' : 'left') : (d.y > 0 ? 'down' : 'up');
      if (dir !== this.facing) {
        this.facing = dir;
        this.player.play('p-' + this.char.skin + '-walk-' + dir);
      } else if (!this.player.anims.isPlaying) {
        this.player.play('p-' + this.char.skin + '-walk-' + dir);
      }
    } else if (!this.dead && !this.won && this.player.anims.isPlaying) {
      this.player.stop();
      this.player.setFrame(DIRS[this.facing]);
      this.player.play('p-' + this.char.skin + '-idle-' + this.facing);
    }

    if (this.iframe > 0) {
      this.iframe -= dt;
      this.player.setAlpha(this.iframe > 0 && Math.floor(this.iframe / 90) % 2 ? 0.45 : 1);
      if (this.iframe <= 0) this.player.setAlpha(1);
    }

    // 敌人
    this.enemies.forEach((e) => {
      if (e.hp <= 0) return;
      const s = e.spr;
      if (e.flash > 0) {
        e.flash -= dt;
        if (e.flash <= 0) { s.setAlpha(1); if (e.type !== 'boss') s.clearTint(); }
      }

      if (e.kb.lengthSq() > 1) {
        this.moveActor(s, e.kb.x * (dt / 1000), e.kb.y * (dt / 1000), e.half);
        e.kb.scale(Math.pow(0.002, dt / 1000));
      } else if (e.type === 'boss') {
        this.updateBoss(e, dt);
      } else {
        this.updateFoe(e, dt);
      }
      s.setDepth(2 + s.y / 1000);

      // Boss 只有明确的攻击窗口能伤人，蓄力时贴上去不掉血
      const canHurt = e.type === 'boss'
        ? (e.bossKind === 'racoon'
          ? (e.phase === 'swipeHit')
          : (e.bossKind === 'tengu'
            ? (e.phase === 'dive')
            : (e.bossKind === 'spirit'
              ? (e.phase !== 'blinkOut' && e.phase !== 'blinkIn' && e.phase !== 'roar')
              : (e.bossKind === 'demon'
                ? (e.phase === 'charge')
                : (e.phase === 'lunge' || e.phase === 'charge' || e.phase === 'slashHit')))))
        : !e.invuln;
      if (canHurt && !this.dead && !this.won) {
        const hitR = e.type === 'boss'
          ? (e.bossKind === 'tengu' || e.bossKind === 'spirit' || e.bossKind === 'demon' ? (e.half || 24) + 8 : 34)
          : 24;
        if (Phaser.Math.Distance.Between(s.x, s.y, this.player.x, this.player.y) < hitR) {
          this.hurtPlayer(s.x, s.y, e.dmg);
        }
      }
    });

    this.updateShots(dt);
    this.updateBolts(dt);
    this.updateZones(dt);
    this.updateFireRain(dt);
    this.updateHand();

    // 分离
    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      if (a.hp <= 0) continue;
      for (let j = i + 1; j < this.enemies.length; j++) {
        const b = this.enemies[j];
        if (b.hp <= 0) continue;
        const dx = b.spr.x - a.spr.x, dy = b.spr.y - a.spr.y;
        const d2 = dx * dx + dy * dy;
        const rr = a.half + b.half;
        if (d2 < rr * rr && d2 > 0.01) {
          const dd = Math.sqrt(d2), push = (rr - dd) * 0.5;
          a.spr.x -= (dx / dd) * push; a.spr.y -= (dy / dd) * push;
          b.spr.x += (dx / dd) * push; b.spr.y += (dy / dd) * push;
        }
      }
    }

    // 拾取
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const it = this.drops[i];
      if (it.lock > this.time.now) continue;
      if (Phaser.Math.Distance.Between(it.spr.x, it.spr.y, this.player.x, this.player.y) < 22
        && !this.dead && !this.won) {
        if (it.kind === 'coin') {
          // 金币倍率可能是 0.5，不能直接四舍五入（0.5 会变成 1，等于没减），攒够整数再结算
          this.coinAcc = (this.coinAcc || 0) + Math.max(0, (1 + this.mods.coinBonus) * this.mods.coinMul);
          const whole = Math.floor(this.coinAcc);
          this.coinAcc -= whole;
          this.coins += whole;
          playAct(this, 'pickup', it.spr.x, it.spr.y);
          this.sfx.coin.play({ rate: Phaser.Math.FloatBetween(0.95, 1.1) });
        } else if (it.kind === 'upg') {
          this.upg[it.up] += 1;
          this.resourceCount += 1;
          this.sfx.bonus.play({ rate: 1.15, volume: 0.8 });
          this.floatText(this.player.x, this.player.y - 22, UPG_NAME[it.up] + ' +1', '#ffd479');
        } else if (it.kind === 'weapon') {
          const old = this.weapon;
          this.equipWeapon(it.id);
          this.sfx.bonus.play({ rate: 1.3, volume: 0.7 });
          playAct(this, 'upgrade', this.player.x, this.player.y - 6);
          // 旧武器留在脚下，取回就能换回去（swapKeepOld 可关）
          if (this.W.global.swapKeepOld) {
            this.dropItem(this.player.x - 16, this.player.y + 6, 'weapon', null, old.id);
            this.drops[this.drops.length - 1].lock = this.time.now + 700;
          }
          it.spr.destroy();
          this.drops.splice(i, 1);
          continue;
        } else if (it.kind === 'key') {
          this.keyCount += 1;
          this.resourceCount += 1;
          this.sfx.bonus.play({ rate: 1.25, volume: 0.75 });
          playAct(this, 'pickup', it.spr.x, it.spr.y);
          this.floatText(this.player.x, this.player.y - 22, '钥匙 +1', '#ffd479');
        } else {
          this.hp = Math.min(this.maxHp(), this.hp + CFG.healAmount);
          this.resourceCount += 1;
          this.sfx.coin.play({ rate: 0.8 });
        }
        it.spr.destroy();
        this.drops.splice(i, 1);
      }
    }

    // 清尸体
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hp <= 0 && e.spr.alpha <= 0.02) {
        e.spr.destroy();
        if (e.aura) { e.aura.destroy(); e.aura = null; }
        this.enemies.splice(i, 1);
      }
    }

    // 清房判定 → 开门
    const gateShut = this.room.type === 'gate' && !this.room.gateOpen;
    if (!this.room.cleared && this.enemiesAlive() === 0 && !this.room.isBoss && !gateShut) {
      this.room.cleared = true;
      // 每间战斗房清场至少掉 1 金币：保证第一次篝火/商店至少有基础经济，不让回血完全靠运气。
      if (!this.room.clearCoin) {
        this.room.clearCoin = true;
        this.dropItem(RW / 2, RH / 2, 'coin');
      }
      if (Math.random() < CFG.upgrades.dropChance) {
        this.dropItem(this.player.x + 26, this.player.y - 10, 'upg', this.rollUpgrade());
      }
    }
    this.refreshDoorLocks();
    this.checkDoors();

    this.ring.clear();
    if (this.stick.active) {
      const limit = Math.min(this.scale.width, this.scale.height) * 0.18;
      this.ring.lineStyle(1, 0xffffff, 0.3).strokeCircle(this.stick.ox, this.stick.oy, limit);
      this.ring.fillStyle(0xffffff, 0.45)
        .fillCircle(this.stick.ox + this.stick.dx * limit, this.stick.oy + this.stick.dy * limit, 4);
    }

    this.updatePrompt();
    this.updateCameraLook(dt);
    this.updateHud();
  }

  /* 镜头朝面朝方向轻微前瞻，转身时平滑过渡 */
  updateCameraLook(dt) {
    const v = VEC[this.facing];
    const k = 1 - Math.pow(0.004, dt / 1000);
    this.camLook.x += (-v[0] * CFG.camLookAhead - this.camLook.x) * k;
    this.camLook.y += (-v[1] * CFG.camLookAhead * 0.8 - this.camLook.y) * k;
    this.cameras.main.setFollowOffset(this.camLook.x, this.camLook.y);
  }

  updateHud() {
    if (this.upgText) {
      const u = this.upg;
      this.upgText.setVisible(u.power + u.speed + u.atk > 0);
      this.upgText.setText(`攻+${u.power} 速+${u.speed} 频+${u.atk}`);
    }
    if (this.metaText) {
      const m = this.meta || loadSave();
      const tier = this.spec ? (' · ' + this.tierName) : '';
      this.metaText.setText(`第 ${this.cycle} 周目${tier} · 累计 ${m.coins} 金币 · 最深 ${m.bestRoom}/${this.roomTotal || 6}`);
    }
    if (this.skillText) {
      const K = this.char.skill;
      const left = Math.max(0, K.cd - (this.time.now - this.skillAt));
      const cdTxt = left > 0 ? ' ' + Math.ceil(left / 1000) + 's' : '';
      this.skillText.setText('Q ' + K.name + cdTxt);
      this.skillText.setColor(left > 0 ? UI.text.muted : UI.text.info);
    }
    if (this.skill2Text) {
      const K2 = this.char.skill2;
      if (!K2 || !this.skill2Unlocked) {
        this.skill2Text.setText('X 第二技能 · 未掌握');
        this.skill2Text.setColor(UI.text.muted);
      } else {
        const left2 = Math.max(0, K2.cd - (this.time.now - this.skill2At));
        const cd2 = left2 > 0 ? ' ' + Math.ceil(left2 / 1000) + 's' : '';
        this.skill2Text.setText('X ' + K2.name + cd2);
        this.skill2Text.setColor(left2 > 0 ? UI.text.muted : UI.text.gold);
      }
    }
    if (this.guardAura) {
      this.guardAura.setVisible(this.time.now < this.guardUntil);
      this.guardAura.setPosition(this.player.x, this.player.y + 6);
    }
    let wantHint = this.touchCtl
      ? '拖拽移动 · 右下按键 攻击 / Q / X / E'
      : (isMuted() ? '已静音 · 按 M 恢复 · 空格 攻击 · Q 技能 · X 二技能' : 'WASD 移动 · 空格 攻击 · Q 技能 · X 二技能 · 拾取武器自动换装 · M 静音');
    if (this.fistMode) wantHint = this.touchCtl
      ? '拖拽移动 · 右下按键出拳 / Q / X · 本关赤手空拳'
      : 'WASD 移动 · 空格 出拳 · Q 技能 · X 二技能 · 本关赤手空拳';
    if (this.noCoinRule && !this.fistMode) wantHint += ' · 本关不掉金币';
    if (this.brazierTotal) wantHint += ' · 火盆 ' + this.braziersLit + '/' + this.brazierTotal;
    if (this.hint && this.hint.text !== wantHint) { this.hint.setText(wantHint); this.fitHint(); }
    this.hearts.forEach((h, i) => {
      const left = Math.max(0, Math.min(4, Math.min(this.hp, this.maxHp()) - i * 4));
      h.setFrame(left);
      h.setVisible(this.maxHp() - i * 4 > 0);
    });
    this.info.setText(
      this.roomLabel() + ' · 击杀 ' + this.kills
      + ' · 金币 ' + this.coins + ' · 宝石 ' + this.gems + ' · 钥匙 ' + this.keyCount + ' · HP ' + this.hp + '/' + this.maxHp()
    );
    this.fitInfo();
    this.updateTimerHud();
    this.syncShelfTags();

    // 精英光环跟着走，怪物死了就藏起来（sprite 由清尸循环销毁）
    this.enemies.forEach((e) => {
      if (!e.aura) return;
      e.aura.setVisible(e.hp > 0);
      e.aura.setPosition(e.spr.x, e.spr.y + 10);
    });

    if (this.room) this.room.dropState = this.drops.map((d) => ({ kind: d.kind, x: d.baseX, y: d.baseY, up: d.up, id: d.id }));

    const boss = this.enemies.find((e) => e.type === 'boss' && e.hp > 0);
    if (boss && this.bossBar && this.bossBarBg) {
      const cam = this.cameras.main;
      this.bossBarBg.setPosition(cam.width / 2, cam.height - 26);
      this.bossBar.setPosition(cam.width / 2 - 104, cam.height - 26);
      this.bossBar.setSize(208 * Math.max(0, boss.hp / boss.maxHp), 4);
    } else if (this.bossBar) {
      this.bossBar.setVisible(false);
      this.bossBarBg.setVisible(false);
    }

    window.__state = {
      hp: this.hp, kills: this.kills, coins: this.coins, gems: this.gems, weapon: this.weapon.id, cycle: this.cycle,
      room: this.roomKey, roomType: this.room.type || 'battle', keys: this.keyCount,
      slowUntil: Math.round(this.slowUntil || 0), zones: (this.zones || []).length,
      bossKind: this.bossKind || '', bossId: this.bossId || '',
      talents: this.talents.slice(), maxHp: this.maxHp(),
      roomIdx: this.room.idx + 1, total: this.roomTotal,
      stageKey: this.spec ? this.spec.key : '', stageName: this.spec ? (this.spec.chapterName + ' ' + this.spec.index) : '',
      stageRooms: this.spec ? this.spec.rooms : 0, stageDiff: +this.stageMul.toFixed(2), usedRest: !!this.usedRest,
      fireEnchant: !!this.fireEnchant, fireBonus: this.fireEnchant ? CFG.fireEnchantDmg : 0,
      cleared: this.room.cleared, isBoss: this.room.isBoss,
      doors: Object.keys(this.room.doors), entry: this.entry,
      enemies: this.enemiesAlive(), drops: this.drops.length,
      enemyList: this.enemies.filter((e) => e.hp > 0).map((e) => [Math.round(e.spr.x), Math.round(e.spr.y), e.kind || e.type, e.affix || '', !!e.cycleAffix]),
      bossHp: (this.enemies.find((e) => e.type === 'boss') || {}).hp,
      bossPhase: (this.enemies.find((e) => e.type === 'boss') || {}).phase,
      bossPhase2: !!(this.enemies.find((e) => e.type === 'boss') || {}).phase2,
      shots: this.shots.length,
      kinds: this.enemies.filter((e) => e.hp > 0).map((e) => e.kind || e.type),
      upg: { ...this.upg },
      bossX: Math.round((this.enemies.find((e) => e.type === 'boss') || {}).spr ? this.enemies.find((e) => e.type === 'boss').spr.x : -1),
      bossY: Math.round((this.enemies.find((e) => e.type === 'boss') || {}).spr ? this.enemies.find((e) => e.type === 'boss').spr.y : -1),
      dropList: this.drops.map((d) => ({ k: d.kind, x: Math.round(d.baseX), y: Math.round(d.baseY) })),
      dead: this.dead, won: this.won, iframe: Math.round(this.iframe),
      freeze: Math.round(this.freeze), freezePaused: !!this.freezePaused,
      px: Math.round(this.player.x), py: Math.round(this.player.y),
      camX: Math.round(this.cameras.main.scrollX), camY: Math.round(this.cameras.main.scrollY),
      w: this.scale.width, h: this.scale.height,
    };
  }
}
