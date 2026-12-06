/* 验证：进房那一刻如果对话/面板占着，三选一不会丢，会在挡板关掉后补发 */
const PW = '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const CHROME = '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu', '--no-proxy-server'] });
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
const page = await ctx.newPage();
await page.goto(`${BASE}/index.html?debug=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && window.__chaptersData);
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && window.__chaptersData);
await page.evaluate(() => {
  window.__GOD = true;
  const g = window.__game;
  ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
  g.scene.start('play', { char: 'ninja', stage: { chapter: 'bamboo', chapterName: '竹林村', index: 1 }, difficulty: 'normal' });
});
await page.waitForFunction(() => !!(window.__playScene && window.__playScene.spec), null, { timeout: 20000 });
await page.waitForTimeout(900);

// 进第 2 房前，人为把 panelOpen 占住 1.2s，模拟「对话/面板还没关」
const before = await page.evaluate(() => {
  const s = window.__playScene;
  s.panelOpen = true;
  setTimeout(() => { s.panelOpen = false; }, 1200);
  window.__dbg.next();
  return { roomsEntered: s.roomsEntered };
});
await page.waitForTimeout(2600);
const after = await page.evaluate(() => {
  const s = window.__playScene;
  return { talentOpen: !!s.talentOpen, panelOpen: !!s.panelOpen, talents: s.talents.length, cards: s.panel && s.panel.rows ? s.panel.rows.length : 0, roomsEntered: s.roomsEntered, deferred: !!s.talentDeferred };
});
console.log(JSON.stringify({ before, after }));
console.log(after.talentOpen ? 'DEFER PASS' : 'DEFER FAIL');
await browser.close();
process.exit(after.talentOpen ? 0 : 1);
