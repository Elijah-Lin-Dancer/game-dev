/* G5-51：Boss 石台/符印按章懒加载 —— 进章只拉本章两张，Boss 房命中，断网不炸 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const PW = '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const CHROME = '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const OUT = resolve(process.env.SHOT_DIR || 'docs/revamp/playtest');
const OUT_JSON = resolve(process.env.OUT_JSON || 'docs/audit/G551-BOSS-LAZY.json');
const SINGLE = !!process.env.SINGLE;
const PREFIX = process.env.SHOT_PREFIX || 'g551';
mkdirSync(OUT, { recursive: true });

const CHAPTERS = [
  ['bamboo', '竹林村', 'Bamboo'],
  ['fort', '旧堡', 'Fort'],
  ['desert', '沙海遗迹', 'Desert'],
  ['sunken', '沉水神殿', 'Sunken'],
  ['lava', '熔岩地心', 'Lava'],
  ['final', '星火之巅', 'Sky'],
];
// 本地 http.server 要绕代理；Pages 走公网必须去掉
const PROXY_ARG = /127\.0\.0\.1|localhost/.test(BASE) ? ['--no-proxy-server'] : [];
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu', ...PROXY_ARG] });
const report = { at: new Date().toISOString(), base: BASE, chapters: [] };
const bad = [];

async function enter(page, id, name) {
  await page.goto(`${BASE}${process.env.PAGE_PATH || '/index.html'}?debug=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && window.__chaptersData);
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && window.__chaptersData);
  await page.evaluate(({ id, name }) => {
    window.__GOD = true;
    const g = window.__game;
    ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
    g.scene.start('play', { char: 'ninja', stage: { chapter: id, chapterName: name, index: 1 }, difficulty: 'normal' });
  }, { id, name });
  await page.waitForFunction(() => !!(window.__playScene && window.__playScene.spec), null, { timeout: 20000 });
  await page.waitForTimeout(900);
}

for (const [id, name, cap] of CHAPTERS) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
  const page = await ctx.newPage();
  const reqs = [];
  page.on('request', (r) => { if (/\/web\/atlas\/boss-/.test(r.url())) reqs.push(r.url().split('/').pop()); });
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await enter(page, id, name);
  const startReqs = reqs.slice();
  // 进 Boss 房：石台/符印应已就位，且不再补请求
  const info = await page.evaluate(() => {
    const s = window.__playScene;
    const ok = window.__dbg.jump('boss');
    return { jumped: ok, room: s.room && s.room.type };
  });
  await page.waitForTimeout(900);
  const art = await page.evaluate((cap) => {
    const s = window.__playScene;
    const daisKey = `bossDais${cap}`;
    const sealKey = `bossSeal${cap}`;
    return {
      room: s.room && s.room.type,
      daisExists: s.textures.exists(daisKey),
      sealExists: s.textures.exists(sealKey),
      daisDrawn: !!(s.bossDais && s.bossDais.active && s.bossDais.texture.key === daisKey),
      sealDrawn: !!(s.bossSeal && s.bossSeal.active && s.bossSeal.texture.key === sealKey),
      daisScale: s.bossDais && s.bossDais.scaleX,
      sealScale: s.bossSeal && s.bossSeal.scaleX,
    };
  }, cap);
  await page.screenshot({ path: `${OUT}/${PREFIX}-${id}-boss-960.png` });
  const want = [`boss-dais-${id === 'final' ? 'sky' : id}.png`, `boss-seal-${id === 'final' ? 'sky' : id}.png`];
  const onlyOwn = reqs.length === 2 && want.every((f) => reqs.includes(f)) && reqs.every((f) => want.includes(f));
  // 单文件版把石台/符印内联成 data URL，不会有网络请求
  const reqOk = SINGLE ? reqs.length === 0 : onlyOwn;
  // G5-53：石台 0.85×、符印 1.0×，防止以后误改回去把半个屏幕糊住
  const scaleOk = Math.abs((art.daisScale || 0) - 0.85) < 0.01 && Math.abs((art.sealScale || 0) - 1.0) < 0.01;
  const pass = art.room === 'boss' && art.daisExists && art.sealExists && art.daisDrawn && art.sealDrawn && reqOk && scaleOk && errs.length === 0;
  if (!pass) bad.push(id);
  console.log(`${id}: ${pass ? 'PASS' : 'FAIL'} ${JSON.stringify({ start: startReqs, art, reqs, errs })}`);
  report.chapters.push({ id, pass, startReqs, art, reqs, errs });
  await ctx.close();
}

// 无章节身份的隐藏/挑战关：应回落到试炼石台 + 试炼印
{
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
  const page = await ctx.newPage();
  const reqs = [];
  page.on('request', (r) => { if (/\/web\/atlas\/boss-/.test(r.url())) reqs.push(r.url().split('/').pop()); });
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(`${BASE}${process.env.PAGE_PATH || '/index.html'}?debug=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && window.__chaptersData);
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && window.__chaptersData);
  await page.evaluate(() => {
    window.__GOD = true;
    const g = window.__game;
    ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
    g.scene.start('play', { char: 'ninja', stage: { special: 'kunai' }, difficulty: 'normal' });
  });
  await page.waitForFunction(() => !!(window.__playScene && window.__playScene.spec), null, { timeout: 20000 });
  await page.waitForTimeout(900);
  await page.evaluate(() => { window.__dbg.jump('boss'); });
  await page.waitForTimeout(900);
  const art = await page.evaluate(() => {
    const s = window.__playScene;
    return {
      room: s.room && s.room.type,
      daisDrawn: !!(s.bossDais && s.bossDais.texture.key === 'bossDaisTrial'),
      sealDrawn: !!(s.bossSeal && s.bossSeal.texture.key === 'bossSealTrial'),
      sealAlpha: s.bossSeal && s.bossSeal.alpha,
    };
  });
  await page.screenshot({ path: `${OUT}/${PREFIX}-trial-boss-960.png` });
  const reqOk = SINGLE ? reqs.length === 0
    : (reqs.includes('boss-dais-trial.png') && reqs.includes('boss-seal-trial.png'));
  const pass = art.room === 'boss' && art.daisDrawn && art.sealDrawn && reqOk && errs.length === 0;
  if (!pass) bad.push('trial');
  console.log(`trial: ${pass ? 'PASS' : 'FAIL'} ${JSON.stringify({ art, reqs, errs })}`);
  report.trial = { pass, art, reqs, errs };
  await ctx.close();
}

if (!process.env.SKIP_FALLBACK) {
  // 断网兜底：两张图都掐掉，Boss 房应照常可进，只是没有石台/符印
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await page.route('**/web/atlas/boss-*.png', (r) => r.abort());
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await enter(page, 'bamboo', '竹林村');
  await page.evaluate(() => { window.__dbg.jump('boss'); });
  await page.waitForTimeout(900);
  const fb = await page.evaluate(() => {
    const s = window.__playScene;
    return {
      room: s.room && s.room.type,
      daisExists: s.textures.exists('bossDaisBamboo'),
      daisDrawn: !!s.bossDais,
      sealDrawn: !!s.bossSeal,
      walls: !!s.roomWrap,
    };
  });
  await page.screenshot({ path: `${OUT}/${PREFIX}-bamboo-boss-fallback-960.png` });
  const pass = fb.room === 'boss' && !fb.daisExists && !fb.daisDrawn && !fb.sealDrawn && fb.walls && errs.length === 0;
  if (!pass) bad.push('fallback');
  console.log(`fallback: ${pass ? 'PASS' : 'FAIL'} ${JSON.stringify({ fb, errs })}`);
  report.fallback = { pass, fb, errs };
  await ctx.close();
}

await browser.close();
report.allPass = bad.length === 0;
writeFileSync(OUT_JSON, JSON.stringify(report, null, 2) + '\n');
console.log(bad.length ? `FAIL ${bad.join(',')}` : 'ALL PASS 6/6 + trial + fallback');
process.exit(bad.length ? 1 : 0);
