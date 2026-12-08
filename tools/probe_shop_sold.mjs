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
  { ch: 'fort', idx: 1, rooms: 7, shopAt: 1, title: '拾荒摊', customer: '拾荒客', soldLine: '灯油卖完了，拾荒客要去别处捡。' },
  { ch: 'desert', idx: 1, rooms: 8, shopAt: 6, title: '沙海行商', customer: '歇脚人', soldLine: '水囊还在，货没了；歇脚人也该走了。' },
  { ch: 'bamboo', idx: 1, rooms: 6, shopAt: 3, title: '竹棚茶摊', customer: '挑茶客', soldLine: '茶摊空了，挑茶客也该回去看灶了。' },
  { ch: 'lava', idx: 1, rooms: 10, shopAt: 7, title: '熔渣铺', customer: '守炉人', soldLine: '炉铺空了，守炉人还得回去添煤。' },
  { ch: 'sunken', idx: 1, rooms: 8, shopAt: 4, title: '沉水货摊', customer: '水客', soldLine: '摊子空了，水客要下潜了。' },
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
  // 顾客要等天赋面板关掉才起步；沙漠天赋可能 1s 后才挂上，不能只等 1000ms 再碰运气。
  await page.waitForFunction(() => window.__playScene.talentOpen, null, { timeout: 1600 }).catch(() => {});
  await page.evaluate(() => { if (window.__playScene.talentOpen) window.__dbg.pick(0); });
  await page.waitForTimeout(1000);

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
    const customer = room.customerProp || s.props.find((x) => x.type === 'shopCustomer');
    return {
      room: room.type,
      stockSold: (room.shopStock || []).map((o) => !!o.sold),
      customer: customer ? {
        name: customer.lineName,
        soldLine: customer.soldLine,
        alpha: Math.round(customer.spr.alpha * 100) / 100,
        gone: !!customer.gone,
      } : null,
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

  // G5-67：售罄后顾客只剩一句逐章台词；说完这句就向外走掉，不凭空消失。
  const soldTalk = await page.evaluate(() => {
    const s = window.__playScene;
    const c = s.props.find((x) => x.type === 'shopCustomer');
    if (!c) return { found: false, panelOpen: false, talking: false, line: null, name: null };
    s.interactWith(c);
    return {
      found: true, panelOpen: !!s.panelOpen, talking: !!s.talking,
      line: s.dlg ? s.dlg.lines[s.dlg.i] : null, name: s.dlg ? s.dlg.name : null,
    };
  });
  // 等打字机自己走完；不要 dlgAdvance，再按一次会直接关对话并触发离场。
  await page.waitForFunction(() => {
    const s = window.__playScene;
    if (!s.dlg) return true;
    return String(s.dlg.ui[2].text) === s.dlg.lines[s.dlg.i];
  }, null, { timeout: 2000 }).catch(() => {});
  await page.waitForTimeout(120);
  await page.screenshot({ path: `${SHOT_DIR}/${TAG}-${c.ch}-sold-customer-${VP}.png` });
  const soldDlg = await page.evaluate(() => {
    const s = window.__playScene;
    const d = s.dlg;
    return d ? { name: d.name, line: d.lines[d.i], body: String(d.ui[2].text) } : null;
  });
  await page.evaluate(() => { const s = window.__playScene; if (s.dlg) s.closeTalk(); });
  // G5-69：离场先侧身 20px、再走远；250ms 时抓半程，确认脚在走、人已离开原位。
  await page.waitForTimeout(250);
  const leaveMid = await page.evaluate(() => {
    const s = window.__playScene;
    const c = s.props.find((x) => x.type === 'shopCustomer');
    if (!c || !c.spr) return { found: false };
    return {
      found: true, gone: !!c.gone, x: Math.round(c.spr.x), y: Math.round(c.spr.y), target: Math.round(c.x), targetY: Math.round(c.y),
      leaveLeg: c.leaveLeg, walkKey: c.walkKey,
      anim: c.spr.anims.currentAnim ? c.spr.anims.currentAnim.key : null,
      playing: !!c.spr.anims.isPlaying,
      alpha: Math.round(c.spr.alpha * 100) / 100,
    };
  });
  // 先抓第二段斜向离场，再截图；截图本身会吃掉一百多毫秒，不能放在抓拍前面。
  await page.waitForTimeout(300);
  const leaveAway = await page.evaluate(() => {
    const s = window.__playScene;
    const c = s.props.find((x) => x.type === 'shopCustomer');
    if (!c || !c.spr) return { found: false };
    return {
      found: true, gone: !!c.gone, x: Math.round(c.spr.x), y: Math.round(c.spr.y),
      target: Math.round(c.x), targetY: Math.round(c.y), leaveLeg: c.leaveLeg,
      alpha: Math.round(c.spr.alpha * 100) / 100,
    };
  });
  await page.screenshot({ path: `${SHOT_DIR}/${TAG}-${c.ch}-leave-away-${VP}.png` });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOT_DIR}/${TAG}-${c.ch}-sold-leave-${VP}.png` });
  const leave = await page.evaluate(() => {
    const s = window.__playScene;
    const c = s.props.find((x) => x.type === 'shopCustomer');
    const cp = s.room && s.room.customerProp;
    return {
      customerCount: s.props.filter((x) => x.type === 'shopCustomer').length,
      gone: !!c && !!c.gone, hasSpr: !!c && !!c.spr,
      roomCustomer: !!cp,
    };
  });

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
  const customerSoldOk = !!state.customer && state.customer.name === c.customer
    && state.customer.soldLine === c.soldLine && state.customer.gone === false;
  const soldTalkOk = soldTalk.found && !soldTalk.panelOpen && soldTalk.talking
    && soldTalk.line === c.soldLine && soldTalk.name === c.customer
    && !!soldDlg && soldDlg.body === c.soldLine;
  const leaveOk = leave.customerCount === 0 && !leave.roomCustomer;
  const leaveWalkOk = leaveMid.found && leaveMid.gone && leaveMid.anim === leaveMid.walkKey
    && leaveMid.playing === true && (leaveMid.leaveLeg === 'side' || leaveMid.leaveLeg === 'away')
    && Math.abs(leaveMid.x - leaveMid.target) >= 24 && leaveMid.alpha > 0.3;
  const leaveAwayOk = leaveAway.found && leaveAway.gone && leaveAway.leaveLeg === 'away'
    && Math.abs(leaveAway.x - leaveAway.target) >= 30
    && leaveAway.y >= leaveAway.targetY + 12 && leaveAway.alpha > 0.05;
  const dimOk = state.vendorAlpha <= 0.75 && state.signAlpha <= 0.60;
  const nearOk = state.nearKind !== 'shelf';
  const panelOk = panel.title === c.title && panel.opts.length === 1
    && String(panel.body).indexOf('空货架') >= 0;
  const pass = jumped && soldOk && customerSoldOk && soldTalkOk && leaveOk && leaveWalkOk && leaveAwayOk && dimOk && nearOk && panelOk && errs.length === 0;
  if (!pass) bad.push(c.ch);
  console.log(`${c.ch}: ${pass ? 'PASS' : 'FAIL'} ${JSON.stringify({ state, soldTalk, soldDlg, leaveMid, leave, panel, soldOk, customerSoldOk, soldTalkOk, leaveOk, leaveWalkOk, leaveAway, leaveAwayOk, dimOk, nearOk, panelOk, errs })}`);
  report.cases.push({ ch: c.ch, pass, state, soldTalk, soldDlg, leaveMid, leave, panel, soldOk, customerSoldOk, soldTalkOk, leaveOk, leaveWalkOk, leaveAway, leaveAwayOk, dimOk, nearOk, panelOk, errs });
  await ctx.close();
}

report.allPass = bad.length === 0;
writeFileSync(OUT_JSON, JSON.stringify(report, null, 2));
await browser.close();
console.log(bad.length ? `FAIL ${bad.join(',')}` : 'ALL PASS 5/5 商店售罄');
if (bad.length) process.exitCode = 1;
