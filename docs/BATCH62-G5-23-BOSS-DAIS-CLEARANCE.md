# BATCH62 · G5-23 Boss 房石台障碍避让 + 房名横幅全房型回归

## 结论

G5-23 完成：五章 Boss 房的 2×2 随机障碍改为避开石台可见范围，仍保留 4 块、仍按原碰撞格登记，只移动落位，不删障碍、不改碰撞数量。G5-22 的「深色石块压住石台 / 符印」问题在本地 15 档和 Pages 5 档中均为 **0 重叠**。

同时把 G5-22 修过的全局房名横幅做了全房型回归：竹林第 1 关的普通战斗房、商店、休息房、Boss 房，等待 2100ms 后 depth 830 的房名文字全部销毁，没有残留。

## 背景

G5-22 把五章 Boss 房中央垫上群系石台后，Pages 截图里能看到 2×2 深色障碍压到石台外圈，个别压住符印上缘。G5-22 当时按“只做视觉、不动碰撞和布局”处理，把这条留作已知限制。

G5-23 的目标不是删障碍，也不是加新战斗规则，而是：

- 保留 Boss 房 4 块 2×2 障碍的数量与原碰撞规则。
- 只把落位限制在石台可见范围之外。
- 中间 Boss / 玩家出生走廊继续留空。
- 用 `__dbg.obstacles()` 直接检查石台 bounds 与障碍矩形的交集。

## 运行时

`src/scenes/play.js`：

- `paintFloorAndWalls()` 每次重建房间重置 `this.bossObstacles = []`。
- Boss 房创建石台后，障碍落位新增一条避让：
  - 石台可见范围约 `x 7.7–16.3` / `y 9.1–16.8` 格；
  - 2×2 障碍若落在 `bx 6–16` 且 `by 7–17`，重新抽取；
  - 这是保守框，覆盖石台图像实际不透明区域和透明安全边。
- 障碍循环仍是 `placed < 4`，`wallAt()` 仍逐格登记 `this.walls`；只改位置，不改数量 / 碰撞。
- 仅当 `this.bossDais` 存在时生效；当前五章映射之外，`fort` 与 `sp_*` 没有石台，因此不受本轮影响。
- 新增调试接口：
  - `__dbg.obstacles()` 返回 `{ count, blocks, overlap, overlaps, daisBounds }`。
  - `__dbg.banner()` 返回 depth 830 的房名文字及其 alpha。
- G5-21 / G5-22 的 `BOSS_SEAL`、`BOSS_DAIS`、`__dbg.seal()`、`__dbg.dais()` 未改。

## 本地验收

### 石台障碍避让

脚本：`/tmp/test-boss-dais-g523.mjs`；记录：`docs/audit/PLAYTEST-BOSS-DAIS-G5-23.json`。

五章 × 960 / 640 / 844，共 15 档；每章进 Boss 房后等待 2600ms，读取石台、符印、障碍和房名状态。

| 章节 | 960 | 640 | 844 | 障碍数 | 石台重叠 |
| --- | --- | --- | --- | --- | --- |
| 竹林 | PASS | PASS | PASS | 4 | 0 |
| 沙漠 | PASS | PASS | PASS | 4 | 0 |
| 沉水 | PASS | PASS | PASS | 4 | 0 |
| 熔岩 | PASS | PASS | PASS | 4 | 0 |
| 星火之巅 | PASS | PASS | PASS | 4 | 0 |

- 15/15 `passed:true`，`errors:[]`。
- 石台坐标 `384,416`；`scale 1.2`；`alpha 0.88`；符印仍存在。
- `daisBounds` 均为 `left 230 / top 262 / right 538 / bottom 570`。
- 每档 `blocks:4`、`overlap:0`、`overlaps:[]`。
- 截图：`docs/revamp/playtest/g523-boss-dais-{bamboo,desert,sunken,lava,final}-{960,640,844}.png`。

### 房名横幅全房型回归

