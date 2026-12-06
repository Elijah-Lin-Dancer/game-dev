#!/usr/bin/env node
/* G5-44 Pages 复核：线上入口确认熔岩章已换地形套件（lavaFloor / lavaWall / lavaShadow），
 * 且旧「染橙 + ADD」裂纹贴花已停用（lavaDecalCount 必须为 0）。 */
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
const report = { batch: 'G5-44', base: BASE, generatedAt: new Date().toISOString(), entry, checks: [], errors };

const probe = async (stage, label, shot) => {
  await page.evaluate((i) => {
    window.__GOD = true;
    const g = window.__game;
    ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
    g.scene.start('play', { char: 'ninja', stage: { chapter: 'lava', chapterName: '熔岩地心', index: i }, difficulty: 'normal' });
  }, stage);
  await page.waitForFunction((i) => !!(window.__playScene && window.__playScene.spec && window.__playScene.spec.key === 'lava:' + i), stage, { timeout: 20000 });
  await page.waitForTimeout(900);
  const info = await page.evaluate(() => {
    const s = window.__playScene;
    const wrap = s.roomWrap;
    const floor = wrap.list.find((o) => o.type === 'TileSprite');
    const wallKeys = [...new Set(wrap.list.filter((o) => o.texture && /Wall/.test(o.texture.key)).map((o) => o.texture.key))];
    const shadowKeys = [...new Set(wrap.list.filter((o) => o.texture && /Shadow/.test(o.texture.key)).map((o) => o.texture.key))];
    return {
      theme: s.theme, floorSize: floor && [floor.width, floor.height],
      hasLavaFloorTex: s.textures.exists('lavaFloor'),
      lavaDecalCount: wrap.list.filter((o) => o.texture && o.texture.key === 'floorDetail'
        && o.blendMode === 1 && o.tintTopLeft === 0xff5a20).length,
      wallKeys, shadowKeys,
      wallCount: wrap.list.filter((o) => o.texture && /Wall/.test(o.texture.key)).length,
      room: { idx: s.room && s.room.idx, kind: s.room && (s.room.kind || s.room.type) },
    };
  });
  if (shot) await page.screenshot({ path: shot });
  const ok = info.theme === 'lava' && info.hasLavaFloorTex && info.lavaDecalCount === 0
    && info.wallKeys.includes('lavaWall') && info.shadowKeys.includes('lavaShadow');
  report.checks.push({ label, stage, ok, ...info });
  console.log(label, ok ? 'PASS' : 'FAIL', JSON.stringify(info));
};

await probe(1, 'lava:1 room0', 'docs/revamp/playtest/g544-pages-room.png');
await probe(9, 'lava:9 room0', null);
report.passed = report.checks.every((c) => c.ok) && errors.length === 0;
writeFileSync('docs/audit/PLAYTEST-LAVA-TERRAIN-G5-44-PAGES.json', JSON.stringify(report, null, 1));
console.log(report.passed ? 'PAGES PASS' : 'PAGES FAIL');
await browser.close();
