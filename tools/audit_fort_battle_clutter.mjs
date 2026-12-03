/* G5-33 旧堡战斗房 debris / wreck 真实进门可见性审计。
 *
 * 用 __dbg.next() 走真实门，检查战斗房地面杂物和最深房重型残骸：
 * 屏幕包围盒、HUD 下沿、左右边缘、与 props / 彼此不重叠、数量符合房型。
 * 用法：node tools/audit_fort_battle_clutter.mjs
 * Pages：BASE_URL=https://elijah-lin-dancer.github.io/game-dev node tools/audit_fort_battle_clutter.mjs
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
const PREFIX = IS_PAGES ? 'g533-pages' : 'g533';
const VIEWPORTS = [{ w: 960, h: 540, tag: '960' }, { w: 640, h: 360, tag: '640' }, { w: 844, h: 390, tag: '844' }];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.css': 'text/css' };
const DEBRIS = ['fortDebrisBlade', 'fortDebrisChain', 'fortDebrisHelm', 'fortDebrisRubble'];
const WRECK = ['fortWreckCart', 'fortWreckRack', 'fortWreckMill'];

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
const intersects = (a, b) => a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y;
const safe = (b, cam) => b.x >= 30 && b.y >= 80 && b.right <= cam.w - 30 && b.bottom <= cam.h - 42;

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
    const g = window.__game;
    if (g.scene.isActive('play')) g.scene.stop('play');
    g.scene.start('play', { char: 'ninja', stage: { chapter: 'fort', chapterName: '旧堡', index: i }, difficulty: 'normal' });
  }, stage);
  await wait(page, (i) => {
    const s = window.__playScene;
    return !!(s && s.spec && s.spec.key === 'fort:' + i && window.__state && window.__state.stageKey === 'fort:' + i);
  }, stage, 15000);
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
      props: s.props.filter((p) => p.spr && p.spr.active).map((p) => ({ k: p.kind, b: box(p.spr) })),
      decor: s.decor.filter((d) => d.spr && d.spr.active && (/^fortDebris/.test(d.key) || /^fortWreck/.test(d.key))).map((d) => ({ k: d.key, x: Math.round(d.x), y: Math.round(d.y), b: box(d.spr), heavy: !!d.heavy })),
    };
  }).catch(async () => page.evaluate(() => {
    const s = window.__playScene;
    const cam = s.cameras.main;
    return {
      idx: window.__state.roomIdx, type: window.__state.roomType,
      cam: { x: Math.round(cam.scrollX), y: Math.round(cam.scrollY), w: cam.width, h: cam.height },
      player: { x: Math.round(s.player.x), y: Math.round(s.player.y) },
      props: [], decor: [],
    };
  }));
}

async function main() {
  const server = IS_PAGES ? null : await serve();
  const base = IS_PAGES ? BASE_URL : `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu', '--no-proxy-server'] });
  const out = { batch: 'G5-33', mode: IS_PAGES ? 'pages' : 'local', base, generatedAt: new Date().toISOString(), viewports: [], failures: [], errors: [] };
  const shotDir = join(ROOT, 'docs/revamp/playtest');
  mkdirSync(shotDir, { recursive: true });
  mkdirSync(join(ROOT, 'docs/audit'), { recursive: true });

  for (const vp of VIEWPORTS) {
    const { ctx, page, errors } = await openPage(browser, base, vp);
    const vpOut = { viewport: `${vp.w}x${vp.h}`, stages: 0, rooms: 0, battleRooms: 0, wreckRooms: 0, wreck: 0, debris: 0, errors: 0, roomErrors: 0, screenshots: [], roomRecords: [] };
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
        const debris = snap.decor.filter((d) => DEBRIS.includes(d.k));
        const wreck = snap.decor.filter((d) => WRECK.includes(d.k));
        const all = [...debris, ...wreck];
        const battle = snap.type === 'battle' || snap.type === 'elite';
        if (battle) {
          vpOut.battleRooms += 1;
          vpOut.debris += debris.length;
          vpOut.wreck += wreck.length;
          const codeIdx = snap.idx - 1; // __state.roomIdx 是展示序号，room.idx 从 0 起
          if (codeIdx === 3) {
            vpOut.wreckRooms += 1;
            if (wreck.length !== 1) issues.push('wreck ' + wreck.length);
          } else if (wreck.length !== 0) issues.push('unexpected wreck ' + wreck.length);
          const wantDebris = codeIdx === 0 ? 1 : 2;
          if (debris.length !== wantDebris) issues.push('debris ' + debris.length + ' != ' + wantDebris);
          for (const d of all) {
            const b = d.b;
            if (!safe(b, snap.cam)) issues.push('out of screen ' + d.k + '@' + b.x + ',' + b.y);
            if (snap.props.some((p) => intersects(b, p.b))) issues.push('overlaps prop ' + d.k);
          }
          for (let a = 0; a < all.length; a += 1) for (let b = a + 1; b < all.length; b += 1) {
            if (intersects(all[a].b, all[b].b)) issues.push('clutter overlap ' + all[a].k + '/' + all[b].k);
          }
        } else if (debris.length || wreck.length) {
          issues.push('unexpected clutter in ' + snap.type);
        }
        const codeIdx = snap.idx - 1;
        const isWreckRoom = battle && codeIdx === 3;
        const isDebrisRoom = battle && codeIdx === 1;
        const shot = (vp.tag === '960' && (isWreckRoom || isDebrisRoom)) || ((vp.tag === '640' || vp.tag === '844') && stage === 2 && (isWreckRoom || isDebrisRoom));
        if (shot) {
          const name = `${PREFIX}-${vp.tag}-fort-${stage}-${isWreckRoom ? 'wreck' : 'debris'}-${snap.idx}.png`;
          await page.screenshot({ path: join(shotDir, name) });
          vpOut.screenshots.push(name);
        }
        vpOut.roomRecords.push({ stage: 'fort:' + stage, idx: snap.idx, type: snap.type, cam: snap.cam, player: snap.player, debris, wreck, issues });
        if (issues.length) {
          vpOut.roomErrors += 1;
          vpOut.errors += issues.length;
          out.failures.push(`${vp.tag} fort:${stage} room${snap.idx} ${snap.type}: ${issues.join('; ')}`);
        }
      }
    }
    out.viewports.push(vpOut);
    out.errors.push(...errors);
    console.log(`${vp.tag}: stages=${vpOut.stages} rooms=${vpOut.rooms} battle=${vpOut.battleRooms} wreckRooms=${vpOut.wreckRooms} wreck=${vpOut.wreck} debris=${vpOut.debris} errors=${vpOut.errors}`);
    await ctx.close();
  }

  out.passed = out.errors.length === 0 && out.failures.length === 0;
  out.summary = {
    stages: out.viewports.reduce((n, v) => n + v.stages, 0),
    rooms: out.viewports.reduce((n, v) => n + v.rooms, 0),
    battleRooms: out.viewports.reduce((n, v) => n + v.battleRooms, 0),
    wreckRooms: out.viewports.reduce((n, v) => n + v.wreckRooms, 0),
    wreck: out.viewports.reduce((n, v) => n + v.wreck, 0),
    debris: out.viewports.reduce((n, v) => n + v.debris, 0),
    screenshots: out.viewports.reduce((n, v) => n + v.screenshots.length, 0),
  };
  writeFileSync(join(ROOT, IS_PAGES ? 'docs/audit/PLAYTEST-FORT-CLUTTER-PAGES-G5-33.json' : 'docs/audit/PLAYTEST-FORT-CLUTTER-G5-33.json'), JSON.stringify(out, null, 2) + '\n');
  console.log(`PASS=${out.passed} summary=${JSON.stringify(out.summary)}`);
  if (out.errors.length) console.log(out.errors.join('\n'));
  if (out.failures.length) console.log(out.failures.join('\n'));
  await browser.close();
  if (server) server.close();
  process.exit(out.passed ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(1); });
