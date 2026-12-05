#!/usr/bin/env node
/* G5-38 取证：逐章找到第 1 个石龛房，整屏截图并记录专属贴图 / 屏幕盒。 */
const PW = process.env.PLAYWRIGHT_PATH || '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const CHROME = '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome';
const BASE = 'http://127.0.0.1:8123';
const CHAPTERS = [['bamboo', '竹林村'], ['fort', '旧堡'], ['desert', '沙海'], ['sunken', '沉水'], ['lava', '熔岩'], ['final', '星火之巅']];
const OUT = 'docs/revamp/playtest';

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu', '--no-proxy-server'] });
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.goto(`${BASE}/index.html?debug=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && window.__chaptersData);
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && window.__chaptersData);

const report = [];
for (const [id, name] of CHAPTERS) {
  let done = false;
  for (let stage = 1; stage <= 5 && !done; stage += 1) {
    await page.evaluate((a) => {
      window.__GOD = true;
      const g = window.__game;
      ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
      g.scene.start('play', { char: 'ninja', stage: { chapter: a.id, chapterName: a.name, index: a.i }, difficulty: 'normal' });
    }, { id, name, i: stage });
    await page.waitForFunction((a) => !!(window.__playScene && window.__playScene.spec && window.__playScene.spec.key === a.id + ':' + a.i), { id, i: stage }, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(500);
    const plan = await page.evaluate('window.__dbg.plan()');
    const idx = plan.findIndex((r) => String(r).endsWith(':shrine'));
    if (idx < 0) continue;
    for (let i = 0; i < idx; i += 1) {
      const moved = await page.evaluate('window.__dbg.next()');
      if (!moved) break;
      await page.waitForTimeout(320);
    }
    await page.waitForTimeout(700);
    const info = await page.evaluate(() => {
      const s = window.__playScene; const cam = s.cameras.main;
      const p = s.props.find((q) => q.kind === 'event' && q.type === 'shrine');
      if (!p) return null;
      const b = p.spr.getBounds();
      return { tex: p.spr.texture.key, scale: Number(p.spr.scaleX.toFixed(2)), screen: { x: Math.round(b.x - cam.scrollX), y: Math.round(b.y - cam.scrollY), w: Math.round(b.width), h: Math.round(b.height), bottom: Math.round(b.bottom - cam.scrollY) } };
    });
    await page.screenshot({ path: `${OUT}/g538-shrine-${id}-choice.png` });
    // 关掉三选一面板，拍石龛本体
    await page.keyboard.press('Digit1');
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${OUT}/g538-shrine-${id}.png` });
    const after = await page.evaluate(() => {
      const s = window.__playScene; const cam = s.cameras.main;
      const p = s.props.find((q) => q.kind === 'event' && q.type === 'shrine');
      if (!p) return null;
      const b = p.spr.getBounds();
      return { chosen: !!(p.used), screen: { x: Math.round(b.x - cam.scrollX), y: Math.round(b.y - cam.scrollY), w: Math.round(b.width), h: Math.round(b.height) } };
    }).catch(() => null);
    report.push({ chapter: id, stage, idx, ...(info || { tex: 'MISSING' }), after });
    console.log(id, stage, 'room', idx, JSON.stringify(info));
    done = true;
  }
  if (!done) console.log(id, 'NO SHRINE ROOM');
}
await browser.close();
console.log(JSON.stringify(report));
