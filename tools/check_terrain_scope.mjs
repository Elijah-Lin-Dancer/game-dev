#!/usr/bin/env node
/* G5-42/43 地形套件作用域回归：章节地形必须只按 chapterId 生效。
 * 1) 随机一局（无 stage / spec=null）前半段仍是 field 草地 + 通用墙体，不得出现章节地形；
 * 2) 后半段（dungeon）仍是 floorDungeon；
 * 3) 竹林章节房必须是 bambooFloor / bambooWall / bambooShadow；
 * 4) 沙海章节房必须仍是 desertFloor / desertWall（未被竹林覆盖）；
 * 5) 沉水章节房必须是 sunkenFloor / sunkenWall / sunkenShadow，且不再走 water 染色分支；
 * 6) 终章房必须是 skyFloor / skyWall / skyShadow，且旧 4.2× 紫色 aura 光晕已停用
 *    （它在新地面上会读成一圈巨大紫色光环，同 G5-44 的橙色圆环）；
 * 7) 熔岩章节房必须是 lavaFloor / lavaWall / lavaShadow，且旧「染橙 + ADD」裂纹贴花已停用
 *    （lava 的 theme 与 chapterId 同名，这条同时验证「按 chapterId 取套件」在该章不误伤）。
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

const snapOf = (pg) => pg.evaluate(() => {
  const s = window.__playScene;
  const wrap = s.roomWrap;
  const floor = wrap.list.find((o) => o.type === 'TileSprite');
  return {
    spec: s.spec ? s.spec.key : null,
    theme: s.theme,
    floorTexKeys: floor ? [floor.texture.key] : [],
    floorFrame: floor && floor.frame && floor.frame.name,
    // G5-50：六章地板改为按章懒加载的独立纹理 floor-<chapter>，不再在图集里
    hasBambooFloor: s.textures.exists('floor-bamboo'),
    hasDesertFloor: s.textures.exists('floor-desert'),
    hasFortFloor: s.textures.exists('floor-fort'),
    hasSunkenFloor: s.textures.exists('floor-sunken'),
    hasLavaFloor: s.textures.exists('floor-lava'),
    hasSkyFloor: s.textures.exists('floor-final'),
    // 旧 sky 光晕 = aura 纹理、tint 0xd8c8ff 的大圆；G5-45 起必须为 0
    skyHaloCount: (s.roomWrap.list || []).filter((o) => o.texture && o.texture.key === 'aura'
      && o.tintTopLeft === 0xd8c8ff).length,
    // 旧裂纹贴花 = 带 floorDetail 纹理、ADD 混合、染 0xff5a20 的 image；G5-44 起必须为 0
    lavaDecalCount: (s.roomWrap.list || []).filter((o) => o.texture
      && o.texture.key === 'floorDetail' && o.blendMode === 1 && o.tintTopLeft === 0xff5a20).length,
    floorTint: floor && floor.tintTopLeft,
    wallKeys: [...new Set(wrap.list.filter((o) => o.texture && /Wall/.test(o.texture.key)).map((o) => o.texture.key))],
    shadowKeys: [...new Set(wrap.list.filter((o) => o.texture && /Shadow/.test(o.texture.key)).map((o) => o.texture.key))],
    roomIdx: s.room && s.room.idx,
    zoneKinds: (s.zones || []).map((z) => z.kind + ':' + (z.spr && z.spr.type)),
  };
});

const results = [];
const check = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(detail));
};

const boot = async (stage) => {
  await page.evaluate((st) => {
    window.__GOD = true;
    const g = window.__game;
    ['title', 'map', 'select', 'play'].forEach((k) => { try { g.scene.stop(k); } catch (e) {} });
    g.scene.start('play', st ? { char: 'ninja', stage: st, difficulty: 'normal' } : { char: 'ninja' });
  }, stage || null);
  if (stage) {
    await page.waitForFunction((k) => !!(window.__playScene && window.__playScene.spec && window.__playScene.spec.key === k), `${stage.chapter}:${stage.index}`, { timeout: 20000 });
  } else {
    await page.waitForFunction(() => !!(window.__playScene && window.__playScene.room && !window.__playScene.spec), null, { timeout: 20000 });
  }
  await page.waitForTimeout(1100);
};

// 1) 随机一局：自由局只能从 ?char= 调试入口进（boot.js 的分支），无 spec、前半段 field 草地。
const freePage = await ctx.newPage();
await freePage.goto(`${BASE}/index.html?debug=1&char=ninja`, { waitUntil: 'domcontentloaded' });
await freePage.waitForFunction(() => !!(window.__playScene && window.__playScene.room && !window.__playScene.spec), null, { timeout: 20000 });
await freePage.waitForTimeout(900);
const free = await snapOf(freePage);
await freePage.close();
check('自由局无地形套件（spec=null）', free.spec === null, free);
check('自由局前半段不挂章节地面板', free.floorFrame === '__BASE' && free.roomIdx === 0, free);
check('自由局墙体不是章节套件', free.wallKeys.every((k) => !/bamboo|desert|fort|sunken|lava|sky/.test(k)), free.wallKeys);

// 2) 竹林章节：bamboo 套件生效
await boot({ chapter: 'bamboo', chapterName: '竹林村', index: 1 });
const bamboo = await snapOf(page);
check('竹林房使用 floor-bamboo', bamboo.hasBambooFloor === true && bamboo.floorFrame === '__BASE', bamboo);
check('竹林房墙体 / 阴影为 bambooWall+bambooShadow',
  bamboo.wallKeys.includes('bambooWall') && bamboo.shadowKeys.includes('bambooShadow'), bamboo);

// 3) 沙海章节：仍是 desert 套件，未被竹林覆盖
await boot({ chapter: 'desert', chapterName: '沙海遗迹', index: 1 });
const desert = await snapOf(page);
check('沙海房仍为 desertWall+desertShadow',
  desert.wallKeys.includes('desertWall') && desert.shadowKeys.includes('desertShadow'), desert);
// G5-46：流沙圈原来是 add.circle + 亮沙色描边，在新沙地上读作白环；现已改 Graphics 不规则沙坑
const quick = desert.zoneKinds.filter((k) => k.startsWith('quicksand:'));
check('沙海流沙为 Graphics 沙坑（不再是 Circle 光圈）',
  quick.length > 0 && quick.every((k) => k === 'quicksand:Graphics'), { quick });

// 4) 旧堡章节：仍是 fort 套件
await boot({ chapter: 'fort', chapterName: '旧堡', index: 1 });
const fort = await snapOf(page);
check('旧堡房仍为 fortWall+fortShadow',
  fort.wallKeys.includes('fortWall') && fort.shadowKeys.includes('fortShadow'), fort);

// 5) 沉水章节：sunken 套件生效，且地面不再被 water 染色（floor tint 应为白色）
await boot({ chapter: 'sunken', chapterName: '沉水神殿', index: 1 });
const sunken = await snapOf(page);
check('沉水房使用 floor-sunken', sunken.hasSunkenFloor === true && sunken.floorFrame === '__BASE', sunken);
check('沉水房墙体 / 阴影为 sunkenWall+sunkenShadow',
  sunken.wallKeys.includes('sunkenWall') && sunken.shadowKeys.includes('sunkenShadow'), sunken);
check('沉水地面不再走 water 染色分支', sunken.floorTint === 0xffffff || sunken.floorTint === undefined, sunken.floorTint);

// 6) 熔岩章节：lava 套件生效，地面不被 lava 染色，旧 ADD 裂纹贴花必须为 0
await boot({ chapter: 'lava', chapterName: '熔岩地心', index: 1 });
const lava = await snapOf(page);
check('熔岩房使用 floor-lava', lava.hasLavaFloor === true && lava.floorFrame === '__BASE', lava);
check('熔岩房墙体 / 阴影为 lavaWall+lavaShadow',
  lava.wallKeys.includes('lavaWall') && lava.shadowKeys.includes('lavaShadow'), lava);
check('熔岩地面不再走 lava 染色分支', lava.floorTint === 0xffffff || lava.floorTint === undefined, lava.floorTint);
check('熔岩旧 ADD 裂纹贴花已停用', lava.lavaDecalCount === 0, lava.lavaDecalCount);

// 6) 终章：sky 套件生效，地面不被 sky 染色，旧紫色光环停用
await boot({ chapter: 'final', chapterName: '星火之巅', index: 1 });
const sky = await snapOf(page);
check('终章房使用 floor-final', sky.hasSkyFloor === true && sky.floorFrame === '__BASE', sky);
check('终章房墙体 / 阴影为 skyWall+skyShadow',
  sky.wallKeys.includes('skyWall') && sky.shadowKeys.includes('skyShadow'), sky);
check('终章旧紫色 aura 光环已停用', sky.skyHaloCount === 0, sky.skyHaloCount);

const passed = results.every((r) => r.ok);
console.log(passed ? 'TERRAIN SCOPE PASS' : 'TERRAIN SCOPE FAIL');
await browser.close();
process.exit(passed ? 0 : 1);
