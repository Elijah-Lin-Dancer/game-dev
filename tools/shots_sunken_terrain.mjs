#!/usr/bin/env node
/* G5-43 取证：沉水神殿地形套件。960 / 640 两视口拍 普通房 / 左上墙角 / 宝箱房 / 石龛房 / Boss 房，
 * 记录地面 TileSprite、墙体 / 阴影图集键与墙体数量。沉水 8 房模板：
 * battle, battle, battle, elite, elite, treasure, shrine, boss
 */
const PW = process.env.PLAYWRIGHT_PATH || '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const CHROME = '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const OUT = process.env.OUT_DIR || 'docs/revamp/playtest';
const PREFIX = process.env.SHOT_PREFIX || 'g543';

const browser = await chromium.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--disable-gpu'].concat(BASE.includes('127.0.0.1') ? ['--no-proxy-server'] : []),
});

const report = [];
for (const vp of [{ w: 960, h: 540 }, { w: 640, h: 360 }]) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/index.html?debug=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && window.__chaptersData);
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game && window.__chaptersData);

  const boot = async (stage) => {
    await page.evaluate((i) => {
      window.__GOD = true;
      const g = window.__game;
      ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
      g.scene.start('play', { char: 'ninja', stage: { chapter: 'sunken', chapterName: '沉水神殿', index: i }, difficulty: 'normal' });
    }, stage);
    await page.waitForFunction((i) => !!(window.__playScene && window.__playScene.spec && window.__playScene.spec.key === 'sunken:' + i), stage, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1100);
  };
  const info = async () => page.evaluate(() => {
    const s = window.__playScene;
    const wrap = s.roomWrap;
    const floor = wrap.list.find((o) => o.type === 'TileSprite');
    const wallKeys = [...new Set(wrap.list.filter((o) => o.texture && /Wall/.test(o.texture.key)).map((o) => o.texture.key))];
    const shadowKeys = [...new Set(wrap.list.filter((o) => o.texture && /Shadow/.test(o.texture.key)).map((o) => o.texture.key))];
    return {
      theme: s.theme, floorSize: floor && [floor.width, floor.height],
      floorFrame: floor && floor.frame && floor.frame.name,
      wallKeys, shadowKeys,
      wallCount: wrap.list.filter((o) => o.texture && /Wall/.test(o.texture.key)).length,
      room: { idx: s.room && s.room.idx, kind: s.room && (s.room.kind || s.room.type), isBoss: !!(s.room && s.room.isBoss) },
    };
  });
  const next = async (n, wait = 460) => {
    for (let i = 0; i < n; i += 1) { await page.evaluate('window.__dbg.next()'); await page.waitForTimeout(wait); }
  };

  await boot(1);
  const normal = await info();
  await page.screenshot({ path: `${OUT}/${PREFIX}-room-${vp.w}.png` });
  report.push({ vp: vp.w, room: 'normal', ...normal });

  // 左上墙角：相机贴角，检查墙体拼接 / 阴影 / 石台顶面。
  await page.evaluate(() => {
    const s = window.__playScene;
    s.player.setPosition(96, 120);
    s.cameras.main.stopFollow();
    s.cameras.main.setScroll(0, 0);
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/${PREFIX}-corner-${vp.w}.png` });
  await page.evaluate(() => {
    const s = window.__playScene;
    s.cameras.main.startFollow(s.player, true, 0.16, 0.16);
  });

  // 宝箱房：第 6 房（idx 5），先拍一眼再开箱。
  await next(5);
  await page.waitForTimeout(700);
  const treasure = await info();
  await page.screenshot({ path: `${OUT}/${PREFIX}-treasure-${vp.w}.png` });
  report.push({ vp: vp.w, room: 'treasure', ...treasure });
  // 宝箱房开箱会弹天赋三选一：按 1 选走，补一张开箱后的房间（宝箱本体 + 地形）。
  await page.keyboard.press('Digit1');
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/${PREFIX}-treasure-open-${vp.w}.png` });

  // 石龛房：第 7 房（idx 6），三选一面板先拍，再按 1。
  await next(1);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/${PREFIX}-shrine-panel-${vp.w}.png` });
  await page.keyboard.press('Digit1');
  await page.waitForTimeout(700);
  const shrine = await info();
  await page.screenshot({ path: `${OUT}/${PREFIX}-shrine-${vp.w}.png` });
  report.push({ vp: vp.w, room: 'shrine', ...shrine });

  // Boss 房：第 8 房（idx 7）。
  await next(1);
  await page.waitForTimeout(900);
  const boss = await info();
  await page.screenshot({ path: `${OUT}/${PREFIX}-boss-${vp.w}.png` });
  report.push({ vp: vp.w, room: 'boss', ...boss });
  await ctx.close();
}
console.log(JSON.stringify(report, null, 1));
await browser.close();
