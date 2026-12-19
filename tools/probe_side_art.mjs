/* G5-80 / BATCH118：支线美术身份继承全量复核（升级 G5-52 的 probe_side_art）
 * 6 条有母章的支线逐房检查：
 *   - 地形套件：地板 / 墙体 / 墙脚阴影
 *   - 首房引路人：立绘 + 名牌 + 开场白
 *   - 宝箱 / 石龛 / 休息点（贴图 + 动画 + 面板标题）/ 火盆
 *   - 商店整组：摊主 / 吊牌 / 店名 / 摊前顾客（立绘 + 名牌）/ 棚体碰撞盒 / 面板标题
 *   - Boss 房：母章石台 + 试炼印（G5-27 的既有决定）
 * 无母章的隐藏关（无光回廊）作为对照：artChapter 为空，通用地板 / 引路人 / 杂货摊 / 试炼印。
 *
 * 用法：
 *   node tools/probe_side_art.mjs
 *   BASE_URL=https://elijah-lin-dancer.github.io/game-dev node tools/probe_side_art.mjs
 *   SINGLE=1 PAGE_PATH=/web/game.html OUT_JSON=docs/audit/G580-SINGLE.json node tools/probe_side_art.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const PW = '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const CHROME = '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const OUT = resolve(process.env.SHOT_DIR || 'docs/revamp/playtest');
const OUT_JSON = resolve(process.env.OUT_JSON || 'docs/audit/G580-SIDE-ART.json');
const PAGE_PATH = process.env.PAGE_PATH || '/index.html';
const SINGLE = !!process.env.SINGLE;
const VP = Number(process.env.VP || 960);
mkdirSync(OUT, { recursive: true });
const PROXY_ARG = /127\.0\.0\.1|localhost/.test(BASE) ? ['--no-proxy-server'] : [];
const TAG = process.env.TAG || 'g580';

/* 每条支线的期望：母章美术键。guide 取母章 GUIDE_PROFILE；终章（final）没有引路人档案，仍走通用 villager。 */
const CASES = [
  {
    id: 'firefly', parent: 'bamboo', floor: 'floor-bamboo', wall: 'bambooWall', shadow: 'bambooShadow',
    guide: { tex: 'bambooHermit', name: '竹隐', line0: '雾里有脚步声，跟紧竹节。' },
    rooms: {
      treasure: { tex: 'bambooChest' },
      shrine: { tex: 'bambooShrine' },
      shop: {
        vendor: 'bambooShop', sign: 'shopSignBamboo', name: 'shopNameBamboo',
        customer: 'bambooCustomer', customerName: '挑茶客', title: '竹棚茶摊',
      },
    },
    dais: 'bossDaisBamboo',
  },
  {
    id: 'cellar', parent: 'fort', floor: 'floor-fort', wall: 'fortWall', shadow: 'fortShadow',
    // G5-58 之后旧堡有了守堡人老栓；G5-52 的探针还写着 villager，本批修正
    guide: { tex: 'fortGuide', name: '守堡人老栓', line0: '墙根的风会割人，跟紧我的灯。' },
    rooms: {
      shop: {
        vendor: 'fortShop', sign: 'shopSignFort', name: 'shopNameFort',
        customer: 'fortCustomer', customerName: '拾荒客', title: '拾荒摊',
      },
    },
    dais: 'bossDaisFort',
  },
  {
    id: 'caravan', parent: 'desert', floor: 'floor-desert', wall: 'desertWall', shadow: 'desertShadow',
    guide: { tex: 'desertNomad', name: '沙婆阿砾', line0: '沙海的风会抹平脚印。' },
    rooms: {
      treasure: { tex: 'desertChest' },
      rest: { tex: 'desertRest', anim: 'desert-rest-burn', title: '沙炕暖灶' },
    },
    dais: 'bossDaisDesert',
  },
  {
    id: 'ship', parent: 'sunken', floor: 'floor-sunken', wall: 'sunkenWall', shadow: 'sunkenShadow',
    guide: { tex: 'mireKeeper', name: '守泽人阿芦', line0: '水底的声音慢半拍。' },
    rooms: {
      rest: { tex: 'sunkenRest', anim: 'sunken-rest-burn', title: '暖泉石池' },
    },
    dais: 'bossDaisSunken',
  },
  {
    id: 'forge', parent: 'lava', floor: 'floor-lava', wall: 'lavaWall', shadow: 'lavaShadow',
    guide: { tex: 'volcanoSmith', name: '熔匠赤砧', line0: '炉火只认铁，不认路。' },
    rooms: {
      brazier: { tex: 'forgeBrazier', count: 3 },
    },
    dais: 'bossDaisLava',
  },
  {
    id: 'epilogue', parent: 'final', floor: 'floor-final', wall: 'skyWall', shadow: 'skyShadow',
    // 终章没有 GUIDE_PROFILE（主线终章是单 Boss 房，不设引路人），支线仍走 story.npc.guide
    guide: { tex: 'villager', name: '引路人', line0: '你来得正好。这座地牢每天都会重新长出来一次。' },
    rooms: {
      rest: { tex: 'skyRest', anim: 'sky-rest-burn', title: '星火堆' },
    },
    dais: 'bossDaisSky',
  },
];

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu', ...PROXY_ARG] });
const report = { at: new Date().toISOString(), base: BASE, page: PAGE_PATH, single: SINGLE, vp: VP, cases: [], hidden: null, allPass: false };
const bad = [];

