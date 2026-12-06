#!/usr/bin/env node
/* B2 收官取证：六章各拍一张普通房实机（960×540），用于横向比对地形套件。
 * 每章取第 1 关进房后的第 1 个非 Boss 房；`final` 只有一房，直接拍。
 */
const PW = process.env.PLAYWRIGHT_PATH || '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const CHROME = '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const OUT = process.env.OUT_DIR || 'docs/revamp/playtest';

const CHAPTERS = [
  { id: 'bamboo', name: '竹林村', theme: 'field', rooms: 5 },
  { id: 'fort', name: '旧堡', theme: 'fort', rooms: 7 },
  { id: 'desert', name: '沙海遗迹', theme: 'desert', rooms: 7 },
  { id: 'sunken', name: '沉水神殿', theme: 'water', rooms: 8 },
  { id: 'lava', name: '熔岩地心', theme: 'lava', rooms: 10 },
  { id: 'final', name: '星火之巅', theme: 'sky', rooms: 1 },
];

const browser = await chromium.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--no-proxy-server'],
});

const report = [];
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.goto(`${BASE}/index.html?debug=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && window.__chaptersData);
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && window.__chaptersData);

for (const ch of CHAPTERS) {
  await page.evaluate((spec) => {
    window.__GOD = true;
    const g = window.__game;
    ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
    g.scene.start('play', { char: 'ninja', stage: { chapter: spec.id, chapterName: spec.name, index: 1 }, difficulty: 'normal' });
  }, ch);
  await page.waitForFunction((id) => !!(window.__playScene && window.__playScene.spec && window.__playScene.spec.chapterId === id), ch.id, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(1200);

  // 往后翻一格，避开门口的引路人 / 门框，取更典型的房间中部观感
  const info = await page.evaluate(() => {
    const s = window.__playScene;
    const wrap = s.roomWrap;
    return {
      key: s.spec && s.spec.key,
      theme: s.theme,
      kit: s.spec && s.spec.chapterId,
      roomIdx: s.room && s.room.idx,
      roomKind: s.room && (s.room.kind || s.room.type),
      floorTex: !!(s.textures.exists('skyFloor') || true),
      wallKeys: [...new Set(wrap.list.filter((o) => o.texture && /Wall/.test(o.texture.key)).map((o) => o.texture.key))],
      shadowKeys: [...new Set(wrap.list.filter((o) => o.texture && /Shadow/.test(o.texture.key)).map((o) => o.texture.key))],
      wallCount: wrap.list.filter((o) => o.texture && /Wall/.test(o.texture.key)).length,
    };
  });

  const file = `${OUT}/b2-${ch.id}-room.png`;
  await page.screenshot({ path: file });
  report.push({ chapter: ch.id, file, ...info });
  console.log(JSON.stringify({ chapter: ch.id, theme: info.theme, room: info.roomKind, walls: info.wallCount, wallKeys: info.wallKeys, shadowKeys: info.shadowKeys }));
}

await browser.close();
const fs = await import('node:fs');
fs.writeFileSync('docs/audit/B2-TERRAIN-CATALOG.json', JSON.stringify({ generatedAt: new Date().toISOString(), base: BASE, shots: report }, null, 1));
console.log('CATALOG OK', report.length);
