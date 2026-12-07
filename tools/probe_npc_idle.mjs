/* G5-59 引路人 / 商贩待机微动 + 守堡人提灯光池。
 * 用法：
 *   TAG=g559 node tools/probe_npc_idle.mjs
 *   TAG=g559 VP=640 SHOT_DIR=docs/revamp/playtest/640 OUT_JSON=docs/audit/G559-NPC-IDLE-640.json node ...
 *   TAG=g559 SINGLE=1 PAGE_PATH=/web/game.html ... node ...
 *   BASE_URL=https://elijah-lin-dancer.github.io/game-dev ... node ...
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const PW = process.env.PLAYWRIGHT_PATH || '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const ROOT = resolve(new URL('..', import.meta.url).pathname);
const VP = Number(process.env.VP || 960);
const TAG = process.env.TAG || 'g559';
const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8123';
const PAGE_PATH = process.env.PAGE_PATH || '/index.html';
const SHOT_DIR = resolve(ROOT, process.env.SHOT_DIR || 'docs/revamp/playtest');
const OUT_JSON = resolve(ROOT, process.env.OUT_JSON || 'docs/audit/G559-NPC-IDLE.json');
const SHOPS = process.env.SHOPS === '1' || VP === 960;
mkdirSync(SHOT_DIR, { recursive: true });

const CH = ['bamboo', 'desert', 'sunken', 'lava', 'fort'];

const browser = await chromium.launch({
  executablePath: '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome',
  args: ['--no-sandbox', '--disable-gpu', ...(BASE_URL.startsWith('http://127.') ? ['--no-proxy-server'] : [])],
});
const report = { vp: VP, base: BASE_URL, page: PAGE_PATH, shops: SHOPS, cases: [] };
const bad = [];

const boot = async (page, ch) => {
  await page.goto(BASE_URL + PAGE_PATH + '?debug=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && window.__chaptersData);
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && window.__chaptersData);
  await page.evaluate(({ ch }) => {
    window.__GOD = true;
    const g = window.__game;
    ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
    g.scene.start('play', { char: 'ninja', stage: { chapter: ch, index: 1 }, difficulty: 'normal' });
  }, { ch });
  await page.waitForFunction(() => !!(window.__playScene && window.__playScene.spec), null, { timeout: 20000 });
  await page.waitForTimeout(900);
};

const sample = (page, type) => page.evaluate((type) => {
  const s = window.__playScene;
  const p = s.props.find((x) => x.type === type);
  if (!p) return null;
  const spr = p.spr;
  return {
    x: Math.round(spr.x), y: Math.round(spr.y),
    scaleX: spr.scaleX, scaleY: spr.scaleY, angle: spr.angle,
    halo: p.halo ? {
      x: Math.round(p.halo.x), y: Math.round(p.halo.y),
      alpha: p.halo.alpha, visible: p.halo.visible, tex: p.halo.texture.key,
      onScreen: s.cameras.main.worldView.contains(p.halo.x, p.halo.y),
    } : null,
  };
}, type);

const series = async (page, type, n = 5, gap = 380) => {
  const a = [];
  for (let i = 0; i < n; i += 1) {
    if (i) await page.waitForTimeout(gap);
    a.push(await sample(page, type));
  }
  return a;
};

for (const ch of CH) {
  const ctx = await browser.newContext({ viewport: { width: VP, height: Math.round(VP * 0.5625) } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await boot(page, ch);

  const guide0 = await sample(page, 'guide');
  if (!guide0) {
    bad.push(`${ch}-guide`);
    console.log(`${ch}: FAIL no guide`);
    report.cases.push({ ch, pass: false, errs });
    await ctx.close();
    continue;
  }
  await page.evaluate(() => {
    const s = window.__playScene;
    const g = s.props.find((p) => p.type === 'guide');
    s.player.setPosition(g.spr.x + 46, g.spr.y + 8);
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOT_DIR}/${TAG}-${ch}-guide-${VP}.png` });
  const gs = await series(page, 'guide', 5, 360);
  const sx = gs.map((g) => g.scaleX), sy = gs.map((g) => g.scaleY);
  const guideDelta = Math.max(Math.max(...sx) - Math.min(...sx), Math.max(...sy) - Math.min(...sy));
  const guideScaleOk = gs.every((g) => Math.abs(g.scaleX - 1.8) < 0.05);
  const guideIdle = guideDelta > 0.010;
  let haloOk = ch !== 'fort' ? gs.every((g) => g.halo === null) : gs.every((g) => g.halo && g.halo.visible && g.halo.tex === 'guideGlow');
  let haloDelta = null;
  if (ch === 'fort') {
    const alphas = gs.map((g) => g.halo.alpha);
    haloDelta = Math.max(...alphas) - Math.min(...alphas);
    haloOk = haloOk && haloDelta > 0.02;
  }
  const reason = { guideDelta, guideScaleOk, guideIdle, haloOk, haloDelta };
  const passG = guideScaleOk && guideIdle && haloOk && errs.length === 0;
  if (!passG) bad.push(`${ch}-guide`);
  console.log(`${ch} guide: ${passG ? 'PASS' : 'FAIL'} ${JSON.stringify({ guide0, guideDelta, haloDelta, reason })}`);
  report.cases.push({ ch, kind: 'guide', pass: passG, guide0, guideSeries: gs, reason, errs });

  if (SHOPS) {
    const shop = await page.evaluate(() => {
      const s = window.__playScene;
      const r = window.__dbg.roomTypes().find((x) => x.t === 'shop');
      if (!r) return null;
      window.__dbg.jump(r.i);
      return { i: r.i, x: r.x, y: r.y };
    });
    if (!shop) {
      bad.push(`${ch}-shop`);
      console.log(`${ch} shop: FAIL no shop room`);
      report.cases.push({ ch, kind: 'shop', pass: false, errs });
    } else {
      await page.waitForTimeout(800);
      await page.evaluate(() => { const s = window.__playScene; if (s.talentOpen) window.__dbg.pick(0); });
      await page.waitForTimeout(250);
      const vendor0 = await sample(page, 'vendor');
      if (!vendor0) {
        bad.push(`${ch}-shop`);
        console.log(`${ch} shop: FAIL no vendor`);
        report.cases.push({ ch, kind: 'shop', pass: false, shop, errs });
      } else {
        await page.evaluate(() => {
          const s = window.__playScene;
          const v = s.props.find((p) => p.type === 'vendor');
          s.player.setPosition(v.spr.x + 54, v.spr.y + 8);
        });
        await page.waitForTimeout(600);
        await page.screenshot({ path: `${SHOT_DIR}/${TAG}-${ch}-shop-${VP}.png` });
        const vs = await series(page, 'vendor', 5, 360);
        const angles = vs.map((v) => v.angle);
        const angleDelta = Math.max(...angles) - Math.min(...angles);
        const vScaleDelta = Math.max(
          Math.max(...vs.map((v) => v.scaleX)) - Math.min(...vs.map((v) => v.scaleX)),
          Math.max(...vs.map((v) => v.scaleY)) - Math.min(...vs.map((v) => v.scaleY)),
        );
        const vendorMoves = angleDelta > 0.15 || vScaleDelta > 0.006;
        const passV = vendorMoves && errs.length === 0;
        if (!passV) bad.push(`${ch}-shop`);
        console.log(`${ch} shop: ${passV ? 'PASS' : 'FAIL'} ${JSON.stringify({ vendor0, angleDelta, vScaleDelta })}`);
        report.cases.push({ ch, kind: 'shop', pass: passV, vendor0, vendorSeries: vs, angleDelta, vScaleDelta, errs });
      }
    }
  }

  await ctx.close();
}

report.allPass = bad.length === 0;
writeFileSync(OUT_JSON, JSON.stringify(report, null, 2) + '\n');
console.log(bad.length ? `FAIL ${bad.join(',')}` : `ALL PASS ${report.cases.length} 项`);
await browser.close();
process.exit(bad.length ? 1 : 0);
