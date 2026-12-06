/* G5-50：六章地板按章懒加载 —— 每章只拉自己那张，贴图命中、重开不丢关卡 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const PW = '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const CHROME = '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const OUT = resolve(process.env.SHOT_DIR || 'docs/revamp/playtest');
const OUT_JSON = resolve(process.env.OUT_JSON || 'docs/audit/G550-FLOOR-LAZY.json');
mkdirSync(OUT, { recursive: true });

const CHAPTERS = [
  ['bamboo', '竹林村', 'floor-bamboo'],
  ['fort', '旧堡', 'floor-fort'],
  ['desert', '沙海遗迹', 'floor-desert'],
  ['sunken', '沉水神殿', 'floor-sunken'],
  ['lava', '熔岩地心', 'floor-lava'],
  ['final', '星火之巅', 'floor-final'],
];
// 本地 http.server 需要 --no-proxy-server 绕开环境代理；Pages 走公网必须去掉，否则连不上
const PROXY_ARG = /127\.0\.0\.1|localhost/.test(BASE) ? ['--no-proxy-server'] : [];
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu', ...PROXY_ARG] });
const report = { at: new Date().toISOString(), base: BASE, chapters: [] };
for (const [id, name, tex] of CHAPTERS) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
  const page = await ctx.newPage();
  const reqs = [];
  page.on('request', (r) => { if (r.url().includes('/web/atlas/floor-')) reqs.push(r.url().split('/').pop()); });
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.goto(`${BASE}/index.html?debug=1`, { waitUntil: 'domcontentloaded' });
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
  await page.waitForTimeout(1100);
  const info = await page.evaluate(() => {
    const s = window.__playScene;
    const wrap = s.roomWrap;
    const floor = wrap.list.find((o) => o.type === 'TileSprite');
    return {
      spec: s.spec && s.spec.key,
      floorTex: floor && floor.texture.key,
      floorFrame: floor && floor.frame && floor.frame.name,
      floorExists: s.textures.exists(floor && floor.texture && floor.texture.key) || false,
      wallKeys: [...new Set(wrap.list.filter((o) => o.texture && /Wall/.test(o.texture.key)).map((o) => o.texture.key))],
    };
  }, tex);
  await page.screenshot({ path: `${OUT}/g550-${id}-floor-960.png` });

  // 死亡重开：scene.restart 不带 stage 时也要留在本关
  const again = await page.evaluate(async (tex) => {
    const s = window.__playScene;
    s.restart();
    await new Promise((r) => setTimeout(r, 1200));
    const n = window.__playScene;
    return { spec: n.spec && n.spec.key, floorExists: n.textures.exists(tex) };
  }, tex);
  const loaded = await page.evaluate((t) => window.__playScene.textures.exists(t), tex);
  const pass = info.spec === `${id}:1` && info.floorFrame === '__BASE' && loaded
    && again.spec === `${id}:1` && again.floorExists === true && reqs.includes(`${tex}.png`) && errs.length === 0;
  report.chapters.push({ id, tex, info, again, floorRequests: reqs, errs, pass });
  console.log(`${id}: ${pass ? 'PASS' : 'FAIL'}`, JSON.stringify({ info, again, reqs, errs }));
  await ctx.close();
}
/* 断网兜底：地板请求被掐掉时，应退回通用石砖而不是花屏（线上有 SW 拦截，跑 Pages 时用 SKIP_FALLBACK=1 跳过） */
if (!process.env.SKIP_FALLBACK) {
  // 必须屏蔽 service worker，否则地板已被 SW 预缓存，route 拦不到真实网络请求
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.route('**/web/atlas/floor-bamboo.png', (r) => r.abort());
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
  await page.waitForTimeout(1200);
  const fb = await page.evaluate(() => {
    const s = window.__playScene;
    const wrap = s.roomWrap;
    const floor = wrap.list.find((o) => o.type === 'TileSprite');
    return { floorExists: s.textures.exists('floor-bamboo'), hasFloor: !!floor, walls: [...new Set(wrap.list.filter((o) => o.texture && /Wall/.test(o.texture.key)).map((o) => o.texture.key))] };
  });
  await page.screenshot({ path: `${OUT}/g550-bamboo-floor-fallback-960.png` });
  const pass = fb.floorExists === false && fb.hasFloor === true && fb.walls.includes('bambooWall') && errs.length === 0;
  report.fallback = { ...fb, errs, pass };
  console.log('fallback:', pass ? 'PASS' : 'FAIL', JSON.stringify({ fb, errs }));
  await ctx.close();
}

mkdirSync(resolve(OUT_JSON, '..'), { recursive: true });
writeFileSync(OUT_JSON, JSON.stringify(report, null, 2) + '\n');
await browser.close();
const bad = report.chapters.filter((c) => !c.pass).concat(report.fallback && !report.fallback.pass ? [report.fallback] : []);
console.log(bad.length ? `FAIL ${bad.length}/6` : 'ALL PASS 6/6');
process.exit(bad.length ? 1 : 0);
