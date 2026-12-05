/* G5-36 引路人真实进门可见性审计（主线全量 + 7 个隐藏 / 条件关）。
 *
 * 口径：
 *  - 每关只检查第 1 房（玩家进入关卡时看到的那一间）；首领单房关（final:1）豁免。
 *  - 用「人物名义 48px 框」（以脚点为中心）判定，剔除 3D 立绘帧里的透明留白；
 *    贴图原始 bbox 仍记录在 JSON 里，仅作对照，不参与判定。
 *  - 安全线：left>=120（避开左上武器栏）、top>=145（避开顶栏与文字行）、
 *    right<=cam.w-30、bottom<=cam.h-42（避开底部操作提示）。
 *  - 另跑 darkhall / mirror / ashfall / kunai / fists / poor / speedrun 七个特殊关的首房。
 *
 * 用法：node tools/audit_special_guides.mjs
 * Pages：BASE_URL=https://elijah-lin-dancer.github.io/game-dev node tools/audit_special_guides.mjs
 */
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PW = process.env.PLAYWRIGHT_PATH || '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const CHROME = process.env.CHROME_PATH || '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome';
const { chromium } = await import(PW);
const BASE_URL = (process.env.BASE_URL || '').replace(/\/$/, '');
const IS_PAGES = !!BASE_URL;
const PREFIX = IS_PAGES ? 'g536-pages' : 'g536';
const VIEWPORTS = [{ w: 960, h: 540, tag: '960' }, { w: 640, h: 360, tag: '640' }, { w: 844, h: 390, tag: '844' }];
const SPECIALS = ['darkhall', 'mirror', 'ashfall', 'kunai', 'fists', 'poor', 'speedrun'];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.css': 'text/css' };

function serve() {
  return new Promise((done) => {
    const server = createServer((req, res) => {
      const raw = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = raw === '/' ? '/index.html' : raw;
      const file = resolve(join(ROOT, normalize(rel)));
      if (!file.startsWith(ROOT + '/') || !existsSync(file) || !statSync(file).isFile()) {
        res.writeHead(404); res.end('not found'); return;
      }
      res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
      createReadStream(file).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => done(server));
  });
}

const wait = (page, fn, arg = null, ms = 20000) => page.waitForFunction(fn, arg, { timeout: ms });

async function openPage(browser, base, vp) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });
  // Pages 部署窗口里入口可能短暂 404；最多重试 3 次，避免整轮审计被一次部署抖动打断。
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    await page.goto(`${base}/index.html?debug=1`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    try {
      await wait(page, () => !!window.__game && !!window.__chaptersData);
      break;
    } catch (err) {
      if (attempt === 3) throw err;
      await page.waitForTimeout(4000);
      await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
    }
  }
  await page.evaluate('localStorage.clear()');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await wait(page, () => window.__game && window.__chaptersData);
  return { ctx, page, errors };
}

async function settleCamera(page) {
  await page.evaluate(async () => {
    const cam = window.__playScene.cameras.main;
    let last = null;
    let stable = 0;
    for (let i = 0; i < 60; i += 1) {
      await new Promise((r) => requestAnimationFrame(r));
      const key = `${cam.scrollX},${cam.scrollY}`;
      if (key === last) stable += 1;
      else { stable = 0; last = key; }
      if (stable >= 3) break;
    }
  }).catch(() => {});
}

async function clearPanels(page) {
  for (let i = 0; i < 8; i += 1) {
    const open = await page.evaluate('()=>!!(window.__playScene && window.__playScene.panelOpen)');
    if (!open) {
      await page.waitForTimeout(120);
      const again = await page.evaluate('()=>!!(window.__playScene && window.__playScene.panelOpen)');
      if (!again) return;
    }
    await page.evaluate('()=>window.__dbg.chooseIdx(0)');
    await page.waitForTimeout(220);
  }
}

async function startStage(page, id, name, stage) {
  await page.evaluate((a) => {
    window.__GOD = true;
    const g = window.__game;
    ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) { /* 未启动 */ } });
    g.scene.start('play', { char: 'ninja', stage: { chapter: a.id, chapterName: a.name, index: a.i }, difficulty: 'normal' });
  }, { id, name, i: stage });
  await wait(page, (a) => {
    const s = window.__playScene;
    return !!(s && s.spec && s.spec.key === a.id + ':' + a.i && window.__state && window.__state.stageKey === a.id + ':' + a.i);
  }, { id, i: stage }, 15000);
  await page.waitForTimeout(420);
}

