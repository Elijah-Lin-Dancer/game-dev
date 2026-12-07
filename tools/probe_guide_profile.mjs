/* G5-58 五章首房引路人：贴图 / 缩放 / 名字 / 首句 / 落屏 / 对话截图。
 * 用法：
 *   TAG=g558 node tools/probe_guide_profile.mjs
 *   TAG=g558 VP=640 SHOT_DIR=docs/revamp/playtest/640 OUT_JSON=docs/audit/G558-GUIDE-640.json node ...
 *   TAG=g558 SINGLE=1 PAGE_PATH=/web/game.html SHOT_DIR=docs/revamp/playtest/single OUT_JSON=... node ...
 *   BASE_URL=https://elijah-lin-dancer.github.io/game-dev ... node ...
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const PW = process.env.PLAYWRIGHT_PATH || '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const ROOT = resolve(new URL('..', import.meta.url).pathname);
const VP = Number(process.env.VP || 960);
const TAG = process.env.TAG || 'g558';
const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:8123';
const PAGE_PATH = process.env.PAGE_PATH || '/index.html';
const SINGLE = process.env.SINGLE === '1';
const SHOT_DIR = resolve(ROOT, process.env.SHOT_DIR || 'docs/revamp/playtest');
const OUT_JSON = resolve(ROOT, process.env.OUT_JSON || 'docs/audit/G558-GUIDE-PROFILE.json');
mkdirSync(SHOT_DIR, { recursive: true });

const CASES = [
  { ch: 'bamboo', tex: 'bambooHermit', scale: 1.8, name: '竹隐', intro: '雾里有脚步声，跟紧竹节。' },
  { ch: 'desert', tex: 'desertNomad', scale: 1.8, name: '沙婆阿砾', intro: '沙海的风会抹平脚印。' },
  { ch: 'sunken', tex: 'mireKeeper', scale: 1.8, name: '守泽人阿芦', intro: '水底的声音慢半拍。' },
  { ch: 'lava', tex: 'volcanoSmith', scale: 1.8, name: '熔匠赤砧', intro: '炉火只认铁，不认路。' },
  { ch: 'fort', tex: 'fortGuide', scale: 1.8, name: '守堡人老栓', intro: '墙根的风会割人，跟紧我的灯。' },
];

const browser = await chromium.launch({
  executablePath: '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome',
  args: ['--no-sandbox', '--disable-gpu', ...(BASE_URL.startsWith('http://127.') ? ['--no-proxy-server'] : [])],
});
const report = { vp: VP, base: BASE_URL, page: PAGE_PATH, single: SINGLE, cases: [] };
const bad = [];

for (const c of CASES) {
  const ctx = await browser.newContext({ viewport: { width: VP, height: Math.round(VP * 0.5625) } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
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
  }, c);
  await page.waitForFunction(() => !!(window.__playScene && window.__playScene.spec), null, { timeout: 20000 });
  await page.waitForTimeout(900);

  const got = await page.evaluate(() => {
    const s = window.__playScene;
    const g = s.props.find((p) => p.type === 'guide');
    if (!g) return { guide: null, room: s.room && s.room.type, idx: s.room && s.room.idx };
    const cam = s.cameras.main;
    return {
      guide: {
        tex: g.spr.texture.key,
        scale: g.spr.scaleX,
        x: Math.round(g.spr.x),
        y: Math.round(g.spr.y),
        onScreen: cam.worldView.contains(g.spr.x, g.spr.y),
        depth: g.spr.depth,
      },
      room: s.room && s.room.type,
      idx: s.room && s.room.idx,
    };
  });
  if (!got.guide) {
    bad.push(c.ch);
    console.log(`${c.ch}: FAIL no guide ${JSON.stringify(got)}`);
    report.cases.push({ ch: c.ch, pass: false, got, errs });
    await ctx.close();
    continue;
  }

  await page.evaluate(() => {
    const s = window.__playScene;
    const g = s.props.find((p) => p.type === 'guide');
    s.player.setPosition(g.spr.x + 46, g.spr.y + 8);
  });
  await page.waitForTimeout(600);
  const framed = await page.evaluate(() => {
    const s = window.__playScene;
    const g = s.props.find((p) => p.type === 'guide');
    return s.cameras.main.worldView.contains(g.spr.x, g.spr.y);
  });
  await page.screenshot({ path: `${SHOT_DIR}/${TAG}-${c.ch}-guide-${VP}.png` });

  const dlg = await page.evaluate(() => {
    const s = window.__playScene;
    const g = s.props.find((p) => p.type === 'guide');
    s.interactWith(g);
    return { name: s.dlg && s.dlg.name, lines: s.dlg ? s.dlg.lines : [] };
  });
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${SHOT_DIR}/${TAG}-${c.ch}-guide-dialog-${VP}.png` });

  const guideOk = got.guide.tex === c.tex && Math.abs(got.guide.scale - c.scale) < 1e-6;
  const nameOk = dlg.name === c.name && dlg.lines[0] === c.intro;
  const roomOk = got.idx === 0 && got.room === 'battle';
  const onScreen = framed === true;
  const pass = guideOk && nameOk && roomOk && onScreen && errs.length === 0;
  if (!pass) bad.push(c.ch);
  console.log(`${c.ch}: ${pass ? 'PASS' : 'FAIL'} ${JSON.stringify({ got, dlg: { name: dlg.name, first: dlg.lines[0], n: dlg.lines.length }, guideOk, nameOk, roomOk, onScreen, errs })}`);
  report.cases.push({ ch: c.ch, pass, got, framed, dlg: { name: dlg.name, lines: dlg.lines }, guideOk, nameOk, roomOk, onScreen, errs });
  await ctx.close();
}

report.allPass = bad.length === 0;
writeFileSync(OUT_JSON, JSON.stringify(report, null, 2) + '\n');
console.log(bad.length ? `FAIL ${bad.join(',')}` : 'ALL PASS 5/5 章引路人');
await browser.close();
process.exit(bad.length ? 1 : 0);
