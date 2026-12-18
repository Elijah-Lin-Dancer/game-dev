/* G5-56 主线商店：旧堡拾荒摊 + 三章既有商店回归。
 * 断言：房型位置、摊主贴图/缩放、货架 3 件、面板标题/文案、960/640/单文件/Pages 截图。
 * 用法：
 *   TAG=g556 node tools/probe_main_shop.mjs
 *   TAG=g556 VP=640 SHOT_DIR=docs/revamp/playtest/640 OUT_JSON=docs/audit/G556-SHOP-640.json node tools/probe_main_shop.mjs
 *   TAG=g556 SINGLE=1 PAGE_PATH=/web/game.html ... node tools/probe_main_shop.mjs
 *   BASE_URL=https://elijah-lin-dancer.github.io/game-dev ... node tools/probe_main_shop.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const PW = process.env.PLAYWRIGHT_PATH || '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const ROOT = resolve(new URL('..', import.meta.url).pathname);
const VP = Number(process.env.VP || 960);
const TAG = process.env.TAG || 'g556';
const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8123';
const PAGE_PATH = process.env.PAGE_PATH || '/index.html';
const SINGLE = process.env.SINGLE === '1';
const SHOT_DIR = resolve(ROOT, process.env.SHOT_DIR || 'docs/revamp/playtest');
const OUT_JSON = resolve(ROOT, process.env.OUT_JSON || 'docs/audit/G556-MAIN-SHOP.json');
mkdirSync(SHOT_DIR, { recursive: true });

const CASES = [
  { ch: 'fort', idx: 1, rooms: 7, shopAt: 1, tex: 'fortShop', scale: 1.6, title: '拾荒摊', sign: 'shopSignFort', name: 'shopNameFort', customer: '拾荒客', custSheet: 'fortCustomer', sold: '灯油卖完了，拾荒客要去别处捡。' },
  { ch: 'desert', idx: 1, rooms: 8, shopAt: 6, tex: 'desertShop', scale: 1.3, title: '沙海行商', sign: 'shopSignDesert', name: 'shopNameDesert', customer: '歇脚人', custSheet: 'desertCustomer', sold: '水囊还在，货没了；歇脚人也该走了。' },
  { ch: 'bamboo', idx: 1, rooms: 6, shopAt: 3, tex: 'bambooShop', scale: 1.5, title: '竹棚茶摊', sign: 'shopSignBamboo', name: 'shopNameBamboo', customer: '挑茶客', custSheet: 'bambooCustomer', sold: '茶摊空了，挑茶客也该回去看灶了。' },
  { ch: 'lava', idx: 1, rooms: 10, shopAt: 7, tex: 'lavaShop', scale: 1.3, title: '熔渣铺', sign: 'shopSignLava', name: 'shopNameLava', customer: '守炉人', custSheet: 'lavaCustomer', sold: '炉铺空了，守炉人还得回去添煤。' },
  { ch: 'sunken', idx: 1, rooms: 8, shopAt: 4, tex: 'sunkenShop', scale: 1.5, title: '沉水货摊', sign: 'shopSignSunken', name: 'shopNameSunken', customer: '水客', custSheet: 'sunkenCustomer', sold: '摊子空了，水客要下潜了。' },
];

const browser = await chromium.launch({
  executablePath: '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome',
  args: ['--no-sandbox', '--disable-gpu', ...(BASE_URL.startsWith('http://127.') ? ['--no-proxy-server'] : [])],
});
const report = { vp: VP, base: BASE_URL, page: PAGE_PATH, single: SINGLE, cases: [] };
const bad = [];

async function boot(page) {
  await page.goto(BASE_URL + PAGE_PATH + '?debug=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && window.__chaptersData);
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && window.__chaptersData);
}

for (const c of CASES) {
  const ctx = await browser.newContext({ viewport: { width: VP, height: Math.round(VP * 0.5625) } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await boot(page);
  await page.evaluate(({ ch, idx }) => {
    window.__GOD = true;
    const g = window.__game;
    ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
    g.scene.start('play', { char: 'ninja', stage: { chapter: ch, index: idx }, difficulty: 'normal' });
  }, c);
  await page.waitForFunction(() => !!(window.__playScene && window.__playScene.spec), null, { timeout: 20000 });
  await page.waitForTimeout(900);

  // G5-76：六套顾客行走动画的帧映射必须固定为 前4-7 / 左8-11 / 后12-15 / 右16-19，
  // 不能跟 DIRS（down/up/left/right）的枚举顺序混用。
  const animMap = await page.evaluate(() => {
    const out = {};
    for (const ch of ['bamboo', 'desert', 'fort', 'lava', 'sunken', 'generic']) {
      for (const dir of ['down', 'left', 'up', 'right']) {
        const a = window.__game.anims.get(ch + 'Customer-walk-' + dir);
        out[ch + '-' + dir] = a ? a.frames.map((f) => f.textureFrame) : null;
      }
    }
    return out;
  });
  const EXPECT_CUST_FRAMES = { down: [4, 5, 6, 7], left: [8, 9, 10, 11], up: [12, 13, 14, 15], right: [16, 17, 18, 19] };
  const animMapOk = Object.entries(animMap).every(([k, fr]) => JSON.stringify(fr) === JSON.stringify(EXPECT_CUST_FRAMES[k.split('-')[1]]));

  const plan = await page.evaluate(() => window.__dbg.plan());
  const planChecks = {
    rooms: plan.length,
    shopAt: plan.findIndex((s) => s.endsWith(':shop')),
  };

  const jumped = await page.evaluate(() => window.__dbg.jumpType('shop'));
  // G5-69：入场四帧走路只有 680ms。天赋弹窗在进房后延时出现，等它真正挂上再选掉；
  // 选完立刻抓半程，此时顾客仍在走，画面也不会被弹窗盖住。
  await page.waitForFunction(() => window.__playScene.talentOpen, null, { timeout: 1200 }).catch(() => {});
  await page.evaluate(() => { if (window.__playScene.talentOpen) window.__dbg.pick(0); });
  // 面板关掉后，排队入场会在下一个 60ms 轮询起步；180ms 时正好走到半程。
  await page.waitForTimeout(180);
  const enter = await page.evaluate(() => {
    const s = window.__playScene;
    const c = s.props.find((x) => x.type === 'shopCustomer');
    if (!c || !c.spr) return { found: false };
    return {
      found: true,
      walkKey: c.walkKey,
      anim: c.spr.anims.currentAnim ? c.spr.anims.currentAnim.key : null,
      playing: !!c.spr.anims.isPlaying,
      frame: c.spr.frame && c.spr.frame.name,
      frames: c.spr.anims.currentAnim ? c.spr.anims.currentAnim.frames.map((f) => f.textureFrame) : [],
      x: Math.round(c.spr.x),
      y: Math.round(c.spr.y),
      target: Math.round(c.x),
      targetY: Math.round(c.y),
      routeX: Math.round(c.routeX),
      routeY: Math.round(c.routeY),
      entryLeg: c.entryLeg,
      spawnDx: c.spawnDx,
      alpha: Math.round(c.spr.alpha * 100) / 100,
    };
  });
  await page.screenshot({ path: `${SHOT_DIR}/${TAG}-${c.ch}-customer-enter-${VP}.png` });
  await page.waitForTimeout(820);
  await page.waitForTimeout(350);
  // G5-64：给 20 金币让常规面板三项都可买；另开一轮 0 金币验证置灰 / 不足。
  await page.evaluate(() => { const s = window.__playScene; s.coins = 20; s.updateHud(); });

  const got = await page.evaluate(() => {
    const s = window.__playScene;
    const v = s.room.vendorProp;
    const shelves = s.props.filter((x) => x.kind === 'shelf');
    const shelfTags = shelves.map((x) => ({
      tex: x.tag ? x.tag.texture.key : null,
      dx: x.tag ? Math.round(x.tag.x - x.spr.x) : null,
      dy: x.tag ? Math.round(x.tag.y - x.spr.y) : null,
      inView: x.tag ? s.cameras.main.worldView.contains(x.tag.x, x.tag.y) : false,
      hit: x.tag && x.tag.input ? {
        enabled: x.tag.input.enabled === true,
        x: Math.round(x.tag.input.hitArea.x),
        w: Math.round(x.tag.input.hitArea.width),
        h: Math.round(x.tag.input.hitArea.height),
        cx: Math.round(x.tag.input.hitArea.x + x.tag.input.hitArea.width / 2),
      } : null,
      tint: x.tag && x.tag.isTinted ? x.tag.tintTopLeft : null,
      alpha: x.tag ? Math.round(x.tag.alpha * 100) / 100 : null,
    }));
    const sign = s.props.find((x) => x.kind === 'sign');
    const customer = s.props.find((x) => x.type === 'shopCustomer');
    const view = s.cameras.main.worldView;
    const sb = sign && sign.spr ? sign.spr.getBounds() : null;
    const np = sign && sign.spr ? sign.spr.namePlate : null;
    return {
      room: s.room && s.room.type,
      tex: v && v.spr.texture.key,
      scale: v && v.spr.scaleX,
      shelves: shelves.length,
      shelfTags,
      stock: (s.room.shopStock || []).map((o) => o.kind),
      customer: customer ? {
        tex: customer.spr.texture.key,
        x: Math.round(customer.spr.x),
        y: Math.round(customer.spr.y),
        dxVendor: v ? Math.round(customer.spr.x - v.spr.x) : null,
        scale: Math.round(customer.spr.scaleX * 100) / 100,
        flipX: !!customer.spr.flipX,
        tint: customer.spr.isTinted ? customer.spr.tintTopLeft : null,
        name: customer.lineName,
        line: customer.line,
        soldLine: customer.soldLine,
        spawnDx: customer.spawnDx,
        routeX: customer.routeX,
        routeY: customer.routeY,
        shopFoot: customer.shopFoot,
        walkKey: customer.walkKey,
        exitDir: customer.exitDir,
        idleFrame: customer.idleFrame,
        enterOk: Math.abs(customer.spr.x - customer.x) <= 2,
        playing: !!customer.spr.anims.isPlaying,
        inView: view.contains(customer.spr.x, customer.spr.y - 24),
      } : null,
      customerCount: s.props.filter((x) => x.type === 'shopCustomer').length,
      vendorX: v ? Math.round(v.spr.x) : null,
      vendorY: v ? Math.round(v.spr.y) : null,
      onScreen: v ? s.cameras.main.worldView.contains(v.spr.x, v.spr.y - 20) : false,
      sign: sign ? {
        tex: sign.type,
        scale: Math.round(sign.spr.scaleX * 100) / 100,
        top: sb ? Math.round(sb.top) : null,
        bottom: sb ? Math.round(sb.bottom) : null,
        left: sb ? Math.round(sb.left) : null,
        right: sb ? Math.round(sb.right) : null,
        inView: sb ? (sb.top >= view.y + 54 && sb.bottom <= view.bottom - 74 && sb.left >= view.x + 6 && sb.right <= view.right - 6) : false,
        aboveVendor: !!(v && sb && sb.bottom < v.spr.y - 40),
        name: np ? {
          tex: np.texture.key,
          scale: Math.round(np.scaleX * 100) / 100,
          dx: Math.round(np.x * 100) / 100,
          dy: Math.round(np.y * 100) / 100,
          inView: sign.inView !== false,
        } : null,
      } : null,
    };
  });

  // G5-66：顾客可交谈，但不能被当成摊主直接开出价目面板。
  const customerTalk = await page.evaluate(() => {
    const s = window.__playScene;
    const customer = s.props.find((x) => x.type === 'shopCustomer');
    if (!customer) return { found: false, panelOpen: false, talking: false };
    s.interactWith(customer);
    return { found: true, panelOpen: !!s.panelOpen, talking: !!s.talking, hasDlg: !!s.dlg };
  });
  await page.waitForTimeout(320);
  await page.evaluate(() => {
    const s = window.__playScene;
    if (s.dlg && !s.panelOpen) s.dlgAdvance();
  });
  await page.waitForTimeout(180);
  await page.screenshot({ path: `${SHOT_DIR}/${TAG}-${c.ch}-shop-customer-${VP}.png` });
  const customerDlg = await page.evaluate(() => {
    const s = window.__playScene;
    const d = s.dlg;
    return d ? { name: d.name, line: d.lines[d.i], body: String(d.ui[2].text) } : null;
  });
  await page.evaluate(() => {
    const s = window.__playScene;
    if (s.dlg) s.closeTalk();
  });
  await page.waitForTimeout(200);

  // 价签本身可点：把玩家挪到第一件货旁，真实鼠标 / 触屏点价签中心，应直接开商店；测完复位。
  // 相机跟玩家有 lerp，先瞬移 + centerOn，等镜头稳定后再算屏幕坐标，否则点的是旧位置。
  const tapBackup = await page.evaluate(() => {
    const s = window.__playScene;
    const shelf = s.props.find((x) => x.kind === 'shelf');
    const px = s.player.x;
    const py = s.player.y;
    if (shelf) {
      s.player.setPosition(shelf.x, shelf.y + 30);
      s.cameras.main.centerOn(shelf.x, shelf.y + 30);
    }
    return { px, py };
  });
  await page.waitForTimeout(350);
  const tapPoint = await page.evaluate(() => {
    const s = window.__playScene;
    const shelf = s.props.find((x) => x.kind === 'shelf');
    const cam = s.cameras.main;
    const r = document.querySelector('canvas').getBoundingClientRect();
    return {
      x: r.x + (shelf.tag.x - cam.worldView.x) * cam.zoom * (r.width / cam.width),
      y: r.y + (shelf.tag.y - cam.worldView.y) * cam.zoom * (r.height / cam.height),
    };
  });
  await page.mouse.click(tapPoint.x, tapPoint.y);
  await page.waitForTimeout(300);
  const tap = await page.evaluate(({ px, py }) => {
    const s = window.__playScene;
    const opened = !!s.panelOpen;
    const gotTitle = s.panel && s.panel.title ? String(s.panel.title.text) : null;
    s.closePanel();
    s.player.setPosition(px, py);
    return { opened, gotTitle };
  }, { px: tapBackup.px, py: tapBackup.py });
  const tagTapOk = tap.opened && tap.gotTitle === c.title;
  await page.waitForTimeout(220);
  await page.screenshot({ path: `${SHOT_DIR}/${TAG}-${c.ch}-shop-${VP}.png` });

  // 离得远点价签：只提示，不应开面板。
  const far = await page.evaluate(() => {
    const s = window.__playScene;
    const shelf = s.props.find((x) => x.kind === 'shelf');
    const px = s.player.x;
    const py = s.player.y;
    s.player.setPosition(shelf.x + 220, shelf.y);
    shelf.tag.emit('pointerdown', { stopPropagation() {} }, 0, 0, { stopPropagation() {} });
    const opened = !!s.panelOpen;
    if (s.panelOpen) s.closePanel();
    s.player.setPosition(px, py);
    return { opened };
  });
  const farOk = far.opened === false;

  // 20 金币面板：先开着截图，再读选项并关掉。
  await page.evaluate(() => {
    const s = window.__playScene;
    s.openShop(s.room.vendorProp);
  });
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${SHOT_DIR}/${TAG}-${c.ch}-shop-panel-${VP}.png` });
  const panel = await page.evaluate(() => {
    const s = window.__playScene;
    const P = s.panel;
    const out = {
      title: P && P.title ? String(P.title.text) : null,
      body: P && P.text ? String(P.text.text) : null,
      opts: P ? P.options.map((o) => ({ label: o.label, dim: !!o.dim })) : [],
    };
    s.closePanel();
    return out;
  });

  // 0 金币：三项货都应变 locked + 「不足」，离开仍可用；先拍开着的面板再读。
  await page.evaluate(() => {
    const s = window.__playScene;
    s.coins = 0;
    s.updateHud();
    s.openShop(s.room.vendorProp);
  });
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${SHOT_DIR}/${TAG}-${c.ch}-shop-poor-${VP}.png` });
  const poor = await page.evaluate(() => {
    const s = window.__playScene;
    const P = s.panel;
    const out = {
      title: P && P.title ? String(P.title.text) : null,
      opts: P ? P.options.map((o) => ({ label: o.label, dim: !!o.dim })) : [],
      tags: s.props.filter((x) => x.kind === 'shelf').map((x) => ({
        tint: x.tag && x.tag.isTinted ? x.tag.tintTopLeft : null,
        alpha: x.tag ? Math.round(x.tag.alpha * 100) / 100 : null,
      })),
    };
    s.closePanel();
    return out;
  });
  await page.waitForTimeout(200);
  await page.screenshot({ path: `${SHOT_DIR}/${TAG}-${c.ch}-shop-poor-tags-${VP}.png` });
  const poorClick = await page.evaluate(() => {
    const s = window.__playScene;
    const shelf = s.props.find((x) => x.kind === 'shelf');
    s.coins = 0;
    s.updateHud();
    s.openShop(s.room.vendorProp);
    s.choose(0);
    return { coins: s.coins, sold: !!(shelf && shelf.sold), panelOpen: !!s.panelOpen };
  });

  const planOk = planChecks.rooms === c.rooms && planChecks.shopAt === c.shopAt;
  const vendorOk = got.room === 'shop' && got.tex === c.tex && Math.abs((got.scale || 0) - c.scale) < 0.04;
  const shelfOk = got.shelves === 3 && got.stock.join(',') === 'weapon,heal,key';
  const panelOk = panel.title === c.title && panel.opts.length === 4
    && panel.opts.slice(0, 3).every((o) => !o.dim);
  const poorOk = poor.title === c.title && poor.opts.length === 4
    && poor.opts.slice(0, 3).every((o) => o.dim && o.label.indexOf('差 ') >= 0)
    && poor.opts[3].dim === false;
  const tagGoodOk = got.shelfTags.length === 3
    && got.shelfTags.every((t) => t.tint === null && t.alpha === 1);
  const tagPoorOk = poor.tags.length === 3
    && poor.tags.every((t) => t.tint !== null && t.alpha <= 0.75);
  const poorClickOk = poorClick.coins === 0 && poorClick.sold === false && poorClick.panelOpen === false;
  const tagHitOk = got.shelfTags.length === 3 && got.shelfTags.every((t) => t.hit && t.hit.enabled && t.hit.w >= 36 && t.hit.h >= 28 && t.hit.cx === 0);
  const within = got.onScreen === true;
  const customerOk = got.customerCount === 1 && !!got.customer && got.customer.tex === c.custSheet
    && got.customer.flipX === false && got.customer.tint === null
    && got.customer.name === c.customer && got.customer.inView === true
    && got.customer.enterOk === true && Math.abs(got.customer.spawnDx) >= 18
    && got.customer.soldLine === c.sold;
  const customerRouteOk = !!got.customer && !!got.customer.shopFoot
    && Math.abs(got.customer.routeX - got.customer.shopFoot.x) >= got.customer.shopFoot.w / 2 + 12
    && (got.customer.y - got.customer.shopFoot.y) > got.customer.shopFoot.h / 2;
  const walkOk = enter.found && enter.walkKey === got.customer.walkKey
    && got.customer.walkKey === c.custSheet + '-walk-' + (enter.routeX > enter.target ? 'right' : 'left')
    && enter.anim === c.custSheet + '-walk-down' && enter.playing === true
    && enter.frames.join(',') === '4,5,6,7' && animMapOk
    && enter.entryLeg === 'side'
    && Math.abs(enter.x - enter.routeX) <= 2
    && enter.y > enter.routeY + 4 && enter.y < enter.targetY - 4
    && Math.abs(enter.x - enter.target) >= 18
    && got.customer.playing === false && got.customer.idleFrame === (got.customer.exitDir > 0 ? 1 : 3);
  const customerTalkOk = customerTalk.found && customerTalk.panelOpen === false
    && customerTalk.talking === true && customerTalk.hasDlg === true
    && !!customerDlg && customerDlg.name === c.customer
    && customerDlg.line === got.customer.line && customerDlg.body === got.customer.line;
  const signOk = !!got.sign && got.sign.tex === c.sign && got.sign.scale === 1.22
    && got.sign.inView === true && got.sign.aboveVendor === true;
  // G5-63：中文店名叠在吊牌中心，child 24×40，容器 1.22×；局部坐标 x=0、y=24。
  const nameOk = !!got.sign && !!got.sign.name && got.sign.name.tex === c.name
    && got.sign.name.scale === 1 && got.sign.name.dx === 0 && Math.abs(got.sign.name.dy - 24) < 0.1
    && got.sign.name.inView === true;
  const tagOk = got.shelfTags.length === 3
    && got.shelfTags.map((t) => t.tex).join(',') === 'priceTag10,priceTag4,priceTag5'
    && got.shelfTags.every((t) => t.dx === 0 && t.dy >= 8 && t.dy <= 30 && t.inView);
  const pass = jumped && planOk && vendorOk && shelfOk && panelOk && poorOk && poorClickOk && tagGoodOk && tagPoorOk && tagHitOk && tagTapOk && farOk && within && signOk && tagOk && nameOk && customerOk && customerRouteOk && customerTalkOk && walkOk && animMapOk && errs.length === 0;
  if (!pass) bad.push(c.ch);
  console.log(`${c.ch}: ${pass ? 'PASS' : 'FAIL'} ${JSON.stringify({ planChecks, enter, got, panel, poor, tap, poorClick, far, within, signOk, tagOk, nameOk, tagHitOk, tagTapOk, tagGoodOk, tagPoorOk, poorOk, poorClickOk, farOk, customerOk, customerRouteOk, customerTalk, customerTalkOk, walkOk, animMapOk, animMap, customerDlg, errs })}`);
  report.cases.push({ ch: c.ch, pass, planChecks, enter, got, panel, poor, tap, poorClick, far, within, signOk, tagOk, nameOk, tagHitOk, tagTapOk, tagGoodOk, tagPoorOk, poorOk, poorClickOk, farOk, customerOk, customerRouteOk, customerTalk, customerTalkOk, walkOk, animMapOk, customerDlg, errs });
  await ctx.close();
}

report.allPass = bad.length === 0;
writeFileSync(OUT_JSON, JSON.stringify(report, null, 2) + '\n');
console.log(bad.length ? `FAIL ${bad.join(',')}` : 'ALL PASS 5/5 章商店');
await browser.close();
process.exit(bad.length ? 1 : 0);
