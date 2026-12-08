/* G5-71 单章绕摊分帧证据：只拍一位顾客，裁到顾客周围，输出 4 帧入场 + 3 帧离场。 */
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
const PW = process.env.PLAYWRIGHT_PATH || '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const ROOT = resolve(new URL('..', import.meta.url).pathname);
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8123';
const OUT = resolve(ROOT, process.env.OUT_DIR || 'docs/revamp/g5-3d/g571-strip');
mkdirSync(OUT, { recursive: true });
const W = 960, H = 540;
const browser = await chromium.launch({ executablePath: '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome', args: ['--no-sandbox','--disable-gpu','--no-proxy-server'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('PAGEERR', e.message));
await page.goto(BASE + '/index.html?debug=1', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && window.__chaptersData);
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && window.__chaptersData);
await page.evaluate(() => {
  window.__GOD = true;
  const g = window.__game;
  ['title','map','select','play'].forEach(k => { try { g.scene.stop(k); } catch (e) {} });
  g.scene.start('play', { char:'ninja', stage:{ chapter:'bamboo', index:1 }, difficulty:'normal' });
});
await page.waitForFunction(() => window.__playScene && window.__playScene.spec);
await page.waitForTimeout(900);
await page.evaluate(() => window.__dbg.jumpType('shop'));
await page.waitForFunction(() => window.__playScene.talentOpen, null, { timeout: 1200 }).catch(() => {});
await page.evaluate(() => { if (window.__playScene.talentOpen) window.__dbg.pick(0); });
// 证据脚本用 0.25× 慢放，截图本身有 100~200ms 开销，不放慢抓不到两段中间态。
await page.evaluate(() => { window.__playScene.tweens.timeScale = 0.25; });

async function snap(name, extra = 0) {
  await page.waitForTimeout(extra);
  const st = await page.evaluate(() => {
    const s = window.__playScene;
    const c = s.props.find(x => x.type === 'shopCustomer');
    if (!c || !c.spr) return { found:false };
    const cam = s.cameras.main;
    const r = document.querySelector('canvas').getBoundingClientRect();
    const sx = r.x + (c.spr.x - cam.worldView.x) * cam.zoom * (r.width / cam.width);
    const sy = r.y + (c.spr.y - cam.worldView.y) * cam.zoom * (r.height / cam.height);
    return { found:true, sx, sy, x:Math.round(c.spr.x), y:Math.round(c.spr.y),
      target:Math.round(c.x), targetY:Math.round(c.y),
      routeX:Math.round(c.routeX), routeY:Math.round(c.routeY), leg:c.entryLeg || c.leaveLeg,
      anim:c.spr.anims.currentAnim ? c.spr.anims.currentAnim.key : null,
      playing:!!c.spr.anims.isPlaying, alpha:Math.round(c.spr.alpha*100)/100 };
  });
  if (!st.found) return { found:false };
  const clip = { x: Math.max(0, Math.min(W-200, st.sx-100)), y: Math.max(0, Math.min(H-180, st.sy-150)), width:200, height:180 };
  await page.screenshot({ path: resolve(OUT, name + '.png'), clip });
  return { ...st, clip };
}

const entry = {};
for (const [k, wait] of [['00',80],['01',600],['02',600],['03',600]]) entry[k] = await snap('entry-' + k, wait);
// 恢复正常速度，让入场收尾，再进入购买流程。
await page.evaluate(() => { window.__playScene.tweens.timeScale = 1; });
await page.waitForTimeout(900);

// 买空三件货，触发售罄离场
for (let i=0;i<3;i++) {
  await page.evaluate(() => { const s=window.__playScene; s.coins=99; s.openShop(s.room.vendorProp); });
  await page.waitForTimeout(120);
  await page.evaluate(() => window.__playScene.choose(0));
  await page.waitForTimeout(260);
}
await page.evaluate(() => window.__playScene.interactWith(window.__playScene.props.find(x => x.type === 'shopCustomer')));
await page.waitForTimeout(1000);
await page.evaluate(() => { if (window.__playScene.dlg) window.__playScene.closeTalk(); });
await page.evaluate(() => { window.__playScene.tweens.timeScale = 0.25; });
const leave = {};
for (const [k, wait] of [['00',0],['01',600],['02',900]]) leave[k] = await snap('leave-' + k, wait);
console.log(JSON.stringify({ entry, leave }));
await browser.close();
