/* G5-54：沙海 / 沉水 / 终章 三套休息点专属件 + 支线「首领前一房」休息点
 * 用法：BASE_URL=... SINGLE=1 node tools/probe_rest_art.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const PW = '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const CHROME = '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const OUT = resolve(process.env.SHOT_DIR || 'docs/revamp/playtest');
const OUT_JSON = resolve(process.env.OUT_JSON || 'docs/audit/G554-REST-ART.json');
mkdirSync(OUT, { recursive: true });
const PROXY_ARG = /127\.0\.0\.1|localhost/.test(BASE) ? ['--no-proxy-server'] : [];
const VP = Number(process.env.VP || 960);
const TAG = process.env.TAG || 'g554';

// 每条支线的房型：rest 必须落在「首领前一房」，房数不变
const CASES = [
  { id: 'caravan', parent: 'desert', tex: 'desertRest', anim: 'desert-rest-burn', name: '沙炕暖灶', rooms: 5, scale: 1.7 },
  { id: 'ship', parent: 'sunken', tex: 'sunkenRest', anim: 'sunken-rest-burn', name: '暖泉石池', rooms: 4, scale: 1.7 },
  { id: 'epilogue', parent: 'final', tex: 'skyRest', anim: 'sky-rest-burn', name: '星火堆', rooms: 3, scale: 1.5 },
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
  await page.waitForTimeout(900);
}

for (const c of CASES) {
  const ctx = await browser.newContext({ viewport: { width: VP, height: Math.round(VP * 0.5625) } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await boot(page);
  await enterSpecial(page, c.id);

  const plan = await page.evaluate(() => window.__dbg.plan());
  const planOk = plan.length === 0 ? false : true;
  const restIdx = plan.findIndex((s) => s.endsWith(':rest'));
  const bossIdx = plan.findIndex((s) => s.endsWith(':boss'));
  const planChecks = {
    rooms: plan.length,
    restAt: restIdx,
    bossAt: bossIdx,
    restPreBoss: restIdx === bossIdx - 1,
  };

  const jumped = await page.evaluate(() => window.__dbg.jumpType('rest'));
  await page.waitForTimeout(1000);
  await page.evaluate(() => { if (window.__playScene.talentOpen) window.__dbg.pick(0); });
  await page.waitForTimeout(400);
  // 房间截图：先暂停场景（否则贴在灶台上，面板下一帧又自动弹回来），
  // 关掉面板、把镜头对到摆件上，画面里只留台子/灶台本身。
  await page.evaluate(() => {
    const s = window.__playScene;
    const p = s && s.props ? s.props.find((x) => x.type === 'rest') : null;
    // 先挪出交互距离；面板只隐藏不销毁，否则下一帧又会自动弹回来。
    // 不能用 scene.pause()：暂停后 Phaser 停渲染，截图会拿到带面板的旧帧。
    if (p) s.player.setPosition(p.spr.x + 72, p.spr.y + 8);
    if (s.panel) {
      ['dim', 'bg', 'title', 'text'].forEach((k) => { if (s.panel[k]) s.panel[k].setVisible(false); });
      (s.panel.rows || []).forEach((r) => r.setVisible(false));
    }
    if (p) s.cameras.main.centerOn(p.spr.x, p.spr.y - 10);
  });
  await page.waitForTimeout(320);
  const shotState = await page.evaluate(() => {
    const s = window.__playScene;
    const p = s.props.find((x) => x.type === 'rest');
    return {
      panel: !!s.panel,
      panelOpen: !!s.panelOpen,
      title: s.panel && s.panel.title ? s.panel.title.text : null,
      dist: p ? Math.round(Phaser.Math.Distance.Between(p.spr.x, p.spr.y, s.player.x, s.player.y)) : null,
      
    };
  });
  if (process.env.SHOT_DEBUG) console.log('shotState', c.id, JSON.stringify(shotState));

  const got = await page.evaluate(() => {
    const s = window.__playScene;
    const p = s.props.find((x) => x.type === 'rest');
    return {
      room: s.room && s.room.type,
      artChapter: s.artChapter || null,
      tex: p && p.spr.texture.key,
      scale: p && p.spr.scaleX,
      anim: p && p.spr.anims.currentAnim ? p.spr.anims.currentAnim.key : null,
      frame: p && p.spr.anims.currentFrame ? p.spr.anims.currentFrame.index : null,
    };
  });
  await page.screenshot({ path: `${OUT}/${TAG}-${c.id}-rest-${VP}.png` });
  // 截图完了把面板真正关掉，后面 openRest 才能重新取证文案
  await page.evaluate(() => { if (window.__playScene.panel) window.__playScene.closePanel(); });
  await page.waitForTimeout(120);

  // 文案：直接开面板取证（不依赖按键），确认名字/说明跟着母章走
  const copy = await page.evaluate(() => {
    const s = window.__playScene;
    const p = s.props.find((x) => x.type === 'rest');
    if (!p) return null;
    s.openRest(p);
    const panel = s.panel;
    const opts = panel ? panel.options.map((o) => o.label) : [];
    const title = panel && panel.title && panel.title.text != null ? String(panel.title.text) : null;
    const body = panel && panel.text && panel.text.text != null ? String(panel.text.text) : null;
    return { opts, title, body };
  });
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${OUT}/${TAG}-${c.id}-rest-panel-${VP}.png` });
  const copyText = JSON.stringify(copy || {});
  const nameOk = copyText.includes(c.name);

  const pass = got.room === 'rest' && got.artChapter === c.parent && got.tex === c.tex
    && Math.abs((got.scale || 0) - c.scale) < 1e-6 && got.anim === c.anim
    && planChecks.rooms === c.rooms && planChecks.restPreBoss && nameOk && errs.length === 0;
  if (!pass) bad.push(c.id);
  console.log(`${c.id}(${c.parent}): ${pass ? 'PASS' : 'FAIL'} ${JSON.stringify({ planChecks, got, copy, errs })}`);
  report.cases.push({ id: c.id, parent: c.parent, pass, planChecks, got, copy, errs });
  await ctx.close();
}

// 主章三套既有休息件：名字/文案也统一走 REST_PROFILE，确认没有被这批改坏
const CORE = [
  { ch: 'fort', idx: 2, tex: 'fortRest', scale: 1.6, name: '旧堡石环' },
  { ch: 'lava', idx: 1, tex: 'lavaRest', scale: 1.5, name: '火山岩火塘' },
  { ch: 'bamboo', idx: 1, tex: 'bambooRest', scale: 1.5, name: '竹炉茶灶' },
  // G5-55：主线沙漠 / 沉水由章节 restAt 插休息点，房数不变，位置固定
  { ch: 'desert', idx: 1, tex: 'desertRest', scale: 1.7, name: '沙炕暖灶', rooms: 8, restAt: 3 },
  { ch: 'sunken', idx: 1, tex: 'sunkenRest', scale: 1.7, name: '暖泉石池', rooms: 8, restAt: 2 },
];
for (const c of CORE) {
  const ctx = await browser.newContext({ viewport: { width: VP, height: Math.round(VP * 0.5625) } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await boot(page);
  await page.evaluate(({ ch, idx }) => {
    window.__GOD = true;
    const g = window.__game;
    ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
    g.scene.start('play', { char: 'ninja', stage: { chapter: ch, index: idx }, difficulty: 'normal' });
  }, c);
  await page.waitForFunction(() => !!(window.__playScene && window.__playScene.spec), null, { timeout: 20000 });
  await page.waitForTimeout(800);
  const plan = await page.evaluate(() => window.__dbg.plan());
  const planChecks = {
    rooms: plan.length,
    restAt: plan.findIndex((x) => x.endsWith(':rest')),
  };
  await page.evaluate(() => window.__dbg.jumpType('rest'));
  await page.waitForTimeout(1000);
  await page.evaluate(() => { if (window.__playScene.talentOpen) window.__dbg.pick(0); });
  await page.waitForTimeout(300);
  // 和支线一致：面板只隐藏不销毁（销毁会被下一帧的自动交互立刻弹回来），
  // 玩家挪出交互距离，镜头对到摆件上，先拍干净的房间图
  await page.evaluate(() => {
    const s = window.__playScene;
    const p = s.props.find((x) => x.type === 'rest');
    if (p) s.player.setPosition(p.spr.x + 72, p.spr.y + 8);
    if (s.panel) {
      ['dim', 'bg', 'title', 'text'].forEach((k) => { if (s.panel[k]) s.panel[k].setVisible(false); });
      (s.panel.rows || []).forEach((r) => r.setVisible(false));
    }
    if (p) s.cameras.main.centerOn(p.spr.x, p.spr.y - 10);
  });
  await page.waitForTimeout(320);
  const got = await page.evaluate(() => {
    const s = window.__playScene;
    const p = s.props.find((x) => x.type === 'rest');
    return {
      room: s.room && s.room.type,
      tex: p && p.spr.texture.key,
      scale: p && p.spr.scaleX,
      anim: p && p.spr.anims.currentAnim ? p.spr.anims.currentAnim.key : null,
    };
  });
  await page.screenshot({ path: `${OUT}/${TAG}-core-${c.ch}-rest-${VP}.png` });
  await page.evaluate(() => { if (window.__playScene.panel) window.__playScene.closePanel(); });
  const copy = await page.evaluate(() => {
    const s = window.__playScene;
    const p = s.props.find((x) => x.type === 'rest');
    if (!p) return null;
    s.openRest(p);
    return { title: s.panel && s.panel.title ? s.panel.title.text : null, body: s.panel && s.panel.text ? s.panel.text.text : null };
  });
  await page.waitForTimeout(200);
  const planOk = c.rooms ? (planChecks.rooms === c.rooms && planChecks.restAt === c.restAt) : true;
  const pass = planOk && got.room === 'rest' && got.tex === c.tex && Math.abs((got.scale || 0) - c.scale) < 1e-6
    && copy && copy.title === c.name && errs.length === 0;
  if (!pass) bad.push('core-' + c.ch);
  console.log(`core-${c.ch}: ${pass ? 'PASS' : 'FAIL'} ${JSON.stringify({ planChecks, got, copy, errs })}`);
  report.core = report.core || [];
  report.core.push({ ch: c.ch, pass, planChecks, got, copy, errs });
  await ctx.close();
}

report.allPass = bad.length === 0;
writeFileSync(OUT_JSON, JSON.stringify(report, null, 2) + '\n');
console.log(bad.length ? `FAIL ${bad.join(',')}` : 'ALL PASS 3/3 支线 + 5/5 主章');
process.exit(bad.length ? 1 : 0);
