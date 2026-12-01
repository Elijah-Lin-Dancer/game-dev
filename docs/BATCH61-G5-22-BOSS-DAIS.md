# BATCH61 · G5-22 五章 Boss 场群系石台

## 结论

G5-22 完成：竹林、沙漠、沉水、熔岩四章 + 星火之巅终章，共 5 张 256×256 透明 Boss 场群系石台。石台只做视觉，不占 32px 碰撞格、不参与刷怪 / 门锁 / Boss 状态机；运行时统一落在当前 Boss 房中心 `(384,416)`，缩放 `1.2`，透明度 `0.88`，压在 G5-21 符印下方。

本地 5 章 × 960 / 640 / 844，共 **15/15** 通过；Pages 线上 5 章 × 960，**5/5** 通过；`smoke`、`audit`、字体审计、Pages / PWA 字体审计均通过。另修复 Boss 房房名横幅「深处」不淡出的旧问题。

## 选题依据

G5-21 只给 Boss 房中央加了符印，符印下面是通用深色遮罩 + 通用地面；竹林 / 熔岩符印与地面颜色接近，主要靠暗石外圈区分。继续做五章 Boss 房时，最自然的下一步是给符印垫一层群系石台：

- 让符印有明确的“落座点”，不再悬在通用地板上。
- 用石台的暗色边缘提高竹林 / 熔岩的对比度。
- 石台只做视觉，不改碰撞、刷怪、门锁、Boss 状态机。
- 五章统一处理，额外覆盖 `final` 星火之巅，保持五章 Boss 房视觉语言一致。

因此本轮定为「五章 Boss 场群系石台」，不是新增机关，也不是新的战斗规则。

## 美术

### 共同结构

- 三层低矮石台：底座、主台、中心薄台；中间留空给 G5-21 符印。
- 台阶阴影、外圈断口、12 道石板缝、8 个边缘缺口和固定位置碎屑。
- 中心留一枚低矮暗色石眼 + 16 段内环，给符印“落座点”，但刻意不做机关感。
- 不是完整圆形法阵：外圈有断口和碎屑，避免被读成传送台。
- 五张 bbox 均为 `(14,25)-(242,230)`，256×256 透明 RGBA，四周留安全边。
- 生成器：`art-src/g5/boss-dais.cjs`；渲染器：`art-src/g5/render-boss-dais.cjs`。

### 五章差异

| 章节 | 石台键 | seed | 主体 | 点缀 |
| --- | --- | --- | --- | --- |
| 竹林 | `bossDaisBamboo` | 7401 | 苔痕贴台缘，根须从外圈向中心爬 | 竹叶落在台阶上 |
| 沙漠 | `bossDaisDesert` | 7402 | 三道风蚀沙纹弧 | 被沙埋住的方石、少量被沙磨亮的碎屑 |
| 沉水 | `bossDaisSunken` | 7403 | 湿石反光弧 | 六组珊瑚枝、贝壳点、淡青碎晶 |
| 熔岩 | `bossDaisLava` | 7404 | 六条熔光主裂缝、断续外圈 | 玄武岩边块、台缘炭点 |
| 星火之巅 | `bossDaisSky` | 7405 | 两道轨道弧 | 八组星点、冷白碎晶、淡紫星石 |

### 文件

| 源图（`docs/revamp/g5-3d/`） | 运行时副本（`assets/01-primary/world/`） | 字节 |
| --- | --- | --- |
| `boss-dais-bamboo.png` | `boss-dais-bamboo.png` | 8,074 |
| `boss-dais-desert.png` | `boss-dais-desert.png` | 7,794 |
| `boss-dais-sunken.png` | `boss-dais-sunken.png` | 7,795 |
| `boss-dais-lava.png` | `boss-dais-lava.png` | 7,944 |
| `boss-dais-sky.png` | `boss-dais-sky.png` | 7,879 |

`assets/CREDITS.md` 已补一行：ink-studio 3D 像素自绘，工具 MIT，成品自制。

