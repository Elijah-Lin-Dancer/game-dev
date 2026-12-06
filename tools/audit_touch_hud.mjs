#!/usr/bin/env node
/* G5-37 触屏 HUD 审计：三视口 × 五按键的真实点按派发 + 几何安全区 + 点空白不误触。
   - 按键坐标来自 TouchControls 自身（scene.scale 逻辑坐标），换算到页面 CSS 坐标后 tap
   - 判定：每个按键恰好派发 1 次；圆心到画布四边 ≥ r+10；两两圆心距 ≥ r1+r2+4
   - 附加：点空白区不触发任何按键；按在按钮上不产生摇杆位移 */
const PW = process.env.PLAYWRIGHT_PATH || '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const CHROME = '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome';
const BASE = (process.env.BASE_URL || 'http://127.0.0.1:8123').replace(/\/$/, '');
const IS_PAGES = !!process.env.BASE_URL;
const PREFIX = process.env.AUDIT_PREFIX || (IS_PAGES ? 'g537-pages' : 'g537');
const VIEWS = [{ w: 960, h: 540, tag: '960' }, { w: 640, h: 360, tag: '640' }, { w: 844, h: 390, tag: '844' }];
const SHOT = join(ROOT, 'docs/revamp/playtest');
mkdirSync(SHOT, { recursive: true });

const out = { batch: 'G5-37', base: BASE, target: IS_PAGES ? 'pages' : 'local', views: [], errors: [] };

