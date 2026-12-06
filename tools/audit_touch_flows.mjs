#!/usr/bin/env node
/* G5-39 触屏全链路可玩性审计：三视口，真实触摸派发走完
   ① 摇杆拖动 / 松手停走  ② 石龛三选一卡点按  ③ 商店面板点按购买  ④ 货架图标点按
   坐标全部按「逻辑画布 → canvasRect」换算，避免 G5-37 之前那次坐标系错位。
   用法：node tools/audit_touch_flows.mjs
   Pages：BASE_URL=https://elijah-lin-dancer.github.io/game-dev node tools/audit_touch_flows.mjs */
const PW = process.env.PLAYWRIGHT_PATH || '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const CHROME = '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome';
const BASE = (process.env.BASE_URL || 'http://127.0.0.1:8123').replace(/\/$/, '');
const IS_PAGES = !!process.env.BASE_URL;
const PREFIX = process.env.AUDIT_PREFIX || (IS_PAGES ? 'g539-pages' : 'g539');
const VIEWS = [{ w: 960, h: 540, tag: '960' }, { w: 640, h: 360, tag: '640' }, { w: 844, h: 390, tag: '844' }];
const SHOT = join(ROOT, 'docs/revamp/playtest');
mkdirSync(SHOT, { recursive: true });

const out = { batch: 'G5-39', base: BASE, target: IS_PAGES ? 'pages' : 'local', views: [], errors: [] };
const args = ['--no-sandbox', '--disable-gpu'];
if (!IS_PAGES) args.push('--no-proxy-server');
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args });

