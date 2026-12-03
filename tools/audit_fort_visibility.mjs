/* G5-32 旧堡 gate / rest 真实进门可见性审计。
 *
 * 用法：node tools/audit_fort_visibility.mjs
 * 目的：用 __dbg.next() 走真实门，而不是 jumpType 从房中心生成；
 *       逐关检查 gate 机关、gate 火把、rest 篝火与铺盖/吊锅的屏幕包围盒。
 * 产物：docs/audit/PLAYTEST-FORT-VISIBILITY-G5-32.json、docs/revamp/playtest/g532-*。
 */
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PW = process.env.PLAYWRIGHT_PATH || '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const CHROME = process.env.CHROME_PATH || '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome';
const { chromium } = await import(PW);
const VIEWPORTS = [{ w: 960, h: 540, tag: '960' }, { w: 640, h: 360, tag: '640' }, { w: 844, h: 390, tag: '844' }];
const SHOT_STAGES = { 960: [1, 2, 3, 4, 5, 6], 640: [2], 844: [2] };
const BASE_URL = (process.env.BASE_URL || '').replace(/\/$/, '');
const IS_PAGES = !!BASE_URL;
const PREFIX = IS_PAGES ? 'g532-pages' : 'g532';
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
const rect = (b) => ({ x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), right: Math.round(b.x + b.width), bottom: Math.round(b.y + b.height) });
const intersects = (a, b) => a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y;
const safe = (b, cam) => b.x >= 30 && b.y >= 80 && b.right <= cam.w - 30 && b.bottom <= cam.h - 42;

async function openPage(browser, base, vp) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });
  await page.goto(`${base}/index.html?debug=1`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await wait(page, () => window.__game && window.__chaptersData && window.__worldData);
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
  await page.waitForTimeout(500);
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
      player: { x: Math.round(s.player.x), y: Math.round(s.player.y), sx: Math.round(s.player.x - cam.scrollX), sy: Math.round(s.player.y - cam.scrollY) },
      cam: { x: Math.round(cam.scrollX), y: Math.round(cam.scrollY), w: cam.width, h: cam.height },
      props: s.props.filter((p) => p.kind === 'gate' || p.kind === 'rest').map((p) => ({ k: p.kind, x: Math.round(p.spr.x), y: Math.round(p.spr.y), b: box(p.spr) })),
      decor: s.decor.filter((d) => ['fortTorch', 'fortBedroll', 'fortCampPot'].includes(d.key)).map((d) => ({ k: d.key, x: Math.round(d.x), y: Math.round(d.y), b: box(d.spr) })),
    };
  });
}

