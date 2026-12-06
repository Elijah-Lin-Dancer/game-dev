#!/usr/bin/env node
/* G5-43 改造前后对照：沉水神殿第 1 关普通房。
 * before 不是历史版本截图，而是把当前场景的地面换回「通用石砖 + 水蓝染色」的旧配方，
 * 其余（墙体、阴影、贴花、角色、HUD）全部不动——这样对照只体现地形套件本身。
 */
const PW = process.env.PLAYWRIGHT_PATH || '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const CHROME = '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--disable-gpu', '--no-proxy-server'] });
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.goto(`${BASE}/index.html?debug=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && window.__chaptersData);
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && window.__chaptersData);

await page.evaluate(() => {
  window.__GOD = true;
  const g = window.__game;
  ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
  g.scene.start('play', { char: 'ninja', stage: { chapter: 'sunken', chapterName: '沉水神殿', index: 1 }, difficulty: 'normal' });
});
await page.waitForFunction(() => !!(window.__playScene && window.__playScene.spec && window.__playScene.spec.key === 'sunken:1'), null, { timeout: 15000 }).catch(() => {});
await page.waitForTimeout(1200);

// before：地面换回 floorDungeon 第 322 帧 + 水蓝染色 + 原版暖光层
await page.evaluate(() => {
  const s = window.__playScene;
  const floor = s.roomWrap.list.find((o) => o.type === 'TileSprite');
  floor.setTexture('floorDungeon', 322);
  floor.setTint(0x9fd8e8);
  const w = floor.width, h = floor.height;
  const glow = s.add.rectangle(0, 0, w, h, 0x3a9fd0, 0.2).setOrigin(0).setBlendMode(window.Phaser.BlendModes.ADD).setDepth(0.15);
  s.roomWrap.add(glow);
});
await page.waitForTimeout(500);
await page.screenshot({ path: 'docs/revamp/playtest/g543-before-960.png' });

await browser.close();
console.log('before ok');
