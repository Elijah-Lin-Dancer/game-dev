/* G5-77 证据图：在六套商店里把 __dbg.solid() 的挡路格画成红色半透明方块，直观看出机器人眼里摊棚与顾客占哪几格。 */
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
const PW = process.env.PLAYWRIGHT_PATH || '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const ROOT = resolve(new URL('..', import.meta.url).pathname);
const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8123';
const OUT = resolve(ROOT, process.env.SHOT_DIR || 'docs/revamp/g5-3d/g577-solid');
const ALL = [['bamboo', 1], ['desert', 1], ['fort', 1], ['lava', 1], ['sunken', 1], ['generic', 0]];
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const CASES = ONLY ? ALL.filter((c) => ONLY.includes(c[0])) : ALL;
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  executablePath: '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome',
  args: ['--no-sandbox', '--disable-gpu', '--no-proxy-server'],
});
for (const [ch, isGen] of CASES) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
  const page = await ctx.newPage();
  await page.goto(BASE_URL + '/index.html?debug=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && window.__chaptersData);
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && window.__chaptersData);
  await page.evaluate((cc) => {
    window.__GOD = true;
    const g = window.__game;
    ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
    g.scene.start('play', { char: 'ninja', stage: cc.isGen ? { special: 'darkhall' } : { chapter: cc.ch, index: 1 }, difficulty: 'normal' });
  }, { ch, isGen: !!isGen });
  await page.waitForFunction(() => !!(window.__playScene && (window.__playScene.spec || window.__playScene.room)), null, { timeout: 30000 });
  await page.waitForTimeout(900);
  if (isGen) {
    await page.evaluate(() => {
      const s = window.__playScene;
      const rooms = [...s.dungeon.rooms.values()].sort((a, b) => a.idx - b.idx);
      const last = rooms[rooms.length - 1];
      const t = rooms.find((r) => r.idx > 0 && r.idx < last.idx && !r.isBoss && !r.built) || rooms.find((r) => r.idx > 0 && r.idx < last.idx);
      if (t) t.type = 'shop';
    });
  }
  await page.evaluate(() => window.__dbg.jumpType('shop'));
  await page.waitForFunction(() => window.__playScene.talentOpen, null, { timeout: 1200 }).catch(() => {});
  await page.evaluate(() => { if (window.__playScene.talentOpen) window.__dbg.pick(0); });
  await page.waitForFunction(() => {
    const s = window.__playScene;
    return s.shopBlock && (s.props.find((x) => x.type === 'shopCustomer') || {}).entryLeg === 'done';
  }, null, { timeout: 9000 }).catch(() => {});
  await page.waitForTimeout(350);
  await page.evaluate(() => {
    const s = window.__playScene;
    const g = s.add.graphics().setDepth(120000);
    g.fillStyle(0xff3b30, 0.32); g.lineStyle(1, 0xff6b60, 0.85);
    window.__dbg.solid().forEach((k) => {
      const [tx, ty] = k.split(',').map(Number);
      g.fillRect(tx * 32, ty * 32, 32, 32); g.strokeRect(tx * 32, ty * 32, 32, 32);
    });
  });
  await page.waitForTimeout(120);
  await page.screenshot({ path: resolve(OUT, `solid-${ch}.png`) });
  await ctx.close();
  console.log('shot', ch);
}
await browser.close();
