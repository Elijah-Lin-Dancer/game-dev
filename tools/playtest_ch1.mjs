/* 第一章实机输入试点：真实键盘移动 / 攻击 / 过门 / 天赋选择；不调用 __dbg.next() / __dbg.win()。
 * 用法：node tools/playtest_ch1.mjs --stages=1
 * 产物：docs/audit/PLAYTEST-CH1.json + docs/revamp/playtest/ 截图。
 */
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PW = process.env.PLAYWRIGHT_PATH || '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const TILE = 32, COLS = 24, ROWS = 26;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const args = process.argv.slice(2);
const opt = (name, dflt) => { const a = args.find((x) => x.startsWith('--' + name + '=')); return a ? a.split('=')[1] : dflt; };
const CHAPTER = opt('chapter', 'bamboo');
// --stages=N 保留旧语义（从 --start 起跑 N 关）；--start / --end 用于单章分段回归。
const START = Math.max(1, Number(opt('start', 1)) || 1);
const STAGES = Math.max(1, Math.min(5, Number(opt('stages', 5)) || 5));
const END = Math.max(START, Math.min(6, Number(opt('end', START + STAGES - 1)) || (START + STAGES - 1)));
// --selftest：只跑纯函数，不启浏览器。
if (process.argv.includes('--selftest')) {
  const cases = [
    [{ roomType: 'shop', hp: 8, maxHp: 20, coins: 6, labels: ['武器 · 苦无 · 10 金币', '回血 +6 · 4 金币', '钥匙 ×1 · 5 金币', '离开'] }, true, 1],
    [{ roomType: 'shop', hp: 8, maxHp: 20, coins: 3, labels: ['回血 +6 · 4 金币', '离开'] }, false, 0],
    [{ roomType: 'shop', hp: 18, maxHp: 20, coins: 9, labels: ['回血 +6 · 4 金币', '离开'] }, false, 0],
    [{ roomType: 'shop', hp: 4, maxHp: 20, coins: 9, labels: ['武器 · 苦无 · 10 金币', '离开'] }, false, -1],
    [{ roomType: 'rest', hp: 4, maxHp: 20, coins: 9, labels: ['回血 +6 · 2 金币', '离开'] }, false, -1],
  ];
  let bad = 0;
  cases.forEach(([inp, wantBuy, wantIdx], i) => {
    const got = shopDecision(inp);
    const ok = got.buy === wantBuy && got.idx === wantIdx;
    if (!ok) bad += 1;
    console.log(`case ${i + 1}: ${ok ? 'PASS' : 'FAIL'} buy=${got.buy} idx=${got.idx} (want ${wantBuy}/${wantIdx})`);
  });
  console.log(bad ? `SELFTEST FAIL ${bad}` : 'SELFTEST OK 5/5');
  process.exit(bad ? 1 : 0);
}

// BATCH121 / G5-83：单次尝试的时限改为「按该关房间数给预算」——每间房 30s（房间数读 web/data/chapters.json 的 rooms[stage-1]），
// 最低 120s；仍可用 --stageTime=<ms> 显式覆盖（固定值）。旧口径「150s 一刀切」是防挂死护栏被当成了难度判据：
// 章节越靠后房间越多（竹林 6 / 旧堡 7 / 沙海 8 / 沉水 8 / 熔岩 10），固定 150s 会把「房间多」误判成「卡住」。
const STAGE_TIME_OPT = opt('stageTime', '');
const ROOM_BUDGET_MS = Number(opt('roomBudget', 30000)) || 30000;
let CHAPTER_ROOMS = [];
function stageBudgetMs(stageIndex) {
  if (STAGE_TIME_OPT !== '') return Number(STAGE_TIME_OPT);
  const n = CHAPTER_ROOMS[Math.min(Math.max(stageIndex, 1), CHAPTER_ROOMS.length) - 1] || 5;
  return Math.max(120000, n * ROOM_BUDGET_MS);
}
const MAX_ATTEMPTS = Math.max(1, Math.min(5, Number(opt('attempts', 3)) || 3));
const SEED = Math.max(0, Number(opt('seed', 0)) || 0);
const TAG = opt('tag', CHAPTER === 'bamboo' ? 'ch1' : CHAPTER);
const OUT_NAME = CHAPTER === 'bamboo' ? 'PLAYTEST-CH1' : `PLAYTEST-${CHAPTER.toUpperCase()}`;
const out = { chapter: CHAPTER, stages: [], errors: [], mode: 'real-keyboard-input', notes: 'Real movement / attack / doors / talent panel; no __dbg.next or __dbg.win.', timeoutRule: 'rooms×roomBudget (default 30000ms, min 120000ms); --stageTime overrides' };
if (SEED) out.seed = SEED;

// 测第二章起：预置前序章节通关星级，模拟玩家已完成第一章；不跳过目标章节自身解锁。
const CHAPTERS = JSON.parse(readFileSync(join(ROOT, 'web/data/chapters.json'), 'utf8')).chapters || [];
const CI = CHAPTERS.findIndex((c) => c.id === CHAPTER);
if (CI >= 0 && Array.isArray(CHAPTERS[CI].rooms)) CHAPTER_ROOMS = CHAPTERS[CI].rooms;
const seedStars = {};
if (CI >= 0) {
  // 前序章节全通；目标章节只补 START 之前的关卡，当前关仍要真实打。
  for (const c of CHAPTERS.slice(0, CI)) {
    for (let i = 1; i <= c.stages; i++) seedStars[`${c.id}:${i}`] = 1;
  }
  for (let i = 1; i < START; i++) seedStars[`${CHAPTER}:${i}`] = 1;
}
const seedSave = { v: 11, stars: seedStars, coins: 12, gem: 6, chars: ['ninja'], lastChar: 'ninja' };

