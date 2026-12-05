#!/usr/bin/env node
/* G5-38 Pages 复核：线上入口逐章进第 1 关石龛房，记录贴图 / 屏幕盒并截图。 */
import { writeFileSync } from 'node:fs';
const PW = process.env.PLAYWRIGHT_PATH || '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const CHROME = '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome';
const BASE = (process.env.BASE_URL || 'https://elijah-lin-dancer.github.io/game-dev').replace(/\/$/, '');
const CHAPTERS = [['bamboo', '竹林村'], ['lava', '熔岩地心']];

// Pages 走系统代理：不要传 --no-proxy-server，否则 woff2 / png 下载会挂死。
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERR ' + e.message));
await page.goto(`${BASE}/index.html?debug=1`, { waitUntil: 'domcontentloaded', timeout: 45000 });
await page.waitForFunction(() => !!(window.__game && window.__chaptersData), null, { timeout: 30000 });
const entry = await page.evaluate(() => window.__game && window.__game.scene.keys ? Object.keys(window.__game.scene.keys) : []);
const report = { batch: 'G5-38', base: BASE, generatedAt: new Date().toISOString(), entry, chapters: [], errors };
for (const [id, name] of CHAPTERS) {
  await page.evaluate((a) => {
    window.__GOD = true;
    const g = window.__game;
    ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
    g.scene.start('play', { char: 'ninja', stage: { chapter: a.id, chapterName: a.name, index: 1 }, difficulty: 'normal' });
  }, { id, name });
  await page.waitForFunction((a) => !!(window.__playScene && window.__playScene.spec && window.__playScene.spec.key === a.id + ':1'), { id }, { timeout: 20000 });
  await page.waitForTimeout(500);
  const plan = await page.evaluate('window.__dbg.plan()');
  const idx = plan.findIndex((r) => String(r).endsWith(':shrine'));
  if (idx < 0) { report.chapters.push({ chapter: id, plan, shrine: 'NO ROOM' }); continue; }
  for (let i = 0; i < idx; i += 1) {
    await page.evaluate('window.__dbg.next()');
    await page.waitForTimeout(320);
  }
  await page.waitForTimeout(700);
  await page.keyboard.press('Digit1');
  await page.waitForTimeout(500);
  const info = await page.evaluate(() => {
    const s = window.__playScene; const cam = s.cameras.main;
    const p = s.props.find((q) => q.kind === 'event' && q.type === 'shrine');
    if (!p) return null;
    const b = p.spr.getBounds();
    return { tex: p.spr.texture.key, screen: { x: Math.round(b.x - cam.scrollX), y: Math.round(b.y - cam.scrollY), w: Math.round(b.width), h: Math.round(b.height) } };
  });
  await page.screenshot({ path: `docs/revamp/playtest/g538-pages-shrine-${id}.png` });
  report.chapters.push({ chapter: id, plan, idx, ...(info || { tex: 'MISSING' }) });
  console.log(id, idx, JSON.stringify(info));
}
report.passed = report.chapters.every((c) => c.tex && c.tex !== 'MISSING' && c.tex !== 'statue' && !c.tex.startsWith?.('NO')) && !errors.length;
writeFileSync('docs/audit/PLAYTEST-SHRINES-G5-38-PAGES.json', JSON.stringify(report, null, 2) + '\n');
console.log('PASSED=' + report.passed);
await browser.close();
process.exit(report.passed ? 0 : 1);
