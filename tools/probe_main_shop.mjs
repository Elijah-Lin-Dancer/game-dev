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
  { ch: 'fort', idx: 1, rooms: 7, shopAt: 1, tex: 'fortShop', scale: 1.6, title: '拾荒摊', sign: 'shopSignFort', name: 'shopNameFort' },
  { ch: 'desert', idx: 1, rooms: 8, shopAt: 6, tex: 'desertShop', scale: 1.3, title: '沙海行商', sign: 'shopSignDesert', name: 'shopNameDesert' },
  { ch: 'bamboo', idx: 1, rooms: 6, shopAt: 3, tex: 'bambooShop', scale: 1.5, title: '竹棚茶摊', sign: 'shopSignBamboo', name: 'shopNameBamboo' },
  { ch: 'lava', idx: 1, rooms: 10, shopAt: 7, tex: 'lavaShop', scale: 1.3, title: '熔渣铺', sign: 'shopSignLava', name: 'shopNameLava' },
  { ch: 'sunken', idx: 1, rooms: 8, shopAt: 4, tex: 'sunkenShop', scale: 1.5, title: '沉水货摊', sign: 'shopSignSunken', name: 'shopNameSunken' },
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

  const plan = await page.evaluate(() => window.__dbg.plan());
  const planChecks = {
    rooms: plan.length,
    shopAt: plan.findIndex((s) => s.endsWith(':shop')),
  };

  const jumped = await page.evaluate(() => window.__dbg.jumpType('shop'));
  await page.waitForTimeout(1000);
  await page.evaluate(() => { if (window.__playScene.talentOpen) window.__dbg.pick(0); });
  await page.waitForTimeout(350);

  const got = await page.evaluate(() => {
    const s = window.__playScene;
    const v = s.room.vendorProp;
    const shelves = s.props.filter((x) => x.kind === 'shelf');
    const shelfTags = shelves.map((x) => ({
      tex: x.tag ? x.tag.texture.key : null,
      dx: x.tag ? Math.round(x.tag.x - x.spr.x) : null,
      dy: x.tag ? Math.round(x.tag.y - x.spr.y) : null,
      inView: x.tag ? s.cameras.main.worldView.contains(x.tag.x, x.tag.y) : false,
    }));
    const sign = s.props.find((x) => x.kind === 'sign');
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
  await page.screenshot({ path: `${SHOT_DIR}/${TAG}-${c.ch}-shop-${VP}.png` });

  const panel = await page.evaluate(() => {
    const s = window.__playScene;
    s.openShop(s.room.vendorProp);
    const P = s.panel;
    return {
      title: P && P.title ? String(P.title.text) : null,
      body: P && P.text ? String(P.text.text) : null,
      opts: P ? P.options.map((o) => o.label) : [],
    };
  });
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${SHOT_DIR}/${TAG}-${c.ch}-shop-panel-${VP}.png` });

  const planOk = planChecks.rooms === c.rooms && planChecks.shopAt === c.shopAt;
  const vendorOk = got.room === 'shop' && got.tex === c.tex && Math.abs((got.scale || 0) - c.scale) < 0.04;
  const shelfOk = got.shelves === 3 && got.stock.join(',') === 'weapon,heal,key';
  const panelOk = panel.title === c.title && panel.opts.length === 4;
  const within = got.onScreen === true;
  const signOk = !!got.sign && got.sign.tex === c.sign && got.sign.scale === 1.22
    && got.sign.inView === true && got.sign.aboveVendor === true;
  // G5-63：中文店名叠在吊牌中心，child 24×40，容器 1.22×；局部坐标 x=0、y=24。
  const nameOk = !!got.sign && !!got.sign.name && got.sign.name.tex === c.name
    && got.sign.name.scale === 1 && got.sign.name.dx === 0 && Math.abs(got.sign.name.dy - 24) < 0.1
    && got.sign.name.inView === true;
  const tagOk = got.shelfTags.length === 3
    && got.shelfTags.map((t) => t.tex).join(',') === 'priceTag10,priceTag4,priceTag5'
    && got.shelfTags.every((t) => t.dx === 0 && t.dy >= 8 && t.dy <= 30 && t.inView);
  const pass = jumped && planOk && vendorOk && shelfOk && panelOk && within && signOk && tagOk && nameOk && errs.length === 0;
  if (!pass) bad.push(c.ch);
  console.log(`${c.ch}: ${pass ? 'PASS' : 'FAIL'} ${JSON.stringify({ planChecks, got, panel, within, signOk, tagOk, nameOk, errs })}`);
  report.cases.push({ ch: c.ch, pass, planChecks, got, panel, within, signOk, tagOk, nameOk, errs });
  await ctx.close();
}

report.allPass = bad.length === 0;
writeFileSync(OUT_JSON, JSON.stringify(report, null, 2) + '\n');
console.log(bad.length ? `FAIL ${bad.join(',')}` : 'ALL PASS 5/5 章商店');
await browser.close();
process.exit(bad.length ? 1 : 0);
