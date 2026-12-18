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

const STAGE_TIMEOUT = Number(opt('stageTime', 150000));
const MAX_ATTEMPTS = Math.max(1, Math.min(5, Number(opt('attempts', 3)) || 3));
const SEED = Math.max(0, Number(opt('seed', 0)) || 0);
const TAG = opt('tag', CHAPTER === 'bamboo' ? 'ch1' : CHAPTER);
const OUT_NAME = CHAPTER === 'bamboo' ? 'PLAYTEST-CH1' : `PLAYTEST-${CHAPTER.toUpperCase()}`;
const out = { chapter: CHAPTER, stages: [], errors: [], mode: 'real-keyboard-input', notes: 'Real movement / attack / doors / talent panel; no __dbg.next or __dbg.win.' };
if (SEED) out.seed = SEED;

// 测第二章起：预置前序章节通关星级，模拟玩家已完成第一章；不跳过目标章节自身解锁。
const CHAPTERS = JSON.parse(readFileSync(join(ROOT, 'web/data/chapters.json'), 'utf8')).chapters || [];
const CI = CHAPTERS.findIndex((c) => c.id === CHAPTER);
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
  for (let d = 16; d <= max; d += 16) {
    const [tx, ty] = tileOf(s.px + dx * d, s.py + dy * d);
    if (walls.has(tx + ',' + ty)) return d - 16;
  }
  return max;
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
  const rec = { stage: start.stageKey, stageIndex, attempt, startHp: start.hp, maxHp: start.maxHp, weapon: start.weapon, rooms: [], startedAt: Date.now(), maxRoom: 0, minHp: start.hp, hitsApprox: 0, talents: [], rest: 0, ended: '' };
  const rooms = new Map();
  let lastRoom = null, held = null, lastAtk = 0, lastQ = 0, lastSnapAt = 0, lastHp = start.hp, lastTraceAt = 0;
  let lastPosAt = Date.now(), lastPosX = start.px, lastPosY = start.py;
  let dashMemo = null;
  const t0 = Date.now();
  const release = async () => { if (held) { await page.keyboard.up(held); held = null; } };
  while (Date.now() - t0 < STAGE_TIMEOUT) {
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
      if (s.roomType === 'rest' && s.hp < s.maxHp && (s.coins >= 2 || freeRest) && (s.panelLabels[0] || '').includes('回')) {
        await page.keyboard.press('1');
        rec.rest = (rec.rest || 0) + 1;
        await page.waitForTimeout(240);
        continue;
      }
      await page.keyboard.press('Escape'); await page.waitForTimeout(160); continue;
    }
    if (s.talking) { await release(); await page.keyboard.press('Space'); await page.waitForTimeout(140); continue; }

    // 顶墙脱困：机器人按路径顶住墙时，会一直保持同一方向直到超时。
    // 连续 1.2s 几乎没位移就反方向退一步，下一轮重新算路径。
    if (Date.now() - lastPosAt > 1200) {
      const moved = Math.hypot(s.px - lastPosX, s.py - lastPosY);
      if (held && moved < 5 && (s.enemies.length === 0 || s.bossInfo || s.enemies.length <= 2)) {
        const back = { a: 'd', d: 'a', w: 's', s: 'w' }[held];
        await release();
        if (back) { await page.keyboard.down(back); await page.waitForTimeout(320); await page.keyboard.up(back); }
        lastPosAt = Date.now(); lastPosX = s.px; lastPosY = s.py;
        continue;
      }
      lastPosAt = Date.now(); lastPosX = s.px; lastPosY = s.py;
    }

    const now = Date.now();
    // 清场后的长距离移动用疾影冲刺赶路：旧堡 7 房关卡 180s 里，
    // 机关房到石像 / 篝火到门 / 清房到门经常要走 20–30s，Q 可以省下 8–15s。
    const travelDash = async (dir, dist) => {
      if (!s.qready || now - lastQ < 1400 || dist < 130 || openRun(s, dir, 96) < 40) return false;
      await release();
      if (s.facing !== { d: 'right', a: 'left', s: 'down', w: 'up' }[dir]) {
        await page.keyboard.down(dir); await page.waitForTimeout(30); await page.keyboard.up(dir);
      }
      await page.keyboard.press('q'); lastQ = now;
      await page.waitForTimeout(120);
      return true;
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
      let side;
      if (Math.abs(danger.sh.vx) > Math.abs(danger.sh.vy)) {
        // 横向弹：上下躲，优先往房间中间/空间大的一侧。
        side = s.py < 540 ? 's' : 'w';
      } else {
        // 纵向弹：左右躲。
        side = s.px < 384 ? 'd' : 'a';
      }
      // BATCH117 / G5-79：按「真正会拉大距离的一侧」选，而不是永远挑房间中线一侧。
      // 旧写法只看 openRun，两侧一样大就固定取第一个（横向弹永远 's'），实测弹从下方斜着飞来时
      // 往 s 躲等于迎着弹线走（垂直间距 15.6px → 越躲越小 → 21px 处吃弹）。
      // 改成 0.5s 前向推演：把当前所有弹体按速度外推，对比向两侧各走一步后「与所有弹的最小距离」。
      const cands = Math.abs(danger.sh.vx) > Math.abs(danger.sh.vy) ? ['s', 'w'] : ['d', 'a'];
      const simScore = (k) => {
        const [ex, ey] = k === 'd' ? [1, 0] : k === 'a' ? [-1, 0] : k === 's' ? [0, 1] : [0, -1];
        const run = openRun(s, k, 72);
        let worst = 1e9;
        for (let tt = 0.05; tt <= 0.5; tt += 0.05) {
          const mv = Math.min(run, 96 * tt);
          const px = s.px + ex * mv, py = s.py + ey * mv;
          for (const sh of s.shots || []) {
            const d2 = Math.hypot(px - (sh.x + sh.vx * tt), py - (sh.y + sh.vy * tt));
            if (d2 < worst) worst = d2;
          }
        }
        return worst;
      };
      let bestScore = -1;
      for (const k of cands) { const sc = simScore(k); if (sc > bestScore) { bestScore = sc; side = k; } }
      // 低血时用疾影冲刺吃无敌帧穿弹，不再靠两条腿硬躲。
      if (s.hp <= 18 && s.qready && now - lastQ > 1200) {
        await release();
        await page.keyboard.down(side); await page.waitForTimeout(30); await page.keyboard.up(side);
        await page.keyboard.press('q'); lastQ = now;
        await page.waitForTimeout(150);
        continue;
      }
      if (held !== side) { await release(); await page.keyboard.down(side); held = side; }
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
          if (now - lastAtk > 340) { await page.keyboard.press('Space'); lastAtk = now; }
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
        if (now - lastAtk > 340) {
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
        // Boss 房有柱子和窄门，直接朝 Boss 走会顶墙；沿真实可走路径绕。
        const path = pathNear(new Set(solidOf(s)), ...tileOf(s.px, s.py), ...tileOf(b.x, b.y))
          || pathClosest(new Set(solidOf(s)), ...tileOf(s.px, s.py), ...tileOf(b.x, b.y));
        const moveWant = stepKey(s, path) || bwant;
        if (moveWant !== held) { await release(); await page.keyboard.down(moveWant); held = moveWant; }
      }
      await page.waitForTimeout(100);
      continue;
    }
    // 独眼/蜥蜴蓄力冲刺、炎魔蓄力冲撞：横向侧移，别沿冲锋线后退（后退必吃）。
    // BATCH117 / G5-79：炎魔冲撞（windup 380ms → charge 220px/s×240ms，5 点伤害）此前完全不在
    // 闪避名单里，机器人贴着炎魔砍时被正面撞中三次（HIT nearFoe demon:17/26/29）。
    const dashThreat = s.enemies.find((e) => (e.k === 'cyclope' || e.k === 'lizard' || e.k === 'demon')
      && (e.ph === 'windup' || e.ph === 'dash' || e.ph === 'charge'));
    if (dashThreat) {
      const ddx = dashThreat.x - s.px, ddy = dashThreat.y - s.py;
      // BATCH117 / G5-79：炎魔的 aim 在前摇开始时锁定（updateDemonFoe：e.aim = dirv.clone()），
      // 整段前摇 380ms + 冲撞 240ms 方向都不变 —— 只要横移出这条线 ≥24px 就绝对安全。
      // 旧写法每拍用「怪→玩家」当前连线的主轴选 s/w 或 a/d，玩家一横移主轴就翻转
      // （a → s → … 震荡，实测 260ms 只挪了 18px），还在原地被冲撞追尾。
      // 现在第一次看到蓄力时把瞄准方向记下来（dashMemo），之后始终按这条固定直线的
      // 垂直距离打分选方向，不再翻转。
      if (!dashMemo || dashMemo.k !== dashThreat.k || now - dashMemo.t > 900) {
        const L = Math.hypot(ddx, ddy) || 1;
        dashMemo = { k: dashThreat.k, t: now, ux: ddx / L, uy: ddy / L };
      }
      const ux = dashMemo.ux, uy = dashMemo.uy;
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
    // BATCH117 / G5-79：接触圈护栏。任何小怪贴到 38px 以内（接触判定 24px）立刻反向拉开。
    // 实测两次状态读取之间（~200ms）炎魔就能从 32px 挤进 24px，靠「保持刀距」分支慢慢算来不及。
    if (!(s.iframe > 0) && s.enemies.length) {
      let near = null, nd = 1e9;
      for (const e of s.enemies) { const d = Math.hypot(e.x - s.px, e.y - s.py); if (d < nd) { nd = d; near = e; } }
      if (near && nd < 38) {
        const gdx = near.x - s.px, gdy = near.y - s.py;
        const gwant = Math.abs(gdx) >= Math.abs(gdy) ? (gdx > 0 ? 'd' : 'a') : (gdy > 0 ? 's' : 'w');
        const gaway = { d: 'a', a: 'd', s: 'w', w: 's' }[gwant];
        if (held !== gaway) { await release(); await page.keyboard.down(gaway); held = gaway; }
        await page.waitForTimeout(90);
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
        const score = len * 10 + hpPen;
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
      if (s.hp <= 14 && s.qready && now - lastQ > 1000) {
        await release();
        const back = { d: 'a', a: 'd', s: 'w', w: 's' }[want];
        await page.keyboard.down(back); await page.waitForTimeout(30); await page.keyboard.up(back);
        await page.keyboard.press('q'); lastQ = now;
        await page.waitForTimeout(140); continue;
      }
      // 远程/风筝怪（蜘蛛、骷髅、眼怪等）站在 120+ 距离放弹幕，慢慢追只会被磨死。
      // 距离 70–170 且 Q 就绪时向前疾影冲刺 100px，落地无敌帧正好贴脸，再进入近战循环。
      if (KITE.includes(e.k) && dist >= 65 && dist <= 220 && s.qready && now - lastQ > 1400) {
        await release();
        if (s.facing !== { d: 'right', a: 'left', s: 'down', w: 'up' }[want]) {
          await page.keyboard.down(want); await page.waitForTimeout(30); await page.keyboard.up(want);
        }
        await page.keyboard.press('q'); lastQ = now;
        await page.waitForTimeout(220); continue;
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
      if (dist <= 58 && now - lastAtk > 340) {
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
        const hold = KITE.includes(e.k) ? (dist < 46 ? away : null) : away;
        if (held !== hold) { await release(); if (hold) await page.keyboard.down(hold); held = hold; }
        await page.waitForTimeout(230); continue;
      }
      // 攻击冷却中且贴脸：近战小怪退半步避免站桩吃碰撞；风筝怪停在 44–58 的刀口环带里，
      // 太近退半步、太远（怪在后退）贴回去，正好卡在攻击距离内。
      if (dist < 46) {
        const hold = KITE.includes(e.k) ? (dist < 44 ? away : dist > 52 ? want : null) : away;
        if (held !== hold) { await release(); if (hold) await page.keyboard.down(hold); held = hold; }
        await page.waitForTimeout(120); continue;
      }
      if (dist > 48) {
        // BATCH117 / G5-79：已在刀口外沿（48–58）时不再前压，原地等冷却刀；只有 >58 才真的追。
        if (KITE.includes(e.k) && dist <= 58) {
          if (held) await release();
          await page.waitForTimeout(70); continue;
        }
        const path = epath;
        const moveWant = stepKey(s, path) || want;
        // BATCH116 / G5-78：追远程风筝怪（flam / lantern / dragon）时光靠走追不进 58px，
        // 技能就绪且距离 ≥130 时用突进技拉近，否则熔岩 / 沉水首房会一直在追、一直挨打。
        if (dist >= 130 && await travelDash(moveWant, dist)) continue;
        if (moveWant !== held) { await release(); await page.keyboard.down(moveWant); held = moveWant; }
      }
    } else {
      // 清房后先捡掉落（金币/心/宝石/强化），再考虑篝火和门。只靠走近拾取，不按任何作弊键。
      // 武器掉落会原地互换，先跳过；本轮只收金币 / 心 / 强化 / 钥匙。
      const drop = (s.drops || []).find((x) => x.k !== 'weapon');
      if (drop) {
        const [sx, sy] = tileOf(s.px, s.py), [gx, gy] = tileOf(drop.x, drop.y);
        const dist = Math.hypot(drop.x - s.px, drop.y - s.py);
        if (dist > 18) {
          const path = pathNear(new Set(solidOf(s)), sx, sy, gx, gy);
          const moveWant = stepKey(s, path) || keyFor(drop.x - s.px, drop.y - s.py);
          if (await travelDash(moveWant, dist)) continue;
          if (moveWant !== held) { await release(); await page.keyboard.down(moveWant); held = moveWant; }
          await page.waitForTimeout(100);
          continue;
        }
      }
      // 商店：先走到摊主前按 E 打开价目面板（每间只试一次），再由上面的面板分支决定买不买。
      if (s.roomType === 'shop' && !s.enemies.length) {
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
          const moveWant = stepKey(s, path) || keyFor(vendor.x - s.px, vendor.y + 30 - s.py);
          if (await travelDash(moveWant, dist)) continue;
          if (moveWant !== held) { await release(); await page.keyboard.down(moveWant); held = moveWant; }
          await page.waitForTimeout(120);
          continue;
        }
      }
      // 篝火：血量不满且 2 金币时，先走到火堆按 E 付钱回血，再走门。
      // 旧堡 2–6 的篝火免费，不能再用“至少 2 金币”把自己挡在火堆外。
      const restAffordable = String(s.stageKey || '').startsWith('fort:') || s.coins >= 2;
      const rest = s.roomType === 'rest' && s.hp < s.maxHp && restAffordable ? s.props.find((x) => x.k === 'rest') : null;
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
        const moveWant = stepKey(s, path) || keyFor(rest.x - s.px, rest.y - s.py);
        if (await travelDash(moveWant, dist)) continue;
        if (moveWant !== held) { await release(); await page.keyboard.down(moveWant); held = moveWant; }
        await page.waitForTimeout(120);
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
        const moveWant = stepKey(s, path) || keyFor(gate.x - s.px, gate.y - s.py);
        if (await travelDash(moveWant, dist)) continue;
        if (moveWant !== held) { await release(); await page.keyboard.down(moveWant); held = moveWant; }
        await page.waitForTimeout(120);
        continue;
      }
      // 清房后只走能通向更高 idx 的门；避免在两间房之间来回触发天赋。只走门中心，不调用 tryExit。
      const dirs = (s.nextDoors && s.nextDoors.length ? s.nextDoors.map((d) => d.dir) : []);
      const dir = dirs.includes('r') ? 'r' : dirs.includes('l') ? 'l' : dirs.includes('d') ? 'd' : dirs.includes('u') ? 'u' : null;
      if (dir) {
        const target = dir === 'l' ? [1, 13] : dir === 'r' ? [22, 13] : dir === 'u' ? [12, 1] : [12, 24];
        const [sx, sy] = tileOf(s.px, s.py);
        const path = pathTo(new Set(solidOf(s)), sx, sy, target[0], target[1]);
        let want;
        const step = stepKey(s, path);
        want = step || (dir === 'l' ? 'a' : dir === 'r' ? 'd' : dir === 'u' ? 'w' : 's');
        const doorDist = Math.hypot(target[0] * TILE + TILE / 2 - s.px, target[1] * TILE + TILE / 2 - s.py);
        if (await travelDash(want, doorDist)) continue;
        if (want !== held) { await release(); await page.keyboard.down(want); held = want; }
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