脚本：`/tmp/test-banner-rooms-g523.mjs`；记录：`docs/audit/PLAYTEST-BANNER-ROOMS-G5-23.json`。

| 房型 | 进入时文字 | 2100ms 后 |
| --- | --- | --- |
| 普通战斗 | `通道` alpha 0.80 | 空 |
| 商店 | `行商` alpha 0.87 | 空 |
| 休息 | `篝火` alpha 0.78 | 空 |
| Boss | `深处` alpha 0.90 | 空 |

- 4/4 `passed:true`，`errors:[]`。
- 截图：`docs/revamp/playtest/g523-banner-{battle,shop,rest,boss}-960.png`。

## Pages 线上验收

- 地址：`https://elijah-lin-dancer.github.io/game-dev/`
- entry：`./dist/assets.570592ab.js` / `./dist/game.2daca2e1.js`
- `sw.js`：`na-b18-a749d649`
- 线上 5 章 × 960×540，`serviceWorkers:'block'`，每章进 Boss 房一次，等待 2600ms。
- 5/5 `passed:true`，`errors:[]`；每章石台键、符印键匹配，`blocks:4`、`overlap:0`、`bannerTexts:0`。
- 记录：`docs/audit/PLAYTEST-BOSS-DAIS-PAGES-G5-23.json`；截图 `g523-boss-dais-pages-{bamboo,desert,sunken,lava,final}-960.png`。
- `audit:pages`：entry 已切到 G5-23，`lava:9` 10 房、`mire-6` 世界屏、`bosses:6`，`passed:true`。
- `audit:font:pages`：6 章 / 36 关 / `fontReady:true`，960 / 640 / 844 均通过。
- `audit:font:pwa`：断网后 Title / Map 字体可用，`passed:true`。

## 构建与回归

- `npm run build`：首屏 1997 KB / 2.00 MB（gzip 795 KB；单文件构建 794 KB）。
- `dist/assets.570592ab.js` 134,825 B；`dist/game.2daca2e1.js` 398,704 B。
- `web/atlas/core.png` 193,447 B / 212 切片；`web/fonts/game.woff2` 133,744 B。
- `web/game.html` 2,152,800 B（单文件约 2102 KB）。
- `npm run smoke`：9 项 PASS，`SMOKE OK`。
- `npm run audit`：49/49 关、108/108 屏、6 Boss、35 过渡，`AUDIT OK`。
- 字体：`CHARS 1440 / CMAP 3939 / MISSING 0`；`audit:font:single`、`audit:font:ui`、`audit:font:pages`、`audit:font:pwa` 均 `passed:true`。

## 已知限制

- 本轮仍是单 Boss 房进入验收，`playthrough:false`；没有完整跑任何一章，也没有重新跑机器人整章路径。
- 障碍避让是保守框，15 档和 Pages 5 档均 4 块 / 0 重叠，但没有穷举所有随机种子；后续若出现极端落位，可继续用 `__dbg.obstacles()` 复现。
- `fort` 旧堡和 `sp_*` 特殊关当前没有 `bossDais`，本轮不改它们的障碍落位；以后给旧堡补石台时，避让条件会自动生效。
- 房名横幅回归只覆盖竹林第 1 关的 4 种房型；其他章节共用同一 `roomBanner()`，但没有逐章重截图。
- 石台仍是平面贴花；Boss 立绘、Boss 名条、粒子特效仍可能盖住中心，这属于预期叠层，不是本轮避让范围。

## 交付

- 功能提交：`6c593a6 feat(g5): G5-23 boss dais obstacle clearance and banner regression`
- 报告：本文件
- 线上：`https://elijah-lin-dancer.github.io/game-dev/`
- 本地石台记录：`docs/audit/PLAYTEST-BOSS-DAIS-G5-23.json`
- 本地横幅记录：`docs/audit/PLAYTEST-BANNER-ROOMS-G5-23.json`
- 线上记录：`docs/audit/PLAYTEST-BOSS-DAIS-PAGES-G5-23.json`
