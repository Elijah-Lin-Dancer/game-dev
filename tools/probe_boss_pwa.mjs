/* G5-51：PWA 断网后进 Boss 房，石台/符印来自 SW 预缓存 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const PW = '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const CHROME = '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const OUT = resolve('docs/revamp/playtest');
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu', '--no-proxy-server'] });
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
await page.goto(`${BASE}/index.html?debug=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game);
await page.evaluate(() => localStorage.clear());
// 等 SW 安装并预缓存完
await page.evaluate(async () => {
  const reg = await navigator.serviceWorker.ready;
  return !!(reg && reg.active);
});
await page.waitForTimeout(2500);
await ctx.setOffline(true);
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && window.__chaptersData, null, { timeout: 20000 });
await page.evaluate(() => {
  window.__GOD = true;
  const g = window.__game;
  ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
  g.scene.start('play', { char: 'ninja', stage: { chapter: 'bamboo', chapterName: '竹林村', index: 1 }, difficulty: 'normal' });
});
await page.waitForFunction(() => !!(window.__playScene && window.__playScene.spec), null, { timeout: 20000 });
await page.waitForTimeout(900);
await page.evaluate(() => { window.__dbg.jump('boss'); });
await page.waitForTimeout(900);
const info = await page.evaluate(() => {
  const s = window.__playScene;
  return {
    room: s.room && s.room.type,
    daisDrawn: !!(s.bossDais && s.bossDais.texture.key === 'bossDaisBamboo'),
    sealDrawn: !!(s.bossSeal && s.bossSeal.texture.key === 'bossSealBamboo'),
    floorDrawn: !!(s.roomWrap && s.roomWrap.list.some((o) => o.type === 'TileSprite')),
  };
});
await page.screenshot({ path: `${OUT}/g551-pwa-offline-boss-960.png` });
const pass = info.room === 'boss' && info.daisDrawn && info.sealDrawn && info.floorDrawn && errs.length === 0;
console.log(`${pass ? 'PASS' : 'FAIL'} ${JSON.stringify({ info, errs })}`);
writeFileSync('docs/audit/G551-BOSS-PWA.json', JSON.stringify({ at: new Date().toISOString(), pass, info, errs }, null, 2) + '\n');
await browser.close();
process.exit(pass ? 0 : 1);
