#!/usr/bin/env node
/* G5-43 Pages 复核：线上入口确认沉水章已换地形套件（sunkenFloor / sunkenWall / sunkenShadow）。 */
import { writeFileSync } from 'node:fs';
const PW = process.env.PLAYWRIGHT_PATH || '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const CHROME = '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome';
const BASE = (process.env.BASE_URL || 'https://elijah-lin-dancer.github.io/game-dev').replace(/\/$/, '');

// Pages 走系统代理：不要传 --no-proxy-server，否则 woff2 / png 下载会挂死。
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERR ' + e.message));
await page.goto(`${BASE}/index.html?debug=1`, { waitUntil: 'domcontentloaded', timeout: 45000 });
await page.waitForFunction(() => !!(window.__game && window.__chaptersData), null, { timeout: 30000 });
await page.waitForTimeout(600);
const entry = await page.evaluate(() => {
  const scripts = [...document.querySelectorAll('script[src]')].map((s) => s.getAttribute('src'));
  return scripts.filter((s) => /game\.|assets\./.test(s));
});
const report = { batch: 'G5-43', base: BASE, generatedAt: new Date().toISOString(), entry, checks: [], errors };

const probe = async (stage, label, shot) => {
  await page.evaluate((i) => {
    window.__GOD = true;
    const g = window.__game;
    ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
    g.scene.start('play', { char: 'ninja', stage: { chapter: 'sunken', chapterName: '沉水神殿', index: i }, difficulty: 'normal' });
  }, stage);
  await page.waitForFunction((i) => !!(window.__playScene && window.__playScene.spec && window.__playScene.spec.key === 'sunken:' + i), stage, { timeout: 20000 });
  await page.waitForTimeout(900);
  const info = await page.evaluate(() => {
    const s = window.__playScene;
    const wrap = s.roomWrap;
    const floor = wrap.list.find((o) => o.type === 'TileSprite');
    const wallKeys = [...new Set(wrap.list.filter((o) => o.texture && /Wall/.test(o.texture.key)).map((o) => o.texture.key))];
    const shadowKeys = [...new Set(wrap.list.filter((o) => o.texture && /Shadow/.test(o.texture.key)).map((o) => o.texture.key))];
    return {
      theme: s.theme, floorSize: floor && [floor.width, floor.height],
      hasSunkenFloorTex: s.textures.exists('sunkenFloor'),
      wallKeys, shadowKeys,
      wallCount: wrap.list.filter((o) => o.texture && /Wall/.test(o.texture.key)).length,
      room: { idx: s.room && s.room.idx, kind: s.room && (s.room.kind || s.room.type) },
    };
  });
  if (shot) await page.screenshot({ path: shot });
  const ok = info.theme === 'water' && info.hasSunkenFloorTex && info.wallKeys.includes('sunkenWall') && info.shadowKeys.includes('sunkenShadow');
  report.checks.push({ label, stage, ok, ...info });
  console.log(label, ok ? 'PASS' : 'FAIL', JSON.stringify(info));
};

await probe(1, 'sunken:1 room0', 'docs/revamp/playtest/g543-pages-room.png');
await probe(8, 'sunken:8 room0', null);
report.passed = report.checks.every((c) => c.ok) && errors.length === 0;
writeFileSync('docs/audit/PLAYTEST-SUNKEN-TERRAIN-G5-43-PAGES.json', JSON.stringify(report, null, 1));
console.log(report.passed ? 'PAGES PASS' : 'PAGES FAIL');
await browser.close();