### 中途修正

- 初版石台顶面过亮、沙漠 / 熔岩边缘方块太像贴纸；已把顶面压暗，把边缘大块改回石色，只保留小面积主题亮色。
- 初版调色板少一个基础色，导致沙漠渲染 `col undefined`；已在 `BASE` 补第 16 个颜色，五张恢复正常。

## 运行时

`src/scenes/play.js`：

- 顶部新增 `BOSS_DAIS` 映射：`bamboo / desert / sunken / lava / final → bossDaisBamboo / bossDaisDesert / bossDaisSunken / bossDaisLava / bossDaisSky`。
- `paintFloorAndWalls()` 每次重建房间同时 `this.bossSeal = null; this.bossDais = null;`。
- 只在 `room.isBoss` 的深色 Boss 遮罩之后、G5-21 符印之前创建石台；不进入普通战斗房、精英房、商店、休息、石龛、宝箱房。
- 位置 `(RW/2, RH/2) = (384,416)`；`scale 1.2`；`alpha 0.88`；`depth 0.36`。
- 加入 `roomWrap`，跟随房间容器销毁；不占碰撞格，不参与 `spawnRoomEnemies`、门锁、Boss 判定。
- 新增 `__dbg.dais()`，返回 `{ key, x, y, scale, alpha, visible, depth }`，供自动验收读取。
- G5-21 `BOSS_SEAL` 与 `__dbg.seal()` 未改。

`tools/build.mjs`：

- 新增 `bossDaisBamboo / bossDaisDesert / bossDaisSunken / bossDaisLava / bossDaisSky`。
- `FRAME` 均为 `[256,256]`；图集切片由 `207` 增至 `212`。

## 顺手修复：房名横幅不消失

本地测试截图发现 Boss 房中心一直残留「深处」黑底橙字。查 `roomBanner()` 原实现：

```js
this.tweens.add({ targets: txt, alpha: 1, y: ..., duration: 260 });
this.time.delayedCall(1100, () => {
  this.tweens.add({ targets: txt, alpha: 0, duration: 300, onComplete: () => txt.destroy() });
});
```

实测 `time.delayedCall` 在 Boss 房未触发，文字 alpha 一直为 1；检查脚本在 1s / 2s / 3s / 5s 都还能读到「深处」text 对象。已改成 tween 自带 delay：

```js
this.tweens.add({ targets: txt, alpha: 0, delay: 1100, duration: 300, onComplete: () => txt.destroy() });
```

复测：1000ms 时「深处」alpha `0.7667`，仍在淡出；2000ms 时 text 对象消失；3000 / 5000ms 无残留。G5-22 的 15 张截图已无「深处」横幅。

这是 **全局 `roomBanner` 行为改动**，不只 Boss 房；目前只验证了 Boss 房，普通房 / 商店 / 休息房的横幅尚未做全量回归。

## 本地验收

脚本：`/tmp/test-boss-dais.mjs`；记录：`docs/audit/PLAYTEST-BOSS-DAIS-G5-22.json`。

每章启动第 1 关，`__dbg.jump('boss')` 进入 Boss 房，等待 2600ms 后读取 `__dbg.dais()` / `__dbg.seal()` / `__state` 并截图。

| 章节 | Boss | 960 | 640 | 844 | 石台键 | 符印键 |
| --- | --- | --- | --- | --- | --- | --- |
| 竹林 | `frog` | PASS | PASS | PASS | `bossDaisBamboo` | `bossSealBamboo` |
| 沙漠 | `tenguBlue` | PASS | PASS | PASS | `bossDaisDesert` | `bossSealDesert` |
| 沉水 | `spirit` | PASS | PASS | PASS | `bossDaisSunken` | `bossSealSunken` |
| 熔岩 | `flam` | PASS | PASS | PASS | `bossDaisLava` | `bossSealLava` |
| 星火之巅 | `weaver` | PASS | PASS | PASS | `bossDaisSky` | `bossSealSky` |