// 线上 Pages 走系统代理（直连 CDN 在本机会卡住二进制资源）；本地则显式绕开代理
const args = ['--no-sandbox', '--disable-gpu'];
if (!IS_PAGES) args.push('--no-proxy-server');
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args });
for (const v of VIEWS) {
  const ctx = await browser.newContext({ viewport: { width: v.w, height: v.h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/index.html?debug=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && window.__chaptersData);
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && window.__chaptersData);
  await page.evaluate(() => {
    window.__GOD = true;
    const g = window.__game;
    for (const k of ['title', 'map', 'select', 'play']) { try { g.scene.stop(k); } catch (e) { /* noop */ } }
    g.scene.start('play', { char: 'ninja', stage: { chapter: 'bamboo', chapterName: '竹林村', index: 1 }, difficulty: 'normal' });
  });
  await page.waitForFunction(() => !!(window.__playScene && window.__playScene.touchCtl), null, { timeout: 20000 });
  await page.waitForTimeout(800);

  const geo = await page.evaluate(() => {
    const s = window.__playScene;
    const c = document.querySelector('canvas').getBoundingClientRect();
    window.__presses = [];
    const t = s.touchCtl;
    if (!t.__hooked) { const o = t.press.bind(t); t.press = (id) => { window.__presses.push(id); return o(id); }; t.__hooked = true; }
    return {
      canvas: { x: c.x, y: c.y, w: c.width, h: c.height },
      game: { w: s.scale.width, h: s.scale.height },
      btns: t.items.map((i) => ({ id: i.id, x: i.x, y: i.y, r: i.r })),
    };
  });
  // 对话不是自动触发的：把玩家挪到引路人身边按一次交互，再跳到最长一句，量真实排版
  await page.evaluate(() => {
    const s = window.__playScene;
    const g = (s.props || []).find((p) => p.type === 'guide');
    if (g) { s.player.setPosition(g.spr.x, g.spr.y + 18); s.interact(); }
  });
  await page.waitForFunction(() => !!window.__playScene.dlg, null, { timeout: 4000 }).catch(() => {});
  await page.evaluate(() => {
    const s = window.__playScene;
    if (!s.dlg) return;
    let best = 0;
    s.dlg.lines.forEach((l, i) => { if (l.length > s.dlg.lines[best].length) best = i; });
    s.dlg.lines.push('');                    // 追加空行，避免点最后一行时直接关掉面板
    s.dlg.i = best;
    s.dlgLine();
  });
  await page.waitForFunction(() => { const d = window.__playScene.dlg; return !d || !d.timer; }, null, { timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(200);
  const dlg = await page.evaluate(() => {
    const s = window.__playScene;
    if (!s.dlg || !s.dlg.ui) return null;
    const grab = (t) => { const b = t.getBounds(); return { text: t.text, box: { x: b.x, y: b.y, w: b.width, h: b.height } }; };
    return { body: grab(s.dlg.ui[2]), hint: grab(s.dlg.ui[3]), panel: s.dlg.ui[0] ? null : null };
  });
  let dialogCheck = { present: !!dlg, overlap: [], bodyOverlap: [], advanced: null, body: dlg ? dlg.body : null, hint: dlg ? dlg.hint : null };
  if (dlg) {
    const hit = (c, r) => {
      const nx = Math.max(r.x, Math.min(c.x, r.x + r.w));
      const ny = Math.max(r.y, Math.min(c.y, r.y + r.h));
      return Math.hypot(c.x - nx, c.y - ny) <= c.r;
    };
    for (const b of geo.btns) {
      if (hit(b, dlg.hint.box)) dialogCheck.overlap.push(b.id);
      if (hit(b, dlg.body.box)) dialogCheck.bodyOverlap.push(b.id);
    }
    await page.screenshot({ path: join(SHOT, `${PREFIX}-dialog-${v.tag}.png`) });
    // 点按推进：空行只需一次点按即可关闭
    const cp = { x: geo.canvas.x + geo.game.w / 2 * (geo.canvas.w / geo.game.w), y: geo.canvas.y + 120 * (geo.canvas.h / geo.game.h) };
    for (let i = 0; i < 6; i++) {
      if (!(await page.evaluate(() => !!window.__playScene.talking))) break;
      await page.touchscreen.tap(cp.x, cp.y);
      await page.waitForTimeout(180);
    }
    dialogCheck.advanced = !(await page.evaluate(() => !!window.__playScene.talking));
  }

  const kx = geo.canvas.w / geo.game.w, ky = geo.canvas.h / geo.game.h;
  const pageXY = (b) => [geo.canvas.x + b.x * kx, geo.canvas.y + b.y * ky];

  // 暂停要放在五个按键之前测：交互键会把引路人的对话重新打开，
  // 那时 touchCtl 被 setEnabled(false)、togglePause() 按设计 return（对话中不许暂停），
  // 这会把「暂停键本身好不好用」和「对话禁用按钮」两件事混在一起。
  let pauseCheck = { entered: false, resumed: false };
  const pauseBtn = geo.btns.find((b) => b.id === 'pause');
  // 暂停有 1 帧延迟 + tween 起手，260ms 固定等待会偶发误判（G5-44 实测 960/640/844 随机交替失败）。
  // 改成轮询 + 一次补点：连续 5 个按键点按后偶发首个 touch 被合成器吞掉，补点一次可消假阴性；
  // 两次都不进入暂停才判 FAIL，并在 JSON 里记 retried 以便区分「真坏」和「假阴性」。
  await page.touchscreen.tap(geo.canvas.x + pauseBtn.x * kx, geo.canvas.y + pauseBtn.y * ky);
  pauseCheck.entered = await page.waitForFunction(() => !!window.__playScene.paused, null, { timeout: 1500 })
    .then(() => true).catch(() => false);
  if (!pauseCheck.entered) {
    await page.waitForTimeout(350);
    await page.touchscreen.tap(geo.canvas.x + pauseBtn.x * kx, geo.canvas.y + pauseBtn.y * ky);
    pauseCheck.entered = await page.waitForFunction(() => !!window.__playScene.paused, null, { timeout: 1500 })
      .then(() => true).catch(() => false);
    pauseCheck.retried = true;
  }
  if (pauseCheck.entered) {
    const cardY = (geo.game.h - 176) / 2 + 48 + 16;
    await page.touchscreen.tap(geo.canvas.x + geo.game.w / 2 * kx, geo.canvas.y + cardY * ky);
    pauseCheck.resumed = await page.waitForFunction(() => !window.__playScene.paused, null, { timeout: 1500 })
      .then(() => true).catch(() => false);
  }


  const rows = [];
  for (const b of geo.btns) {
    const [px, py] = pageXY(b);
    await page.evaluate(() => { window.__presses = []; });
    const p0 = await page.evaluate(() => [Math.round(window.__playScene.player.x), Math.round(window.__playScene.player.y)]);
    await page.touchscreen.tap(px, py);
    await page.waitForTimeout(220);
    const presses = await page.evaluate(() => window.__presses.slice());
    const p1 = await page.evaluate(() => [Math.round(window.__playScene.player.x), Math.round(window.__playScene.player.y)]);
    const edgeGap = Math.min(b.x - b.r, b.y - b.r, geo.game.w - (b.x + b.r), geo.game.h - (b.y + b.r));
    rows.push({ id: b.id, at: { x: Math.round(b.x), y: Math.round(b.y) }, r: b.r, dispatched: presses, edgeGap: Math.round(edgeGap), moved: Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) });
  }

  // 空白点按：不应派发任何按键
  await page.evaluate(() => { window.__presses = []; });
  const blank = { x: geo.canvas.x + 120 * kx, y: geo.canvas.y + 150 * ky };
  await page.touchscreen.tap(blank.x, blank.y);
  await page.waitForTimeout(160);
  const blankPresses = await page.evaluate(() => window.__presses.slice());

  const pairs = [];
  for (let i = 0; i < geo.btns.length; i++) {
    for (let j = i + 1; j < geo.btns.length; j++) {
      const a = geo.btns[i], b = geo.btns[j];
      pairs.push({ a: a.id, b: b.id, gap: Math.round(Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r) });
    }
  }
  const view = { view: v.tag, canvas: geo.game, rows, pairs, blankPresses, dialog: dialogCheck, pause: pauseCheck, ok: true, fails: [] };
  for (const r of rows) {
    if (r.dispatched.length !== 1 || r.dispatched[0] !== r.id) { view.ok = false; view.fails.push(`${r.id} 派发=${JSON.stringify(r.dispatched)}`); }
    if (r.edgeGap < 10) { view.ok = false; view.fails.push(`${r.id} 距边 ${r.edgeGap}px < 10`); }
  }
  const tight = pairs.filter((p) => p.gap < 4);
  if (tight.length) { view.ok = false; view.fails.push(`按键过近 ${tight.map((p) => `${p.a}/${p.b}:${p.gap}`).join(',')}`); }
  if (blankPresses.length) { view.ok = false; view.fails.push(`空白点按误触 ${JSON.stringify(blankPresses)}`); }
  if (dialogCheck.present) {
    if (dialogCheck.overlap.length) { view.ok = false; view.fails.push(`对话框提示被按键压住 ${JSON.stringify(dialogCheck.overlap)}`); }
    if (dialogCheck.bodyOverlap.length) { view.ok = false; view.fails.push(`对话框正文被按键压住 ${JSON.stringify(dialogCheck.bodyOverlap)}`); }
    if (!dialogCheck.advanced) { view.ok = false; view.fails.push('点按未推进/关闭对话框'); }
  } else { view.ok = false; view.fails.push('首房未见对话框，无法验证提示布局'); }
  if (!pauseCheck.entered) {
    view.ok = false; view.fails.push('暂停键未进入暂停');
    // 诊断：togglePause 在 dead/won/talking 时直接 return，把四个闸门状态记下来区分原因
    pauseCheck.diag = await page.evaluate(() => {
      const s = window.__playScene;
      return {
        dead: !!s.dead, won: !!s.won, talking: !!s.talking, panelOpen: !!s.panelOpen,
        touchEnabled: !!(s.touchCtl && s.touchCtl.enabled),
        hp: s.player ? s.player.hp : null, paused: !!s.paused,
      };
    });
  }
  if (pauseCheck.entered && !pauseCheck.resumed) { view.ok = false; view.fails.push('「继续游戏」卡片点按未恢复'); }
  out.views.push(view);
  if (!view.ok) out.errors.push(...view.fails.map((f) => `${v.tag} ${f}`));
  await page.screenshot({ path: join(SHOT, `${PREFIX}-hud-${v.tag}.png`) }).catch(() => {});
  console.log(v.tag, view.ok ? 'OK' : 'FAIL', JSON.stringify(view.fails));
  await ctx.close();
}
await browser.close();
out.passed = out.errors.length === 0;
writeFileSync(join(ROOT, IS_PAGES ? 'docs/audit/PLAYTEST-TOUCH-HUD-G5-37-PAGES.json' : 'docs/audit/PLAYTEST-TOUCH-HUD-G5-37.json'), JSON.stringify(out, null, 2));
console.log(out.passed ? 'TOUCH HUD PASS' : 'TOUCH HUD FAIL', out.errors.length);
process.exit(out.passed ? 0 : 1);