function serve() {
  return new Promise((done) => {
    const s = createServer((req, res) => {
      const raw = decodeURIComponent((req.url || '/').split('?')[0]);
      const file = resolve(join(ROOT, normalize(raw === '/' ? '/index.html' : raw)));
      if (!file.startsWith(ROOT + '/') || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
      createReadStream(file).pipe(res);
    });
    s.listen(0, '127.0.0.1', () => done(s));
  });
}

function keyFor(dx, dy) {
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'd' : 'a';
  return dy > 0 ? 's' : 'w';
}
function tileOf(x, y) { return [Math.max(1, Math.min(COLS - 1, Math.floor(x / TILE))), Math.max(1, Math.min(ROWS - 1, Math.floor(y / TILE)))]; }
// G5-77：机器人寻路把摊棚 / 站定顾客也当墙，否则会径直撞向摊位、顶在棚体上原地打转。
function solidOf(s) { return [...(s.walls || []), ...(s.solid || [])]; }
// BATCH117 / G5-79：会掉血的地面圈（灼烧地裂 / 毒雾 / 火雨落点）折算成「尽量绕开」的格子。
// 只在寻路时当作软障碍：绕不开时还会退回普通路径，由危险区规避分支兜底。
function zoneTiles(s, pad = 12) {
  const out = [];
  for (const h of s.hazards || []) {
    if (!['burn', 'poison', 'rain'].includes(h.k)) continue;
    const r = h.r + pad;
    const t0 = Math.floor((h.x - r) / TILE), t1 = Math.floor((h.x + r) / TILE);
    const u0 = Math.floor((h.y - r) / TILE), u1 = Math.floor((h.y + r) / TILE);
    for (let tx = t0; tx <= t1; tx++) for (let ty = u0; ty <= u1; ty++) {
      const cx = tx * TILE + TILE / 2, cy = ty * TILE + TILE / 2;
      if (Math.hypot(cx - h.x, cy - h.y) < r) out.push(tx + ',' + ty);
    }
  }
  return out;
}
function pathTo(walls, sx, sy, gx, gy) {
  const wall = (x, y) => walls.has(x + ',' + y) || x < 1 || x >= COLS - 1 || y < 1 || y >= ROWS - 1;
  if (wall(gx, gy)) return null;
  const q = [[sx, sy]], prev = new Map(), seen = new Set([sx + ',' + sy]);
  while (q.length) {
    const [x, y] = q.shift();
    if (x === gx && y === gy) {
      const p = [];
      let k = x + ',' + y;
      while (k !== sx + ',' + sy) { p.push(k.split(',').map(Number)); k = prev.get(k); }
      p.reverse();
      return p;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, nk = nx + ',' + ny;
      if (seen.has(nk) || wall(nx, ny)) continue;
      seen.add(nk); prev.set(nk, x + ',' + y); q.push([nx, ny]);
    }
  }
  return null;
}
// 下一步先对齐格子中心，再横/纵移动；否则贴着墙角会一直顶墙。
function stepKey(s, path) {
  if (!path || !path.length) return null;
  const [nx, ny] = path[0];
  const [sx, sy] = tileOf(s.px, s.py);
  const cx = sx * TILE + TILE / 2, cy = sy * TILE + TILE / 2;
  if (nx !== sx) {
    if (Math.abs(s.py - cy) > 4) return s.py < cy ? 's' : 'w';
    return nx > sx ? 'd' : 'a';
  }
  if (ny !== sy) {
    if (Math.abs(s.px - cx) > 4) return s.px < cx ? 'd' : 'a';
    return ny > sy ? 's' : 'w';
  }
  return null;
}

// 敌人可能贴墙；直接目标不可达时，退而求其次走到它四周的空格，再从那里攻击。
function pathNear(walls, sx, sy, gx, gy) {
  let best = null;
  for (const [ox, oy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const p = pathTo(walls, sx, sy, gx + ox, gy + oy);
    if (p && (!best || p.length < best.length)) best = p;
  }
  return best;
}

// 目标格本身不可达（怪贴墙/被 2×2 障碍挡在半场）时，BFS 到离它最近的可达格。
// 没有这层兜底，战斗分支会回退成“朝目标直走”，顶墙后原地挨弹幕到死。
function pathClosest(walls, sx, sy, gx, gy) {
  const wall = (x, y) => walls.has(x + ',' + y) || x < 1 || x >= COLS - 1 || y < 1 || y >= ROWS - 1;
  const q = [[sx, sy]], prev = new Map(), seen = new Set([sx + ',' + sy]);
  let bestK = sx + ',' + sy, bestD = Math.hypot(sx - gx, sy - gy);
  while (q.length) {
    const [x, y] = q.shift();
    const d = Math.hypot(x - gx, y - gy);
    if (d < bestD - 0.4) { bestD = d; bestK = x + ',' + y; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, nk = nx + ',' + ny;
      if (seen.has(nk) || wall(nx, ny)) continue;
      seen.add(nk); prev.set(nk, x + ',' + y); q.push([nx, ny]);
    }
  }
  const p = [];
  let k = bestK;
  while (k !== sx + ',' + sy) { p.push(k.split(',').map(Number)); k = prev.get(k); }
  p.reverse();
  return p;
}

// 沿某个方向最多还能走多远（像素）。用于躲避弹幕时优先选不撞墙的一侧。
function openRun(s, dir, max = 72) {
  const walls = new Set(solidOf(s));
  const [dx, dy] = dir === 'a' ? [-1, 0] : dir === 'd' ? [1, 0] : dir === 'w' ? [0, -1] : [0, 1];
  // BATCH119 / G5-81：按玩家身体横向半宽 10px 扫三个点，不再只测中心一点 ——
  // 只测中心会把「身体侧沿已经贴墙」判成还能走（同 isWall(px,py,10) 的四角判法）。
  const lat = dx !== 0 ? [[0, -10], [0, 0], [0, 10]] : [[-10, 0], [0, 0], [10, 0]];
  for (let d = 16; d <= max; d += 16) {
    for (const [ox, oy] of lat) {
      const [tx, ty] = tileOf(s.px + dx * d + ox, s.py + dy * d + oy);
      if (walls.has(tx + ',' + ty)) return d - 16;
    }
  }
  return max;
}

// BATCH119 / G5-81：战斗走位改「八方向直走」，不再每一步都套 BFS 的 stepKey。
// stepKey 为了不蹭墙角，要求先对齐到格子中心再拐弯，单步只沿一条轴走；
// 追会退距的风筝怪（章鱼 105 / 蝾螈 90 / 火灵 95 / 火魂 100 / 鬼灯 110 / 龙 150）时，
// 怪每拍只退 24–40px/s，人却被格子对齐吃掉近半有效速度（沉水实测 150s 只杀 3–6 只，48s 追不上章鱼）。
// 直走只在「斜向落点与两条正交侧线都无墙」时给斜键（两键同按，各 0.707 速）；被墙挡就退主轴单键，返回 null 时由调用方回退 stepKey。
function steerKeys(s, dx, dy, walls) {
  const L = Math.hypot(dx, dy) || 1;
  const ux = dx / L, uy = dy / L;
  // 探点必须按「玩家身体半宽 10px」的四角查（同 isWall(px,py,10) 的判法）：
  // 只看中心点会漏掉贴着身体下沿的墙——实测沉水首房机器人卡在 (405,631) 一直按 d：
  // 中心探点 (427,631) 在 19 行是空地，可它的右下角 (437,641) 已经踩进 20 行的墙格，人被挡住却以为能直走。
  const free = (x, y) => {
    for (const [ox, oy] of [[-10, -10], [10, -10], [-10, 10], [10, 10]]) {
      if (walls.has(tileOf(x + ox, y + oy).join(','))) return false;
    }
    return true;
  };
  const probe = 22;
  let sx = Math.abs(ux) > 0.38 ? Math.sign(ux) : 0;
  let sy = Math.abs(uy) > 0.38 ? Math.sign(uy) : 0;
  if (sx && sy) {
    if (free(s.px + sx * probe * 0.8, s.py + sy * probe * 0.8) && free(s.px + sx * probe, s.py) && free(s.px, s.py + sy * probe)) {
      return (sx < 0 ? 'a' : 'd') + (sy < 0 ? 'w' : 's');
    }
    if (Math.abs(ux) >= Math.abs(uy)) sy = 0; else sx = 0;   // 斜线被挡：退回更接近目标的主轴
  }
  if (sx && free(s.px + sx * probe, s.py)) return sx < 0 ? 'a' : 'd';
  if (sy && free(s.px, s.py + sy * probe)) return sy < 0 ? 'w' : 's';
  return null;
}

// 商店购买决策（纯函数，便于自测）：缺血够多、买得起、面板里有「回血」才买。
function shopDecision({ roomType, hp, maxHp, coins, labels }) {
  if (roomType !== 'shop') return { buy: false, idx: -1 };
  const idx = (labels || []).findIndex((l) => String(l).includes('回血'));
  if (idx < 0) return { buy: false, idx: -1 };
  if (!(hp <= maxHp - 4)) return { buy: false, idx };
  if (!(coins >= 4)) return { buy: false, idx };
  return { buy: true, idx };
}

async function state(page) {
  return page.evaluate(() => {
    const p = window.__playScene, st = window.__state;
    const pnl = window.__dbg && window.__dbg.panel && window.__dbg.panel();
    const foes = window.__dbg && window.__dbg.foes ? window.__dbg.foes().filter((e) => e.hp > 0) : [];
    return {
      hp: st.hp, maxHp: st.maxHp, px: st.px, py: st.py, roomIdx: p.room.idx, roomKey: p.roomKey, roomType: p.room.type || 'battle',
      roomTotal: st.total, cleared: !!p.room.cleared, doors: Object.keys(p.room.doors || {}), walls: Array.from(p.walls || []),
      // G5-77：摊棚 / 站定顾客折算的挡路格（只给机器人寻路用，不在 p.walls 里）
      solid: window.__dbg && window.__dbg.solid ? window.__dbg.solid() : [],
      // BATCH116 / G5-78：危险区，供躲避分支使用
      hazards: window.__dbg && window.__dbg.hazards ? window.__dbg.hazards() : [],
      nextDoors: Object.entries(p.room.doors || {}).map(([dir, key]) => { const r = p.dungeon && p.dungeon.rooms && p.dungeon.rooms.get(key); return { dir, targetIdx: r ? r.idx : -1 }; }).filter((x) => x.targetIdx > p.room.idx),
      enemies: foes, dead: !!p.dead, won: !!p.won, panelOpen: !!p.panelOpen, panelType: pnl && pnl.type,
      talking: !!p.talking, facing: p.facing, stageKey: st.stageKey, weapon: st.weapon, weaponKind: p.weapon && p.weapon.kind, kills: st.kills,
      coins: st.coins, gems: st.gems, boss: foes.find((e) => e.k === 'boss' || e.k === 'bossB' || e.k === 'racoonBoss' || e.k === 'mireWraith' || e.k === 'frostOwl' || e.k === 'magmaColossus' || e.k === 'bambooMirage' || e.k === 'sandMirage' || e.k === 'mossBeast'),
      bossHp: st.bossHp, iframe: st.iframe, slowLeft: Math.max(0, Math.round(((p.slowUntil || 0) - p.time.now))), qready: !!(p.char && p.char.skill && p.time.now - p.skillAt >= p.char.skill.cd), qleft: p.char && p.char.skill ? Math.max(0, Math.round(p.char.skill.cd - (p.time.now - p.skillAt))) : 0,
      bossInfo: window.__dbg && window.__dbg.bossInfo ? window.__dbg.bossInfo() : null,
      bossKind: window.__dbg && window.__dbg.bossKind ? window.__dbg.bossKind() : '',
      props: window.__dbg && window.__dbg.props ? window.__dbg.props().filter((x) => !x.used) : [],
      panelLabels: pnl && pnl.opts ? pnl.opts.map((o) => (typeof o === 'string' ? o : (o.label || ''))) : [],
      shots: (p.shots || []).map((x) => ({ x: x.spr.x, y: x.spr.y, vx: x.vx, vy: x.vy })),
      drops: window.__dbg && window.__dbg.dropList ? window.__dbg.dropList() : [],
    };
  });
}

async function chooseTalent(page) {
  const p = await page.evaluate(() => (window.__dbg && window.__dbg.panel ? window.__dbg.panel() : null));
  if (!p || !p.opts || !p.opts.length) return null;
  // 按生存权重选卡，模拟“想通关的玩家”，而不是盲选第一张。
  // 第一章 maxHp 只有 20，连续拿血契/孤注一掷/玻璃大炮会把容错压到 12–16，机器人无法稳定验证关卡。
  const score = { 厚皮: 8, 稳手: 7, 铁胃: 6, 吸血: 5, 狂战: 4, 重击: 4, 快手: 3, 疾风: 3, 拾荒: 1, 贪婪: 0, 轻步: 0, 玻璃大炮: -4, 孤注一掷: -5, 血契: -4 };
  const labels = p.opts.map((o) => (typeof o === 'string' ? o : (o.label || '')));
  let best = 0, bestScore = -99;
  labels.forEach((l, i) => { const v = score[l] == null ? 2 : score[l]; if (v > bestScore) { bestScore = v; best = i; } });
  await page.keyboard.press(String(best + 1));
  await page.waitForTimeout(180);
  return labels[best];
}

async function openSelect(page) {
  // Map.activate 有时首次只播转场；沿用 smoke 的二次激活，确保进入 Select。
  await page.evaluate(() => { const m = window.__game.scene.getScene('map'); m.activate(); });
  await page.waitForTimeout(140);
  await page.evaluate(() => { const m = window.__game.scene.getScene('map'); m.activate(); });
  await page.waitForFunction(() => window.__game.scene.isActive('select'), null, { timeout: 15000 });
}

async function startFirstStage(page, startStage = START) {
  await page.goto(`${page.__base}/index.html?debug=1`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => window.__game && window.__chaptersData, null, { timeout: 30000 });
  await page.waitForTimeout(500);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  if (await page.evaluate(() => window.__game.scene.isActive('story'))) { await page.keyboard.press('Escape'); await page.waitForTimeout(500); }
  await page.waitForFunction(() => window.__game.scene.isActive('map'), null, { timeout: 30000 });
  if (CHAPTER !== 'bamboo') {
    // 测试夹具：直接带 chapterId 进入目标章节选关页；关卡解锁仍由真实存档校验。
    await page.evaluate((arg) => window.__game.scene.start('map', { chapterId: arg.ch, stage: arg.st }), { ch: CHAPTER, st: startStage });
    await page.waitForTimeout(350);
  }
  await openSelect(page);
  await page.evaluate(() => window.__game.scene.getScene('select').confirm());
  await page.waitForFunction(() => window.__game.scene.isActive('play') && window.__state && window.__state.stageKey, null, { timeout: 30000 });
}

async function runStage(page, stageIndex, attempt) {
  await page.waitForFunction(() => window.__game.scene.isActive('play') && window.__state && window.__state.stageKey, null, { timeout: 20000 });
  // 仅用于武器专项抽查，不参与正式验收；正式跑不设 PT_WEAPON。
  if (process.env.PT_WEAPON) {
    await page.evaluate((w) => window.__dbg && window.__dbg.give && window.__dbg.give(w), process.env.PT_WEAPON);
    await page.waitForTimeout(180);
  }
  const start = await state(page);
  const budgetMs = stageBudgetMs(stageIndex);
  const rec = { stage: start.stageKey, stageIndex, attempt, startHp: start.hp, maxHp: start.maxHp, weapon: start.weapon, rooms: [], startedAt: Date.now(), maxRoom: 0, minHp: start.hp, hitsApprox: 0, talents: [], rest: 0, ended: '', timeLimitMs: budgetMs };
  const rooms = new Map();
  let lastRoom = null, held = null, lastAtk = 0, lastQ = 0, lastSnapAt = 0, lastHp = start.hp, lastTraceAt = 0;
  let lastPosAt = Date.now(), lastPosX = start.px, lastPosY = start.py;
  let dashMemo = null;
  let restBlocked = '';
  // BATCH120 / G5-82：拾取卡死保护。落点踩在墙里 / 棚子里的掉落（baseX/baseY 落在挡路格）会让机器人
  // 一直朝它走、原地磨 5–13s（沉水精英房清完 120.0s → 出房 133.7s，其中 7s 钉在 (700,550) 附近）。
  // 同一个落点连续追 > 2.2s 就记进 dropSkip，本房不再理它（换房清空）。
  let dropSkip = new Set(), dropTry = { key: '', t: 0 }, dropRoom = '';
  const t0 = Date.now();
  // BATCH119 / G5-81：held 由单键改为「当前按下的键串」（'a' / 'as' / 'dw'…），用来走斜线。
  // 单键时键串就是那个字母，旧分支里的 `held !== 'a'` 一类比较仍然成立。
  const release = async () => { if (held) { for (const k of held) await page.keyboard.up(k); held = null; } };
  const holdKeys = async (want) => {
    const w = want ? [...new Set(want)].sort().join('') : '';
    if ((held || '') === w) return;
    for (const k of held || '') if (!w.includes(k)) await page.keyboard.up(k);
    for (const k of w) if (!(held || '').includes(k)) await page.keyboard.down(k);
    held = w || null;
  };
  while (Date.now() - t0 < budgetMs) {
    const s = await state(page);
    // BATCH116 / G5-78：每 250ms 留一个采样环（只在死亡时保留），用来定位「怎么死的」。
    if (Date.now() - (rec.__t || 0) > 250) {
      rec.__t = Date.now();
      (rec.trace = rec.trace || []).push({
        t: Date.now() - rec.startedAt, hp: s.hp, x: Math.round(s.px), y: Math.round(s.py),
        r: s.roomIdx, rt: s.roomType,
        hz: (s.hazards || []).filter((h) => ['burn', 'rain', 'poison'].includes(h.k) && Math.hypot(h.x - s.px, h.y - s.py) < h.r).map((h) => h.k).join('+'),
        sh: (s.shots || []).filter((x) => Math.hypot(x.x - s.px, x.y - s.py) < 90).length,
        en: s.enemies.length,
      });
      if (rec.trace.length > 60) rec.trace.shift();
    }
    if (s.hp < lastHp) {
      rec.hitsApprox += 1;
      if (process.env.PT_DEBUG) {
        const nearShot = (s.shots || []).map((x) => Math.round(Math.hypot(x.x - s.px, x.y - s.py))).sort((a, b) => a - b)[0];
        const nearFoe = (s.enemies || []).map((e) => e.k + ':' + Math.round(Math.hypot(e.x - s.px, e.y - s.py))).sort((a, b) => parseInt(a.split(':')[1]) - parseInt(b.split(':')[1]))[0];
        console.error('HIT ' + JSON.stringify({ t: Date.now() - t0, hp: s.hp, dmg: lastHp - s.hp, px: s.px, py: s.py, nearShot, nearFoe, hz: (s.hazards || []).filter((h) => ['burn', 'rain', 'poison'].includes(h.k) && Math.hypot(h.x - s.px, h.y - s.py) < h.r).map((h) => h.k).join('+'), held }));
      }
    }
    lastHp = s.hp; rec.minHp = Math.min(rec.minHp, s.hp);
    if (!rooms.has(s.roomKey)) {
      rooms.set(s.roomKey, { key: s.roomKey, idx: s.roomIdx, type: s.roomType, hpAt: s.hp, enemiesAt: s.enemies.length, startedAt: Date.now() });
      rec.rooms.push(rooms.get(s.roomKey));
      rec.maxRoom = Math.max(rec.maxRoom, s.roomIdx);
      lastRoom = s.roomKey;
    }
    if (process.env.PT_DEBUG && Date.now() - lastTraceAt > 1500) {
      lastTraceAt = Date.now();
      console.error('TRACE ' + JSON.stringify({ t: Date.now() - t0, room: s.roomKey, idx: s.roomIdx, type: s.roomType, cleared: s.cleared, hp: s.hp, px: s.px, py: s.py, held, qready: s.qready, qleft: s.qleft, slowLeft: s.slowLeft, doors: s.doors, nextDoors: s.nextDoors, nsh: (s.shots || []).length, ifr: s.iframe, near: s.enemies.map((e) => e.k + ':' + Math.round(Math.hypot(e.x - s.px, e.y - s.py)) + ':' + e.hp).join(' '), enemies: s.enemies.map((e) => ({ k: e.k, x: e.x, y: e.y, hp: e.hp })) }));
    }
    if (s.dead) { rec.ended = 'dead'; break; }
    if (s.won) { rec.ended = 'win'; break; }
    if (s.panelType === 'talent') {
      await release();
      const picked = await chooseTalent(page);
      if (picked) rec.talents.push(picked);
      await page.waitForTimeout(150);
      continue;
    }
    if (s.panelOpen) {
      if (process.env.PT_DEBUG) console.error('PANEL ' + JSON.stringify({ room: s.roomType, coins: s.coins, hp: s.hp, maxHp: s.maxHp, type: s.panelType, labels: s.panelLabels }));
      await release();
      // 篝火面板第一项是回血；首领门前的篝火是免费的，不能再要求 2 金币才按 1。
      const freeRest = (s.panelLabels[0] || '').includes('免费');
      // 商店：缺血时优先买「回血」，买得起才按；买不到就关面板走人。
      const buy = shopDecision({ roomType: s.roomType, hp: s.hp, maxHp: s.maxHp, coins: s.coins, labels: s.panelLabels });
      if (buy.buy) {
        await page.keyboard.press(String(buy.idx + 1));
        rec.shopBuys = (rec.shopBuys || 0) + 1;
        await page.waitForTimeout(260);
        continue;
      }
      const restLabel0 = s.panelLabels[0] || '';
      if (s.roomType === 'rest' && s.hp < s.maxHp && (s.coins >= 2 || freeRest) && restLabel0.includes('回')) {
        await page.keyboard.press('1');
        rec.rest = (rec.rest || 0) + 1;
        await page.waitForTimeout(240);
        continue;
      }
      // BATCH119 / G5-81：付不起 2 金币的篝火（旧堡 1 关的普通篝火）记下来，本房不再去按 E ——
      // 否则面板关了又走回火堆按 E 开面板，来回死循环到超时（旧堡 1 关 a1/a2 在休息房原地耗了 126s）。
      if (s.roomType === 'rest' && !restLabel0.includes('免费')) restBlocked = s.roomKey;
      await page.keyboard.press('Escape'); await page.waitForTimeout(160); continue;
    }
    if (s.talking) { await release(); await page.keyboard.press('Space'); await page.waitForTimeout(140); continue; }

    // 顶墙脱困：机器人按路径顶住墙时，会一直保持同一方向直到超时。
    // 连续 1.2s 几乎没位移就反方向退一步，下一轮重新算路径。
    if (Date.now() - lastPosAt > 1200) {
      const moved = Math.hypot(s.px - lastPosX, s.py - lastPosY);
      if (held && moved < 5 && (s.enemies.length === 0 || s.bossInfo || s.enemies.length <= 2)) {
        const back = [...held].map((k) => ({ a: 'd', d: 'a', w: 's', s: 'w' }[k] || '')).join('');
        await release();
        if (back) { for (const k of back) await page.keyboard.down(k); await page.waitForTimeout(320); for (const k of back) await page.keyboard.up(k); }
        lastPosAt = Date.now(); lastPosX = s.px; lastPosY = s.py;
        continue;
      }
      lastPosAt = Date.now(); lastPosX = s.px; lastPosY = s.py;
    }

    const now = Date.now();
    // BATCH119 / G5-81：出手节拍按武器真实冷却算（忍者刀 280ms）。旧的固定 340ms 门槛 + 状态读取往返
    // 让实际出手间隔落在 360–420ms（面板 DPS 的 70%）；按冷却 +15ms 触发后，连砍能落在 290–320ms。
    const WEAPON_CD = { katana: 280, bigsword: 480, hammer: 720, bow: 460, wand: 600, kunai: 400 };
    const atkGate = (WEAPON_CD[s.weapon] || 280) + 15;
    // 清场后的长距离移动用疾影冲刺赶路：旧堡 7 房关卡 180s 里，
    // 机关房到石像 / 篝火到门 / 清房到门经常要走 20–30s，Q 可以省下 8–15s。
    const travelDash = async (dir, dist) => {
      if (!dir) return false;
      // BATCH119 / G5-81：斜向（两键键串）时取第一个字母当冲刺朝向 —— 疾影冲刺只能朝四向。
      const d0 = dir[0];
      if (!s.qready || now - lastQ < 1400 || dist < 130 || openRun(s, d0, 96) < 40) return false;
      await release();
      if (s.facing !== { d: 'right', a: 'left', s: 'down', w: 'up' }[d0]) {
        await page.keyboard.down(d0); await page.waitForTimeout(30); await page.keyboard.up(d0);
      }
      await page.keyboard.press('q'); lastQ = now;
      await page.waitForTimeout(120);
      return true;
    };
    // BATCH119 / G5-81：长等待期间盯一眼冲刺前摇。鱼人 / 蜥蜴 / 独眼 / 炎魔的前摇只有 320–380ms，
    // 原来砍完一刀 waitForTimeout(230) 把整个前摇睡过去，醒来只剩 ~90ms，横向只挪 8px 必被撞中
    // （沉水 a1/a2/a3 的 HIT 里鱼人冲刺占一半以上：4 点×3 次）。
    // 现在按 70ms 切片，中途发现谁开始前摇/冲撞就提前返回，立刻回到主循环进 dashThreat 分支。
    // BATCH120 / G5-82：切片读状态改用轻量 evaluate（只读 foes / shots / dead / won / 坐标），
    // 不再每片都调完整 state()（那个每拍还要把整张墙格表 walls 序列化过来，单次 ~90–140ms）。
    // 旧写法一次 sleepWatch(230) 实耗 ~390ms，加上循环顶 state()，一刀到下一刀要 ~0.8s（忍者刀冷却 280ms 的 35% 利用率）。
    const sleepWatch = async (ms) => {
      const end = Date.now() + ms;
      do {
        await page.waitForTimeout(Math.min(70, Math.max(1, end - Date.now())));
        if (Date.now() >= end) break;
        const w = await page.evaluate(() => {
          const p = window.__playScene, st = window.__state, d = window.__dbg;
          if (p.dead || p.won) return 1;
          const foes = d && d.foes ? d.foes() : [];
          for (const e of foes) {
            if (e.hp > 0 && (e.k === 'cyclope' || e.k === 'lizard' || e.k === 'demon' || e.k === 'fish')
              && (e.ph === 'windup' || e.ph === 'dash' || e.ph === 'charge')) return 1;
          }
          const rx0 = st.px, ry0 = st.py;
          for (const sh of p.shots || []) {
            const rx = rx0 - sh.spr.x, ry = ry0 - sh.spr.y, vv = sh.vx * sh.vx + sh.vy * sh.vy || 1;
            const tt = (rx * sh.vx + ry * sh.vy) / vv;
            if (tt < 0 || tt > 0.45) continue;
            if (Math.hypot(rx - sh.vx * tt, ry - sh.vy * tt) < 34) return 1;
          }
          return 0;
        });
        if (w) break;
      } while (Date.now() < end);
    };
    // 先看迎面弹体：骷髅弹会转向，不能只在 36px 处做一次垂直位移；
    // 提前 0.85s 预判，并按“房间哪边空间大”选侧移方向，避免贴墙时原地吃弹。
    // 受击后的 700ms 无敌帧是靠近窗口：不要在这段时间继续躲，直接贴脸换血推进。
    let danger = null, dangerT = 9;
    if (!(s.iframe > 80)) {
      for (const sh of s.shots || []) {
        const rx = s.px - sh.x, ry = s.py - sh.y;
        const vv = sh.vx * sh.vx + sh.vy * sh.vy || 1;
        // BATCH117 / G5-79：弹道预判的两处符号修正。
        // ① 最近接近时刻 t = (r·v)/|v|²（r 是「弹→玩家」），原式多了一个负号：
        //    迎面飞来的弹 t<0 被 continue 跳过，已经擦身而过的弹反而被当成威胁。
        // ② 最近接近点 r − v·t 原来写成了 r + v·t，等于沿弹道方向翻倍，垂直距离越大算出来越离谱。
        const t = (rx * sh.vx + ry * sh.vy) / vv;
        if (t < 0 || t > 0.85) continue;
        // 最近接近点：r(τ) = r − v·τ（r 是「弹→玩家」），所以是减不是加。
        const cx = rx - sh.vx * t, cy = ry - sh.vy * t;
        const d = Math.hypot(cx, cy);
        // BATCH117 / G5-79：弹体命中半径只有 16px（updateShots），d<42 / t<0.85 的旧窗口把
        // 「擦边过」「还有 0.8 秒才到」的弹全当成威胁 —— 熔岩两只熔灵错开 0.85s 轮流开火时
        // 机器人整段时间都在侧移、一刀不出（实测 90s 两只满血熔灵贴脸绕圈、击杀 0）。
        // 收紧成「确实会擦中（d<34）」且「很快到（t<0.5）」才躲；漏判由下一拍继续收敛。
        if (d < 34 && t < 0.5 && t < dangerT) { danger = { sh, d }; dangerT = t; }
      }
    }
    if (process.env.PT_DEBUG === '2') {
      const near = (s.shots || []).map((x) => Math.round(Math.hypot(x.x - s.px, x.y - s.py)) + '@' + Math.round(x.vx) + ',' + Math.round(x.vy) + '[' + Math.round(x.x - s.px) + ',' + Math.round(x.y - s.py) + ']').join(' ');
      const fz = s.enemies.map((e) => e.k + ':' + Math.round(Math.hypot(e.x - s.px, e.y - s.py)) + ':' + e.hp + ':' + (e.ph || '-') + '@' + Math.round(e.x) + ',' + Math.round(e.y)).join(' ');
      const dz = (s.hazards || []).filter((h) => ['burn', 'rain', 'poison'].includes(h.k));
      const hzin = dz.filter((h) => Math.hypot(h.x - s.px, h.y - s.py) < h.r - 2).length;
      console.error('TICK ' + JSON.stringify({ t: Date.now() - t0, hp: s.hp, px: Math.round(s.px), py: Math.round(s.py), held, ifr: s.iframe, q: s.qready, danger: danger ? +dangerT.toFixed(2) : 0, nsh: (s.shots || []).length, near, fz, hzin, hz: dz.map((h) => h.k + '@' + h.x + ',' + h.y).join(' ') }));
    }
    if (danger) {
      // BATCH119 / G5-81：躲弹时可以「带着方向躲」。
      // G5-79 的候选只有垂直弹道的两条纯侧移（横向弹只 s/w，纵向弹只 d/a）：章鱼 / 火灵 / 火魂 / 鬼灯
      // 每 1–1.5s 一发，机器人每一发都停步横跳 200–400ms，有效追击速度被砍半 —— 沉水实测 48 秒
      // 追不进一只 24px/s 的章鱼（面板速度 96、刀口 58）。现在在纯侧移之外再加两个「侧移 + 朝最近敌人
      // 压半步」的斜向候选（两键同按，各 0.707 速），只有 0.5s 前向推演的最小间距 ≥ 24px（弹体命中半径
      // 16px，留 8px 余量）才允许斜走；不安全就退回纯侧移。
      // 疾影冲刺（Q，8s 冷却）只留给「两条腿真的躲不开」的场合（推演最好的一条单轴 < 20px），
      // 不再 hp ≤ 18 每发弹都交 —— 那样 8s 冷却全耗在无意义的横跳上，贴脸 / 被围时反而没 Q。
      const horiz = Math.abs(danger.sh.vx) > Math.abs(danger.sh.vy);
      const cands = horiz ? ['s', 'w'] : ['d', 'a'];
      const VEC = { d: [1, 0], a: [-1, 0], s: [0, 1], w: [0, -1] };
      const wallSet = new Set(solidOf(s));
      const speedMul = s.slowLeft > 0 ? 0.5 : 1;
      let ne = null, nd = 1e9;
      for (const en of s.enemies || []) { const d0 = Math.hypot(en.x - s.px, en.y - s.py); if (d0 < nd) { nd = d0; ne = en; } }
      // 朝最近敌人的主轴方向（压半步用）：横向弹配横向接近，纵向弹配纵向接近
      let apx = 0, apy = 0;
      if (ne) {
        if (horiz) apx = Math.sign(ne.x - s.px);
        else apy = Math.sign(ne.y - s.py);
      }
      const simScore = (vx, vy) => {
        let worst = 1e9, cx = s.px, cy = s.py;
        for (let tt = 0.05; tt <= 0.5; tt += 0.05) {
          const nx = cx + vx * 96 * speedMul * 0.05, ny = cy + vy * 96 * speedMul * 0.05;
          if (!wallSet.has(tileOf(nx, ny).join(','))) { cx = nx; cy = ny; }
          for (const sh of s.shots || []) {
            const d2 = Math.hypot(cx - (sh.x + sh.vx * tt), cy - (sh.y + sh.vy * tt));
            if (d2 < worst) worst = d2;
          }
          // BATCH119 / G5-81：闪避也要躲怪。旧推演只外推弹体，往侧面一「躲」可能正好踩进旁边怪物的
          // 24px 接触圈（沉水首房 HIT：mollusc:23 接触 5 点，当时正按 dw 斜向躲弹）。把怪也折算成间距：
          // 最近怪距 −10（接触圈 24 的余量）与「离所有弹的最小距离」取小。
          for (const en of s.enemies || []) {
            const de = Math.hypot(cx - en.x, cy - en.y) - 10;
            if (de < worst) worst = de;
          }
        }
        return worst;
      };
      let pure = null, diagBest = null;
      for (const k of cands) {
        const [x, y] = VEC[k];
        const sc = simScore(x, y);
        if (!pure || sc > pure.score) pure = { keys: k, score: sc };
      }
      if (apx || apy) {
        for (const k of cands) {
          const [x, y] = VEC[k];
          const vx = (x + apx) * 0.707, vy = (y + apy) * 0.707;
          const sc = simScore(vx, vy);
          if (sc >= 24 && (!diagBest || sc > diagBest.score)) diagBest = { keys: k + (apx ? (apx > 0 ? 'd' : 'a') : (apy > 0 ? 's' : 'w')), score: sc };
        }
      }
      // 单轴候选（Q 冲刺 / 贴墙兜底用）：4 向里推演最安全的一条
      let walkBest = null;
      for (const k of ['a', 'd', 'w', 's']) {
        const [x, y] = VEC[k];
        const sc = simScore(x, y);
        if (!walkBest || sc > walkBest.score) walkBest = { keys: k, score: sc };
      }
      if (walkBest.score < 20 && s.qready && now - lastQ > 1200 && openRun(s, walkBest.keys, 48) >= 16) {
        await release();
        await page.keyboard.down(walkBest.keys); await page.waitForTimeout(30); await page.keyboard.up(walkBest.keys);
        await page.keyboard.press('q'); lastQ = now;
        await page.waitForTimeout(150);
        continue;
      }
      // 斜走要同时满足：安全（≥24px）且不比纯侧移差太多 —— 否则宁可多横跳半步也不拿血换进度。
      const pick = diagBest && diagBest.score >= pure.score - 6 ? diagBest : pure;
      await holdKeys(pick.keys);
      await page.waitForTimeout(100);
      continue;
    }
    // Boss：只读 phase / ring。前摇与冲撞期躲避，硬直 recover 才贴脸反击。
    // 浣熊跃扑的落点是前摇时玩家脚下，必须离开 ring；青蛙直线冲撞则横向侧移。
    if (s.bossInfo) {
      const b = s.bossInfo;
      const bdx = b.x - s.px, bdy = b.y - s.py, bd = b.dist;
      const bwant = Math.abs(bdx) >= Math.abs(bdy) ? (bdx > 0 ? 'd' : 'a') : (bdy > 0 ? 's' : 'w');
      const baway = { d: 'a', a: 'd', s: 'w', w: 's' }[bwant];
      const DANGER = ['windup', 'lunge', 'slamWindup', 'slamAir', 'pounceWindup', 'pounceAir', 'swipeWindup', 'swipeHit',
        'dashWindup', 'diveWindup', 'dive', 'chargeWindup', 'charge', 'castWindup', 'cast', 'fanWindup', 'blinkOut', 'storm', 'roar', 'shift',
        // 蓝武士横斩 reach 96，比忍者刀 69 的实打范围更远；前摇/命中期必须退，
        // 否则机器人贴到 46 之前就被 4 点一刀打退，整场摸不到 Boss（fort:1 回归失败根因）。
        'slashWindup', 'slashHit'];
      if (DANGER.includes(b.ph)) {
        let esc = baway;
        if (b.ring) {
          // 落点圈：沿离圈心最远的轴逃；圈小的时候必须当真。
          const rx = s.px - b.ring.x, ry = s.py - b.ring.y;
          if (Math.hypot(rx, ry) < b.ring.r + 12) {
            const opts = [['a', -1, 0], ['d', 1, 0], ['w', 0, -1], ['s', 0, 1]];
            let best = -1e9, bestK = baway;
            for (const [k, dx, dy] of opts) {
              const v = rx * dx + ry * dy;
              if (v > best) { best = v; bestK = k; }
            }
            esc = bestK;
          }
        } else if (Math.abs(bdx) >= Math.abs(bdy)) {
          // 横向来的冲撞，纵向侧移；挑空间大的一侧。
          esc = s.py < 416 ? 's' : 'w';
        } else {
          esc = s.px < 416 ? 'd' : 'a';
        }
        // 贴墙时不能只挑“空间最大”的方向——那个方向可能正对 Boss，横斩照吃。
        // 按实际能走的距离估算落点，选离 Boss 最远的空间；直接朝 Boss 走的重罚。
        let bestScore = -1e9, bestK = esc;
        for (const k of ['a', 'd', 'w', 's']) {
          const run = Math.min(openRun(s, k, 96), 72);
          if (run < 16) continue;
          const dx = k === 'a' ? -1 : k === 'd' ? 1 : 0;
          const dy = k === 'w' ? -1 : k === 's' ? 1 : 0;
          const nx = s.px + dx * run, ny = s.py + dy * run;
          const score = Math.hypot(nx - b.x, ny - b.y) + (k === baway ? 8 : 0) - (k === bwant ? 200 : 0);
          if (score > bestScore) { bestScore = score; bestK = k; }
        }
        esc = bestK;
        if (s.hp <= 24 && s.qready && now - lastQ > 1200) {
          // Boss 前摇期用疾影冲刺吃无敌帧，别把 Q 留到死。
          await release();
          await page.keyboard.down(esc); await page.waitForTimeout(30); await page.keyboard.up(esc);
          await page.keyboard.press('q'); lastQ = now;
          await page.waitForTimeout(120);
          continue;
        }
        if (held !== esc) { await release(); await page.keyboard.down(esc); held = esc; }
        await page.waitForTimeout(100);
        continue;
      }
      // Boss 召唤的小怪会一直贴脸磨血；Boss 不在近身时先清掉最近的召唤物。
      // 即使 Boss 在 70 内，只要小怪已经贴到 60 内，也先砍小怪：它才是持续掉血的来源，
      // Boss 前摇由上面的 DANGER 分支优先接管。
      const BOSS_KINDS = ['boss', 'bossB', 'racoonBoss', 'mireWraith', 'frostOwl', 'magmaColossus', 'bambooMirage', 'sandMirage', 'mossBeast'];
      const add = (s.enemies || []).find((e) => !BOSS_KINDS.includes(e.k));
      const adx = add ? add.x - s.px : 0, ady = add ? add.y - s.py : 0;
      const adist = add ? Math.hypot(adx, ady) : 1e9;
      if (add && (bd > 70 || adist < 60)) {
        const awant = Math.abs(adx) >= Math.abs(ady) ? (adx > 0 ? 'd' : 'a') : (ady > 0 ? 's' : 'w');
        if (adist <= 58) {
          if (held) await release();
          if (s.facing !== { d: 'right', a: 'left', s: 'down', w: 'up' }[awant]) {
            await page.keyboard.down(awant); await page.waitForTimeout(35); await page.keyboard.up(awant);
          }
          if (now - lastAtk > atkGate) { await page.keyboard.press('Space'); lastAtk = now; }
          await page.waitForTimeout(220);
          continue;
        }
        const addPath = pathNear(new Set(solidOf(s)), ...tileOf(s.px, s.py), ...tileOf(add.x, add.y));
        const addWant = stepKey(s, addPath) || awant;
        if (addWant !== held) { await release(); await page.keyboard.down(addWant); held = addWant; }
        await page.waitForTimeout(100);
        continue;
      }
      // 不在危险相位就贴上去打；Boss 前摇一到，上面的 DANGER 分支会立刻接管躲避。
      // 不再只等 recover：青蛙 recover 只有 380ms，从 100 距离根本赶不上一刀。
      const rangedBoss = s.weaponKind === 'ranged' || s.weaponKind === 'throw'
        || ['wand', 'bow', 'kunai'].includes(s.weapon);
      if (rangedBoss) {
        // 远程武器不能按近战 46px 贴脸：保持 90–180px，够得着就出手，Boss 逼近就后撤。
        if (bd < 72) {
          if (held !== baway) { await release(); await page.keyboard.down(baway); held = baway; }
          await page.waitForTimeout(140);
          continue;
        }
        if (bd <= 185) {
          if (held) await release();
          if (s.facing !== { d: 'right', a: 'left', s: 'down', w: 'up' }[bwant]) {
            await page.keyboard.down(bwant); await page.waitForTimeout(35); await page.keyboard.up(bwant);
          }
          if (now - lastAtk > 380) { await page.keyboard.press('Space'); lastAtk = now; }
          await page.waitForTimeout(180);
          continue;
        }
        if (bwant !== held) { await release(); await page.keyboard.down(bwant); held = bwant; }
        await page.waitForTimeout(100);
        continue;
      }
      // 近战出手距离按玩家真实攻击盒算：忍者刀 reach 30 + box 17 + Boss half 22 ≈ 69，
      // 不是贴脸 46；否则大体积 Boss 会永远停在 70–100 的外圈，机器人一刀不还手。
      const meleeReach = s.weapon === 'katana' ? 68 : 60;
      // Boss 刚退到 70–130 的外圈时，用疾影冲刺贴脸；否则恢复期只有 360ms，
      // 从 96px 外跑回去根本赶不上，长血 Boss 会被拖到超时。
      // 只在 Boss 硬直 recover 时用 Q 贴脸。approach 期 Q 进去会落在 40–50px，
      // 420ms 前摇只够走 40px，横斩 96 仍命中——这是 seed2 Boss 房暴毙的直接原因。
      if (bd > meleeReach && bd < 132 && b.ph === 'recover' && s.qready && now - lastQ > 1200) {
        if (s.facing !== { d: 'right', a: 'left', s: 'down', w: 'up' }[bwant]) {
          await release();
          await page.keyboard.down(bwant); await page.waitForTimeout(30); await page.keyboard.up(bwant);
        }
        await page.keyboard.press('q'); lastQ = now;
        await page.waitForTimeout(200);
        continue;
      }
      if (bd <= meleeReach) {
        if (now - lastAtk > atkGate) {
          if (held) await release();
          if (s.facing !== { d: 'right', a: 'left', s: 'down', w: 'up' }[bwant]) {
            await page.keyboard.down(bwant); await page.waitForTimeout(35); await page.keyboard.up(bwant);
          }
          await page.keyboard.press('Space'); lastAtk = now;
          // 贴身砍完立刻退半步：Boss 横斩 reach 96，站在 50–60 等前摇再跑常常只剩 86–96，
          // 仍会被刀锋擦到。先退到 70+，再让 DANGER 分支接管。
          if (bd < 62 && openRun(s, baway, 48) >= 16) {
            await page.keyboard.down(baway); await page.waitForTimeout(100); await page.keyboard.up(baway);
            held = null;
            await page.waitForTimeout(60);
            continue;
          }
        } else if (bd < 48 && openRun(s, baway, 48) >= 16) {
          await page.keyboard.down(baway); await page.waitForTimeout(80); await page.keyboard.up(baway);
          held = null;
          await page.waitForTimeout(80);
          continue;
        }
      } else {
        // BATCH119 / G5-81：灵婆 / 天狗这类会把距离甩到 150–220px 的 Boss，两条腿在 1.45s 的安全窗里
        // 只够跑 140px（沉水 Boss 房几次都是跑到半路就被下一轮前摇逼回，整场摸不到几下）。
        // 距离 ≥130 且 Q 就绪、前方空就跑疾影冲刺贴脸（冲刺 110px + 落地无敌帧）。
        if (bd >= 130 && bd <= 240 && s.qready && now - lastQ > 1400 && openRun(s, bwant, 96) >= 48) {
          await release();
          if (s.facing !== { d: 'right', a: 'left', s: 'down', w: 'up' }[bwant]) {
            await page.keyboard.down(bwant); await page.waitForTimeout(30); await page.keyboard.up(bwant);
          }
          await page.keyboard.press('q'); lastQ = now;
          await page.waitForTimeout(220);
          continue;
        }
        // Boss 房有柱子和窄门，直接朝 Boss 走会顶墙；沿真实可走路径绕。
        const path = pathNear(new Set(solidOf(s)), ...tileOf(s.px, s.py), ...tileOf(b.x, b.y))
          || pathClosest(new Set(solidOf(s)), ...tileOf(s.px, s.py), ...tileOf(b.x, b.y));
        // BATCH119 / G5-81：开阔地直走（八方向全速），被柱子/墙角挡住才退回格子 BFS。
        // 沙海天狗 / 沉水灵婆都会把距离拉到 150–220px 再闪走，stepKey 的格子对齐在 Boss 房来回拐，追不上输出窗口。
        const moveWant = steerKeys(s, bdx, bdy, new Set(solidOf(s))) || stepKey(s, path) || bwant;
        await holdKeys(moveWant);
      }
      await page.waitForTimeout(100);
      continue;
    }
    // 独眼/蜥蜴蓄力冲刺、炎魔蓄力冲撞：横向侧移，别沿冲锋线后退（后退必吃）。
    // BATCH117 / G5-79：炎魔冲撞（windup 380ms → charge 220px/s×240ms，5 点伤害）此前完全不在
    // 闪避名单里，机器人贴着炎魔砍时被正面撞中三次（HIT nearFoe demon:17/26/29）。
    // BATCH119 / G5-81：鱼人冲刺也纳入（沉水首房：windup 320ms → dash 208px/s×260ms，3 点）。
    // 之前名单只有 cyclope / lizard / demon，鱼人贴墙前摇时机器人还在墙角按反向键，被正面撞中（HIT fish:19）。
    const dashThreat = s.enemies.find((e) => (e.k === 'cyclope' || e.k === 'lizard' || e.k === 'demon' || e.k === 'fish')
      && (e.ph === 'windup' || e.ph === 'dash' || e.ph === 'charge'));
    if (dashThreat) {
      const ddx = dashThreat.x - s.px, ddy = dashThreat.y - s.py;
      // BATCH117 / G5-79：炎魔的 aim 在前摇开始时锁定（updateDemonFoe：e.aim = dirv.clone()），
      // 整段前摇 380ms + 冲撞 240ms 方向都不变 —— 只要横移出这条线 ≥24px 就绝对安全。
      // 旧写法每拍用「怪→玩家」当前连线的主轴选 s/w 或 a/d，玩家一横移主轴就翻转
      // （a → s → … 震荡，实测 260ms 只挪了 18px），还在原地被冲撞追尾。
      // 现在第一次看到蓄力时把瞄准方向记下来（dashMemo），之后始终按这条固定直线的
      // 垂直距离打分选方向，不再翻转。
      // BATCH119 / G5-81：同一房里两只同种怪（两只鱼人 / 两只蜥蜴）先后前摇时，旧的只按种类记 memo
      // 会把第一只的瞄准线套到第二只身上（900ms 内不刷新）。加当前位置栅格当 key，各记各的。
      const threatId = dashThreat.k + '@' + Math.round(dashThreat.x / 16) + ',' + Math.round(dashThreat.y / 16);
      if (!dashMemo || dashMemo.k !== threatId || now - dashMemo.t > 900) {
        const L = Math.hypot(ddx, ddy) || 1;
        dashMemo = { k: threatId, t: now, ux: ddx / L, uy: ddy / L };
      }
      const ux = dashMemo.ux, uy = dashMemo.uy;
      // BATCH119 / G5-81：先判断「是否真在这条冲刺线的走廊里」。鱼人只飞 208×0.26≈54px，
      // 原来 190px 内有鱼人前摇就立刻停手横跳 —— 前摇 320ms、冷却 1350ms，等于每 1.6s 被白骗一次走位。
      // 走廊：垂直偏离 < 30px（命中半径 24 + 余量）、在前方（沿轴投影 > −12）、且在射程内。
      // 注意 ux/uy 是「玩家→怪」的单位向量（ddx = 怪 − 玩家），沿冲刺方向（怪→玩家）的投影必须取反号；
      // 初版写成 (玩家−怪)·u 恒为 −dist，走廊条件 alongP > −12 只在 12px 内成立 —— 等于把 12px 外的前摇全过滤掉，
      // 实测熔岩炎魔 73px 前摇时机器人纹丝不动，被 220px/s 的冲撞连撞三次（−5×3）。
      const rdx = s.px - dashThreat.x, rdy = s.py - dashThreat.y;
      const alongP = -(rdx * ux + rdy * uy), perpP = Math.abs(ux * rdy - uy * rdx);
      const DASH_REACH = { fish: 56, lizard: 58, cyclope: 70, demon: 56 }[dashThreat.k] || 60;
      const inLane = perpP < 30 && alongP > -12 && alongP < DASH_REACH + 30;
      if (inLane) {
      let side = 's', bestRun = -1, bestScore = -1e9;
      for (const k of ['a', 'd', 'w', 's']) {
        const run = openRun(s, k, 72);
        const [ex, ey] = k === 'd' ? [1, 0] : k === 'a' ? [-1, 0] : k === 's' ? [0, 1] : [0, -1];
        const mv = Math.min(run, 48);
        const nx = s.px + ex * mv, ny = s.py + ey * mv;
        const perp = Math.abs(ux * (ny - dashThreat.y) - uy * (nx - dashThreat.x));
        const nearOther = Math.min(999, ...s.enemies.filter((e) => e !== dashThreat).map((e) => Math.hypot(e.x - nx, e.y - ny)));
        const score = Math.min(perp, 70) * 2 + Math.min(run, 72) * 0.3 + Math.min(nearOther, 90) * 0.5;
        if (score > bestScore) { bestScore = score; bestRun = run; side = k; }
      }
      // 冲刺前摇 380ms 只够走 36px，紧贴时两条腿只够擦边。Q 位移 110px + 300ms 无敌，当作硬保命。
      const dashK = (dashThreat.k === 'demon' && dashThreat.ph === 'windup') || (dashThreat.ph === 'charge' && bestRun < 40);
      if (dashK && s.qready && now - lastQ > 1200) {
        await release();
        await page.keyboard.down(side); await page.waitForTimeout(30); await page.keyboard.up(side);
        await page.keyboard.press('q'); lastQ = now;
        await page.waitForTimeout(140);
        continue;
      }
      if (held !== side) { await release(); await page.keyboard.down(side); held = side; }
      await page.waitForTimeout(160);
      continue;
      }
    }
    // BATCH117 / G5-79：接触圈护栏。任何小怪贴到 38px 以内（接触判定 24px）立刻反向拉开。
    // 实测两次状态读取之间（~200ms）炎魔就能从 32px 挤进 24px，靠「保持刀距」分支慢慢算来不及。
    if (!(s.iframe > 0) && s.enemies.length) {
      let near = null, nd = 1e9;
      for (const e of s.enemies) { const d = Math.hypot(e.x - s.px, e.y - s.py); if (d < nd) { nd = d; near = e; } }
      if (near && nd < 38) {
        const gdx = near.x - s.px, gdy = near.y - s.py;
        const gwant = Math.abs(gdx) >= Math.abs(gdy) ? (gdx > 0 ? 'd' : 'a') : (gdy > 0 ? 's' : 'w');
        const gaway = { d: 'a', a: 'd', s: 'w', w: 's' }[gwant];
        // BATCH119 / G5-81：背后贴墙时「反向拉开」原地顶墙，被软体动物（dmg 4）贴着 24px 接触圈连击致死
        // （沉水 a1 52.3s/52.9s：mollusc:23 → 15，-4 -4）。改成四向里挑「落点离怪最远、且跑得动」的方向。
        let gk = gaway, gbest = -1e9;
        for (const k of ['a', 'd', 'w', 's']) {
          const ex = k === 'a' ? -1 : k === 'd' ? 1 : 0, ey = k === 'w' ? -1 : k === 's' ? 1 : 0;
          const run = Math.min(openRun(s, k, 72), 56);
          if (run <= 0) continue;
          const sc = Math.hypot(s.px + ex * run - near.x, s.py + ey * run - near.y) + run * 0.25;
          if (sc > gbest) { gbest = sc; gk = k; }
        }
        if (held !== gk) { await release(); await page.keyboard.down(gk); held = gk; }
        await sleepWatch(90);
        continue;
      }
    }
    // BATCH116 / G5-78：站在会掉血的危险区（余烬 / 火雨落点 / 毒雾）里就先走出来。
    // BATCH117 / G5-79：这一支放到弹幕 / 冲撞 / 接触护栏之后 —— 原来它排最前且内部 170ms 一轮 continue，
    // 站在灼烧圈里时整段循环被它独占，炎魔凑到 24px 接触圈、冲撞前摇都没人管（10s 内连吃两个 5 点）。
    if (s.hazards && s.hazards.length) {
      const DK = { burn: 1, rain: 1, poison: 1 };
      const dmg = s.hazards.filter((h) => DK[h.k]);
      // BATCH117 / G5-79：判定半径用 h.r + 4。updateZones 的扣血条件是 d <= z.radius，
      // 原来用 h.r - 2 当「在里面」的阈值，机器人会贴着圈边站（实测 41–43px，半径 44），
      // 每 650ms 吃 1 点灼烧，却永远不触发规避。
      const inside = dmg.filter((h) => Math.hypot(h.x - s.px, h.y - s.py) < h.r + 4);
      if (inside.length) {
        const opts = ['a', 'd', 'w', 's'].map((k) => {
          const [dx, dy] = k === 'a' ? [-1, 0] : k === 'd' ? [1, 0] : k === 'w' ? [0, -1] : [0, 1];
          const nx = s.px + dx * 40, ny = s.py + dy * 40;
          const [tx, ty] = tileOf(nx, ny);
          const blocked = new Set(solidOf(s)).has(tx + ',' + ty);
          const hit = dmg.filter((h) => Math.hypot(h.x - nx, h.y - ny) < h.r + 4).length;
          const clear = Math.min(...dmg.map((h) => Math.hypot(h.x - nx, h.y - ny) - h.r));
          return { k, score: (blocked ? -999 : 0) - hit * 100 + clear };
        });
        opts.sort((a, b) => b.score - a.score);
        const best = opts[0];
        if (best && best.score > -900) {
          if (held !== best.k) { await release(); await page.keyboard.down(best.k); held = best.k; }
          rec.hazardEscapes = (rec.hazardEscapes || 0) + 1;
          await page.waitForTimeout(120);
          continue;
        }
      }
    }

    // 低血先吃地上的心：旧堡第二房经常打到 4–6 血，清完再捡已经来不及。
    if (s.hp <= Math.max(8, Math.floor(s.maxHp * 0.35))) {
      const heart = (s.drops || []).find((d) => d.k === 'heart');
      if (heart) {
        const [sx0, sy0] = tileOf(s.px, s.py), [gx0, gy0] = tileOf(heart.x, heart.y);
        const path = pathNear(new Set(solidOf(s)), sx0, sy0, gx0, gy0);
        const dist = Math.hypot(heart.x - s.px, heart.y - s.py);
        if (dist > 16 && path && path.length <= 8) {
          const moveWant = stepKey(s, path) || keyFor(heart.x - s.px, heart.y - s.py);
          if (moveWant !== held) { await release(); await page.keyboard.down(moveWant); held = moveWant; }
          await page.waitForTimeout(100);
          continue;
        }
      }
    }
    if (s.enemies.length) {
      // 风筝/远程怪：蜘蛛、骷髅会站在 120+ 距离持续放弹幕，近身后要贴死，不能打一刀就退。
      const KITE = ['spider', 'skull', 'eye', 'octopus', 'flam', 'demon', 'lantern', 'spirit', 'mush', 'axolot', 'dragon'];
      // 按“真实可走路径”选目标，而不是直线距离：隔墙的敌人会让我方穿过整房吃弹幕。
      // BATCH116 / G5-78：集火残血。原来是「路径最短优先」，同等距离下会来回换目标，
      // 结果三四只怪都掉一半血、没有一只死，机器人一直被围着打（熔岩首房连死的直接原因）。
      let e = null, epath = null, bestLen = 1e9, bestScore = 1e9;
      // BATCH117 / G5-79：寻路绕开灼烧地裂 / 毒雾 / 火雨圈。原地形 BFS 不看危险区，
      // 目标在圈对侧时直线穿圈 → 规避分支往回推、追怪分支往里走，两边拉扯成原地抖动。
      const zt = zoneTiles(s), zset = new Set(zt);
      const wallsPlain = new Set(solidOf(s));
      const wallsZoned = zt.length ? new Set([...solidOf(s), ...zt]) : wallsPlain;
      for (const foe of s.enemies) {
        const [sx0, sy0] = tileOf(s.px, s.py), [gx0, gy0] = tileOf(foe.x, foe.y);
        const pPlain = pathNear(wallsPlain, sx0, sy0, gx0, gy0) || pathClosest(wallsPlain, sx0, sy0, gx0, gy0);
        const pZ = zt.length ? (pathNear(wallsZoned, sx0, sy0, gx0, gy0) || pathClosest(wallsZoned, sx0, sy0, gx0, gy0)) : null;
        const lenPlain = pPlain ? pPlain.length : 999;
        const lenZ = pZ ? pZ.length : 999;
        const cross = pPlain ? pPlain.filter(([tx, ty]) => zset.has(tx + ',' + ty)).length : 0;
        // 只有「原路径确实横穿危险区 3 格以上」且「绕行多走不超过 8 格」时才绕；
        // 否则说明目标贴着圈边，退回普通路径（由危险区规避分支兜底）。
        const p0 = (cross >= 3 && pZ && lenZ <= lenPlain + 8) ? pZ : pPlain;
        const len = p0 ? p0.length : 999;
        const hpPen = Math.min(20, foe.hp || 0) * 1.8;
        // BATCH119 / G5-81：缩壳的河童（shieldCd 3000 → 盾 1500ms，破盾前 0 伤害）先晾着，别把刀砍在盾上。
        // 沉水 1 房实测 20 HP 河童磨了 12.5s，回放里一半的出手打在盾上。
        const shPen = (foe.k === 'kappa' && foe.sh > 0) ? 45 : 0;
        // BATCH122 / G5-84：贴身冲脸怪（炎魔 / 鱼人 / 蜥蜴 / 独眼）优先处理（近威胁加权）。熔岩实测：炎魔已贴到 19px、
        // 火灵在 71px，旧打分仍按「路径短」选 71px 的火灵 → 砍完火灵按「刀口退半步」往左退 22px，正好送进炎魔怀里 −5。
        // 64px 内按距离线性加权（每 px 18 分）。只对「冲脸怪」生效：G5-84 首版对所有怪加权，
        // 沉水 a1 第 2 间（多只章鱼 / 蝾螈同屏）被打成「谁近打谁」的轮流掉血（3 只全残血、一只没死，78.5s 阵亡），
        // 竹林宝箱房也从 10.7s 拖到 106.7s —— 集火逻辑（hpPen）不能再被近威胁加权盖掉。
        const RUSHERS = ['demon', 'fish', 'lizard', 'cyclope'];
        const nearPen = RUSHERS.includes(foe.k) ? Math.max(0, 64 - Math.hypot(foe.x - s.px, foe.y - s.py)) * 18 : 0;
        const score = len * 10 + hpPen + shPen - nearPen;
        if (score < bestScore) { bestScore = score; bestLen = len; e = foe; epath = p0; }
      }
      if (!e) e = s.enemies[0];
      const dx = e.x - s.px, dy = e.y - s.py, dist = Math.hypot(dx, dy);
      const want = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'd' : 'a') : (dy > 0 ? 's' : 'w');
      const away = { d: 'a', a: 'd', s: 'w', w: 's' }[want];
      // 自动换装可能把忍者刀换成苦无/魔杖/短弓；远程武器不能按近战 44px 贴脸逻辑打，
      // 否则会一直贴到碰撞距离、永远不出手（旧堡 5/6 机关房实机超时的根因）。
      const rangedWeapon = s.weaponKind === 'ranged' || s.weaponKind === 'throw'
        || ['wand', 'bow', 'kunai'].includes(s.weapon);
      if (rangedWeapon && dist <= 190) {
        if (dist < 90) {
          if (held !== away) { await release(); await page.keyboard.down(away); held = away; }
          await page.waitForTimeout(120); continue;
        }
        if (s.facing !== { d: 'right', a: 'left', s: 'down', w: 'up' }[want]) {
          await release();
          await page.keyboard.down(want); await page.waitForTimeout(35); await page.keyboard.up(want);
        }
        if (now - lastAtk > 380) { await page.keyboard.press('Space'); lastAtk = now; }
        await page.waitForTimeout(220); continue;
      }
      // 低血先面朝反方向疾影冲刺，借落地无敌脱离包围。
      // BATCH119 / G5-81：只在「真被贴住（<38px）或被 ≥2 只近身围住」时才交 Q。
      // 旧条件只看 hp ≤ 14 —— 沉水 stage 1 打完首房后血量常年在 14 上下，Q 冷却（8s）一到就朝敌人反方向
      // 冲出 102px，把刚追到 58px 刀口的章鱼 / 蝾螈放走（逐拍实测：28s 只打掉 21 HP 的章鱼，0.75 dps）。
      const closeFoes = s.enemies.filter((en) => Math.hypot(en.x - s.px, en.y - s.py) < 90).length;
      const nearestFoe = Math.min(...s.enemies.map((en) => Math.hypot(en.x - s.px, en.y - s.py)));
      if (s.hp <= 14 && s.qready && now - lastQ > 1000 && (nearestFoe < 38 || closeFoes >= 2)) {
        await release();
        const back = { d: 'a', a: 'd', s: 'w', w: 's' }[want];
        await page.keyboard.down(back); await page.waitForTimeout(30); await page.keyboard.up(back);
        await page.keyboard.press('q'); lastQ = now;
        await page.waitForTimeout(140); continue;
      }
      // 远程/风筝怪（蜘蛛、骷髅、眼怪等）站在 120+ 距离放弹幕，慢慢追只会被磨死。
      // 距离 70–170 且 Q 就绪时向前疾影冲刺 100px，落地无敌帧正好贴脸，再进入近战循环。
      // BATCH122 / G5-84：炎魔（demon）不在「Q 冲刺贴脸」名单里 —— 它是近身蓄力冲撞怪（380ms 前摇 + 220px/s×240ms，
      // 熔岩伤害 5），冲进 6–20px 等于把脸送到冲撞线上。熔岩实测两次 −5 都是 Q 冲进炎魔怀里 0.2s 后挨的。
      if (KITE.includes(e.k) && e.k !== 'demon' && dist >= 65 && dist <= 220 && s.qready && now - lastQ > 1400) {
        await release();
        if (s.facing !== { d: 'right', a: 'left', s: 'down', w: 'up' }[want]) {
          await page.keyboard.down(want); await page.waitForTimeout(30); await page.keyboard.up(want);
        }
        await page.keyboard.press('q'); lastQ = now;
        await sleepWatch(220); continue;
      }
      // 小怪也按真实攻击盒出手：忍者刀 reach 30 + box 17 + 小怪 half 12 ≈ 59。
      // 但攻击盒是 34×30 的前向矩形，斜 40px 时纵轴会擦空；先在副轴对齐再砍，
      // 否则会在 48–54px 原地空挥到超时（fort:4 第二房蜘蛛超时根因）。
      const axisX = Math.abs(dx) >= Math.abs(dy);
      const cross = axisX ? Math.abs(dy) : Math.abs(dx);
      // 只在“还够得着但斜轴太偏”时对齐；dist <= 46 时直接砍。
      // 旧逻辑在 45° 斜角、dist 35 时也要求对齐，机器人贴墙后永远不出手，
      // 会在只剩 1 HP 的蜘蛛面前站到死（fort:2 单蜘蛛卡死根因）。
      if (dist > 46 && dist <= 60 && cross > 29) {
        const alignKey = axisX ? (dy > 0 ? 's' : 'w') : (dx > 0 ? 'd' : 'a');
        if (held !== alignKey) { await release(); await page.keyboard.down(alignKey); held = alignKey; }
        await page.waitForTimeout(90); continue;
      }
      // BATCH119 / G5-81：退半步也要看背后有没有墙 —— 贴墙时按 away 是原地顶墙白挨打（沉水首房在左下角连吃鱼人冲撞 + 蝾螈弹）。
      const canBack = openRun(s, away, 48) >= 16;
      if (dist <= 58 && now - lastAtk > atkGate) {
        if (held) { await release(); }
        if (s.facing !== { d: 'right', a: 'left', s: 'down', w: 'up' }[want]) {
          await page.keyboard.down(want); await page.waitForTimeout(35); await page.keyboard.up(want);
        }
        await page.keyboard.press('Space'); lastAtk = now;
        // 近战小怪：打一刀就退，等冷却再进。
        // 风筝怪：不能退太远（一退它又拉开 120px），也不能一直按着前进——
        // BATCH117 / G5-79：原来 hold=want 一路挤到 24px 接触圈里吃碰撞伤害（炎魔/熔灵 dmg 2–5）。
        // 刀口距离是 13–57px（reach 30 ± 半盒 17 + 怪 half），所以 44–58 这段既砍得到、又不碰身体。
        // BATCH117 / G5-79：砍完那一刀后不再按 want 前压。原来 dist>52 时按住 want 走满 230ms（+22px），
        // 从 57px 直接挤进 35px 再进 24px 接触圈 —— 炎魔 5 点、熔灵 2 点都是这么挨的。站在刀口等下一刀即可。
        // BATCH119 / G5-81：远程环带怪（章鱼 / 火灵 / 鬼灯 / 火魂 / 蝾螈 / 龙）挨刀后被击退约 19px 并继续退距，
        // 砍完原地站 230ms 等于把刚打出来的距离白送回去：一刀 → 拉开到 ~85px → 再追 0.4–0.6s（实测 3–4 dps，
        // 沉水 141s 打一只 15HP 蝾螈要 5.6s）。对这些怪改成「砍完顺着刀势跟半步」：等待期间按住 want 追回击退距离，
        // 下一刀能卡着冷却到点就打。近战怪仍退半步防接触；炎魔不进名单（会蓄力冲撞，不主动贴近）。
        const PRESS = ['octopus', 'flam', 'lantern', 'spirit', 'axolot', 'dragon'];
        // BATCH120 / G5-82：近战怪挨刀后被击退 ~19px，砍完原地等冷却即可（旧写法此时还按 away 再退 0.2s，
        // 下一刀要重走 30–40px 才回刀口；冷却 295ms 的刀被拖成 0.8s/刀）。
        // BATCH122 / G5-84：炎魔挨刀后立刻退半步（和近战怪一样）：它走 46px/s，砍完站桩等 235ms 冷却会被它
        // 走到 24px 接触圈里（熔岩实测 −5：DEMON 还在 walk 状态就撞上了，不是冲撞）。
        const hold = PRESS.includes(e.k) ? (dist >= 54 ? want : (canBack ? away : null))
          : e.k === 'demon' ? (canBack ? away : null)
          : KITE.includes(e.k) ? (dist < 46 && canBack ? away : null) : null;
        if (held !== hold) { await release(); if (hold) await page.keyboard.down(hold); held = hold; }
        // 睡到刀冷却到点前 ~60ms 醒来：醒来后循环顶 state() 的往返正好补上余量，下一刀卡着冷却打。
        await sleepWatch(Math.max(120, atkGate - 60)); continue;
      }
      // 攻击冷却中且贴脸：近战小怪退半步避免站桩吃碰撞；风筝怪停在 44–58 的刀口环带里，
      // 太近退半步、太远（怪在后退）贴回去，正好卡在攻击距离内。
      if (dist < 46) {
        const hold = e.k === 'demon' ? (canBack ? away : null) : KITE.includes(e.k) ? (dist < 44 && canBack ? away : dist > 52 ? want : null) : (canBack ? away : null);
        if (held !== hold) { await release(); if (hold) await page.keyboard.down(hold); held = hold; }
        await sleepWatch(120); continue;
      }
      if (dist > 48) {
        // BATCH117 / G5-79：已在刀口外沿（48–58）时不再前压，原地等冷却刀；只有 >58 才真的追。
        if (KITE.includes(e.k) && dist <= 58) {
          if (held) await release();
          await page.waitForTimeout(70); continue;
        }
        // BATCH119 / G5-81：能直走就直走（八方向全速 96px/s），直走被墙挡才退回格子 BFS。
        // 旧写法无条件走 stepKey(epath)：先对齐格心再拐弯，追退距风筝怪时有效速度只剩一半。
        const sk = steerKeys(s, dx, dy, new Set(solidOf(s)));
        const moveWant = sk || stepKey(s, epath) || want;
        // BATCH116 / G5-78：追远程风筝怪（flam / lantern / dragon）时光靠走追不进 58px，
        // 技能就绪且距离 ≥130 时用突进技拉近，否则熔岩 / 沉水首房会一直在追、一直挨打。
        if (dist >= 130 && await travelDash(moveWant, dist)) continue;
        await holdKeys(moveWant);
      }
    } else {
      // 清房后先捡掉落（金币/心/宝石/强化），再考虑篝火和门。只靠走近拾取，不按任何作弊键。
      // 武器掉落会原地互换，先跳过；本轮只收金币 / 心 / 强化 / 钥匙。
      if (dropRoom !== s.roomKey) { dropRoom = s.roomKey; dropSkip = new Set(); dropTry = { key: '', t: 0 }; }
      const drop = (s.drops || []).find((x) => x.k !== 'weapon' && !dropSkip.has(x.k + '@' + Math.round(x.x / 8) + ',' + Math.round(x.y / 8)));
      if (drop) {
        const dkey = drop.k + '@' + Math.round(drop.x / 8) + ',' + Math.round(drop.y / 8);
        const dist = Math.hypot(drop.x - s.px, drop.y - s.py);
        if (dist > 18) {
          if (dropTry.key !== dkey) dropTry = { key: dkey, t: now };
          else if (now - dropTry.t > 2200) { dropSkip.add(dkey); dropTry = { key: '', t: 0 }; continue; }
          const [sx, sy] = tileOf(s.px, s.py), [gx, gy] = tileOf(drop.x, drop.y);
          const path = pathNear(new Set(solidOf(s)), sx, sy, gx, gy);
          // BATCH119 / G5-81：捡掉落也改直走（八方向 96px/s）；清房后 4–6 枚掉落 + 走到门，
          // 旧 stepKey 的格子对齐让每次换房要多花 3–6s。
          const moveWant = steerKeys(s, drop.x - s.px, drop.y - s.py, new Set(solidOf(s))) || stepKey(s, path) || keyFor(drop.x - s.px, drop.y - s.py);
          if (moveWant.length === 1 && await travelDash(moveWant, dist)) continue;
          await holdKeys(moveWant);
          await page.waitForTimeout(100);
          continue;
        }
      }
      // 商店：先走到摊主前按 E 打开价目面板（每间只试一次），再由上面的面板分支决定买不买。
      // BATCH120 / G5-82：金币 < 4（回血价）时不去摊主面前按 E —— 打开了也买不起，白跑一个来回。
      if (s.roomType === 'shop' && !s.enemies.length && s.coins >= 4) {
        const vendor = (s.props || []).find((x) => x.k === 'npc' && !/Customer$/i.test(String(x.t || '')));
        rec.shopTry = rec.shopTry || {};
        if (vendor && !rec.shopTry[s.roomKey]) {
          const dist = Math.hypot(vendor.x - s.px, vendor.y - s.py);
          if (dist <= 42) {
            rec.shopTry[s.roomKey] = 1;
            await release();
            await page.keyboard.press('e');
            await page.waitForTimeout(260);
            continue;
          }
          const path = pathNear(new Set(solidOf(s)), ...tileOf(s.px, s.py), ...tileOf(vendor.x, vendor.y + 30));
          const moveWant = steerKeys(s, vendor.x - s.px, vendor.y + 30 - s.py, new Set(solidOf(s))) || stepKey(s, path) || keyFor(vendor.x - s.px, vendor.y + 30 - s.py);
          if (await travelDash(moveWant, dist)) continue;
          await holdKeys(moveWant);
          await page.waitForTimeout(100);
          continue;
        }
      }
      // 篝火：血量不满且 2 金币时，先走到火堆按 E 付钱回血，再走门。
      // 旧堡 2–6 的篝火免费，不能再用“至少 2 金币”把自己挡在火堆外。
      // 旧堡 2 关起篝火免费；旧堡 1 关只有首领门前（7 房里的第 6 间，idx5）免费，其余仍要 2 金币。
      // 旧写法 startsWith('fort:') 把旧堡 1 关也当免费，金币不够时会反复按 E 开一个买不起的面板。
      const skey = String(s.stageKey || '');
      const fortFreeRest = /^fort:[2-9]/.test(skey) || (skey === 'fort:1' && s.roomIdx === 5);
      const restAffordable = fortFreeRest || s.coins >= 2;
      const rest = s.roomType === 'rest' && s.hp < s.maxHp && restAffordable && restBlocked !== s.roomKey ? s.props.find((x) => x.k === 'rest') : null;
      if (rest) {
        const [sx, sy] = tileOf(s.px, s.py), [gx, gy] = tileOf(rest.x, rest.y);
        const dist = Math.hypot(rest.x - s.px, rest.y - s.py);
        if (dist <= 44) {
          await release();
          await page.keyboard.press('e');
          await page.waitForTimeout(260);
          continue;
        }
        const path = pathNear(new Set(solidOf(s)), sx, sy, gx, gy);
        const moveWant = steerKeys(s, rest.x - s.px, rest.y - s.py, new Set(solidOf(s))) || stepKey(s, path) || keyFor(rest.x - s.px, rest.y - s.py);
        if (await travelDash(moveWant, dist)) continue;
        await holdKeys(moveWant);
        await page.waitForTimeout(100);
        continue;
      }
      // 机关房：清完守卫后必须走到石像按 E 拉机关，否则门不开、机器人会在原地耗到超时。
      const gate = s.roomType === 'gate' ? s.props.find((x) => x.k === 'gate') : null;
      if (gate) {
        const [sx, sy] = tileOf(s.px, s.py), [gx, gy] = tileOf(gate.x, gate.y);
        const dist = Math.hypot(gate.x - s.px, gate.y - s.py);
        if (dist <= 44) {
          await release();
          await page.keyboard.press('e');
          await page.waitForTimeout(260);
          continue;
        }
        const path = pathNear(new Set(solidOf(s)), sx, sy, gx, gy);
        const moveWant = steerKeys(s, gate.x - s.px, gate.y - s.py, new Set(solidOf(s))) || stepKey(s, path) || keyFor(gate.x - s.px, gate.y - s.py);
        if (await travelDash(moveWant, dist)) continue;
        await holdKeys(moveWant);
        await page.waitForTimeout(100);
        continue;
      }
      // 清房后只走能通向更高 idx 的门；避免在两间房之间来回触发天赋。只走门中心，不调用 tryExit。
      const dirs = (s.nextDoors && s.nextDoors.length ? s.nextDoors.map((d) => d.dir) : []);
      const dir = dirs.includes('r') ? 'r' : dirs.includes('l') ? 'l' : dirs.includes('d') ? 'd' : dirs.includes('u') ? 'u' : null;
      if (dir) {
        const target = dir === 'l' ? [1, 13] : dir === 'r' ? [22, 13] : dir === 'u' ? [12, 1] : [12, 24];
        const [sx, sy] = tileOf(s.px, s.py);
        // BATCH119 / G5-81：门的目标格被摊棚 / 站定顾客占成实心格时 pathTo 直接返回 null，
        // 旧代码退化成「一直按门方向键」顶墙（沙海商店房实测卡在右下角 (718,762) 到超时）。
        // 改走 pathNear：目标格不可达时绕到它四周最近的可走格，再由 checkDoors 的贴边判定触发出门。
        const doorWalls = new Set(solidOf(s));
        const path = pathTo(doorWalls, sx, sy, target[0], target[1]) || pathNear(doorWalls, sx, sy, target[0], target[1]);
        let want;
        const step = stepKey(s, path);
        // BATCH119 / G5-81：出房也允许八方向直走（朝路径下一节点），拐角前被挡就退回 stepKey 的格子对齐。
        // 沉水商店房实测旧逻辑在摊棚下方 (338,460) 顶了 4.5s（w/s 来回）没走到右门。
        // 注意 pathTo 返回的路径不含起点格，下一节点是 path[0] 而不是 path[1]（取 path[1] 会斜跨拐角 → 顶墙角来回）。
        const dirKey = dir === 'l' ? 'a' : dir === 'r' ? 'd' : dir === 'u' ? 'w' : 's';
        // path 为空 = 已经站在门格上（BFS 起点即终点），此时直接按门方向键贴边出门；
        // 不能拿「朝门格中心」的 steerKeys 顶替：人站在门格边沿时朝中心只会上下抖（竹林商店房实测 (47,429)↔(47,437) 来回）。
        if (path && path.length) {
          const nodeX = path[0][0] * TILE + TILE / 2;
          const nodeY = path[0][1] * TILE + TILE / 2;
          want = steerKeys(s, nodeX - s.px, nodeY - s.py, doorWalls) || step || dirKey;
        } else {
          want = dirKey;
        }
        const doorDist = Math.hypot(target[0] * TILE + TILE / 2 - s.px, target[1] * TILE + TILE / 2 - s.py);
        // BATCH119 / G5-81：steerKeys 可能给出两键键串（如 'as'），这里必须走 holdKeys 逐键按下。
        // 初版直接 page.keyboard.down(want) 在熔岩第 3 次尝试门口抛 Unknown key: "as" 崩掉整跑。
        if (want.length === 1 && await travelDash(want, doorDist)) continue;
        await holdKeys(want);
        // 到门边再持续按方向，让 checkDoors 触发。
        const near = (dir === 'l' && s.px < 40) || (dir === 'r' && s.px > 728) || (dir === 'u' && s.py < 40) || (dir === 'd' && s.py > 792);
        if (near) { await page.waitForTimeout(80); }
      } else {
        await release();
        // 门还没开时等待；若卡住超过 2s 仍无门，交给上层超时。
        await page.waitForTimeout(150);
      }
    }
    await page.waitForTimeout(90);
  }
  await release();
  const end = await state(page);
  rec.endHp = end.hp;
  rec.endRoom = end.roomIdx;
  rec.endRoomKey = end.roomKey;
  rec.endedAt = Date.now();
  rec.durationMs = rec.endedAt - rec.startedAt;
  rec.kills = end.kills;
  rec.coins = end.coins;
  rec.gems = end.gems;
  rec.talentsFinal = await page.evaluate(() => window.__state.talents.slice());
  rec.bossKind = end.bossKind || '';
  rec.bossEnd = end.bossInfo ? { ph: end.bossInfo.ph, hp: end.bossInfo.hp, maxHp: end.bossInfo.maxHp } : null;
  rec.endEnemies = end.enemies.map((e) => ({ k: e.k, x: e.x, y: e.y, hp: e.hp }));
  rec.endPx = end.px; rec.endPy = end.py;
  rec.error = endedTimeout(rec) ? 'timeout' : '';
  delete rec.__t;
  if (rec.ended !== 'dead' && rec.ended !== '') delete rec.trace;
  return rec;
}
function endedTimeout(rec) { return rec.ended === ''; }

async function afterRun(page, advance) {
  await page.waitForTimeout(400);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  if (await page.evaluate(() => window.__game.scene.isActive('play'))) { await page.keyboard.press('Enter'); await page.waitForTimeout(400); }
  await page.waitForFunction(() => window.__game.scene.isActive('map'), null, { timeout: 15000 });
  // 胜利后地图默认仍停在刚通关的关卡；按 ↓ 选中下一关，再由 openSelect 进入。
  if (advance) {
    await page.keyboard.press('ArrowDown');
    await page.waitForTimeout(180);
  }
}
async function startFromMap(page, stageIndex) {
  await openSelect(page);
  await page.evaluate(() => window.__game.scene.getScene('select').confirm());
  await page.waitForFunction(() => window.__game.scene.isActive('play') && window.__state && window.__state.stageKey, null, { timeout: 30000 });
}

const server = await serve();
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ headless: true, executablePath: '/usr/local/bin/chromium', args: ['--no-sandbox', '--disable-gpu', '--no-proxy-server'] });
mkdirSync(join(ROOT, 'docs/revamp/playtest'), { recursive: true });
try {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
  const page = await ctx.newPage();
  // 固定随机种子：让房间蛇形翻转 / 怪物组合 / 出生点可复现；不传 seed 时保持原随机行为。
  if (SEED) {
    await page.addInitScript((seed) => {
      let a = seed >>> 0;
      Math.random = () => {
        a = (a * 1664525 + 1013904223) >>> 0;
        return a / 4294967296;
      };
    }, SEED);
  }
  if (CI >= 0) {
    await page.addInitScript((s) => {
      if (!localStorage.getItem('na.save')) localStorage.setItem('na.save', JSON.stringify(s));
    }, seedSave);
  }
  page.__base = base;
  page.on('pageerror', (e) => out.errors.push('PAGEERR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') out.errors.push('CONSOLE ' + m.text()); });
  await startFirstStage(page);
  let stage = START, attempt = 1;
  while (stage <= END) {
    const attemptRec = await runStage(page, stage, attempt);
    out.stages.push(attemptRec);
    await page.screenshot({ path: join(ROOT, `docs/revamp/playtest/${TAG}-${stage}-a${attempt}-${attemptRec.ended || 'timeout'}.png`) });
    attemptRec.screenshot = `docs/revamp/playtest/${TAG}-${stage}-a${attempt}-${attemptRec.ended || 'timeout'}.png`;
    if (attemptRec.ended === 'dead') {
      if (attempt >= MAX_ATTEMPTS) {
        out.errors.push(`stage ${stage} dead after ${attempt} attempts; abort remaining stages`);
        break;
      }
      attempt += 1;
      await afterRun(page, false);
      await startFromMap(page, stage);
      continue;
    }
    if (attemptRec.ended === 'win') {
      await afterRun(page, true);
      stage += 1; attempt = 1;
      if (stage <= END) await startFromMap(page, stage);
      continue;
    }
    // 超时后游戏仍停在 play，直接重载并重新进本关；不算通关，只给同一关多一次真实输入机会。
    if (attempt < MAX_ATTEMPTS) {
      attempt += 1;
      await startFirstStage(page, stage);
      continue;
    }
    out.errors.push(`stage ${stage} timeout after ${attempt} attempts`);
    break;
  }
  await ctx.close();
} finally {
  await browser.close();
  server.close();
}
out.passed = out.errors.length === 0;
mkdirSync(join(ROOT, 'docs/audit'), { recursive: true });
writeFileSync(join(ROOT, `docs/audit/${OUT_NAME}.json`), JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
if (!out.passed) process.exitCode = 1;
