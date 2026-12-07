/* G5-52：支线关卡继承母章美术身份 —— 地形 / 引路人 / 石龛 / 宝箱 / 商店 / Boss 石台 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const PW = '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const CHROME = '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const OUT = resolve(process.env.SHOT_DIR || 'docs/revamp/playtest');
const OUT_JSON = resolve(process.env.OUT_JSON || 'docs/audit/G552-SIDE-ART.json');
mkdirSync(OUT, { recursive: true });
const PROXY_ARG = /127\.0\.0\.1|localhost/.test(BASE) ? ['--no-proxy-server'] : [];
const SINGLE = !!process.env.SINGLE;

const GUIDE = { bamboo: 'bambooHermit', desert: 'desertNomad', sunken: 'mireKeeper', lava: 'volcanoSmith' };
// 终章的地形键用 sky 前缀（floor-final 但 skyWall / bossDaisSky）
const CASES = [
  { id: 'firefly', parent: 'bamboo', floor: 'floor-bamboo', wall: 'bambooWall', dais: 'bossDaisBamboo',
    props: { treasure: 'bambooChest', shrine: 'bambooShrine', shop: 'bambooShop' } },
  { id: 'cellar', parent: 'fort', floor: 'floor-fort', wall: 'fortWall', dais: 'bossDaisFort', props: {} },
  { id: 'caravan', parent: 'desert', floor: 'floor-desert', wall: 'desertWall', dais: 'bossDaisDesert',
    props: { treasure: 'desertChest' } },
  { id: 'ship', parent: 'sunken', floor: 'floor-sunken', wall: 'sunkenWall', dais: 'bossDaisSunken', props: {} },
  { id: 'forge', parent: 'lava', floor: 'floor-lava', wall: 'lavaWall', dais: 'bossDaisLava', props: {} },
  { id: 'epilogue', parent: 'final', floor: 'floor-final', wall: 'skyWall', dais: 'bossDaisSky', props: {} },
];

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu', ...PROXY_ARG] });
const report = { at: new Date().toISOString(), base: BASE, cases: [] };
const bad = [];

async function boot(page) {
  await page.goto(`${BASE}${process.env.PAGE_PATH || '/index.html'}?debug=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && window.__chaptersData);
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && window.__chaptersData);
}
async function enterSpecial(page, id) {
  await page.evaluate((sid) => {
    window.__GOD = true;
    const g = window.__game;
    ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
    g.scene.start('play', { char: 'ninja', stage: { special: sid }, difficulty: 'normal' });
  }, id);
  await page.waitForFunction(() => !!(window.__playScene && window.__playScene.spec), null, { timeout: 20000 });
  await page.waitForTimeout(1000);
}

for (const c of CASES) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
  const page = await ctx.newPage();
  const reqs = [];
  page.on('request', (r) => { if (/\/web\/atlas\//.test(r.url())) reqs.push(r.url().split('/').pop()); });
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await boot(page);
  await enterSpecial(page, c.id);
  const first = await page.evaluate(() => {
    const s = window.__playScene;
    const wrap = s.roomWrap;
    const floor = wrap.list.find((o) => o.type === 'TileSprite');
    return {
      artChapter: s.artChapter || null,
      specKey: s.spec && s.spec.key,
      floorTex: floor && floor.texture.key,
      wallKeys: [...new Set(wrap.list.filter((o) => o.texture && /Wall/.test(o.texture.key)).map((o) => o.texture.key))],
      guide: (s.props.find((p) => p.type === 'guide') || {}).spr?.texture?.key || null,
      props: s.props.map((p) => ({ t: p.type, tex: p.spr.texture.key })),
    };
  });
  await page.screenshot({ path: `${OUT}/g552-${c.id}-first-960.png` });

  const results = { first };
  const wantFloor = c.floor;
  const wantWall = c.wall;
  const wantGuide = GUIDE[c.parent] || 'villager';
  const c1 = {
    art: first.artChapter === c.parent,
    // 单文件版地板内联成 data URL，不会有网络请求
    floorLoaded: SINGLE ? reqs.filter((f) => /^floor-/.test(f)).length === 0 : reqs.includes(`${wantFloor}.png`),
    floorExists: await page.evaluate((k) => window.__playScene.textures.exists(k), wantFloor),
    wall: first.wallKeys.includes(wantWall),
    guide: first.guide === wantGuide,
    errs: errs.length === 0,
  };
  results.firstChecks = c1;

  for (const t of Object.keys(c.props)) {
    const ok = await page.evaluate((ty) => window.__dbg.jumpType(ty), t);
    await page.waitForTimeout(900);
    // 进房可能弹出三选一，先选掉再取证，否则截图被面板挡住
    await page.evaluate(() => { if (window.__playScene.talentOpen) window.__dbg.pick(0); });
    await page.waitForTimeout(400);
    const got = await page.evaluate((ty) => {
      const s = window.__playScene;
      // 商店摊主挂在 room.vendorProp 上，不在 props 列表里
      const p = ty === 'shop' ? (s.room && s.room.vendorProp)
        : s.props.find((x) => x.type === ty || (ty === 'treasure' && x.kind === 'chest'));
      return { room: s.room && s.room.type, tex: p && p.spr.texture.key, scale: p && p.spr.scaleX };
    }, t);
    await page.screenshot({ path: `${OUT}/g552-${c.id}-${t}-960.png` });
    results[t] = { jumped: ok, got, want: c.props[t], pass: ok && got.tex === c.props[t] };
  }

  // Boss 房：石台按母章（G5-52），符印仍用试炼印（G5-27 的既有决定）
  await page.evaluate(() => { window.__dbg.jump('boss'); });
  await page.waitForTimeout(900);
  const boss = await page.evaluate(() => {
    const s = window.__playScene;
    return {
      room: s.room && s.room.type,
      dais: s.bossDais && s.bossDais.texture.key,
      seal: s.bossSeal && s.bossSeal.texture.key,
      floorOk: s.textures.exists('floor-' + (s.artChapter || '')),
    };
  });
  await page.screenshot({ path: `${OUT}/g552-${c.id}-boss-960.png` });
  results.boss = { ...boss, pass: boss.room === 'boss' && boss.dais === c.dais && boss.seal === 'bossSealTrial' };

  const propOk = Object.entries(c.props).every(([t, tex]) => results[t] && results[t].pass);
  const pass = c1.art && c1.floorLoaded && c1.floorExists && c1.wall && c1.guide && c1.errs && propOk && results.boss.pass;
  if (!pass) bad.push(c.id);
  console.log(`${c.id}(${c.parent}): ${pass ? 'PASS' : 'FAIL'} ${JSON.stringify({ c1, props: Object.fromEntries(Object.entries(results).filter(([k]) => !['first', 'firstChecks', 'boss'].includes(k))), boss })}`);
  report.cases.push({ id: c.id, parent: c.parent, pass, ...results });
  await ctx.close();
}

// 回归：无母章的隐藏关（无光回廊 theme=sky）应保持原样 —— 无套件地板、theme 石台、试炼印
{
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await boot(page);
  await enterSpecial(page, 'darkhall');
  const f = await page.evaluate(() => {
    const s = window.__playScene;
    const wrap = s.roomWrap;
    const floor = wrap.list.find((o) => o.type === 'TileSprite');
    return {
      artChapter: s.artChapter || null,
      floorTex: floor && floor.texture.key,
      wallKeys: [...new Set(wrap.list.filter((o) => o.texture && /Wall/.test(o.texture.key)).map((o) => o.texture.key))],
    };
  });
  await page.evaluate(() => { window.__dbg.jump('boss'); });
  await page.waitForTimeout(900);
  const boss = await page.evaluate(() => {
    const s = window.__playScene;
    return { dais: s.bossDais && s.bossDais.texture.key, seal: s.bossSeal && s.bossSeal.texture.key };
  });
  await page.screenshot({ path: `${OUT}/g552-darkhall-boss-960.png` });
  const pass = f.artChapter === null && !/^floor-/ .test(f.floorTex || '') && boss.dais === 'bossDaisSky' && boss.seal === 'bossSealTrial' && errs.length === 0;
  if (!pass) bad.push('darkhall');
  console.log(`darkhall(hidden): ${pass ? 'PASS' : 'FAIL'} ${JSON.stringify({ f, boss, errs })}`);
  report.hidden = { pass, f, boss, errs };
  await ctx.close();
}

await browser.close();
report.allPass = bad.length === 0;
writeFileSync(OUT_JSON, JSON.stringify(report, null, 2) + '\n');
console.log(bad.length ? `FAIL ${bad.join(',')}` : 'ALL PASS 6/6 + hidden');
process.exit(bad.length ? 1 : 0);