- 15/15 `passed:true`，`errors:[]`。
- 石台坐标均为 `x384 y416`；`scale 1.2`；`alpha 0.88`；`depth 0.36`；`visible:true`。
- 符印仍存在，坐标 `384,416`，`scale 1.6`，键分别匹配五章。
- Boss 房 `roomType:'boss'`，Boss 均正常生成，Boss 血量分别为 28 / 55 / 67 / 93 / 194。
- 截图：`docs/revamp/playtest/g522-boss-dais-{bamboo,desert,sunken,lava,final}-{960,640,844}.png`。

## Pages 线上验收

- 地址：`https://elijah-lin-dancer.github.io/game-dev/`
- entry：`./dist/assets.570592ab.js` / `./dist/game.e1454c04.js`
- `sw.js`：`na-b18-5d24d307`
- 线上 5 章 × 960×540，`serviceWorkers:'block'`，每章进 Boss 房一次，等待 2600ms。
- 5/5 `passed:true`，`errors:[]`；石台键、坐标、缩放、透明度、可见性均匹配；符印仍存在；`bannerTexts:0`；Boss 均正常生成。
- 记录：`docs/audit/PLAYTEST-BOSS-DAIS-PAGES-G5-22.json`；截图 `g522-boss-dais-pages-{bamboo,desert,sunken,lava,final}-960.png`。
- `audit:pages`：entry 已切到新构建，`lava:9` 10 房、`mire-6` 世界屏、`bosses:6`，`passed:true`。
- `audit:font:pages`：6 章 / 36 关 / `fontReady:true`，960 / 640 / 844 均通过。
- `audit:font:pwa`：断网后 Title / Map 字体可用，`passed:true`。

## 构建与回归

- `npm run build`：首屏 1996 KB / 2.00 MB（gzip 794 KB）。
- `dist/assets.570592ab.js` 134,825 B；`dist/game.e1454c04.js` 398,003 B。
- `web/atlas/core.png` 193,447 B / 212 切片；`web/fonts/game.woff2` 133,884 B。
- `web/game.html` 2,152,283 B（单文件 2102 KB）。
- `npm run smoke`：9 项 PASS，`SMOKE OK`。
- `npm run audit`：49/49 关、108/108 屏、6 Boss、35 过渡，`AUDIT OK`。
- 字体：`CHARS 1440 / CMAP 3939 / MISSING 0`；`audit:font:single`、`audit:font:ui`、`audit:font:pages`、`audit:font:pwa` 均 `passed:true`。

## 已知限制

- 本轮只验证“单 Boss 房进入 + 石台 / 符印存在 + 横幅淡出”，`playthrough:false`，没有完整跑任何一章。
- 石台是平面贴花，Boss 立绘、Boss 名条会盖住中心；随机 2×2 障碍也可能压到石台外圈。当前接受视觉遮挡，不调整 Boss / 障碍布局，也不改碰撞。
- `fort` 旧堡没有加入 `BOSS_DAIS`；它保留旧堡自己的地形 / 门锁视觉，是否要补第六张石台未定。
- 特殊关卡（`sp_*`）不读取 `BOSS_DAIS`，本轮不改它们的 Boss 房。
- `roomBanner` 修复为全局行为；目前只对 Boss 房做了 1s / 2s / 3s / 5s 的淡出复测，普通房 / 商店 / 休息房尚未做全量回归。
- 石台在 `final` 也做了，和 G5-21 一样覆盖终章；终章是否继续套同一套五章石台语言，等待用户验收。

## 交付

- 功能提交：`8b57356 feat(g5): G5-22 biome boss dais and banner fade fix`
- 报告：本文件
- 线上：`https://elijah-lin-dancer.github.io/game-dev/`
- 本地记录：`docs/audit/PLAYTEST-BOSS-DAIS-G5-22.json`
- 线上记录：`docs/audit/PLAYTEST-BOSS-DAIS-PAGES-G5-22.json`
