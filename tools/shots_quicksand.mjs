#!/usr/bin/env node
/* G5-46 取证：沙海流沙坑的固定机位特写。
 * 流沙位置是随机的，先把玩家挪到第一个 stream 中心，相机跟过去，保证每轮都拍同一构图。
 */
const PW = process.env.PLAYWRIGHT_PATH || '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const CHROME = '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const OUT = process.env.OUT_DIR || 'docs/revamp/playtest';
const PREFIX = process.env.SHOT_PREFIX || 'g546';

const browser = await chromium.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--disable-gpu'].concat(BASE.includes('127.0.0.1') ? ['--no-proxy-server'] : []),
});

const report = [];
for (const vp of [{ w: 960, h: 540 }, { w: 640, h: 360 }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 1 });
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
    g.scene.start('play', { char: 'ninja', stage: { chapter: 'desert', chapterName: '沙海遗迹', index: 1 }, difficulty: 'normal' });
  });
  await page.waitForFunction(() => !!(window.__playScene && window.__playScene.spec && window.__playScene.spec.key === 'desert:1'), null, { timeout: 20000 });
  await page.waitForTimeout(900);

  // 找不到流沙就往后翻房，最多 4 间
  let zones = [];
  for (let i = 0; i < 4 && !zones.length; i += 1) {
    zones = await page.evaluate(() => (window.__playScene.zones || [])
      .filter((z) => z.kind === 'quicksand')
      .map((z) => ({ x: Math.round(z.x), y: Math.round(z.y), r: Math.round(z.radius), type: z.spr && z.spr.type })));
    if (!zones.length) { await page.evaluate('window.__dbg.next()'); await page.waitForTimeout(700); }
  }
  if (!zones.length) { console.log(`VP ${vp.w}: NO QUICKSAND`); await ctx.close(); continue; }

  await page.evaluate((z) => {
    const s = window.__playScene;
    s.player.setPosition(z.x, z.y - z.r - 26);
    s.cameras.main.centerOn(z.x, z.y);
  }, zones[0]);
  await page.waitForTimeout(520);

  const file = `${OUT}/${PREFIX}-quicksand-${vp.w}.png`;
  await page.screenshot({ path: file });
  report.push({ vp: `${vp.w}x${vp.h}`, file, zones });
  console.log(`VP ${vp.w} ${JSON.stringify(zones)} -> ${file}`);
  await ctx.close();
}

await browser.close();
const fs = await import('node:fs');
fs.writeFileSync('docs/audit/G546-QUICKSAND.json', JSON.stringify({ generatedAt: new Date().toISOString(), base: BASE, shots: report }, null, 1));
console.log('QUICKSAND OK', report.length);
