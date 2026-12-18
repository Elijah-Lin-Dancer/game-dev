/* G5-77：机器人寻路数据探针 —— 检查 __dbg.solid() 给出的挡路格是否覆盖摊棚 / 站定顾客，
 * 并在「墙 + 挡路格」上做 BFS，确认摊位正面与出口门仍可达（即机器人能绕过摊子走到门口）。
 * 不跑键盘；只校验寻路数据，与 playtest_ch1.mjs 里的 BFS 用同一套格子口径（32px，24×26）。
 * 用法：TAG=g577s VP=960 node tools/probe_bot_solid.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const PW = process.env.PLAYWRIGHT_PATH || '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const ROOT = resolve(new URL('..', import.meta.url).pathname);
const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8123';
const PAGE_PATH = process.env.PAGE_PATH || '/index.html';
const TAG = process.env.TAG || 'g577s';
const OUT_JSON = resolve(ROOT, process.env.OUT_JSON || 'docs/audit/G577-BOT-SOLID.json');
const TILE = 32, COLS = 24, ROWS = 26;
const CASES = [
  { ch: 'bamboo', idx: 1, shop: 'bambooShop' },
  { ch: 'desert', idx: 1, shop: 'desertShop' },
  { ch: 'fort', idx: 1, shop: 'fortShop' },
  { ch: 'lava', idx: 1, shop: 'lavaShop' },
  { ch: 'sunken', idx: 1, shop: 'sunkenShop' },
  { generic: true, shop: 'genericShop' },
];

const tileOf = (x, y) => [Math.max(1, Math.min(COLS - 1, Math.floor(x / TILE))), Math.max(1, Math.min(ROWS - 1, Math.floor(y / TILE)))];
function bfs(walls, sx, sy, gx, gy) {
  const wall = (x, y) => walls.has(x + ',' + y) || x < 1 || x >= COLS - 1 || y < 1 || y >= ROWS - 1;
  if (wall(gx, gy)) return null;
  const q = [[sx, sy]], seen = new Set([sx + ',' + sy]), prev = new Map();
  while (q.length) {
    const [x, y] = q.shift();
    if (x === gx && y === gy) {
      const p = []; let k = x + ',' + y;
      while (k !== sx + ',' + sy) { p.push(k); k = prev.get(k); }
      return p.reverse();
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, nk = nx + ',' + ny;
      if (seen.has(nk) || wall(nx, ny)) continue;
      seen.add(nk); prev.set(nk, x + ',' + y); q.push([nx, ny]);
    }
  }
  return null;
}

const browser = await chromium.launch({
  executablePath: '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome',
  args: ['--no-sandbox', '--disable-gpu', ...(BASE_URL.startsWith('http://127.') ? ['--no-proxy-server'] : [])],
});
const report = { base: BASE_URL, page: PAGE_PATH, cases: [] };
const bad = [];
mkdirSync(resolve(ROOT, 'docs/audit'), { recursive: true });

for (const c of CASES) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(BASE_URL + PAGE_PATH + '?debug=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && window.__chaptersData);
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && window.__chaptersData);
  await page.evaluate((cc) => {
    window.__GOD = true;
    const g = window.__game;
    ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
    g.scene.start('play', { char: 'ninja', stage: cc.generic ? { special: 'darkhall' } : { chapter: cc.ch, index: cc.idx }, difficulty: 'normal' });
  }, c);
  await page.waitForFunction(() => !!(window.__playScene && window.__playScene.spec), null, { timeout: 20000 });
  await page.waitForTimeout(900);
  if (c.generic) {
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
  await page.evaluate(() => { if (window.__playScene.talentOpen) window.__dbg.pick(0); });
  // 等顾客走完入场（entryLeg='done'），此时 solid 才应包含顾客盒。
  await page.waitForFunction(() => {
    const s = window.__playScene;
    const cu = s.props.find((x) => x.type === 'shopCustomer');
    return !!(s.shopBlock && cu && cu.entryLeg === 'done');
  }, null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(200);

  const got = await page.evaluate(() => {
    const s = window.__playScene;
    const cu = s.props.find((x) => x.type === 'shopCustomer');
    const v = s.room.vendorProp;
    const pb = v ? v.spr.getBounds() : null;
    return {
      roomType: s.room.type,
      roomIdx: s.room.idx,
      walls: Array.from(s.walls || []),
      solid: window.__dbg.solid(),
      shopBlock: s.shopBlock ? { x: s.shopBlock.x, y: s.shopBlock.y, w: s.shopBlock.w, h: s.shopBlock.h } : null,
      vendor: v ? { tex: v.spr.texture.key, x: v.spr.x, y: v.spr.y } : null,
      customer: cu ? { x: cu.x, y: cu.y, leg: cu.entryLeg } : null,
      player: { x: s.player.x, y: s.player.y },
      nextDoors: Object.entries(s.room.doors || {}).map(([dir, key]) => {
        const r = s.dungeon.rooms.get(key);
        return { dir, targetIdx: r ? r.idx : -1 };
      }).filter((d) => d.targetIdx > s.room.idx),
      wallsOnly: Array.from(s.walls || []).length,
    };
  });

  const solidSet = new Set(got.solid);
  const merged = new Set([...got.walls, ...got.solid]);
  const b = got.shopBlock;
  const stallTile = b ? tileOf(b.x, b.y) : null;
  const stallCenterBlocked = !!b && solidSet.has(stallTile.join(','));
  const [px, py] = tileOf(got.player.x, got.player.y);
  const door = got.nextDoors[0];
  const doorTarget = door ? (door.dir === 'l' ? [1, 13] : door.dir === 'r' ? [22, 13] : door.dir === 'u' ? [12, 1] : [12, 24]) : null;
  const pathToDoor = doorTarget ? bfs(merged, px, py, doorTarget[0], doorTarget[1]) : null;
  // 摊棚格数：solid 里落在棚体（含 11px 余量）内的格子数
  const stallTiles = [];
  if (b) {
    for (const k of solidSet) {
      const [tx, ty] = k.split(',').map(Number);
      const cx = tx * TILE + TILE / 2, cy = ty * TILE + TILE / 2;
      if (cx > b.x - b.w / 2 - 11 && cx < b.x + b.w / 2 + 11 && cy > b.y - b.h / 2 - 11 && cy < b.y + b.h / 2 + 11) stallTiles.push([tx, ty]);
    }
  }
  // 顾客盒中心在脚底上方 13px、24×26：只要有一颗挡路格落在盒内（含 11px 余量）即算覆盖。
  let customerTiles = 0;
  if (got.customer) {
    const cx = got.customer.x, cy = got.customer.y - 13;
    for (const k of solidSet) {
      const [tx, ty] = k.split(',').map(Number);
      const px2 = tx * TILE + TILE / 2, py2 = ty * TILE + TILE / 2;
      if (px2 > cx - 12 - 11 && px2 < cx + 12 + 11 && py2 > cy - 13 - 11 && py2 < cy + 13 + 11) customerTiles += 1;
    }
  }
  // 柜台可站位（信息项）：以玩家真实半径 10 判定物理可站，且 BFS 从入口可达、距摊主 ≤ 72px。
  let counterStandable = 0, counterPhysOk = 0;
  if (b && got.vendor) {
    for (let ty = 1; ty < ROWS - 1; ty++) for (let tx = 1; tx < COLS - 1; tx++) {
      const cx = tx * TILE + TILE / 2, cy = ty * TILE + TILE / 2;
      const near = Math.hypot(cx - got.vendor.x, cy - got.vendor.y) <= 72;
      if (!near) continue;
      const physFree = !(cx > b.x - b.w / 2 - 10 && cx < b.x + b.w / 2 + 10 && cy > b.y - b.h / 2 - 10 && cy < b.y + b.h / 2 + 10);
      if (!physFree) continue;
      counterPhysOk += 1;
      if (!merged.has(tx + ',' + ty) && bfs(merged, px, py, tx, ty)) counterStandable += 1;
    }
  }
  // 换房后 solid 必须清空（不能把上一间的摊棚格带进下一间）
  const leave = await page.evaluate(() => {
    window.__dbg.next();
    return null;
  });
  await page.waitForTimeout(700);
  const after = await page.evaluate(() => ({
    roomIdx: window.__playScene.room.idx,
    roomType: window.__playScene.room.type,
    solid: window.__dbg.solid(),
    shopBlock: !!window.__playScene.shopBlock,
  }));

  const checks = {
    solidNonEmpty: got.solid.length > 0,
    stallCenterBlocked,
    customerInSolid: customerTiles > 0,
    entryToDoor: !!pathToDoor,
    noLeakNextRoom: after.roomIdx !== got.roomIdx && after.solid.length === 0 && after.shopBlock === false,
    noErrs: errs.length === 0,
  };
  const pass = Object.values(checks).every(Boolean);
  if (!pass) bad.push(c.generic ? 'generic' : c.ch);
  report.cases.push({
    ch: c.generic ? 'generic' : c.ch, pass, checks,
    solidCount: got.solid.length, stallTiles: stallTiles.length, customerTiles,
    counterStandable, counterPhysOk,
    shopBlock: b, stallTile, playerTile: [px, py], door, doorTarget,
    pathToDoorLen: pathToDoor ? pathToDoor.length : null,
    after, errs,
  });
  console.log(`${c.generic ? 'generic' : c.ch}: ${pass ? 'PASS' : 'FAIL'} ${JSON.stringify({ checks, solidCount: got.solid.length, stallTiles: stallTiles.length, customerTiles, counterStandable, counterPhysOk, pathToDoorLen: pathToDoor ? pathToDoor.length : null, after, errs })}`);
  await ctx.close();
}

report.allPass = bad.length === 0;
writeFileSync(OUT_JSON, JSON.stringify(report, null, 2) + '\n');
console.log(bad.length ? `FAIL ${bad.join(',')}` : 'ALL PASS 6/6 机器人寻路挡路格');
await browser.close();
process.exit(bad.length ? 1 : 0);