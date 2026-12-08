/* G5-62 商店售罄：买空三件货后，货架 / 价签 / 摊主 / 吊牌的状态。
 * 用法：
 *   TAG=g562 node tools/probe_shop_sold.mjs
 *   TAG=g562 VP=640 SHOT_DIR=docs/revamp/playtest/640 ... node tools/probe_shop_sold.mjs
 *   TAG=g562 SINGLE=1 PAGE_PATH=/web/game.html ... node tools/probe_shop_sold.mjs
 *   BASE_URL=https://elijah-lin-dancer.github.io/game-dev ... node tools/probe_shop_sold.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const PW = process.env.PLAYWRIGHT_PATH || '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const ROOT = resolve(new URL('..', import.meta.url).pathname);
const VP = Number(process.env.VP || 960);
const TAG = process.env.TAG || 'g562';
const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8123';
const PAGE_PATH = process.env.PAGE_PATH || '/index.html';
const SINGLE = process.env.SINGLE === '1';
const SHOT_DIR = resolve(ROOT, process.env.SHOT_DIR || 'docs/revamp/playtest');
const OUT_JSON = resolve(ROOT, process.env.OUT_JSON || 'docs/audit/G562-SHOP-SOLD.json');
mkdirSync(SHOT_DIR, { recursive: true });

const CASES = [
  { ch: 'fort', idx: 1, rooms: 7, shopAt: 1, title: '拾荒摊' },
  { ch: 'desert', idx: 1, rooms: 8, shopAt: 6, title: '沙海行商' },
  { ch: 'bamboo', idx: 1, rooms: 6, shopAt: 3, title: '竹棚茶摊' },
  { ch: 'lava', idx: 1, rooms: 10, shopAt: 7, title: '熔渣铺' },
  { ch: 'sunken', idx: 1, rooms: 8, shopAt: 4, title: '沉水货摊' },
];

const browser = await chromium.launch({
  executablePath: '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome',
  args: ['--no-sandbox', '--disable-gpu', ...(BASE_URL.startsWith('http://127.') ? ['--no-proxy-server'] : [])],
});
const report = { vp: VP, base: BASE_URL, page: PAGE_PATH, single: SINGLE, cases: [] };
const bad = [];

async function boot(page, c) {
  await page.goto(BASE_URL + PAGE_PATH + '?debug=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && window.__chaptersData, null, { timeout: 20000 });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && window.__chaptersData, null, { timeout: 20000 });
  await page.evaluate((c) => {
    window.__GOD = true;
    const g = window.__game;
    ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
    g.scene.start('play', { char: 'ninja', stage: { chapter: c.ch, index: c.idx }, difficulty: 'normal' });
  }, c);
  await page.waitForFunction(() => !!(window.__playScene && window.__playScene.spec), null, { timeout: 20000 });
  await page.waitForTimeout(900);
}

for (const c of CASES) {
  const ctx = await browser.newContext({ viewport: { width: VP, height: VP === 640 ? 360 : 540 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));

  await boot(page, c);
  const jumped = await page.evaluate(() => window.__dbg.jumpType('shop'));
  await page.waitForTimeout(1000);
  await page.evaluate(() => { if (window.__playScene.talentOpen) window.__dbg.pick(0); });
  await page.waitForTimeout(300);

  // 99 金币，按面板第一项把三件货依次买空。
  for (let i = 0; i < 3; i += 1) {
    await page.evaluate(() => {
      const s = window.__playScene;
      s.coins = 99;
      s.openShop(s.room.vendorProp);
    });
    await page.waitForTimeout(120);
    await page.evaluate(() => window.__playScene.choose(0));
    await page.waitForTimeout(260);
  }

  const state = await page.evaluate(() => {
    const s = window.__playScene;
    const room = s.room;
    const shelves = s.props.filter((x) => x.kind === 'shelf');
    const vendor = room.vendorProp;
    const sign = s.props.find((x) => x.kind === 'sign');
    // 把玩家挪到第一个空货架旁，确认售罄货架不再被 nearestProp 选中；测完复位，别挡住截图。
    const px = s.player.x;
    const py = s.player.y;
    if (shelves[0]) s.player.setPosition(shelves[0].x, shelves[0].y + 30);
    const near = s.nearestProp(56);
    s.player.setPosition(px, py);
    return {
      room: room.type,
      stockSold: (room.shopStock || []).map((o) => !!o.sold),
      shelves: shelves.map((x) => ({
        sold: !!x.sold,
        visible: x.spr.visible,
        tag: x.tag ? x.tag.texture.key : null,
        tagHit: !!(x.tag && x.tag.input && x.tag.input.enabled),
        tagY: x.tag ? Math.round(x.tag.y) : null,
        baseY: Math.round(x.y),
      })),
      vendorAlpha: vendor ? vendor.spr.alpha : null,
      signAlpha: sign ? sign.spr.alpha : null,
      nearKind: near ? near.kind : null,
    };
  });

  await page.evaluate(() => {
    const s = window.__playScene;
    s.drops.forEach((d) => d.spr && d.spr.destroy());
    s.drops = [];
  });
  await page.waitForTimeout(120);
  await page.screenshot({ path: `${SHOT_DIR}/${TAG}-${c.ch}-sold-${VP}.png` });

  // 售罄后打开面板：只应剩「离开」，正文提示空货架。
  await page.evaluate(() => window.__playScene.openShop(window.__playScene.room.vendorProp));
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${SHOT_DIR}/${TAG}-${c.ch}-sold-panel-${VP}.png` });
  const panel = await page.evaluate(() => {
    const s = window.__playScene;
    const P = s.panel;
    const out = {
      title: P && P.title ? String(P.title.text) : null,
      body: P && P.text ? String(P.text.text) : null,
      opts: P ? P.options.map((o) => o.label) : [],
    };
    s.closePanel();
    return out;
  });

  const soldOk = state.stockSold.length === 3 && state.stockSold.every(Boolean)
    && state.shelves.length === 3
    && state.shelves.every((x) => x.sold && x.visible === false && x.tag === 'priceTagSold' && x.tagHit === false);
  const dimOk = state.vendorAlpha <= 0.75 && state.signAlpha <= 0.60;
  const nearOk = state.nearKind !== 'shelf';
  const panelOk = panel.title === c.title && panel.opts.length === 1
    && String(panel.body).indexOf('空货架') >= 0;
  const pass = jumped && soldOk && dimOk && nearOk && panelOk && errs.length === 0;
  if (!pass) bad.push(c.ch);
  console.log(`${c.ch}: ${pass ? 'PASS' : 'FAIL'} ${JSON.stringify({ state, panel, soldOk, dimOk, nearOk, panelOk, errs })}`);
  report.cases.push({ ch: c.ch, pass, state, panel, soldOk, dimOk, nearOk, panelOk, errs });
  await ctx.close();
}

report.allPass = bad.length === 0;
writeFileSync(OUT_JSON, JSON.stringify(report, null, 2));
await browser.close();
console.log(bad.length ? `FAIL ${bad.join(',')}` : 'ALL PASS 5/5 商店售罄');
if (bad.length) process.exitCode = 1;