async function main() {
  const server = IS_PAGES ? null : await serve();
  const base = IS_PAGES ? BASE_URL : `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu', '--no-proxy-server'] });
  const out = { batch: 'G5-32', mode: IS_PAGES ? 'pages' : 'local', base, generatedAt: new Date().toISOString(), viewports: [], failures: [], errors: [] };
  const shotDir = join(ROOT, 'docs/revamp/playtest');
  mkdirSync(shotDir, { recursive: true });
  mkdirSync(join(ROOT, 'docs/audit'), { recursive: true });

  for (const vp of VIEWPORTS) {
    const { ctx, page, errors } = await openPage(browser, base, vp);
    const vpOut = { viewport: `${vp.w}x${vp.h}`, stages: 0, rooms: 0, gateRooms: 0, restRooms: 0, gate: 0, torch: 0, bedroll: 0, pot: 0, errors: 0, roomErrors: 0, screenshots: [], roomRecords: [] };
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
        await page.waitForTimeout(250);
        const snap = await snapshot(page);
        const issues = [];
        const gateProps = snap.props.filter((p) => p.k === 'gate');
        const restProps = snap.props.filter((p) => p.k === 'rest');
        const torches = snap.decor.filter((d) => d.k === 'fortTorch');
        const bedrolls = snap.decor.filter((d) => d.k === 'fortBedroll');
        const pots = snap.decor.filter((d) => d.k === 'fortCampPot');
        if (snap.type === 'gate') {
          vpOut.gateRooms += 1; vpOut.gate += gateProps.length; vpOut.torch += torches.length;
          if (gateProps.length !== 1) issues.push('gate prop ' + gateProps.length);
          if (torches.length !== 2) issues.push('torches ' + torches.length);
          for (const p of [...gateProps, ...torches]) if (!safe(p.b, snap.cam)) issues.push('out of screen ' + p.k + '@' + p.b.x + ',' + p.b.y);
          if (gateProps[0] && torches.some((t) => intersects(t.b, gateProps[0].b))) issues.push('torch intersects gate');
          if (torches.length === 2 && intersects(torches[0].b, torches[1].b)) issues.push('torches intersect');
          await page.screenshot({ path: join(shotDir, `${PREFIX}-${vp.tag}-fort-${stage}-gate-${snap.idx}.png`) });
          vpOut.screenshots.push(`${PREFIX}-${vp.tag}-fort-${stage}-gate-${snap.idx}.png`);
          const pulled = await page.evaluate("window.__dbg.pull()");
          const gate = await page.evaluate("window.__dbg.gate()");
          if (pulled !== 'ok' || !gate.open) issues.push('gate pull failed ' + pulled + ' open=' + gate.open);
        } else if (snap.type === 'rest') {
          vpOut.restRooms += 1; vpOut.bedroll += bedrolls.length; vpOut.pot += pots.length;
          if (restProps.length !== 1) issues.push('rest prop ' + restProps.length);
          if (bedrolls.length !== 1) issues.push('bedroll ' + bedrolls.length);
          if (pots.length !== 1) issues.push('pot ' + pots.length);
          for (const p of [...restProps, ...bedrolls, ...pots]) if (!safe(p.b, snap.cam)) issues.push('out of screen ' + p.k + '@' + p.b.x + ',' + p.b.y);
          if (restProps[0] && bedrolls.some((d) => intersects(d.b, restProps[0].b))) issues.push('bedroll intersects fire');
          if (restProps[0] && pots.some((d) => intersects(d.b, restProps[0].b))) issues.push('pot intersects fire');
          if (bedrolls[0] && pots[0] && intersects(bedrolls[0].b, pots[0].b)) issues.push('bedroll intersects pot');
          await page.screenshot({ path: join(shotDir, `${PREFIX}-${vp.tag}-fort-${stage}-rest-${snap.idx}.png`) });
          vpOut.screenshots.push(`${PREFIX}-${vp.tag}-fort-${stage}-rest-${snap.idx}.png`);
          await page.evaluate("window.__playScene.closePanel && window.__playScene.closePanel()");
          const panel = await page.evaluate(() => {
            const s = window.__playScene;
            const p = s.props.find((x) => x.kind === 'rest');
            if (!p) return null;
            s.player.setPosition(p.spr.x, p.spr.y + 30);
            s.interact();
            return s.panel ? { type: (s.panel.prop && s.panel.prop.type) || '?', opts: s.panel.options.map((o) => o.label) } : null;
          });
          if (!panel || panel.type !== 'rest') issues.push('rest interaction ' + JSON.stringify(panel));
          await page.evaluate("window.__playScene.closePanel && window.__playScene.closePanel()");
        }
        const record = { stage: 'fort:' + stage, idx: snap.idx, type: snap.type, cam: snap.cam, player: snap.player, gate: gateProps, rest: restProps, torches, bedrolls, pots, issues };
        vpOut.roomRecords.push(record);
        if (issues.length) {
          vpOut.roomErrors += 1; vpOut.errors += issues.length;
          out.failures.push(`${vp.tag} fort:${stage} room${snap.idx} ${snap.type}: ${issues.join('; ')}`);
        }
      }
    }
    out.viewports.push(vpOut);
    out.errors.push(...errors);
    console.log(`${vp.tag}: stages=${vpOut.stages} rooms=${vpOut.rooms} gate=${vpOut.gate} torch=${vpOut.torch} rest=${vpOut.restRooms} bedroll=${vpOut.bedroll} pot=${vpOut.pot} errors=${vpOut.errors}`);
    await ctx.close();
  }

  out.passed = out.errors.length === 0 && out.failures.length === 0;
  out.summary = {
    stages: out.viewports.reduce((n, v) => n + v.stages, 0), rooms: out.viewports.reduce((n, v) => n + v.rooms, 0),
    gateRooms: out.viewports.reduce((n, v) => n + v.gateRooms, 0),
    restRooms: out.viewports.reduce((n, v) => n + v.restRooms, 0),
    screenshots: out.viewports.reduce((n, v) => n + v.screenshots.length, 0),
  };
  writeFileSync(join(ROOT, IS_PAGES ? 'docs/audit/PLAYTEST-FORT-VISIBILITY-PAGES-G5-32.json' : 'docs/audit/PLAYTEST-FORT-VISIBILITY-G5-32.json'), JSON.stringify(out, null, 2) + '\n');
  console.log(`PASS=${out.passed} summary=${JSON.stringify(out.summary)}`);
  if (out.errors.length) console.log(out.errors.join('\n'));
  if (out.failures) console.log(out.failures.join('\n'));
  await browser.close();
  if (server) server.close();
  process.exit(out.passed ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(1); });
