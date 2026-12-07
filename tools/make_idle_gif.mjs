/* G5-59：抓 8 帧守堡人待机，合成 640×360 GIF，展示呼吸与提灯光池脉动。 */
import { mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
const PW = '/opt/vm/preinstall/npm-global/lib/node_modules/playwright/index.mjs';
const { chromium } = await import(PW);
const ROOT = resolve(new URL('..', import.meta.url).pathname);
const TMP = '/tmp/g559-gif';
rmSync(TMP, { recursive: true, force: true });
mkdirSync(TMP, { recursive: true });
const browser = await chromium.launch({
  executablePath: '/opt/vm/preinstall/ms-playwright/chromium-1169/chrome-linux/chrome',
  args: ['--no-sandbox', '--disable-gpu', '--no-proxy-server'],
});
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
await page.goto('http://127.0.0.1:8123/index.html?debug=1', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && window.__chaptersData);
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__game && window.__chaptersData);
await page.evaluate(() => {
  window.__GOD = true;
  const g = window.__game;
  ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
  g.scene.start('play', { char: 'ninja', stage: { chapter: 'fort', index: 1 }, difficulty: 'normal' });
});
await page.waitForFunction(() => !!(window.__playScene && window.__playScene.spec), null, { timeout: 20000 });
await page.waitForTimeout(1000);
await page.evaluate(() => {
  const s = window.__playScene;
  const g = s.props.find((p) => p.type === 'guide');
  s.player.setPosition(g.spr.x + 46, g.spr.y + 8);
});
await page.waitForTimeout(700);
for (let i = 0; i < 8; i += 1) {
  await page.screenshot({ path: `${TMP}/f${String(i).padStart(3, '0')}.png` });
  await page.waitForTimeout(260);
}
await browser.close();
const out = resolve(ROOT, 'docs/revamp/playtest/g559-idle.gif');
execFileSync('ffmpeg', ['-y', '-framerate', '4', '-start_number', '0', '-i', `${TMP}/f%03d.png`, '-vf', 'scale=640:360:flags=neighbor,split[a][b];[a]palettegen[p];[b][p]paletteuse', '-loop', '0', out], { stdio: 'inherit' });
console.log(`gif ${out}`);