async function startSpecial(page, sid) {
  await page.evaluate((id) => {
    window.__GOD = true;
    const g = window.__game;
    ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) { /* 未启动 */ } });
    g.scene.start('play', { char: 'ninja', stage: { special: id, chapterName: '试炼', label: '试炼 · ' + id, index: 1 }, difficulty: 'normal' });
  }, sid);
  await wait(page, (id) => {
    const s = window.__playScene;
    return !!(s && s.spec && s.spec.special && s.spec.special.id === id);
  }, sid, 15000);
  await page.waitForTimeout(420);
}

/* 人物名义框：48×48，以脚点为中心；同时保留贴图 bbox 作对照。 */
async function guideSnap(page) {
  return page.evaluate(() => {
    const s = window.__playScene;
    const cam = s.cameras.main;
    const g = s.props.find((p) => p.type === 'guide');
    if (!g || !g.spr || !g.spr.active) {
      return { idx: window.__state.roomIdx, type: window.__state.roomType, cam: { w: cam.width, h: cam.height }, guide: null };
    }
    const b = g.spr.getBounds();
    const cx = g.spr.x - cam.scrollX;
    const cy = g.spr.y - cam.scrollY;
    return {
      idx: window.__state.roomIdx,
      type: window.__state.roomType,
      cam: { x: Math.round(cam.scrollX), y: Math.round(cam.scrollY), w: cam.width, h: cam.height },
      guide: {
        tex: g.spr.texture.key,
        cx: Math.round(cx),
        cy: Math.round(cy),
        nominal: {
          x: Math.round(cx - 24), y: Math.round(cy - 24), right: Math.round(cx + 24), bottom: Math.round(cy + 24),
        },
        art: {
          x: Math.round(b.x - cam.scrollX), y: Math.round(b.y - cam.scrollY), w: Math.round(b.width), h: Math.round(b.height),
          right: Math.round(b.right - cam.scrollX), bottom: Math.round(b.bottom - cam.scrollY),
        },
      },
    };
  });
}

const safeGuide = (n, cam) => n.x >= 120 && n.y >= 145 && n.right <= cam.w - 30 && n.bottom <= cam.h - 42;

