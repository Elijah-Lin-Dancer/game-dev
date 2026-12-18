/* G5-68 通用 villager2 小摊：吊牌 / 竖排店名 / 摊主补货口吻。
 * 通用小摊只出现在没有章色套件的隐藏 / 条件关；探针用 darkhall 隐藏关强制一间 shop，
 * 避免依赖随机房型。断言：吊牌与店名贴图、标题文案、顾客、售罄压暗、补货对话。
 * 用法：
 *   TAG=g568 node tools/probe_generic_shop.mjs
 *   TAG=g568 VP=640 SHOT_DIR=docs/revamp/playtest/640 OUT_JSON=docs/audit/G568-GENERIC-640.json node tools/probe_generic_shop.mjs
 *   TAG=g568 SINGLE=1 PAGE_PATH=/web/game.html ... node tools/probe_generic_shop.mjs
 *   BASE_URL=https://elijah-lin-dancer.github.io/game-dev ... node tools/probe_generic_shop.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const PW = process.env.PLAYWRIGHT_PATH || '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const ROOT = resolve(new URL('..', import.meta.url).pathname);
const VP = Number(process.env.VP || 960);
const TAG = process.env.TAG || 'g568';
const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8123';
const PAGE_PATH = process.env.PAGE_PATH || '/index.html';
const SINGLE = process.env.SINGLE === '1';
const SHOT_DIR = resolve(ROOT, process.env.SHOT_DIR || 'docs/revamp/playtest');
const OUT_JSON = resolve(ROOT, process.env.OUT_JSON || 'docs/audit/G568-GENERIC-SHOP.json');
mkdirSync(SHOT_DIR, { recursive: true });

const browser = await chromium.launch({
  executablePath: '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome',
  args: ['--no-sandbox', '--disable-gpu', ...(BASE_URL.startsWith('http://127.') ? ['--no-proxy-server'] : [])],
});
const report = { vp: VP, base: BASE_URL, page: PAGE_PATH, single: SINGLE };
const bad = [];

async function boot(page) {
  await page.goto(BASE_URL + PAGE_PATH + '?debug=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && window.__chaptersData);
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && window.__chaptersData);
}

const ctx = await browser.newContext({ viewport: { width: VP, height: Math.round(VP * 0.5625) } });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
await boot(page);
await page.evaluate(() => {
  window.__GOD = true;
  const g = window.__game;
  ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
  g.scene.start('play', { char: 'ninja', stage: { special: 'darkhall' }, difficulty: 'normal' });
});
await page.waitForFunction(() => !!(window.__playScene && window.__playScene.spec), null, { timeout: 20000 });
await page.waitForTimeout(1000);

// G5-76：通用顾客也走 20 帧横条，帧映射固定为 前4-7 / 左8-11 / 后12-15 / 右16-19。
const animMap = await page.evaluate(() => {
  const out = {};
  for (const dir of ['down', 'left', 'up', 'right']) {
    const a = window.__game.anims.get('genericCustomer-walk-' + dir);
    out[dir] = a ? a.frames.map((f) => f.textureFrame) : null;
  }
  return out;
});
const EXPECT_CUST_FRAMES = { down: [4, 5, 6, 7], left: [8, 9, 10, 11], up: [12, 13, 14, 15], right: [16, 17, 18, 19] };
const animMapOk = Object.entries(animMap).every(([dir, fr]) => JSON.stringify(fr) === JSON.stringify(EXPECT_CUST_FRAMES[dir]));

// 隐藏关没有章色套件；把一间未建的中段房改成 shop，专测通用小摊。
const forced = await page.evaluate(() => {
  const s = window.__playScene;
  const rooms = [...s.dungeon.rooms.values()].sort((a, b) => a.idx - b.idx);
  const last = rooms[rooms.length - 1];
  const target = rooms.find((r) => r.idx > 0 && r.idx < last.idx && !r.isBoss && !r.built)
    || rooms.find((r) => r.idx > 0 && r.idx < last.idx);
  if (!target) return null;
  target.type = 'shop';
  return { idx: target.idx, x: target.x, y: target.y };
});
if (!forced) bad.push('no-room-to-force');
await page.evaluate(() => window.__dbg.jumpType('shop'));
// G5-69：通用小摊的路人也走同一套四帧入场；等天赋弹窗真正挂上、选掉，再抓半程。
await page.waitForFunction(() => window.__playScene.talentOpen, null, { timeout: 1200 }).catch(() => {});
await page.evaluate(() => { if (window.__playScene.talentOpen) window.__dbg.pick(0); });
await page.waitForTimeout(180);
const enter = await page.evaluate(() => {
  const s = window.__playScene;
  const c = s.props.find((x) => x.type === 'shopCustomer');
  if (!c || !c.spr) return { found: false };
  return {
    found: true, walkKey: c.walkKey,
    anim: c.spr.anims.currentAnim ? c.spr.anims.currentAnim.key : null,
    frames: c.spr.anims.currentAnim ? c.spr.anims.currentAnim.frames.map((f) => f.textureFrame) : [],
    playing: !!c.spr.anims.isPlaying,
    x: Math.round(c.spr.x), y: Math.round(c.spr.y),
    target: Math.round(c.x), targetY: Math.round(c.y),
    routeX: Math.round(c.routeX), routeY: Math.round(c.routeY),
    entryLeg: c.entryLeg, spawnDx: c.spawnDx,
    alpha: Math.round(c.spr.alpha * 100) / 100,
  };
});
await page.screenshot({ path: `${SHOT_DIR}/${TAG}-generic-enter-${VP}.png` });
await page.waitForTimeout(660);
await page.waitForTimeout(300);

const got = await page.evaluate(() => {
  const s = window.__playScene;
  const v = s.room.vendorProp;
  const sign = s.props.find((x) => x.kind === 'sign');
  const customer = s.props.find((x) => x.type === 'shopCustomer');
  const shelves = s.props.filter((x) => x.kind === 'shelf');
  const view = s.cameras.main.worldView;
  const sb = sign && sign.spr ? sign.spr.getBounds() : null;
  const np = sign && sign.spr ? sign.spr.namePlate : null;
  return {
    artChapter: s.artChapter || null,
    room: s.room && s.room.type,
    vendor: v ? {
      tex: v.spr.texture.key,
      scale: Math.round(v.spr.scaleX * 100) / 100,
      tint: v.spr.isTinted ? v.spr.tintTopLeft : null,
      lineName: v.lineName || null,
      restockLine: v.restockLine || null,
      y: v ? Math.round(v.spr.y) : null,
    } : null,
    sign: sign ? {
      tex: sign.type,
      scale: Math.round(sign.spr.scaleX * 100) / 100,
      top: sb ? Math.round(sb.top) : null,
      bottom: sb ? Math.round(sb.bottom) : null,
      left: sb ? Math.round(sb.left) : null,
      right: sb ? Math.round(sb.right) : null,
      inView: sb ? (sb.top >= view.y + 54 && sb.bottom <= view.bottom - 74 && sb.left >= view.x + 6 && sb.right <= view.right - 6) : false,
      aboveVendor: !!(v && sb && sb.bottom < v.spr.y - 20),
      name: np ? {
        tex: np.texture.key,
        scale: Math.round(np.scaleX * 100) / 100,
        dx: Math.round(np.x * 100) / 100,
        dy: Math.round(np.y * 100) / 100,
        inView: sb ? (sb.top >= view.y + 54 && sb.bottom <= view.bottom - 74) : false,
      } : null,
      hasRig: !!(sign.spr && sign.spr.getData && sign.spr.getData('shopSignRig')),
    } : null,
    shelves: shelves.length,
    stock: (s.room.shopStock || []).map((o) => o.kind),
    customer: customer ? {
      tex: customer.spr.texture.key,
      name: customer.lineName,
      line: customer.line,
      sold: customer.soldLine,
      dxVendor: v ? Math.round(customer.spr.x - v.spr.x) : null,
      x: Math.round(customer.spr.x), y: Math.round(customer.spr.y),
      enterOk: Math.abs(customer.spr.x - customer.x) <= 2,
      walkKey: customer.walkKey,
      exitDir: customer.exitDir,
      idleFrame: customer.idleFrame,
      routeX: customer.routeX,
      routeY: customer.routeY,
      shopFoot: customer.shopFoot,
      playing: !!customer.spr.anims.isPlaying,
    } : null,
    textures: {
      sign: s.textures.exists('shopSignGeneric'),
      name: s.textures.exists('shopNameGeneric'),
    },
  };
});

// 店名 / 文案：直接开一次价目，读标题与正文。
const panel = await page.evaluate(() => {
  const s = window.__playScene;
  const shelf = s.props.find((x) => x.kind === 'shelf');
  s.openShop(shelf);
  return {
    title: s.panel ? String(s.panel.title.text) : null,
    body: s.panel && s.panel.text ? String(s.panel.text.text) : null,
    opts: s.panel ? s.panel.options.map((o) => o.label) : [],
  };
});
await page.evaluate(() => window.__playScene.closePanel());
await page.waitForTimeout(260);
await page.screenshot({ path: `${SHOT_DIR}/${TAG}-generic-shop-${VP}.png` });

// 未售罄时摊主交谈：名字应是「杂货摊主」，且只交谈不直接开价目。
const vendorTalk = await page.evaluate(() => {
  const s = window.__playScene;
  const v = s.room.vendorProp;
  s.interactWith(v);
  return { panelOpen: !!s.panelOpen, talking: !!s.talking, hasDlg: !!s.dlg };
});
await page.waitForTimeout(900);
const vendorDlg = await page.evaluate(() => {
  const s = window.__playScene;
  const d = s.dlg;
  return d ? { name: d.name, line: d.lines[d.i], body: String(d.ui[2].text) } : null;
});
await page.evaluate(() => {
  const s = window.__playScene;
  if (s.dlg) s.closeTalk();
});
await page.waitForTimeout(320);
await page.evaluate(() => { if (window.__playScene.panelOpen) window.__playScene.closePanel(); });
await page.waitForTimeout(180);

// 顾客：通用路人仍可交谈；这句只验证没有串成摊主价目。
const customerTalk = await page.evaluate(() => {
  const s = window.__playScene;
  const c = s.props.find((x) => x.type === 'shopCustomer');
  if (!c) return { found: false };
  s.interactWith(c);
  return { found: true, panelOpen: !!s.panelOpen, talking: !!s.talking, hasDlg: !!s.dlg };
});
await page.waitForTimeout(900);
await page.screenshot({ path: `${SHOT_DIR}/${TAG}-generic-customer-${VP}.png` });
const customerDlg = await page.evaluate(() => {
  const s = window.__playScene;
  const d = s.dlg;
  return d ? { name: d.name, line: d.lines[d.i], body: String(d.ui[2].text) } : null;
});
await page.evaluate(() => {
  const s = window.__playScene;
  if (s.dlg) s.closeTalk();
  if (s.panelOpen) s.closePanel();
});
await page.waitForTimeout(300);

// 卖空三件：直接走 sellShelf，验证摊主 / 吊牌压暗与补货对话。
const sold = await page.evaluate(() => {
  const s = window.__playScene;
  s.props.filter((x) => x.kind === 'shelf').forEach((x) => s.sellShelf(x));
  const v = s.room.vendorProp;
  const sign = s.props.find((x) => x.kind === 'sign');
  return {
    allSold: (s.room.shopStock || []).every((o) => o.sold),
    vendorAlpha: v ? Math.round(v.spr.alpha * 100) / 100 : null,
    vendorTint: v && v.spr.isTinted ? v.spr.tintTopLeft : null,
    signAlpha: sign ? Math.round(sign.spr.alpha * 100) / 100 : null,
  };
});
await page.waitForTimeout(260);
await page.screenshot({ path: `${SHOT_DIR}/${TAG}-generic-sold-${VP}.png` });

const restock = await page.evaluate(() => {
  const s = window.__playScene;
  const v = s.room.vendorProp;
  s.interactWith(v);
  return { found: !!v, panelOpen: !!s.panelOpen, talking: !!s.talking, hasDlg: !!s.dlg };
});
await page.waitForTimeout(1000);
const restockDlg = await page.evaluate(() => {
  const s = window.__playScene;
  const d = s.dlg;
  return d ? { name: d.name, line: d.lines[d.i], body: String(d.ui[2].text) } : null;
});
await page.screenshot({ path: `${SHOT_DIR}/${TAG}-generic-restock-${VP}.png` });
await page.evaluate(() => { if (window.__playScene.dlg) window.__playScene.closeTalk(); });
await page.waitForTimeout(240);

// 售罄后直接开价目，标题仍是杂货摊，正文应是补货收尾，不应还列三件空货。
const soldPanel = await page.evaluate(() => {
  const s = window.__playScene;
  const v = s.room.vendorProp;
  s.openShop(v);
  return {
    title: s.panel ? String(s.panel.title.text) : null,
    body: s.panel && s.panel.text ? String(s.panel.text.text) : null,
    opts: s.panel ? s.panel.options.map((o) => o.label) : [],
  };
});
await page.evaluate(() => { if (window.__playScene.panelOpen) window.__playScene.closePanel(); });
await page.waitForTimeout(200);

const checks = {
  artGeneric: got.artChapter === null,
  vendorOk: got.vendor && got.vendor.tex === 'genericShop' && Math.abs(got.vendor.scale - 1.5) < 0.05 && got.vendor.lineName === '杂货摊主',
  signOk: got.sign && got.sign.tex === 'shopSignGeneric' && got.sign.inView && got.sign.aboveVendor && got.sign.hasRig === true,
  nameOk: got.sign && got.sign.name && got.sign.name.tex === 'shopNameGeneric'
    && got.sign.name.scale === 1 && got.sign.name.dx === 0 && got.sign.name.inView,
  texOk: got.textures.sign && got.textures.name,
  panelOk: panel.title === '杂货摊' && /旧木板|炭笔/.test(panel.body || '') && panel.opts.length === 4,
  vendorTalkOk: vendorTalk.panelOpen === false && vendorTalk.talking === true && vendorDlg && vendorDlg.name === '杂货摊主',
  customerOk: customerTalk.found && customerTalk.panelOpen === false && customerTalk.talking === true
    && customerDlg && customerDlg.name === '路人',
  routeOk: !!got.customer && !!got.customer.shopFoot
    && Math.abs(got.customer.routeX - got.customer.shopFoot.x) >= got.customer.shopFoot.w / 2 + 12
    && (got.customer.y - got.customer.shopFoot.y) > got.customer.shopFoot.h / 2,
  walkOk: enter.found && got.customer && enter.walkKey === got.customer.walkKey
    && enter.anim === 'genericCustomer-walk-down' && enter.playing === true
    && enter.frames.join(',') === '4,5,6,7' && animMapOk
    && enter.entryLeg === 'side'
    && Math.abs(enter.x - enter.routeX) <= 2
    && enter.y > enter.routeY + 4 && enter.y < enter.targetY - 4
    && Math.abs(enter.x - enter.target) >= 18
    && got.customer.playing === false && got.customer.idleFrame === (got.customer.exitDir > 0 ? 1 : 3),
  soldOk: sold.allSold && sold.vendorAlpha === 0.72 && sold.signAlpha === 0.55,
  restockOk: restock.found && restock.panelOpen === false && restock.talking === true
    && restockDlg && restockDlg.name === '杂货摊主' && /明早去镇上补一批/.test(restockDlg.line || ''),
  soldPanelOk: soldPanel.title === '杂货摊' && /补货/.test(soldPanel.body || '') && soldPanel.opts.length === 1,
  noErrs: errs.length === 0,
};
const pass = Object.values(checks).every(Boolean);
report.forced = forced;
report.enter = enter;
report.animMap = animMap;
report.animMapOk = animMapOk;
report.got = got;
report.panel = panel;
report.vendorTalk = vendorTalk;
report.vendorDlg = vendorDlg;
report.customerTalk = customerTalk;
report.customerDlg = customerDlg;
report.sold = sold;
report.restock = restock;
report.restockDlg = restockDlg;
report.soldPanel = soldPanel;
report.checks = checks;
report.pass = pass;
report.errs = errs;
writeFileSync(OUT_JSON, JSON.stringify(report, null, 2));
console.log(`generic: ${pass ? 'PASS' : 'FAIL'} ${JSON.stringify({ checks, errs, forced })}`);
if (!pass) bad.push('generic');
console.log(bad.length ? `FAIL ${bad.join(',')}` : 'ALL PASS 1/1 通用小摊');
await browser.close();