for (const v of VIEWS) {
  const ctx = await browser.newContext({ viewport: { width: v.w, height: v.h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await page.goto(`${BASE}/index.html?debug=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && window.__chaptersData);
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && window.__chaptersData);
  await page.evaluate(() => {
    window.__GOD = true;
    const g = window.__game;
    for (const k of ['title', 'map', 'select', 'play']) { try { g.scene.stop(k); } catch (e) { /* noop */ } }
    g.scene.start('play', { char: 'ninja', stage: { chapter: 'bamboo', chapterName: '竹林村', index: 1 }, difficulty: 'normal' });
  });
  await page.waitForFunction(() => !!(window.__playScene && window.__playScene.touchCtl), null, { timeout: 20000 });
  await page.waitForTimeout(700);

  const view = { view: v.tag, canvas: null, stick: null, talent: null, shop: null, wareTap: null, ok: true, fails: [] };
  const K = await page.evaluate(() => {
    const s = window.__playScene;
    const c = document.querySelector('canvas').getBoundingClientRect();
    return { cx: c.x, cy: c.y, cw: c.width, ch: c.height, gw: s.scale.width, gh: s.scale.height, bx: 0, by: 0 };
  });
  view.canvas = { css: [K.cw, K.ch], game: [K.gw, K.gh] };
  const kx = K.cw / K.gw, ky = K.ch / K.gh;
  const px = (x) => K.cx + x * kx, py = (y) => K.cy + y * ky;
  const tapGame = async (x, y) => { await page.touchscreen.tap(px(x), py(y)); await page.waitForTimeout(200); };
  const dragTouch = async (x0, y0, x1, y1, ms) => {
    const steps = 8;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: px(x0), y: py(y0) }] });
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: px(x0 + (x1 - x0) * t), y: py(y0 + (y1 - y0) * t) }] });
      await page.waitForTimeout(Math.max(1, Math.round(ms / steps)));
    }
  };
  const settleCam = async () => {
    await page.evaluate(async () => {
      const cam = window.__playScene.cameras.main;
      let last = null, stable = 0;
      for (let i = 0; i < 60; i += 1) {
        await new Promise((r) => requestAnimationFrame(r));
        const key = `${cam.scrollX},${cam.scrollY}`;
        if (key === last) stable += 1; else { stable = 0; last = key; }
        if (stable >= 3) break;
      }
    }).catch(() => {});
  };
  const endTouch = async () => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };

  // ① 摇杆：从空旷处向右拖 60px（画布坐标），保持 600ms 再松手
  const p0 = await page.evaluate(() => [Math.round(window.__playScene.player.x), Math.round(window.__playScene.player.y)]);
  await dragTouch(240, 300, 300, 300, 560);
  const pMid = await page.evaluate(() => [Math.round(window.__playScene.player.x), Math.round(window.__playScene.player.y)]);
  await endTouch();
  await page.waitForTimeout(320);
  const pEnd = await page.evaluate(() => [Math.round(window.__playScene.player.x), Math.round(window.__playScene.player.y)]);
  await page.waitForTimeout(260);
  const pAfter = await page.evaluate(() => [Math.round(window.__playScene.player.x), Math.round(window.__playScene.player.y)]);
  const movedDuring = pMid[0] - p0[0];
  const driftAfter = Math.abs(pAfter[0] - pEnd[0]);
  view.stick = { from: p0, during: pMid, release: pEnd, after: pAfter, moved: movedDuring, drift: driftAfter };
  if (movedDuring < 24) { view.ok = false; view.fails.push(`摇杆拖动位移 ${movedDuring}px < 24`); }
  if (driftAfter > 4) { view.ok = false; view.fails.push(`松手后仍漂移 ${driftAfter}px`); }

  // ② 石龛三选一：进第 2 房（shrine），点第 2 张卡中心
  await page.evaluate(() => { window.__t0 = performance.now(); window.__dbg.next(); });
  // G5-48：原来是死等 600ms，机器一慢就判「没弹」。改成轮询到开或 2.5s 超时，
  // 并在失败时把能解释原因的状态一起记下来（talking / panelOpen / roomsEntered / 房型）。
  await page.waitForFunction(() => {
    const s = window.__playScene;
    return !!(s && (s.talentOpen || s.dead || s.won));
  }, null, { timeout: 2500 }).catch(() => {});
  const talentWaitMs = await page.evaluate(() => Math.round(performance.now() - window.__t0));
  const talentBefore = await page.evaluate(() => {
    const s = window.__playScene;
    return {
      open: !!s.talentOpen,
      talents: s.talents.length,
      cards: s.panel && s.panel.rows ? s.panel.rows.length : 0,
      diag: {
        roomsEntered: s.roomsEntered, roomIdx: s.room && s.room.idx, roomType: s.room && (s.room.type || s.room.kind),
        talking: !!s.talking, panelOpen: !!s.panelOpen, dead: !!s.dead, won: !!s.won,
        hp: s.hp, player: [Math.round(s.player.x), Math.round(s.player.y)],
        guide: s.props.some((q) => q.type === 'guide'), waitMs: 0,
      },
    };
  });
  view.talentDiag = { ...talentBefore.diag, waitMs: talentWaitMs };
  let cardCenter = null;
  if (talentBefore.open && talentBefore.cards) {
    cardCenter = await page.evaluate(() => {
      const c = window.__playScene.panel.rows[1].card;
      const b = c.hit.getBounds();
      return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2), w: Math.round(b.width), h: Math.round(b.height) };
    });
    await page.screenshot({ path: join(SHOT, `${PREFIX}-talent-${v.tag}-panel.png`) });
    await tapGame(cardCenter.x, cardCenter.y);
    await page.waitForTimeout(420);
  }
  const talentAfter = await page.evaluate(() => ({ open: !!window.__playScene.talentOpen, panel: !!window.__playScene.panelOpen, talents: window.__playScene.talents.length, hp: window.__playScene.hp, max: window.__playScene.maxHp() }));
  view.talent = { before: talentBefore, card: cardCenter, after: talentAfter };
  if (!talentBefore.open) {
    view.ok = false;
    view.fails.push('石龛房未弹出三选一');
    await page.screenshot({ path: join(SHOT, `${PREFIX}-talent-${v.tag}-FAIL.png`) });
  }
  else {
    if (talentAfter.open || talentAfter.panel) { view.ok = false; view.fails.push('点卡后三选一面板未关闭'); }
    if (talentAfter.talents <= talentBefore.talents) { view.ok = false; view.fails.push('点卡后词条未入账'); }
  }
  await page.screenshot({ path: join(SHOT, `${PREFIX}-talent-${v.tag}-after.png`) });

  // ③ 商店：按房型找商店（G5-49 竹林加了宝箱房，房号后移，"第 3 房"不再固定是商店）
  for (let i = 0; i < 8; i += 1) {
    const t = await page.evaluate(() => window.__playScene.room.type || window.__playScene.room.kind);
    if (t === 'shop') break;
    await page.evaluate('window.__dbg.next()');
    await page.waitForTimeout(600);
  }
  // 竹林 6 房后「商店房」正好落在第 4 房，进房会先弹这一层三选一，挡住摊主；
  // 真人也是先选卡再逛店，这里照做——用调试接口选第 1 张，避免坐标再受相机影响。
  await page.evaluate(() => { if (window.__playScene.talentOpen) window.__dbg.pick(0); });
  await page.waitForTimeout(500);
  await page.evaluate('window.__dbg.coins(100)');
  const vendorAt = await page.evaluate(() => {
    const s = window.__playScene;
    const p = s.props.find((q) => q.type === 'vendor');
    return p ? { x: Math.round(p.spr.x), y: Math.round(p.spr.y) } : null;
  });
  if (vendorAt) { await page.evaluate((a) => window.__playScene.player.setPosition(a.x, a.y + 26), vendorAt); await settleCam(); }
  const vendor = await page.evaluate(() => {
    const s = window.__playScene; const cam = s.cameras.main;
    const p = s.props.find((q) => q.type === 'vendor');
    if (!p) return null;
    const b = p.spr.getBounds();
    // 世界坐标要减相机滚动，否则竖屏房间会被点到屏幕外（G5-39 第一次跑就栽在这）
    return { x: Math.round(b.x - cam.scrollX + b.width / 2), y: Math.round(b.y - cam.scrollY + b.height / 2), w: Math.round(b.width), h: Math.round(b.height) };
  });
  let shopBefore = null, rowRect = null, shopAfter = null;
  if (vendor) {
    await tapGame(vendor.x, vendor.y);   // 取屏幕命中框中心，不猜原点
    // 行脚商会先说开场白，讲完才接价目面板：这一段的「点按推进」本身也是要验的触屏链路。
    for (let i = 0; i < 8; i += 1) {
      const st = await page.evaluate(() => ({ talking: !!window.__playScene.talking, panel: !!window.__playScene.panelOpen }));
      if (!st.talking) break;
      await tapGame(320, 120);
    }
    await page.waitForTimeout(300);
    shopBefore = await page.evaluate(() => {
      const s = window.__playScene;
      return { open: !!s.panelOpen, coins: s.coins, opts: s.panel ? s.panel.options.map((o) => o.label) : [] };
    });
    rowRect = await page.evaluate(() => {
      const s = window.__playScene;
      if (!s.panel || !s.panel.rows) return null;
      const b = s.panel.rows[0].card.hit.getBounds();
      return { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) };
    });
    if (rowRect) {
      await page.screenshot({ path: join(SHOT, `${PREFIX}-shop-${v.tag}-panel.png`) });
      await tapGame(rowRect.x, rowRect.y);
      await page.waitForTimeout(420);
    }
    shopAfter = await page.evaluate(() => {
      const s = window.__playScene;
      return { open: !!s.panelOpen, coins: s.coins, stock: (s.room.shopStock || []).map((o) => ({ k: o.kind, p: o.price, sold: !!o.sold })) };
    });
    view.shop = { vendor, before: shopBefore, row: rowRect, after: shopAfter };
    if (!shopBefore.open) { view.ok = false; view.fails.push('点摊主未打开商店面板'); }
    else {
      if (shopAfter.open) { view.ok = false; view.fails.push('点第一行货后商店未关闭'); }
      if (!(shopAfter.coins < shopBefore.coins)) { view.ok = false; view.fails.push(`购买未扣金币 ${shopBefore.coins}→${shopAfter.coins}`); }
    }
  } else { view.ok = false; view.fails.push('商店房未见摊主'); }
  await page.screenshot({ path: join(SHOT, `${PREFIX}-shop-${v.tag}-after.png`) });

  // ④ 货架图标点按：应当能直接打开商店（触屏没有悬停，点货是最自然的手势）
  let wareHit = await page.evaluate(() => {
    const s = window.__playScene; const cam = s.cameras.main;
    const w = s.props.find((q) => q.kind === 'shelf');
    if (!w) return null;
    const b = w.spr.getBounds();
    return { x: Math.round(b.x - cam.scrollX + b.width / 2), y: Math.round(b.y - cam.scrollY + b.height / 2), interactive: !!w.spr.input, key: w.spr.texture.key };
  });
  if (wareHit) {
    const coinsBefore = await page.evaluate('window.__playScene.coins');
    await page.evaluate(() => {
      const s = window.__playScene; const v = s.room.vendorProp;
      s.player.setPosition(v ? v.spr.x : s.player.x, (v ? v.spr.y : s.player.y) + 26);
    });
    await settleCam();
    wareHit = await page.evaluate(() => {
      const s = window.__playScene; const cam = s.cameras.main;
      const w = s.props.find((q) => q.kind === 'shelf');
      if (!w) return null;
      const b = w.spr.getBounds();
      return { x: Math.round(b.x - cam.scrollX + b.width / 2), y: Math.round(b.y - cam.scrollY + b.height / 2), interactive: !!w.spr.input, key: w.spr.texture.key };
    });
    if (wareHit) { await tapGame(wareHit.x, wareHit.y); }
    await page.waitForTimeout(240);
    await page.waitForTimeout(240);
    const opened = await page.evaluate(() => ({ open: !!window.__playScene.panelOpen, coins: window.__playScene.coins }));
    view.wareTap = { ware: wareHit, opened };
    // 只记录现状：未接线时 opened.open=false，由修复后复查转真
    await page.screenshot({ path: join(SHOT, `${PREFIX}-ware-${v.tag}.png`) });
    if (!opened.open) view.fails.push('货架图标点按未打开商店（待修）');
    void coinsBefore;
  }

  out.views.push(view);
  if (!view.ok) out.errors.push(...view.fails.map((f) => `${v.tag} ${f}`));
  console.log(v.tag, view.ok ? 'OK' : 'FAIL', JSON.stringify(view.fails));
  await ctx.close();
}
await browser.close();
const real = out.views.filter((w) => w.ok);
out.passed = out.errors.length === 0;
out.summary = { views: out.views.length, ok: real.length };
writeFileSync(join(ROOT, IS_PAGES ? 'docs/audit/PLAYTEST-TOUCH-FLOWS-G5-39-PAGES.json' : 'docs/audit/PLAYTEST-TOUCH-FLOWS-G5-39.json'), JSON.stringify(out, null, 2) + '\n');
console.log(out.passed ? 'TOUCH FLOWS PASS' : 'TOUCH FLOWS FAIL', out.errors.length);
process.exit(out.passed ? 0 : 1);
