/* G5-35 全章节功能房摆件真实进门可见性审计。
 *
 * 覆盖 6 章 36 关全部房间，检查宝箱 / 石龛 / 商店整组 / 休息篝火是否在
 * 按真实门方向进门后的相机里完整可见（HUD 下沿、左右边、顶栏）。
 * 用法：node tools/audit_room_props.mjs
 * Pages：BASE_URL=https://elijah-lin-dancer.github.io/game-dev node tools/audit_room_props.mjs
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
const PREFIX = IS_PAGES ? 'g535-pages' : 'g535';
const VIEWPORTS_ALL = [{ w: 960, h: 540, tag: '960' }, { w: 640, h: 360, tag: '640' }, { w: 844, h: 390, tag: '844' }];
// G5-38：支持按视口 / 章节切片重跑，默认仍是三视口全量。
const VIEWPORTS = process.env.VP ? VIEWPORTS_ALL.filter((v) => process.env.VP.split(',').includes(v.tag)) : VIEWPORTS_ALL;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.css': 'text/css' };

// 只看功能房摆件；guide 归 G5-34 审计，杂物 / 残骸归 G5-33。
// shop 是「摊主 + 三件悬浮货」，货架在 props 里 type=weapon/heal/key、kind=shelf。
const WANT = { shop: 4, shrine: 1, treasure: 1, rest: 1, gate: 1 };
const pickProps = (type, props) => {
  if (type === 'shop') return props.filter((p) => p.t === 'vendor' || p.k === 'shelf');
  if (type === 'shrine') return props.filter((p) => p.t === 'shrine');
  if (type === 'treasure') return props.filter((p) => p.t === 'treasure');
  if (type === 'rest') return props.filter((p) => p.t === 'rest');
  if (type === 'gate') return props.filter((p) => p.t === 'gate');
  return [];
};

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
const safe = (b, cam) => b.x >= 28 && b.y >= 78 && b.right <= cam.w - 28 && b.bottom <= cam.h - 40;

async function openPage(browser, base, vp) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });
  // Pages 部署窗口里入口可能短暂 404（旧 index 指向已删除的 bundle）；
  // 这里最多重试 3 次，避免整轮审计被一次部署抖动打断。
  for (let attempt = 1; attempt <= 3; attempt++) {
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
  await wait(page, () => window.__game && window.__chaptersData);
  await page.evaluate("localStorage.clear()");
  await page.reload({ waitUntil: 'domcontentloaded' });
  await wait(page, () => window.__game && window.__chaptersData);
  return { ctx, page, errors };
}

// 相机 lerp 未收敛时测出的 bbox 会随取样时刻抖动（1~2px），
// 这里等到 scroll 连续 3 帧不动，测量与截图就落在同一帧上。
async function settleCamera(page) {
  await page
    .evaluate(async () => {
      const cam = window.__playScene.cameras.main;
      let last = null;
      let stable = 0;
      for (let i = 0; i < 60; i++) {
        await new Promise((r) => requestAnimationFrame(r));
        const key = `${cam.scrollX},${cam.scrollY}`;
        if (key === last) stable++;
        else {
          stable = 0;
          last = key;
        }
        if (stable >= 3) break;
      }
    })
    .catch(() => {});
}

async function clearPanels(page) {
  for (let i = 0; i < 8; i += 1) {
    const open = await page.evaluate("()=>!!(window.__playScene && window.__playScene.panelOpen)");
    if (!open) { await page.waitForTimeout(120); const again = await page.evaluate("()=>!!(window.__playScene && window.__playScene.panelOpen)"); if (!again) return; }
    await page.evaluate("()=>window.__dbg.chooseIdx(0)");
    await page.waitForTimeout(220);
  }
}

async function startStage(page, chapter, chapterName, stage) {
  await page.evaluate((a) => {
    window.__GOD = true;
    const g = window.__game;
    ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
    g.scene.start('play', { char: 'ninja', stage: { chapter: a.id, chapterName: a.name, index: a.i }, difficulty: 'normal' });
  }, { id: chapter, name: chapterName, i: stage });
  await wait(page, (a) => {
    const s = window.__playScene;
    return !!(s && s.spec && s.spec.key === a.id + ':' + a.i && window.__state && window.__state.stageKey === a.id + ':' + a.i);
  }, { id: chapter, i: stage }, 15000);
  await page.waitForTimeout(420);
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
      props: s.props.filter((p) => p.spr && p.spr.active).map((p) => ({ t: p.type, k: p.kind, b: box(p.spr) })),
    };
  });
}

async function main() {
  const server = IS_PAGES ? null : await serve();
  const base = IS_PAGES ? BASE_URL : `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu', '--no-proxy-server'] });
  const out = { batch: 'G5-35', mode: IS_PAGES ? 'pages' : 'local', base, generatedAt: new Date().toISOString(), viewports: [], failures: [], errors: [] };
  const shotDir = join(ROOT, 'docs/revamp/playtest');
  mkdirSync(shotDir, { recursive: true });
  mkdirSync(join(ROOT, 'docs/audit'), { recursive: true });

  for (const vp of VIEWPORTS) {
    const { ctx, page, errors } = await openPage(browser, base, vp);
    let chapters = await page.evaluate(() => window.__chaptersData.chapters.map((c) => ({ id: c.id, name: c.name, stages: c.stages })));
    if (process.env.CH) chapters = chapters.filter((c) => process.env.CH.split(',').includes(c.id));
    const vpOut = { viewport: `${vp.w}x${vp.h}`, chapters: 0, stages: 0, rooms: 0, functionalRooms: 0, props: 0, byType: {}, errors: 0, roomErrors: 0, screenshots: [], roomRecords: [] };
    // Pages 只跑首关 + 960 全量，控制线上运行时间；本地三视口全量。
    const limitStage = IS_PAGES && vp.tag !== '960' ? 1 : 0;
    for (const c of chapters) {
      vpOut.chapters += 1;
      const last = limitStage ? Math.min(limitStage, c.stages) : c.stages;
      for (let stage = 1; stage <= last; stage += 1) {
        await startStage(page, c.id, c.name, stage);
        const plan = await page.evaluate("window.__dbg.plan()");
        vpOut.stages += 1;
        vpOut.rooms += plan.length;
        for (let i = 0; i < plan.length; i += 1) {
          if (i > 0) {
            const moved = await page.evaluate("window.__dbg.next()");
            if (!moved) { vpOut.errors += 1; out.failures.push(`${vp.tag} ${c.id}:${stage} next stopped at ${i}`); break; }
            await page.waitForTimeout(320);
          }
          await page.evaluate("window.__playScene.closePanel && window.__playScene.closePanel()");
          await page.waitForTimeout(260);
          // 天赋面板会盖住截图；先清干净再测量 + 拍照，保证证据和断言同一帧。
          await clearPanels(page);
          await settleCamera(page);
          const snap = await snapshot(page);
          const want = WANT[snap.type];
          const issues = [];
          const props = want ? pickProps(snap.type, snap.props) : [];
          if (want) {
            vpOut.functionalRooms += 1;
            vpOut.props += props.length;
            vpOut.byType[snap.type] = (vpOut.byType[snap.type] || 0) + 1;
            if (props.length !== want) issues.push(`${snap.type} props ${props.length} != ${want}`);
            for (const p of props) {
              if (!safe(p.b, snap.cam)) issues.push(`out of screen ${p.t}@${p.b.x},${p.b.y},${p.b.right},${p.b.bottom}`);
            }
            // 商店三件货必须和摊主同屏：整组最左到最右不能超过一个屏宽。
            if (snap.type === 'shop' && props.length) {
              const rights = props.map((p) => p.b.right);
              const lefts = props.map((p) => p.b.x);
              if (Math.max(...rights) - Math.min(...lefts) > snap.cam.w) issues.push('shop cluster wider than screen');
            }
          } else if (props.length) {
            issues.push('unexpected functional props in ' + snap.type);
          }
          const shot = want && (
            (vp.tag === '960' && stage === 1 && ['shop', 'shrine', 'treasure', 'rest'].includes(snap.type)) ||
            ((vp.tag === '640' || vp.tag === '844') && stage === 1 && (
              (c.id === 'bamboo' && snap.type === 'shop') ||
              (c.id === 'desert' && snap.type === 'shop') ||
              (c.id === 'sunken' && snap.type === 'shrine') ||
              (c.id === 'lava' && snap.type === 'rest')
            ))
          );
          if (shot) {
            const name = `${PREFIX}-${vp.tag}-${c.id}-${stage}-${snap.type}-${snap.idx}.png`;
            await page.screenshot({ path: join(shotDir, name) });
            vpOut.screenshots.push(name);
          }
          vpOut.roomRecords.push({ stage: `${c.id}:${stage}`, idx: snap.idx, type: snap.type, cam: snap.cam, props: props.map((p) => ({ t: p.t, b: p.b })), issues });
          if (issues.length) {
            vpOut.roomErrors += 1;
            vpOut.errors += issues.length;
            out.failures.push(`${vp.tag} ${c.id}:${stage} room${snap.idx} ${snap.type}: ${issues.join('; ')}`);
          }
        }
      }
    }
    out.viewports.push(vpOut);
    out.errors.push(...errors);
    console.log(`${vp.tag}: chapters=${vpOut.chapters} stages=${vpOut.stages} rooms=${vpOut.rooms} functional=${vpOut.functionalRooms} props=${vpOut.props} errors=${vpOut.errors} ${JSON.stringify(vpOut.byType)}`);
    await ctx.close();
  }

  out.passed = out.errors.length === 0 && out.failures.length === 0;
  out.summary = {
    chapters: out.viewports.reduce((n, v) => n + v.chapters, 0),
    stages: out.viewports.reduce((n, v) => n + v.stages, 0),
    rooms: out.viewports.reduce((n, v) => n + v.rooms, 0),
    functionalRooms: out.viewports.reduce((n, v) => n + v.functionalRooms, 0),
    props: out.viewports.reduce((n, v) => n + v.props, 0),
    screenshots: out.viewports.reduce((n, v) => n + v.screenshots.length, 0),
  };
  // G5-38：切片重跑写独立文件，避免覆盖 G5-35 全量基线。
  const slice = [process.env.VP ? 'vp' + process.env.VP.replace(/,/g, '-') : '', process.env.CH ? 'ch' + process.env.CH.replace(/,/g, '-') : ''].filter(Boolean).join('-');
  const baseFile = IS_PAGES ? 'docs/audit/PLAYTEST-ROOM-PROPS-PAGES-G5-35.json' : 'docs/audit/PLAYTEST-ROOM-PROPS-G5-35.json';
  const file = slice ? baseFile.replace('.json', `-${slice}.json`) : baseFile;
  writeFileSync(join(ROOT, file), JSON.stringify(out, null, 2) + '\n');
  console.log(`PASS=${out.passed} summary=${JSON.stringify(out.summary)}`);
  if (out.errors.length) console.log(out.errors.join('\n'));
  if (out.failures.length) console.log(out.failures.slice(0, 40).join('\n'));
  await browser.close();
  if (server) server.close();
  process.exit(out.passed ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(1); });
