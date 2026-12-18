/* G5-74 商店棚体全高碰撞 + 顾客实体：
 * 六套摊位的 shopBlock 从 G5-72 的柜台正面小盒扩为整座摊棚（棚顶 + 立柱 + 摊主 + 柜台）外接框；
 * 顾客站定后（entryLeg='done'）也有 24×26 身体碰撞盒。只挡玩家，不写进 walls / 寻路。
 * 真实键盘断言：
 *   ① 几何：盒尺寸 = 贴图外接框 × 摊主缩放、底边与旧柜台一致、盖过 shopFoot 上沿、盒内无墙、顾客站位在盒外；
 *   ② 正面顶柜台停住 + 按 E 仍能交互；
 *   ③ 从摊位右侧中段（摊主高度）按住 左：停在棚体右缘外（G5-72 时这里能穿进摊主背后）；
 *   ④ 从摊位正上方（摊主背后）按住 下：停在棚顶外；
 *   ⑤ 从摊外侧横向撞向站定顾客：停在顾客身体盒外（不是墙挡），停下后继续按也不进入；
 *   ⑥ 斜走 上+右 2.6s：沿柜台底边滑开后绕行，全程不进入棚体 / 顾客碰撞盒。
 * 用法：
 *   TAG=g574 node tools/probe_shop_block.mjs
 *   TAG=g574 VP=640 SHOT_DIR=docs/revamp/playtest/640 OUT_JSON=docs/audit/G574-SHOP-BLOCK-640.json node tools/probe_shop_block.mjs
 *   TAG=g574 SINGLE=1 PAGE_PATH=/web/game.html ... node tools/probe_shop_block.mjs
 *   BASE_URL=https://elijah-lin-dancer.github.io/game-dev ... node tools/probe_shop_block.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const PW = process.env.PLAYWRIGHT_PATH || '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const ROOT = resolve(new URL('..', import.meta.url).pathname);
const VP = Number(process.env.VP || 960);
const TAG = process.env.TAG || 'g574';
const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8123';
const PAGE_PATH = process.env.PAGE_PATH || '/index.html';
const SINGLE = process.env.SINGLE === '1';
const SHOT_DIR = resolve(ROOT, process.env.SHOT_DIR || 'docs/revamp/playtest');
const OUT_JSON = resolve(ROOT, process.env.OUT_JSON || 'docs/audit/G574-SHOP-BLOCK.json');
mkdirSync(SHOT_DIR, { recursive: true });

// w / h 是预期世界尺寸：SHOP_STALL 贴图外接框 × 摊主缩放（fort 1.6 / desert 1.3 / bamboo 1.5 / lava 1.3 / sunken 1.5 / generic 1.5）。
const CASES = [
  { ch: 'fort', stage: { chapter: 'fort', index: 1 }, tex: 'fortShop', w: 76.8, h: 70.4, sc: 1.6, lift: 13 },
  { ch: 'desert', stage: { chapter: 'desert', index: 1 }, tex: 'desertShop', w: 62.4, h: 57.2, sc: 1.3, lift: 13 },
  { ch: 'bamboo', stage: { chapter: 'bamboo', index: 1 }, tex: 'bambooShop', w: 76.5, h: 67.5, sc: 1.5, lift: 9 },
  { ch: 'lava', stage: { chapter: 'lava', index: 1 }, tex: 'lavaShop', w: 59.8, h: 55.9, sc: 1.3, lift: 13 },
  { ch: 'sunken', stage: { chapter: 'sunken', index: 1 }, tex: 'sunkenShop', w: 72, h: 66, sc: 1.5, lift: 13 },
  { ch: 'generic', stage: { special: 'darkhall' }, tex: 'genericShop', w: 54, h: 52.5, sc: 1.5, lift: 16, force: true },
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
  // 等顾客两段入场 tween 走完（entryLeg='done'），顾客实体碰撞才启用。
  await page.waitForFunction(() => {
    const s = window.__playScene;
    const cust = s && s.props && s.props.find((x) => x.type === 'shopCustomer');
    return !cust || cust.entryLeg === 'done';
  }, null, { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(180);

  // ① 几何：棚体盒 = 贴图外接框 × 摊主缩放；底边与旧柜台一致；盒内无墙；顾客站位不在盒内。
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
    let wallHits = 0;
    if (b) {
      const left = b.x - b.w / 2, right = b.x + b.w / 2;
      const top = b.y - b.h / 2, bottom = b.y + b.h / 2;
      for (let gy = 0; gy <= 10; gy += 1) {
        for (let gx = 0; gx <= 10; gx += 1) {
          if (s.isWall(left + (right - left) * gx / 10, top + (bottom - top) * gy / 10, 1)) wallHits += 1;
        }
      }
    }
    return {
      block: bl,
      foot: fl,
      vendor: v ? { tex: v.spr.texture.key, scale: Math.round(v.spr.scaleX * 100) / 100, x: v.spr.x, y: v.spr.y } : null,
      customer: cust ? { x: cust.x, y: cust.y, r: cust.routeX, ry: cust.routeY, entryLeg: cust.entryLeg || 'none' } : null,
      customerOut: cust ? !s.hitsShopBlock(cust.x, cust.y, 4) && !s.hitsShopBlock(cust.x, cust.y - 13, 4) : false,
      wallHits,
    };
  });

  const geoOk = !!geo.block && !!geo.vendor && geo.vendor.tex === c.tex
    && Math.abs(geo.block.w - c.w) <= 0.4 && Math.abs(geo.block.h - c.h) <= 0.4
    && Math.abs((geo.block.left + geo.block.right) / 2 - geo.vendor.x) <= 1.0
    && Math.abs(geo.block.bottom - (geo.vendor.y - c.lift * c.sc)) <= 0.4
    && geo.block.bottom <= geo.foot.bottom + 0.5
    && geo.block.top <= geo.foot.top - 8
    && geo.customerOut && geo.wallHits === 0;

  // ② 真实键盘：把玩家放到摊位正下方，按住 上 900ms，应停在棚体下缘外。
  const placed = await page.evaluate(() => {
    const s = window.__playScene;
    const b = s.shopBlock;
    const bottom = b.y + b.h / 2;
    let x = b.x, y = bottom + 34, ok = false;
    const offs = [[0, 0], [0, 18], [0, 36], [20, 0], [-20, 0], [0, 54]];
    for (const [ox, oy] of offs) {
      x = b.x + ox; y = bottom + 34 + oy;
      if (!s.isWall(x, y, 10) && !s.hitsShopBlock(x, y, 10) && !s.hitsCustomer(x, y, 10)) { ok = true; break; }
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
      // BATCH116 / G5-78：原来只探 py-2，停点间隙 9.6–18px 时永远够不到棚体 → 误报。
      // 改为探「再往前 16px」是否仍被棚体挡住；若那一格是墙，另由 wall 兜底。
      stepUpBlocked: s.hitsShopBlock(px, py - 16, 10),
      wall: s.isWall(px, py, 10),
      // G5-76：640 低帧率下停点会多跨出单帧步长（约 3.7px），判据上限与上方停点统一放宽到 18px；
      // insetep / inside / stepBlocked 仍严格检查，停点间隙原值写入 JSON。
      stoppedBelow: py >= (b.y + b.h / 2) + 9.6 && py <= (b.y + b.h / 2) + 18.0,
    };
  });
  // 「停下来」+「再往前 16px 仍被挡住」即成立；挡住它的可以是棚体，也可以是紧贴摊子的墙。
  const frontOk = placed.ok && !front.inside && front.stoppedBelow === true
    && (front.stepUpBlocked === true || front.wall === true)
    && (placed.y - front.y) >= 10 && Math.abs(front.x - placed.x) <= 1;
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

  // ④ 右侧撞棚：把玩家放在摊位右侧、与摊主同高，按住 左 900ms，应停在棚体右缘外。
  const placedSide = await page.evaluate(() => {
    const s = window.__playScene;
    const b = s.shopBlock;
    const right = b.x + b.w / 2;
    let x = right + 34, y = b.y, ok = false;
    const offs = [[0, 0], [0, 14], [0, -14], [0, 28], [0, -28], [12, 0], [24, 0]];
    for (const [ox, oy] of offs) {
      x = right + 34 + ox; y = b.y + oy;
      if (!s.isWall(x, y, 10) && !s.hitsShopBlock(x, y, 10) && !s.hitsCustomer(x, y, 10)) { ok = true; break; }
    }
    s.player.setPosition(x, y);
    s.player.kb = null;
    s.cameras.main.centerOn(x, y);
    return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, ok };
  });
  await page.waitForTimeout(160);
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(900);
  await page.keyboard.up('ArrowLeft');
  await page.waitForTimeout(140);
  const side = await page.evaluate(() => {
    const s = window.__playScene;
    const b = s.shopBlock;
    const px = s.player.x, py = s.player.y;
    return {
      x: Math.round(px * 10) / 10, y: Math.round(py * 10) / 10,
      right: Math.round((b.x + b.w / 2) * 100) / 100,
      inside: s.hitsShopBlock(px, py, 10),
      stepLeftBlocked: s.hitsShopBlock(px - 16, py, 10),
      wall: s.isWall(px, py, 10),
      stoppedRight: px >= (b.x + b.w / 2) + 9.6 && px <= (b.x + b.w / 2) + 18.0,
    };
  });
  // 摊子右侧贴墙时找不到可放的起点（placedSide.ok=false），这一侧本局不可测：
  // 记为 skipped 而不是失败——六套摊位在别的布局 / 其它分辨率里已覆盖，neverInside 仍然兜底。
  const sideSkipped = placedSide.ok === false;
  const sideOk = sideSkipped ? true : (!side.inside && side.stoppedRight === true
    && (side.stepLeftBlocked === true || side.wall === true)
    && (placedSide.x - side.x) >= 10 && Math.abs(side.y - placedSide.y) <= 1);
  await page.screenshot({ path: `${SHOT_DIR}/${TAG}-${c.ch}-shop-block-side-${VP}.png` });

  // ⑤ 背后撞棚：把玩家放在摊位正上方（摊主背后），按住 下 900ms，应停在棚顶外。
  const placedTop = await page.evaluate(() => {
    const s = window.__playScene;
    const b = s.shopBlock;
    const top = b.y - b.h / 2;
    let x = b.x, y = top - 34, ok = false;
    const offs = [[0, 0], [18, 0], [-18, 0], [36, 0], [-36, 0], [0, -14]];
    for (const [ox, oy] of offs) {
      x = b.x + ox; y = top - 34 + oy;
      if (!s.isWall(x, y, 10) && !s.hitsShopBlock(x, y, 10) && !s.hitsCustomer(x, y, 10)) { ok = true; break; }
    }
    s.player.setPosition(x, y);
    s.player.kb = null;
    s.cameras.main.centerOn(x, y);
    return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, ok };
  });
  await page.waitForTimeout(160);
  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(900);
  await page.keyboard.up('ArrowDown');
  await page.waitForTimeout(140);
  const top = await page.evaluate(() => {
    const s = window.__playScene;
    const b = s.shopBlock;
    const px = s.player.x, py = s.player.y;
    return {
      x: Math.round(px * 10) / 10, y: Math.round(py * 10) / 10,
      top: Math.round((b.y - b.h / 2) * 100) / 100,
      inside: s.hitsShopBlock(px, py, 10),
      stepDownBlocked: s.hitsShopBlock(px, py + 16, 10),
      wall: s.isWall(px, py, 10),
      // 停点间隙含 10px 半径 + 单帧步长（640 低帧率时实测可到 ~14px）；inside / stepDownBlocked 另行兜底。
      stoppedAbove: py <= (b.y - b.h / 2) - 9.6 && py >= (b.y - b.h / 2) - 18.0,
    };
  });
  const topOk = placedTop.ok && !top.inside && top.stoppedAbove === true
    && (top.stepDownBlocked === true || top.wall === true)
    && (top.y - placedTop.y) >= 10 && Math.abs(top.x - placedTop.x) <= 1;
  await page.screenshot({ path: `${SHOT_DIR}/${TAG}-${c.ch}-shop-block-behind-${VP}.png` });

  // ⑥ 顾客实体：从摊外侧 / 上下方横向撞向站定顾客（自动选无墙方向），停在顾客身体盒外
  // （横撞距中心 = 12 + 10 = 22px；纵撞距身体中心 = 13 + 10 = 23px）。
  const custInfo = await page.evaluate(() => {
    const s = window.__playScene;
    const c = s.props.find((x) => x.type === 'shopCustomer');
    if (!c) return { ok: false, none: true };
    const dir = c.exitDir || 1;
    const cy = c.y - 13;
    const clearPath = (x, y) => !s.isWall(x, y, 10) && !s.hitsShopBlock(x, y, 10);
    const freeStart = (x, y) => clearPath(x, y) && !s.hitsCustomer(x, y, 10);
    const cands = [];
    // 从摊外侧横向接近（首选）
    for (const [ox, oy] of [[0, 0], [0, 10], [0, -10], [0, 18], [0, -18], [0, 26], [0, -26], [10, 0], [18, 0]]) {
      cands.push({ key: dir > 0 ? 'ArrowLeft' : 'ArrowRight', mvx: -dir, mvy: 0, axis: 'x',
        x: c.x + dir * (40 + ox), y: cy + oy });
    }
    // 从下 / 上纵向接近
    for (const [ox, oy] of [[0, 0], [10, 0], [-10, 0], [18, 0], [-18, 0], [26, 0], [-26, 0]]) {
      cands.push({ key: 'ArrowUp', mvx: 0, mvy: -1, axis: 'y', x: c.x + ox, y: c.y + 40 + oy });
      cands.push({ key: 'ArrowDown', mvx: 0, mvy: 1, axis: 'y', x: c.x + ox, y: c.y - 26 - 40 + oy });
    }
    let pick = cands[0];
    for (const q of cands) {
      // 起点可站人，且朝顾客走 18px（约到接触点）仍不撞墙 / 棚体。
      if (freeStart(q.x, q.y) && clearPath(q.x + q.mvx * 18, q.y + q.mvy * 18)) { pick = q; break; }
    }
    s.player.setPosition(pick.x, pick.y);
    s.player.kb = null;
    s.cameras.main.centerOn(pick.x, pick.y);
    return {
      ok: true, entryLeg: c.entryLeg || 'none', dir, key: pick.key, axis: pick.axis,
      towardX: pick.mvx, towardY: pick.mvy,
      x: Math.round(pick.x * 10) / 10, y: Math.round(pick.y * 10) / 10,
      cx: c.x, cy,
      box: { left: c.x - 12, right: c.x + 12, top: c.y - 26, bottom: c.y },
    };
  });
  await page.waitForTimeout(160);
  if (custInfo.ok) {
    await page.keyboard.down(custInfo.key);
    await page.waitForTimeout(900);
    await page.keyboard.up(custInfo.key);
    await page.waitForTimeout(140);
  }
  const cust = await page.evaluate((info) => {
    const s = window.__playScene;
    const c = s.props.find((x) => x.type === 'shopCustomer');
    const px = s.player.x, py = s.player.y;
    return {
      x: Math.round(px * 10) / 10, y: Math.round(py * 10) / 10,
      dist: c ? Math.round(Math.abs(info.axis === 'x' ? px - c.x : py - (c.y - 13)) * 10) / 10 : null,
      moved: Math.round(Math.hypot(px - info.x, py - info.y) * 10) / 10,
      inside: c ? s.hitsCustomer(px, py, 10) : false,
      stepBlocked: c ? s.hitsCustomer(px + info.towardX * 4, py + info.towardY * 4, 10) : false,
      wall: s.isWall(px, py, 10),
      shopInside: s.hitsShopBlock(px, py, 10),
    };
  }, custInfo);
  const custTarget = custInfo.axis === 'x' ? 22 : 23;
  const custOk = !!custInfo.ok && custInfo.entryLeg === 'done' && !cust.inside && !cust.wall && !cust.shopInside
    && cust.stepBlocked === true
    && cust.dist >= custTarget - 0.5 && cust.dist <= custTarget + 4.5
    && cust.moved >= 8 && cust.moved <= 26;
  await page.screenshot({ path: `${SHOT_DIR}/${TAG}-${c.ch}-shop-block-customer-${VP}.png` });

  // ⑦ 斜走绕摊：按住 上+右 2.6s，玩家沿柜台底边滑开后从棚体外侧绕行；全程不进入棚体 / 顾客碰撞盒。
  const placed2 = await page.evaluate(() => {
    const s = window.__playScene;
    const b = s.shopBlock;
    const bottom = b.y + b.h / 2;
    let x = b.x, y = bottom + 34;
    const offs = [[0, 0], [0, 18], [0, 36], [20, 0], [-20, 0], [0, 54]];
    for (const [ox, oy] of offs) {
      x = b.x + ox; y = bottom + 34 + oy;
      if (!s.isWall(x, y, 10) && !s.hitsShopBlock(x, y, 10) && !s.hitsCustomer(x, y, 10)) break;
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
  for (let i = 0; i < 52; i += 1) {
    await page.waitForTimeout(50);
    const p = await page.evaluate(() => {
      const s = window.__playScene;
      return {
        x: Math.round(s.player.x * 10) / 10, y: Math.round(s.player.y * 10) / 10,
        inside: s.hitsShopBlock(s.player.x, s.player.y, 10),
        cust: s.hitsCustomer(s.player.x, s.player.y, 10),
        wall: s.isWall(s.player.x, s.player.y, 10),
      };
    });
    samples.push(p);
  }
  await page.keyboard.up('ArrowUp');
  await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(140);
  const orbitEnd = await page.evaluate(() => {
    const s = window.__playScene;
    const b = s.shopBlock;
    return {
      x: Math.round(s.player.x * 10) / 10, y: Math.round(s.player.y * 10) / 10,
      right: Math.round((b.x + b.w / 2) * 10) / 10,
      top: Math.round((b.y - b.h / 2) * 10) / 10,
      inside: s.hitsShopBlock(s.player.x, s.player.y, 10),
      cust: s.hitsCustomer(s.player.x, s.player.y, 10),
      wall: s.isWall(s.player.x, s.player.y, 10),
    };
  });
  const neverInside = samples.every((p) => !p.inside && !p.cust);
  // 贴底滑开时 y 停在 block.bottom + 10..+单帧步长（低帧率约 4–6px），仍在底边外侧。
  const slid = samples.some((p) => p.x > placed2.x + 6 && p.y >= geo.block.bottom + 9.5 && p.y <= geo.block.bottom + 20);
  const orbitOk = !orbitEnd.inside && !orbitEnd.cust && orbitEnd.wall === false
    && (orbitEnd.x > placed2.x + 30 || orbitEnd.y < placed2.y - 30);

  const checks = {
    geoOk, frontOk, interactOk, sideOk, topOk, custOk, orbitOk, neverInside, slid,
    noErrs: errs.length === 0,
  };
  const pass = Object.values(checks).every(Boolean);
  if (sideSkipped) console.log(`  ${c.ch}: side 跳过（摊位右侧贴墙，无放置点）`);
  if (!pass) bad.push(c.ch);
  console.log(`${c.ch}: ${pass ? 'PASS' : 'FAIL'} ${JSON.stringify({ checks, geo, placed, front, talk, placedSide, side, placedTop, top, custInfo, cust, placed2, orbitEnd, slid, samples: samples.length, errs })}`);
  report.cases.push({ ch: c.ch, pass, checks, geo, placed, front, talk, placedSide, side, placedTop, top, custInfo, cust, placed2, orbitEnd, slid, samples: samples.length, errs });
  await ctx.close();
}

report.allPass = bad.length === 0;
report.bad = bad;
writeFileSync(OUT_JSON, JSON.stringify(report, null, 2) + '\n');
console.log(bad.length ? `FAIL ${bad.join(',')}` : 'ALL PASS 6/6 摊棚全高碰撞 + 顾客实体');
await browser.close();
process.exit(bad.length ? 1 : 0);