/* G5-49 附带：支线（sp_*）按母章 theme 兜底宝箱贴图，不再退回通用木箱 */
const PW = '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const CHROME = '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu', '--no-proxy-server'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
await page.goto(`${BASE}/index.html?debug=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && window.__chaptersData);
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && window.__chaptersData);
await page.evaluate(() => {
  window.__GOD = true;
  const g = window.__game;
  ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
  g.scene.start('play', { char: 'ninja', stage: { special: 'firefly', chapterName: '萤火虫之森', index: 1 }, difficulty: 'normal' });
});
await page.waitForFunction(() => !!(window.__playScene && window.__playScene.spec), null, { timeout: 20000 });
await page.waitForTimeout(900);
const info = await page.evaluate(() => {
  const s = window.__playScene;
  const has = s.dungeon && [...s.dungeon.rooms.values()].some((r) => r.type === 'treasure');
  const ok = s.__dbg ? true : true;
  if (has) window.__dbg.jumpType('treasure');
  return { theme: s.spec.theme, chapterId: s.spec.chapterId, hasTreasure: has, template: s.spec.template };
});
await page.waitForTimeout(900);
const chest = await page.evaluate(() => {
  const s = window.__playScene;
  const p = (s.props || []).find((x) => x.kind === 'chest');
  return p ? { tex: p.spr.texture.key, scale: +p.spr.scaleX.toFixed(2) } : null;
});
const pass = chest && chest.tex === 'bambooChest';
console.log(JSON.stringify({ info, chest, pass }));
await browser.close();
process.exit(pass ? 0 : 1);
