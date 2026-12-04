/* G5-34 旧堡首房引路人真实进门可见性审计。
 *
 * 用 __dbg.next() 走主线旧堡 all rooms，检查：
 * 每关第一间恰好 1 个 guide NPC，且真实进门相机下在 HUD 安全区内；
 * 其余房间不应出现 guide。960 / 640 / 844 三视口；Pages 走线上同口径。
 * 用法：node tools/audit_fort_guides.mjs
 * Pages：BASE_URL=https://elijah-lin-dancer.github.io/game-dev node tools/audit_fort_guides.mjs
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
const PREFIX = IS_PAGES ? 'g534-pages' : 'g534';
const VIEWPORTS = [{ w: 960, h: 540, tag: '960' }, { w: 640, h: 360, tag: '640' }, { w: 844, h: 390, tag: '844' }];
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
const safeHud = (b, cam) => b.x >= 30 && b.y >= 145 && b.right <= cam.w - 30 && b.bottom <= cam.h - 42;

async function openPage(browser, base, vp) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });
  await page.goto(`${base}/index.html?debug=1`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await wait(page, () => window.__game && window.__chaptersData);
  await page.evaluate("localStorage.clear()");
  await page.reload({ waitUntil: 'domcontentloaded' });
  await wait(page, () => window.__game && window.__chaptersData);
  return { ctx, page, errors };
}

async function startStage(page, stage) {
  await page.evaluate((i) => {
    window.__GOD = true;
    const g = window.__game;
    ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
    g.scene.start('play', { char: 'ninja', stage: { chapter: 'fort', chapterName: '旧堡', index: i }, difficulty: 'normal' });
  }, stage);
  await wait(page, (i) => {
    const s = window.__playScene;
    return !!(s && s.spec && s.spec.key === 'fort:' + i && window.__state && window.__state.stageKey === 'fort:' + i);
  }, stage, 15000);
  await page.waitForTimeout(450);
}

async function startSpecial(page, id) {
  await page.evaluate((sid) => {
    window.__GOD = true;
    const g = window.__game;
    ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
    g.scene.start('play', { char: 'ninja', stage: { special: sid, chapterName: '旧堡', label: '试炼 · ' + sid, index: 1 }, difficulty: 'normal' });
  }, id);
  await wait(page, (sid) => {
    const s = window.__playScene;
    return !!(s && s.spec && s.spec.special && s.spec.special.id === sid);
  }, id, 15000);
  await page.waitForTimeout(450);
}

async function snapshot(page) {
  return page.evaluate(() => {
    const s = window.__playScene;
    const cam = s.cameras.main;
    const box = (spr) => {
      const b = spr.getBounds();
      return { x: Math.round(b.x - cam.scrollX), y: Math.round(b.y - cam.scrollY), w: Math.round(b.width), h: Math.round(b.height), right: Math.round(b.right - cam.scrollX), bottom: Math.round(b.bottom - cam.scrollY) };
    };
    return {
      idx: window.__state.roomIdx, type: window.__state.roomType,
      cam: { x: Math.round(cam.scrollX), y: Math.round(cam.scrollY), w: cam.width, h: cam.height },
      player: { x: Math.round(s.player.x), y: Math.round(s.player.y) },
      props: s.props.filter((p) => p.spr && p.spr.active).map((p) => ({ k: p.kind, type: p.type, b: box(p.spr) })),
    };
  }).catch(async () => page.evaluate(() => {
    const s = window.__playScene;
    const cam = s.cameras.main;
    return { idx: window.__state.roomIdx, type: window.__state.roomType, cam: { x: Math.round(cam.scrollX), y: Math.round(cam.scrollY), w: cam.width, h: cam.height }, player: { x: Math.round(s.player.x), y: Math.round(s.player.y) }, props: [] };
  }));
}

async function main() {
  const server = IS_PAGES ? null : await serve();
  const base = IS_PAGES ? BASE_URL : `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu', '--no-proxy-server'] });
  const out = { batch: 'G5-34', mode: IS_PAGES ? 'pages' : 'local', base, generatedAt: new Date().toISOString(), viewports: [], failures: [], errors: [] };
  const shotDir = join(ROOT, 'docs/revamp/playtest');
  mkdirSync(shotDir, { recursive: true });
  mkdirSync(join(ROOT, 'docs/audit'), { recursive: true });

  for (const vp of VIEWPORTS) {
    const { ctx, page, errors } = await openPage(browser, base, vp);
    const vpOut = { viewport: `${vp.w}x${vp.h}`, stages: 0, rooms: 0, guides: 0, firstRoomGuides: 0, specialRuns: 0, specialRooms: 0, specialGuides: 0, errors: 0, roomErrors: 0, screenshots: [], roomRecords: [], specialRecords: [] };
    const stages = IS_PAGES ? (vp.tag === '960' ? [1, 2, 3, 4, 5, 6] : [2]) : [1, 2, 3, 4, 5, 6];
    for (const stage of stages) {
      await startStage(page, stage);
      const plan = await page.evaluate("window.__dbg.plan()");
      vpOut.stages += 1;
      vpOut.rooms += plan.length;
      for (let i = 0; i < plan.length; i += 1) {
        if (i > 0) {
          const moved = await page.evaluate("window.__dbg.next()");
          if (!moved) { vpOut.errors += 1; out.failures.push(`${vp.tag} fort:${stage} next stopped at ${i}`); break; }
          await page.waitForTimeout(450);
        }
        await page.evaluate("window.__playScene.closePanel && window.__playScene.closePanel()");
        await page.waitForTimeout(220);
        const snap = await snapshot(page);
        const issues = [];
        const guides = snap.props.filter((p) => p.type === 'guide');
        vpOut.guides += guides.length;
        if (snap.idx === 1) {
          vpOut.firstRoomGuides += 1;
          if (guides.length !== 1) issues.push('first room guide ' + guides.length + ' != 1');
          for (const g of guides) {
            if (!safeHud(g.b, snap.cam)) issues.push('guide out of HUD safe ' + g.b.x + ',' + g.b.y + ',' + g.b.right + ',' + g.b.bottom);
          }
        } else if (guides.length) {
          issues.push('unexpected guide in room ' + snap.idx);
        }
        const shot = (vp.tag === '960' && snap.idx === 1) || ((vp.tag === '640' || vp.tag === '844') && stage === 2 && snap.idx === 1);
        if (shot) {
          const name = `${PREFIX}-${vp.tag}-fort-${stage}-guide-${snap.idx}.png`;
          await page.screenshot({ path: join(shotDir, name) });
          vpOut.screenshots.push(name);
        }
        vpOut.roomRecords.push({ stage: 'fort:' + stage, idx: snap.idx, type: snap.type, cam: snap.cam, player: snap.player, guides, issues });
        if (issues.length) {
          vpOut.roomErrors += 1;
          vpOut.errors += issues.length;
          out.failures.push(`${vp.tag} fort:${stage} room${snap.idx} ${snap.type}: ${issues.join('; ')}`);
        }
      }
    }
    for (const sid of ['cellar', 'fists']) {
      await startSpecial(page, sid);
      const plan = await page.evaluate("window.__dbg.plan()");
      await page.evaluate("window.__playScene.closePanel && window.__playScene.closePanel()");
      await page.waitForTimeout(220);
      const snap = await snapshot(page);
      const issues = [];
      const guides = snap.props.filter((p) => p.type === 'guide');
      vpOut.specialRuns += 1;
      vpOut.specialRooms += plan.length;
      vpOut.specialGuides += guides.length;
      if (guides.length !== 1) issues.push('special first room guide ' + guides.length + ' != 1');
      for (const g of guides) {
        if (!safeHud(g.b, snap.cam)) issues.push('special guide out of HUD safe ' + g.b.x + ',' + g.b.y + ',' + g.b.right + ',' + g.b.bottom);
      }
      const name = `${PREFIX}-${vp.tag}-special-${sid}-guide-1.png`;
      if (vp.tag === '960') {
        await page.screenshot({ path: join(shotDir, name) });
        vpOut.screenshots.push(name);
      }
      vpOut.specialRecords.push({ special: sid, plan, idx: snap.idx, type: snap.type, cam: snap.cam, guides, issues });
      if (issues.length) {
        vpOut.roomErrors += 1;
        vpOut.errors += issues.length;
        out.failures.push(`${vp.tag} ${sid} room${snap.idx} ${snap.type}: ${issues.join('; ')}`);
      }
    }
    out.viewports.push(vpOut);
    out.errors.push(...errors);
    console.log(`${vp.tag}: stages=${vpOut.stages} rooms=${vpOut.rooms} firstGuides=${vpOut.firstRoomGuides} guides=${vpOut.guides} specials=${vpOut.specialRuns}/${vpOut.specialGuides} errors=${vpOut.errors}`);
    await ctx.close();
  }

  out.passed = out.errors.length === 0 && out.failures.length === 0;
  out.summary = {
    stages: out.viewports.reduce((n, v) => n + v.stages, 0),
    rooms: out.viewports.reduce((n, v) => n + v.rooms, 0),
    firstRoomGuides: out.viewports.reduce((n, v) => n + v.firstRoomGuides, 0),
    guides: out.viewports.reduce((n, v) => n + v.guides, 0),
    specialRuns: out.viewports.reduce((n, v) => n + v.specialRuns, 0),
    specialRooms: out.viewports.reduce((n, v) => n + v.specialRooms, 0),
    specialGuides: out.viewports.reduce((n, v) => n + v.specialGuides, 0),
    screenshots: out.viewports.reduce((n, v) => n + v.screenshots.length, 0),
  };
  writeFileSync(join(ROOT, IS_PAGES ? 'docs/audit/PLAYTEST-FORT-GUIDES-PAGES-G5-34.json' : 'docs/audit/PLAYTEST-FORT-GUIDES-G5-34.json'), JSON.stringify(out, null, 2) + '\n');
  console.log(`PASS=${out.passed} summary=${JSON.stringify(out.summary)}`);
  if (out.errors.length) console.log(out.errors.join('\n'));
  if (out.failures.length) console.log(out.failures.join('\n'));
  await browser.close();
  if (server) server.close();
  process.exit(out.passed ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(1); });