async function boot(page) {
  // Pages 冷启动 / 部署窗口偶尔 >30s，最多试 3 次
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await page.goto(`${BASE}${PAGE_PATH}?debug=1`, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await page.waitForFunction(() => window.__game && window.__chaptersData, null, { timeout: 60000 });
      await page.evaluate(() => localStorage.clear());
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 45000 });
      await page.waitForFunction(() => window.__game && window.__chaptersData, null, { timeout: 60000 });
      return;
    } catch (e) {
      console.error(`boot attempt ${attempt + 1} failed: ${String(e).split('\n')[0]}`);
    }
  }
  throw new Error(`boot failed: ${BASE}${PAGE_PATH}`);
}
async function enterSpecial(page, id) {
  await page.evaluate((sid) => {
    window.__GOD = true;
    const g = window.__game;
    ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
    g.scene.start('play', { char: 'ninja', stage: { special: sid }, difficulty: 'normal' });
  }, id);
  await page.waitForFunction(() => !!(window.__playScene && window.__playScene.spec), null, { timeout: 20000 });
  await page.waitForTimeout(1000);
}

/* 逐房巡检：按房间序号 0..n-1 跳（jump(i) 每次清怪重进房），收集每间房的关键贴图。 */
async function sweepRooms(page, cid) {
  const rooms = [];
  const n = await page.evaluate(() => [...window.__playScene.dungeon.rooms.values()].length);
  for (let i = 0; i < n; i += 1) {
    await page.evaluate((k) => { window.__dbg.jump(k); }, i);
    await page.waitForTimeout(700);
    // 进房可能弹天赋三选一，先选掉再取证
    await page.evaluate(() => { if (window.__playScene.talentOpen) window.__dbg.pick(0); });
    await page.waitForTimeout(250);
    const info = await page.evaluate(() => {
      const s = window.__playScene;
      const wrap = s.roomWrap;
      const floor = wrap.list.find((o) => o.type === 'TileSprite');
      // Phaser 3.80 的 TileSprite 会把渲染画布包成一张 UUID 纹理；原图在 displayTexture 上
      const floorKey = floor && floor.displayTexture ? String(floor.displayTexture.key) : null;
      const floorFrame = floor && floor.displayFrame ? String(floor.displayFrame.name) : null;
      const walls = [...new Set(wrap.list.filter((o) => o.texture && /Wall$/.test(o.texture.key)).map((o) => o.texture.key))];
      const shadows = [...new Set(wrap.list.filter((o) => o.texture && /Shadow$/.test(o.texture.key)).map((o) => o.texture.key))];
      const room = s.room || {};
      const guide = s.props.find((p) => p.type === 'guide') || null;
      const chest = s.props.find((p) => p.kind === 'chest') || null;
      const shrine = s.props.find((p) => p.type === 'shrine') || null;
      const rest = s.props.find((p) => p.kind === 'rest') || null;
      const sign = s.props.find((p) => p.kind === 'sign') || null;
      const braziers = s.props.filter((p) => p.kind === 'brazier');
      const vendor = room.vendorProp || null;
      const customer = room.customerProp || null;
      return {
        idx: room.idx, type: room.type || 'battle',
        floorKey, floorFrame,
        floorGeneric: floorKey === 'floorDungeon' || floorKey === 'field',
        walls, shadows,
        guide: guide ? { tex: guide.spr.texture.key } : null,
        chest: chest ? chest.spr.texture.key : null,
        shrine: shrine ? shrine.spr.texture.key : null,
        rest: rest ? {
          tex: rest.spr.texture.key,
          anim: (rest.spr.anims.currentAnim && rest.spr.anims.currentAnim.key) || null,
        } : null,
        braziers: braziers.map((b) => b.spr.texture.key),
        vendor: vendor ? vendor.spr.texture.key : null,
        sign: sign ? { tex: sign.type, name: sign.name || null } : null,
        customer: customer ? { tex: customer.spr.texture.key, name: customer.lineName || null } : null,
        shopBlock: s.shopBlock ? { w: Math.round(s.shopBlock.w * 10) / 10, h: Math.round(s.shopBlock.h * 10) / 10 } : null,
        dais: s.bossDais ? s.bossDais.texture.key : null,
        seal: s.bossSeal ? s.bossSeal.texture.key : null,
      };
    });
    rooms.push(info);
    if (info.idx === 0 || ['treasure', 'shrine', 'shop', 'rest', 'boss'].includes(info.type)) {
      const label = info.type === 'battle' ? 'first' : info.type;
      await page.screenshot({ path: `${OUT}/${TAG}-${cid}-${label}-${VP}.png` });
    }
  }
  return rooms;
}

