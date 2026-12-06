/* G5-49：三章宝箱房验收 —— 房间表命中 / 章节专属贴图 / 守卫必掉钥匙 / 无钥匙打不开 / 有钥匙开箱 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const PW = '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const CHROME = '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const OUT = process.env.SHOT_DIR ? resolve(process.env.SHOT_DIR) : resolve('docs/revamp/playtest');
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu', '--no-proxy-server'] });
const report = { at: new Date().toISOString(), chapters: [] };
const EXPECT = { bamboo: { tex: 'bambooChest', idx: 1, rooms: 6 }, desert: { tex: 'desertChest', idx: 2, rooms: 8 }, fort: { tex: 'fortChest', idx: 3, rooms: 7 } };

for (const [ch, exp] of Object.entries(EXPECT)) {
  const VP = Number(process.env.VP || 960);
  const ctx = await browser.newContext({ viewport: { width: VP, height: Math.round(VP * 0.5625) } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(`${BASE}/index.html?debug=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && window.__chaptersData);
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && window.__chaptersData);
  const tpl = await page.evaluate((id) => (window.__chaptersData.chapters || window.__chaptersData).find((c) => c.id === id).roomTemplate, ch);
  await page.evaluate(({ ch }) => {
    window.__GOD = true;
    const g = window.__game;
    ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
    g.scene.start('play', { char: 'ninja', stage: { chapter: ch, chapterName: ch, index: 1 }, difficulty: 'normal' });
  }, { ch });
  await page.waitForFunction(() => !!(window.__playScene && window.__playScene.spec), null, { timeout: 20000 });
  await page.waitForTimeout(900);

  // 跳到宝箱房（jumpType 直接进，避免中途天赋/对话打断）
  const plan = await page.evaluate(() => window.__dbg.plan());
  const seen = plan;
  await page.evaluate(() => { window.__dbg.jumpType('treasure'); });
  await page.waitForTimeout(900);
  // 关掉可能弹出的天赋/对话，把玩家挪到箱子边再截实机图
  await page.evaluate(() => {
    const s = window.__playScene;
    for (let i = 0; i < 6; i++) {
      if (s.dlg) s.dlgAdvance();
      else if (s.panel) s.choose(0);
      else break;
    }
  });
  await page.waitForTimeout(600);
  const chestIdx = await page.evaluate(() => (window.__playScene.props || []).findIndex((p) => p.kind === 'chest'));
  await page.evaluate((i) => { if (i >= 0) { window.__dbg.toProp(i); } }, chestIdx);
  await page.waitForTimeout(900);
  const roomInfo = await page.evaluate(() => {
    const s = window.__playScene;
    const chest = (s.props || []).find((p) => p.kind === 'chest');
    return {
      type: s.room.type, idx: s.room.idx, totalRooms: s.dungeon.rooms.size,
      chest: chest ? { tex: chest.spr.texture.key, scale: +chest.spr.scaleX.toFixed(2), frame: chest.spr.frame.name, x: Math.round(chest.spr.x), y: Math.round(chest.spr.y) } : null,
      guards: (s.enemies || []).filter((e) => e.hp > 0).length,
      keyCarriers: (s.enemies || []).filter((e) => e.forceKey).length,
      keys: s.keyCount,
    };
  });
  await page.screenshot({ path: `${OUT}/g549-${ch}-treasure-${VP}.png` });

  // 清守卫 → 应掉一把钥匙
  await page.evaluate(() => { window.__playScene.keyCount = 0; window.__dbg.clear(); });
  await page.waitForTimeout(900);
  const afterClear = await page.evaluate(() => ({
    keys: window.__playScene.keyCount,
    keyDrops: (window.__playScene.drops || []).filter((d) => d.kind === 'key').length,
    enemiesLeft: (window.__playScene.enemies || []).filter((e) => e.hp > 0).length,
  }));

  // 无钥匙打不开 / 有钥匙能开
  const lockTest = await page.evaluate(() => {
    const s = window.__playScene; const p = (s.props || []).find((x) => x.kind === 'chest');
    s.keyCount = 0; s.openChest(p);
    const locked = { used: p.used, frame: p.spr.frame.name };
    s.keyCount = 1; s.openChest(p);
    return { locked, opened: { used: p.used, frame: p.spr.frame.name, keysLeft: s.keyCount } };
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/g549-${ch}-treasure-open-${VP}.png` });

  const pass = roomInfo.type === 'treasure' && roomInfo.chest && roomInfo.chest.tex === exp.tex
    && roomInfo.guards === 2 && roomInfo.keyCarriers === 1
    && (afterClear.keyDrops + afterClear.keys) >= 1 && lockTest.locked.used === false
    && lockTest.opened.used === true && lockTest.opened.frame === 1;
  report.chapters.push({ ch, tpl, expect: exp, path: seen, room: roomInfo, afterClear, lockTest, pass, errs });
  console.log(`${ch}: ${pass ? 'PASS' : 'FAIL'}`, JSON.stringify({ tpl, room: roomInfo, afterClear, lockTest, path: seen }));
  await ctx.close();
}
writeFileSync(resolve(process.env.OUT_JSON || 'docs/audit/G549-CHAPTER-CHEST.json'), JSON.stringify(report, null, 2) + '\n');
await browser.close();
const bad = report.chapters.filter((c) => !c.pass);
console.log(bad.length ? `FAIL ${bad.length}/3` : 'ALL PASS 3/3');
process.exit(bad.length ? 1 : 0);
