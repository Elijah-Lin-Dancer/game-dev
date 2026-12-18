/* G5-72 摊位边界实体化：柜台正面小碰撞盒（只挡玩家，不写进 walls / 寻路）。
 * 断言：六套摊位都有 shopBlock 且落在顾客 shopFoot 内、尺寸 = 贴图柜台框 × 摊主缩放；
 * 真实键盘正面顶柜台停住（不是墙挡的）、停下后按 E 仍能对话；
 * 按住 上+右 斜走能沿柜台边滑开，从摊侧绕到柜台后方；全程不进入碰撞盒。
 * 用法：
 *   TAG=g572 node tools/probe_shop_block.mjs
 *   TAG=g572 VP=640 SHOT_DIR=docs/revamp/playtest/640 OUT_JSON=docs/audit/G572-SHOP-BLOCK-640.json node tools/probe_shop_block.mjs
 *   TAG=g572 SINGLE=1 PAGE_PATH=/web/game.html ... node tools/probe_shop_block.mjs
 *   BASE_URL=https://elijah-lin-dancer.github.io/game-dev ... node tools/probe_shop_block.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const PW = process.env.PLAYWRIGHT_PATH || '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const ROOT = resolve(new URL('..', import.meta.url).pathname);
const VP = Number(process.env.VP || 960);
const TAG = process.env.TAG || 'g572';
const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8123';
const PAGE_PATH = process.env.PAGE_PATH || '/index.html';
const SINGLE = process.env.SINGLE === '1';
const SHOT_DIR = resolve(ROOT, process.env.SHOT_DIR || 'docs/revamp/playtest');
const OUT_JSON = resolve(ROOT, process.env.OUT_JSON || 'docs/audit/G572-SHOP-BLOCK.json');
mkdirSync(SHOT_DIR, { recursive: true });

// w / h 是预期世界尺寸：SHOP_COUNTER 贴图框 × 摊主缩放（fort 1.6 / desert 1.3 / bamboo 1.5 / lava 1.3 / sunken 1.5 / generic 1.5）。
const CASES = [
  { ch: 'fort', stage: { chapter: 'fort', index: 1 }, tex: 'fortShop', w: 70.4, h: 20.8 },
  { ch: 'desert', stage: { chapter: 'desert', index: 1 }, tex: 'desertShop', w: 57.2, h: 16.9 },
  { ch: 'bamboo', stage: { chapter: 'bamboo', index: 1 }, tex: 'bambooShop', w: 69, h: 22.5 },
  { ch: 'lava', stage: { chapter: 'lava', index: 1 }, tex: 'lavaShop', w: 54.6, h: 16.9 },
  { ch: 'sunken', stage: { chapter: 'sunken', index: 1 }, tex: 'sunkenShop', w: 66, h: 19.5 },
  { ch: 'generic', stage: { special: 'darkhall' }, tex: 'genericShop', w: 51, h: 22.5, force: true },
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
  await page.evaluate((stage) => {
    window.__GOD = true;
    const g = window.__game;
    ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
    g.scene.start('play', { char: 'ninja', stage, difficulty: 'normal' });
  }, c.stage);
  await page.waitForFunction(() => !!(window.__playScene && window.__playScene.spec), null, { timeout: 20000 });
  await page.waitForTimeout(1000);

  if (c.force) {
    await page.evaluate(() => {
      const s = window.__playScene;
      const rooms = [...s.dungeon.rooms.values()].sort((a, b) => a.idx - b.idx);
      const last = rooms[rooms.length - 1];
      const target = rooms.find((r) => r.idx > 0 && r.idx < last.idx && !r.isBoss && !r.built)
        || rooms.find((r) => r.idx > 0 && r.idx < last.idx);
      if (target) target.type = 'shop';
    });
  }
  await page.evaluate(() => window.__dbg.jumpType('shop'));
  await page.waitForFunction(() => window.__playScene.talentOpen, null, { timeout: 1200 }).catch(() => {});
  await page.evaluate(() => {
    const s = window.__playScene;
    if (s.talentOpen) window.__dbg.pick(0);
  });
  await page.waitForTimeout(300);

  // ① 几何：柜台盒 = 贴图柜台框 × 摊主缩放，且落在顾客 shopFoot 内。
  const geo = await page.evaluate(() => {
    const s = window.__playScene;
    const v = s.room.vendorProp;
    const cust = s.props.find((x) => x.type === 'shopCustomer');
    const b = s.shopBlock;
    const bl = b ? {
      x: Math.round(b.x * 100) / 100, y: Math.round(b.y * 100) / 100,
      w: Math.round(b.w * 100) / 100, h: Math.round(b.h * 100) / 100,
      left: b.x - b.w / 2, right: b.x + b.w / 2, top: b.y - b.h / 2, bottom: b.y + b.h / 2,
    } : null;
    const f = cust ? cust.shopFoot : null;
    const fl = f ? {
      left: f.x - f.w / 2, right: f.x + f.w / 2, top: f.y - f.h / 2, bottom: f.y + f.h / 2,
    } : null;
    return {
      block: bl,
      foot: fl,
      vendor: v ? { tex: v.spr.texture.key, scale: Math.round(v.spr.scaleX * 100) / 100, x: v.spr.x, y: v.spr.y } : null,
      customer: cust ? { x: cust.x, y: cust.y, r: cust.routeX, ry: cust.routeY } : null,
      customerOut: cust ? !s.hitsShopBlock(cust.x, cust.y, 4) : false,
      wallInBlock: b ? s.isWall(b.x, b.y, 6) : true,
    };
  });

  const blockInFoot = !!geo.block && !!geo.foot
    && geo.block.left >= geo.foot.left - 0.5 && geo.block.right <= geo.foot.right + 0.5
    && geo.block.top >= geo.foot.top - 0.5 && geo.block.bottom <= geo.foot.bottom + 0.5;
  const geoOk = !!geo.block && geo.vendor && geo.vendor.tex === c.tex
    && Math.abs(geo.block.w - c.w) <= 0.4 && Math.abs(geo.block.h - c.h) <= 0.4
    && Math.abs((geo.block.left + geo.block.right) / 2 - geo.vendor.x) <= 0.4
    && geo.block.bottom <= geo.vendor.y - 10
    && blockInFoot && geo.customerOut && geo.wallInBlock === false;

  // ② 真实键盘：把玩家放到柜台正下方，按住 上 900ms，应停在柜台下缘外。
  const placed = await page.evaluate(() => {
    const s = window.__playScene;
    const b = s.shopBlock;
    const bottom = b.y + b.h / 2;
    let x = b.x, y = bottom + 34, ok = false;
    const offs = [[0, 0], [0, 18], [0, 36], [20, 0], [-20, 0], [0, 54]];
    for (const [ox, oy] of offs) {
      x = b.x + ox; y = bottom + 34 + oy;
      if (!s.isWall(x, y, 10) && !s.hitsShopBlock(x, y, 10)) { ok = true; break; }
    }
    s.player.setPosition(x, y);
    s.player.kb = null;
    s.cameras.main.centerOn(x, y);
    return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, ok };
  });
  await page.waitForTimeout(180);
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(900);
  await page.keyboard.up('ArrowUp');
  await page.waitForTimeout(140);

  const front = await page.evaluate(() => {
    const s = window.__playScene;
    const b = s.shopBlock;
    const px = s.player.x, py = s.player.y;
    return {
      x: Math.round(px * 10) / 10, y: Math.round(py * 10) / 10,
      bottom: Math.round((b.y + b.h / 2) * 100) / 100,
      inside: s.hitsShopBlock(px, py, 10),
      stepUpBlocked: s.hitsShopBlock(px, py - 2, 10),
      wall: s.isWall(px, py, 10),
      stoppedBelow: py >= (b.y + b.h / 2) + 9.6 && py <= (b.y + b.h / 2) + 13.6,
    };
  });
  const frontOk = placed.ok && !front.wall && !front.inside && front.stepUpBlocked === true
    && front.stoppedBelow === true && (placed.y - front.y) >= 10 && Math.abs(front.x - placed.x) <= 1;
  await page.screenshot({ path: `${SHOT_DIR}/${TAG}-${c.ch}-shop-block-front-${VP}.png` });

  // ③ 停在柜台下缘时按 E：仍够得着摊主 / 货架。旧堡够到摊主 → 先弹对话；
  // 其余摊位停在中货架正前方 → 直接开价目面板（和站在货架旁按 E 一致）。两种都算交互成功。
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(280);
  const talk = await page.evaluate(() => {
    const s = window.__playScene;
    const d = s.dlg;
    return {
      talking: !!s.talking, panelOpen: !!s.panelOpen,
      mode: s.talking ? 'dialog' : (s.panelOpen ? 'panel' : 'none'),
      dlg: d ? { name: d.name, line: d.lines[d.i], body: String(d.ui[2].text) } : null,
      panelTitle: s.panel && s.panel.title ? String(s.panel.title.text) : null,
      prompt: s.promptT && s.promptT.visible ? String(s.promptT.text) : null,
    };
  });
  await page.evaluate(() => {
    const s = window.__playScene;
    if (s.dlg) { if (s.dlg.timer) s.dlgAdvance(); s.closeTalk(); }
    if (s.panelOpen) s.closePanel();
  });
  await page.waitForTimeout(220);
  const interactOk = (talk.talking === true && !!talk.dlg && !!talk.dlg.name && talk.dlg.name.length > 0)
    || (talk.panelOpen === true && !!talk.panelTitle && talk.panelTitle.length > 0);

  // ④ 斜走绕摊：按住 上+右 2.6s，玩家应沿柜台边滑开并从摊右侧绕到柜台后方；全程不进入碰撞盒。
  const placed2 = await page.evaluate(() => {
    const s = window.__playScene;
    const b = s.shopBlock;
    const bottom = b.y + b.h / 2;
    let x = b.x, y = bottom + 34;
    const offs = [[0, 0], [0, 18], [0, 36], [20, 0], [-20, 0], [0, 54]];
    for (const [ox, oy] of offs) {
      x = b.x + ox; y = bottom + 34 + oy;
      if (!s.isWall(x, y, 10) && !s.hitsShopBlock(x, y, 10)) break;
    }
    s.player.setPosition(x, y);
    s.player.kb = null;
    s.cameras.main.centerOn(x, y);
    return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
  });
  await page.waitForTimeout(160);
  await page.keyboard.down('ArrowUp');
  await page.keyboard.down('ArrowRight');
  const samples = [];
  let hit = null;
  for (let i = 0; i < 56; i += 1) {
    await page.waitForTimeout(50);
    const p = await page.evaluate(() => {
      const s = window.__playScene;
      const b = s.shopBlock;
      return {
        x: Math.round(s.player.x * 10) / 10, y: Math.round(s.player.y * 10) / 10,
        inside: s.hitsShopBlock(s.player.x, s.player.y, 10),
        wall: s.isWall(s.player.x, s.player.y, 10),
        pastRight: s.player.x >= (b.x + b.w / 2) + 10,
        aboveTop: s.player.y <= (b.y - b.h / 2) - 10.5,
      };
    });
    samples.push(p);
    if (p.pastRight && p.aboveTop) { hit = p; break; }
  }
  await page.keyboard.up('ArrowUp');
  await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(140);
  const around = await page.evaluate(() => {
    const s = window.__playScene;
    const b = s.shopBlock;
    return {
      x: Math.round(s.player.x * 10) / 10, y: Math.round(s.player.y * 10) / 10,
      right: Math.round((b.x + b.w / 2) * 10) / 10,
      top: Math.round((b.y - b.h / 2) * 10) / 10,
      inside: s.hitsShopBlock(s.player.x, s.player.y, 10),
      wall: s.isWall(s.player.x, s.player.y, 10),
    };
  });
  await page.screenshot({ path: `${SHOT_DIR}/${TAG}-${c.ch}-shop-block-around-${VP}.png` });

  const aroundOk = !!hit && around.inside === false
    && around.x >= around.right + 10 && around.y <= around.top - 10;
  const neverInside = samples.every((p) => !p.inside);
  const slid = samples.some((p) => p.x > placed2.x + 6 && Math.abs(p.y - (geo.block.bottom + 10)) <= 2.5);

  const checks = {
    geoOk, frontOk, interactOk, aroundOk, neverInside, slid,
    noErrs: errs.length === 0,
  };
  const pass = Object.values(checks).every(Boolean);
  if (!pass) bad.push(c.ch);
  console.log(`${c.ch}: ${pass ? 'PASS' : 'FAIL'} ${JSON.stringify({ checks, geo, placed, front, talk, placed2, around, slid, samples: samples.length, errs })}`);
  report.cases.push({ ch: c.ch, pass, checks, geo, placed, front, talk, placed2, around, slid, samples: samples.length, errs });
  await ctx.close();
}

report.allPass = bad.length === 0;
report.bad = bad;
writeFileSync(OUT_JSON, JSON.stringify(report, null, 2) + '\n');
console.log(bad.length ? `FAIL ${bad.join(',')}` : 'ALL PASS 6/6 摊位边界');
await browser.close();
process.exit(bad.length ? 1 : 0);