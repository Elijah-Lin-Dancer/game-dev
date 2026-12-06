#!/usr/bin/env node
/* G5-47 Pages 复核：线上竹林墙体边界。除了套件键，还要确认「墙顶确实换了色相」——
 * 直接读图集里 bambooWall / bambooFloor 的像素均值，算 ΔL 与 ΔHue，不靠肉眼。
 */
import { writeFileSync } from 'node:fs';
const PW = process.env.PLAYWRIGHT_PATH || '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const CHROME = '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome';
const BASE = (process.env.BASE_URL || 'https://elijah-lin-dancer.github.io/game-dev').replace(/\/$/, '');

// Pages 走系统代理：不要传 --no-proxy-server
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERR ' + e.message));
await page.goto(`${BASE}/index.html?debug=1`, { waitUntil: 'domcontentloaded', timeout: 45000 });
await page.waitForFunction(() => !!(window.__game && window.__chaptersData), null, { timeout: 30000 });
await page.waitForTimeout(600);

const entry = await page.evaluate(() => [...document.querySelectorAll('script[src]')]
  .map((s) => s.getAttribute('src')).filter((s) => /game\.|assets\./.test(s)));

await page.evaluate(() => {
  window.__GOD = true;
  const g = window.__game;
  ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
  g.scene.start('play', { char: 'ninja', stage: { chapter: 'bamboo', chapterName: '竹林村', index: 1 }, difficulty: 'normal' });
});
await page.waitForFunction(() => !!(window.__playScene && window.__playScene.spec && window.__playScene.spec.key === 'bamboo:1'), null, { timeout: 20000 });
await page.waitForTimeout(1100);

const info = await page.evaluate(() => {
  const s = window.__playScene;
  const wrap = s.roomWrap;
  const avg = (key, rect) => {
    const img = s.textures.get(key).getSourceImage();
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(rect[0], rect[1], rect[2], rect[3]).data;
    let r = 0, gg = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n += 1; }
    return [r / n, gg / n, b / n];
  };
  return {
    theme: s.theme,
    wallKeys: [...new Set(wrap.list.filter((o) => o.texture && /Wall/.test(o.texture.key)).map((o) => o.texture.key))],
    shadowKeys: [...new Set(wrap.list.filter((o) => o.texture && /Shadow/.test(o.texture.key)).map((o) => o.texture.key))],
    hasBambooFloorTex: s.textures.exists('bambooFloor'),
    wall: avg('bambooWall', [6, 4, 20, 14]),
    floor: avg('bambooFloor', [0, 0, 256, 256]),
  };
});

const L = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const hue = ([r, g, b]) => {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (!d) return 0;
  let h;
  if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
  return (h * 60 + 360) % 360;
};
const dL = +(L(info.floor) - L(info.wall)).toFixed(1);
const dHue = +Math.abs(hue(info.floor) - hue(info.wall)).toFixed(0);
const checks = [
  { name: '竹林房套件键', ok: info.hasBambooFloorTex && info.wallKeys.includes('bambooWall') && info.shadowKeys.includes('bambooShadow') },
  { name: '墙顶与地面明度差 ≥ 40', ok: dL >= 40, detail: dL },
  { name: '墙顶与地面色相差 ≥ 6°', ok: dHue >= 6, detail: dHue },
];
const report = { batch: 'G5-47', base: BASE, entry, generatedAt: new Date().toISOString(), info: { ...info, dL, dHue }, checks, errors, passed: false };
report.passed = checks.every((c) => c.ok) && errors.length === 0;
for (const c of checks) console.log(c.ok ? 'PASS' : 'FAIL', c.name, JSON.stringify(c.detail ?? ''));
console.log('entry', JSON.stringify(entry), 'wall', info.wall.map((v) => v.toFixed(0)).join(','), 'floor', info.floor.map((v) => v.toFixed(0)).join(','), 'dL', dL, 'dHue', dHue);
writeFileSync('docs/audit/PLAYTEST-BAMBOO-BOUNDARY-G5-47-PAGES.json', JSON.stringify(report, null, 1));
console.log(report.passed ? 'PAGES PASS' : 'PAGES FAIL');
await browser.close();
process.exit(report.passed ? 0 : 1);