async function main() {
  const server = IS_PAGES ? null : await serve();
  const base = IS_PAGES ? BASE_URL : `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu', '--no-proxy-server'] });
  const out = { batch: 'G5-36', mode: IS_PAGES ? 'pages' : 'local', base, generatedAt: new Date().toISOString(), viewports: [], failures: [], errors: [] };
  const shotDir = join(ROOT, 'docs/revamp/playtest');
  mkdirSync(shotDir, { recursive: true });
  mkdirSync(join(ROOT, 'docs/audit'), { recursive: true });

  for (const vp of VIEWPORTS) {
    const { ctx, page, errors } = await openPage(browser, base, vp);
    const chapters = await page.evaluate(() => window.__chaptersData.chapters.map((c) => ({ id: c.id, name: c.name, stages: c.stages })));
    const vpOut = {
      viewport: `${vp.w}x${vp.h}`, chapters: 0, mainlineStages: 0, mainlineGuides: 0,
      specialRuns: 0, specialGuides: 0, errors: 0, screenshots: [], records: [], specialRecords: [],
    };
    for (const c of chapters) {
      vpOut.chapters += 1;
      for (let stage = 1; stage <= c.stages; stage += 1) {
        await startStage(page, c.id, c.name, stage);
        const plan = await page.evaluate('window.__dbg.plan()');
        await clearPanels(page);
        await settleCamera(page);
        const snap = await guideSnap(page);
        const issues = [];
        // 首领单房关没有引路人（spawnRoomProps 对 isBoss 房间提前返回）。
        const expect = plan.length === 1 ? 0 : 1;
        vpOut.mainlineStages += 1;
        vpOut.mainlineGuides += snap.guide ? 1 : 0;
        if ((snap.guide ? 1 : 0) !== expect) issues.push(`guide count ${snap.guide ? 1 : 0} != ${expect}`);
        if (snap.guide && !safeGuide(snap.guide.nominal, snap.cam)) {
          const n = snap.guide.nominal;
          issues.push(`guide out of safe ${n.x},${n.y},${n.right},${n.bottom}`);
        }
        const shot = snap.guide && (
          (vp.tag === '960' && stage === 1) ||
          ((vp.tag === '640' || vp.tag === '844') && stage === 1 && (c.id === 'bamboo' || c.id === 'fort'))
        );
        if (shot) {
          const name = `${PREFIX}-${vp.tag}-${c.id}-${stage}-guide-1.png`;
          await page.screenshot({ path: join(shotDir, name) });
          vpOut.screenshots.push(name);
        }
        vpOut.records.push({ stage: `${c.id}:${stage}`, rooms: plan.length, idx: snap.idx, type: snap.type, cam: snap.cam, guide: snap.guide, issues });
        if (issues.length) {
          vpOut.errors += issues.length;
          out.failures.push(`${vp.tag} ${c.id}:${stage} room${snap.idx} ${snap.type}: ${issues.join('; ')}`);
        }
      }
    }
    for (const sid of SPECIALS) {
      await startSpecial(page, sid);
      const plan = await page.evaluate('window.__dbg.plan()');
      await clearPanels(page);
      await settleCamera(page);
      const snap = await guideSnap(page);
      const issues = [];
      const expect = plan.length === 1 ? 0 : 1;
      vpOut.specialRuns += 1;
      vpOut.specialGuides += snap.guide ? 1 : 0;
      if ((snap.guide ? 1 : 0) !== expect) issues.push(`special guide count ${snap.guide ? 1 : 0} != ${expect}`);
      if (snap.guide && !safeGuide(snap.guide.nominal, snap.cam)) {
        const n = snap.guide.nominal;
        issues.push(`special guide out of safe ${n.x},${n.y},${n.right},${n.bottom}`);
      }
      const shotSpecial = vp.tag === '960' || (vp.tag !== '960' && ['ashfall', 'poor', 'speedrun'].includes(sid));
      if (shotSpecial && snap.guide) {
        const name = `${PREFIX}-${vp.tag}-special-${sid}-guide-1.png`;
        await page.screenshot({ path: join(shotDir, name) });
        vpOut.screenshots.push(name);
      }
      vpOut.specialRecords.push({ special: sid, rooms: plan.length, idx: snap.idx, type: snap.type, cam: snap.cam, guide: snap.guide, issues });
      if (issues.length) {
        vpOut.errors += issues.length;
        out.failures.push(`${vp.tag} ${sid} room${snap.idx} ${snap.type}: ${issues.join('; ')}`);
      }
    }
    out.viewports.push(vpOut);
    out.errors.push(...errors);
    console.log(`${vp.tag}: stages=${vpOut.mainlineStages} guides=${vpOut.mainlineGuides} specials=${vpOut.specialRuns}/${vpOut.specialGuides} errors=${vpOut.errors}`);
    await ctx.close();
  }

  out.passed = out.errors.length === 0 && out.failures.length === 0;
  out.summary = {
    stages: out.viewports.reduce((n, v) => n + v.mainlineStages, 0),
    mainlineGuides: out.viewports.reduce((n, v) => n + v.mainlineGuides, 0),
    specialRuns: out.viewports.reduce((n, v) => n + v.specialRuns, 0),
    specialGuides: out.viewports.reduce((n, v) => n + v.specialGuides, 0),
    screenshots: out.viewports.reduce((n, v) => n + v.screenshots.length, 0),
  };
  const file = IS_PAGES ? 'docs/audit/PLAYTEST-SPECIAL-GUIDES-PAGES-G5-36.json' : 'docs/audit/PLAYTEST-SPECIAL-GUIDES-G5-36.json';
  writeFileSync(join(ROOT, file), JSON.stringify(out, null, 2) + '\n');
  console.log(`PASS=${out.passed} summary=${JSON.stringify(out.summary)}`);
  if (!out.passed) {
    out.failures.slice(0, 20).forEach((f) => console.log('  FAIL ' + f));
    process.exitCode = 1;
  }
  await browser.close();
  if (server) server.close();
}

main();