async function runCase(c) {
  const ctx = await browser.newContext({ viewport: { width: VP, height: VP === 960 ? 540 : 360 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await boot(page);
  await enterSpecial(page, c.id);

  const first = await page.evaluate(() => {
    const s = window.__playScene;
    return { artChapter: s.artChapter || null, specKey: s.spec && s.spec.key, plan: window.__dbg.plan() };
  });
  const checks = {};
  checks.art = first.artChapter === c.parent;

  // 引路人：立绘 + 名牌 + 开场白（真调 interactWith(guide) 读 dlg）
  const guide = await page.evaluate(() => {
    const s = window.__playScene;
    const g = s.props.find((p) => p.type === 'guide');
    if (!g) return null;
    const tex = g.spr.texture.key;
    s.interactWith(g);
    const out = { tex, name: s.dlg ? s.dlg.name || null : null, line0: s.dlg ? s.dlg.lines[0] || null : null };
    for (let k = 0; k < 40 && s.dlg; k += 1) window.__dbg.advance();
    return out;
  });
  await page.waitForTimeout(150);
  checks.guide = !!guide && guide.tex === c.guide.tex && guide.name === c.guide.name && guide.line0 === c.guide.line0;

  // 逐房巡检（含 idx=0 的第一间）
  const rooms = await sweepRooms(page, c.id);
  const byType = (t) => rooms.find((r) => r.type === t);

  // 地形：第一间（战斗房）的地板 / 墙 / 阴影
  const r0 = rooms.find((r) => r.idx === 0) || rooms[0];
  checks.floor = r0.floorKey === c.floor && r0.floorFrame === '__BASE';
  checks.floorExists = await page.evaluate((k) => window.__playScene.textures.exists(k), c.floor);
  checks.wall = r0.walls.length > 0 && r0.walls.every((k) => k === c.wall);
  checks.shadow = r0.shadows.length > 0 && r0.shadows.every((k) => k === c.shadow);
  checks.wallsAllRooms = rooms.every((r) => r.walls.every((k) => k === c.wall));

  const detail = [];
  const push = (name, pass, got, want) => { checks[name] = pass; detail.push({ name, pass, got, want }); };

  if (c.rooms.treasure) {
    const r = byType('treasure');
    push('treasure', !!r && r.chest === c.rooms.treasure.tex, r && r.chest, c.rooms.treasure.tex);
  }
  if (c.rooms.shrine) {
    const r = byType('shrine');
    push('shrine', !!r && r.shrine === c.rooms.shrine.tex, r && r.shrine, c.rooms.shrine.tex);
  }
  if (c.rooms.rest) {
    const r = byType('rest');
    push('restTex', !!r && r.rest && r.rest.tex === c.rooms.rest.tex, r && r.rest, c.rooms.rest.tex);
    push('restAnim', !!r && r.rest && r.rest.anim === c.rooms.rest.anim, r && r.rest && r.rest.anim, c.rooms.rest.anim);
    // 休息点面板标题（REST_PROFILE 名字）：跳回休息房真打开面板读 title（巡检结束时停在 Boss 房）
    let restTitle = null;
    if (r) {
      await page.evaluate(() => { window.__dbg.jumpType('rest'); });
      await page.waitForTimeout(700);
      await page.evaluate(() => { if (window.__playScene.talentOpen) window.__dbg.pick(0); });
      await page.evaluate(() => {
        const s = window.__playScene;
        const rp = s.props.find((p) => p.kind === 'rest');
        if (rp) s.interactWith(rp);
      });
      await page.waitForTimeout(250);
      restTitle = await page.evaluate(() => {
        const s = window.__playScene;
        const t = s.panel && s.panel.title ? s.panel.title.text : null;
        if (s.panelOpen) s.closePanel();
        return t;
      });
      await page.waitForTimeout(200);
    }
    push('restTitle', restTitle === c.rooms.rest.title, restTitle, c.rooms.rest.title);
  }
  if (c.rooms.brazier) {
    const all = rooms.flatMap((r) => r.braziers);
    push('brazierCount', all.length === c.rooms.brazier.count, all.length, c.rooms.brazier.count);
    push('brazierTex', all.length > 0 && all.every((k) => k === c.rooms.brazier.tex), [...new Set(all)], c.rooms.brazier.tex);
  }
  if (c.rooms.shop) {
    const r = byType('shop');
    // 商店面板标题：跳回商店房真调 openShop 读 title
    let shopTitle = null;
    if (r) {
      await page.evaluate(() => { window.__dbg.jumpType('shop'); });
      await page.waitForTimeout(700);
      await page.evaluate(() => { if (window.__playScene.talentOpen) window.__dbg.pick(0); });
      await page.evaluate(() => {
        const s = window.__playScene;
        if (s.room && s.room.vendorProp) s.openShop(s.room.vendorProp);
      });
      await page.waitForTimeout(250);
      shopTitle = await page.evaluate(() => {
        const s = window.__playScene;
        const t = s.panel && s.panel.title ? s.panel.title.text : null;
        if (s.panelOpen) s.closePanel();
        return t;
      });
      await page.waitForTimeout(200);
    }
    push('shopVendor', !!r && r.vendor === c.rooms.shop.vendor, r && r.vendor, c.rooms.shop.vendor);
    push('shopSign', !!r && r.sign && r.sign.tex === c.rooms.shop.sign, r && r.sign && r.sign.tex, c.rooms.shop.sign);
    push('shopName', !!r && r.sign && r.sign.name === c.rooms.shop.name, r && r.sign && r.sign.name, c.rooms.shop.name);
    push('shopCustomer', !!r && r.customer && r.customer.tex === c.rooms.shop.customer, r && r.customer && r.customer.tex, c.rooms.shop.customer);
    push('shopCustomerName', !!r && r.customer && r.customer.name === c.rooms.shop.customerName, r && r.customer && r.customer.name, c.rooms.shop.customerName);
    push('shopBlock', !!r && !!r.shopBlock && r.shopBlock.w >= 50 && r.shopBlock.h >= 48, r && r.shopBlock, '>=50x48');
    push('shopTitle', shopTitle === c.rooms.shop.title, shopTitle, c.rooms.shop.title);
  }

  // Boss 房：母章石台 + 试炼印
  const boss = byType('boss');
  push('bossDais', !!boss && boss.dais === c.dais, boss && boss.dais, c.dais);
  push('bossSeal', !!boss && boss.seal === 'bossSealTrial', boss && boss.seal, 'bossSealTrial');

  checks.errs = errs.length === 0;

  const pass = Object.values(checks).every(Boolean);
  await ctx.close();
  return { id: c.id, parent: c.parent, pass, plan: first.plan, checks, guide, rooms, detail, errors: errs };
}

for (const c of CASES) {
  let out = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    out = await runCase(c);
    out.attempts = attempt;
    if (out.pass) break;
    // 仅当失败只是页面异常（多为线上偶发 503 资源未加载）时重试；真判据失败不重试
    const onlyErrs = Object.entries(out.checks).every(([k, v]) => v || k === 'errs');
    if (!onlyErrs) break;
    console.error(`${c.id}: 页面异常（attempt ${attempt}）`, JSON.stringify(out.errors));
  }
  if (!out.pass) bad.push(c.id);
  const failDetail = out.detail.filter((d) => !d.pass);
  console.log(`${c.id}(${out.parent}): ${out.pass ? 'PASS' : 'FAIL'} ${JSON.stringify({ plan: out.plan, checks: out.checks, guide: out.guide, errors: out.errors, attempts: out.attempts, failDetail })}`);
  report.cases.push(out);
}

/* 对照：无母章的隐藏关（无光回廊 theme=sky）保持通用 —— 无套件地板 / 通用引路人 / 通用杂货摊 / theme 石台 + 试炼印 */
async function runHidden() {
  const ctx = await browser.newContext({ viewport: { width: VP, height: VP === 960 ? 540 : 360 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await boot(page);
  await enterSpecial(page, 'darkhall');
  const first = await page.evaluate(() => {
    const s = window.__playScene;
    const wrap = s.roomWrap;
    const floor = wrap.list.find((o) => o.type === 'TileSprite');
    return {
      artChapter: s.artChapter || null,
      floorKey: floor && floor.displayTexture ? String(floor.displayTexture.key) : null,
      floorFrame: floor && floor.displayFrame ? String(floor.displayFrame.name) : null,
      wallKeys: [...new Set(wrap.list.filter((o) => o.texture && /Wall$/.test(o.texture.key)).map((o) => o.texture.key))],
      guide: (s.props.find((p) => p.type === 'guide') || {}).spr?.texture?.key || null,
    };
  });
  // 通用杂货摊：无母章身份 → genericShop / 杂货摊 / 路人
  // 隐藏关本身没有商店房；把第一间临时改成 shop 再走 spawnRoomProps，等价于先访客视角的「通用摊」检查
  await page.evaluate(() => {
    const s = window.__playScene;
    const room = s.room;
    room.type = 'shop';
    s.props.forEach((p) => { p.spr && p.spr.destroy && p.spr.destroy(); p.tag && p.tag.destroy && p.tag.destroy(); });
    s.props = [];
    s.shopBlock = null;
    s.spawnRoomProps(room);
  });
  await page.waitForTimeout(400);
  await page.evaluate(() => { if (window.__playScene.talentOpen) window.__dbg.pick(0); });
  const shop = await page.evaluate(() => {
    const s = window.__playScene;
    const sign = s.props.find((p) => p.kind === 'sign') || null;
    const customer = s.room && s.room.customerProp;
    if (s.room && s.room.vendorProp) s.openShop(s.room.vendorProp);
    const title = s.panel && s.panel.title ? s.panel.title.text : null;
    if (s.panelOpen) s.closePanel();
    return {
      type: s.room && s.room.type,
      vendor: s.room && s.room.vendorProp ? s.room.vendorProp.spr.texture.key : null,
      sign: sign ? sign.type : null,
      name: sign ? sign.name : null,
      customer: customer ? customer.spr.texture.key : null,
      shopBlock: !!s.shopBlock,
      title,
    };
  });
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${OUT}/${TAG}-darkhall-shop-${VP}.png` });
  await page.evaluate(() => { window.__dbg.jump('boss'); });
  await page.waitForTimeout(900);
  const boss = await page.evaluate(() => {
    const s = window.__playScene;
    return { dais: s.bossDais && s.bossDais.texture.key, seal: s.bossSeal && s.bossSeal.texture.key };
  });
  await page.screenshot({ path: `${OUT}/${TAG}-darkhall-boss-${VP}.png` });
  const hc = {
    artNone: first.artChapter === null,
    floorGeneric: !!first.floorKey && !/^floor-/.test(first.floorKey),
    wallGeneric: first.wallKeys.length === 0,
    guideGeneric: first.guide === 'villager',
    shopVendor: shop.vendor === 'genericShop',
    shopSign: shop.sign === 'shopSignGeneric' && shop.name === 'shopNameGeneric',
    shopCustomer: shop.customer === 'genericCustomer',
    shopBlock: shop.shopBlock === true,
    shopTitle: shop.title === '杂货摊',
    dais: boss.dais === 'bossDaisSky',
    seal: boss.seal === 'bossSealTrial',
    errs: errs.length === 0,
  };
  const pass = Object.values(hc).every(Boolean);
  await ctx.close();
  return { pass, first, shop, boss, checks: hc, errors: errs };
}

for (let attempt = 1; attempt <= 3; attempt += 1) {
  const h = await runHidden();
  h.attempts = attempt;
  if (!h.pass) {
    const onlyErrs = Object.entries(h.checks).every(([k, v]) => v || k === 'errs');
    if (onlyErrs && attempt < 3) {
      console.error(`darkhall: 页面异常（attempt ${attempt}）`, JSON.stringify(h.errors));
      continue;
    }
    bad.push('darkhall');
  }
  console.log(`darkhall(hidden): ${h.pass ? 'PASS' : 'FAIL'} ${JSON.stringify({ first: h.first, shop: h.shop, boss: h.boss, checks: h.checks, errors: h.errors, attempts: h.attempts })}`);
  report.hidden = h;
  break;
}

await browser.close();
report.allPass = bad.length === 0;
writeFileSync(OUT_JSON, JSON.stringify(report, null, 2) + '\n');
console.log(bad.length ? `FAIL ${bad.join(',')}` : `ALL PASS 6/6 + hidden (${VP}${SINGLE ? ' single' : ''})`);
process.exit(bad.length ? 1 : 0);