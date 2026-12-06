# BATCH 84 · B2 六章地形收官横评 + 沙海流沙坑重做

## 结论

飞书归档：<待回填>

B2「49 关全量地形重做」在 G5-45 收口后，本批做两件事：**收官横评**（六章同框比对）和**横评里查出的两个真问题的修复**。

1. 新增可复现取证 `tools/shots_terrain_catalog.mjs`——六章各拍第 1 关第 1 个普通房（960×540），同时回读 `wallKeys / shadowKeys / wallCount`，证明套件是按 `chapterId` 命中而不是靠 theme 猜：六章分别只出现 `bambooWall` / `fortWall` / `desertWall` / `sunkenWall` / `lavaWall` / `skyWall`，墙体数一律 113（终章 Boss 房 116），阴影键同期命中。拼图 `tools/make_b2_overview.mjs` 出 `docs/revamp/g5-3d/b2-terrain-overview.png`（1520×776，3×2，每格带 floor/wall/shadow 平均色）。
2. **沙海流沙圈重做**。横评第一眼就看见沙海房里挂着一圈白环——`applyRoomPressure` 里的流沙是 `add.circle(58) + 3px 亮沙色描边 + 同心内圈`，在 G5-41 的新沙地贴图上读作「白环套圆盘」，和 G5-44 橙色圆环、G5-45 紫色 aura 是同一个病。改成九层同心多边形叠出的软边浅坑 + 四道断续沙纹 + 坑心暗点，视觉体积收到判定半径以内。
3. **顺带修掉一个放置 bug**：`isWall(x, y, r)` 只查正方形的**四个角**，长条墙 / 立柱能从中间穿过去，结果流沙坑（和熔岩地裂）会盖在墙上。改用 `isWallArea(x, y, r)` 面积采样后，流沙与地裂不再压墙。
4. 横评还量化出一件事：**竹林 `bamboo` 的墙体边界是六章里最弱的**——墙顶与地面同属绿系（色相 81° vs 83°，ΔHue 仅 3°），只能靠明度差（123 → 90）区分，而草地本身的大块深浅斑把这 33 的差值稀释掉了。已列进 BACKLOG 的 B4 候选，不在本批动。

## 取证与拼图

| 脚本 | 作用 | 产物 |
|---|---|---|
| `tools/shots_terrain_catalog.mjs` | 六章 × 第 1 关普通房，960×540，逐章回读套件键 | `docs/revamp/playtest/b2-<chapter>-room.png`、`docs/audit/B2-TERRAIN-CATALOG.json` |
| `tools/shots_quicksand.mjs` | 流沙固定机位特写：把玩家挪到第一个流沙中心再跟拍 | `docs/revamp/playtest/g546-quicksand-{960,640}.png`、`docs/audit/G546-QUICKSAND.json` |
| `tools/make_b2_overview.mjs` | 3×2 拼图 + 章节标注 + 三件套平均色 | `docs/revamp/g5-3d/b2-terrain-overview.png` |

三个脚本都只读 `dist/` 与 `docs/revamp/g5-3d/`，不写构建产物，可以随时重跑复核。

## 六章横评

| 章节 | theme | 套件键 | 地面 RGB / 色相 | 墙顶 RGB / 色相 | ΔL | ΔHue | 边界主要靠 | 读感 |
|---|---|---|---|---|---|---|---|---|
| 竹林村 `bamboo` | field | `bambooWall` | 107,135,52 / 81° | 76,99,40 / 83° | 33 | **3°** | 只靠明度 | **最弱**，草地斑块与墙顶争边界 |
| 旧堡 `fort` | fort | `fortWall` | 99,63,43 / 22° | 72,64,54 / 32° | 5 | 11° | 砖缝网格 + 墙脚阴影 | 可读，靠砖向转折与阴影 |
| 沙海遗迹 `desert` | desert | `desertWall` | 212,174,117 / 36° | 138,108,73 / 32° | 66 | 4° | 大幅压暗 | 清楚，明度差足够大 |
| 沉水神殿 `sunken` | water | `sunkenWall` | 53,87,105 / 201° | 41,71,57 / 152° | 18 | **49°** | 换色相（青→墨绿） | 最清楚，一眼分层 |
| 熔岩地心 `lava` | lava | `lavaWall` | 62,48,40 / 21° | 36,28,25 / 15° | 21 | 6° | 暗顶 + 岩浆缝对比 | 清楚，地面本身有强对比元素 |
| 星火之巅 `final` | sky | `skyWall` | 41,37,69 / 247° | 29,28,49 / 245° | 11 | 2° | 双暗 + 星尘 | 可读（亮部只有 Boss 与星尘） |

判定标准：**同色相时必须有足够大的明度差**（沙海 ΔL 66、旧堡靠砖缝网格兜底），**明度差不足时必须换色相**（沉水 ΔHue 49）。竹林两头都不占。

## 沙海流沙坑重做

| 项 | 改前 | 改后 |
|---|---|---|
| 形状 | `add.circle(58)` 正圆 + 同心内圈 | 16 边轮廓（半径抖 0.86–1.00）按同一轮廓缩九层 |
| 填充 | 单层 `0x6a4a28 @0.26` + `0x3a2410 @0.28` | 每层 `0x4a3418 @0.075` 叠加 → 边缘软、中心深，读作浅坑 |
| 描边 | 3px 亮沙色 `0xe8c890 @0.82` 整圈 | 无整圈描边；四道 `0xe8cfa0 @0.32` 断续沙纹（0.3/0.52/0.72/0.9 半径，各带角度偏移） |
| 坑心 | 1px `0xd8b070 @0.55` 小圈 | `0x2a1a08 @0.46` 半径 0.17 的暗点（「底下是空的」） |
| 视觉体积 | 半径 58 + 3px 描边，比判定范围更大 | 最外圈收在 radius × 1.0 以内，**视觉不超过判定** |
| 呼吸 | alpha 0.26→0.24、scale 1→1.06 | alpha 1→0.84、scale 1→1.035，周期 1100ms |

判定完全没动：`zones` 里 `radius: 58`、`pull: 52`、`slow: 0.62` 原样保留，**手感零变化**，只换外观；`zone.spr` 从 `Arc` 换成 `Graphics`，`zonesList` 的 `spr.alpha` 读取照旧可用。

第一版做成「16 边大块暗斑 + 0.55 比例同心暗层」时读作一块褐色污渍（边太硬、层与层之间可见台阶），已回退重做；九层低 alpha 叠加才是现在这个软边版本。

## 放置 bug：isWall 只查四角

`isWall(px, py, r)` 只取 `(px±r, py±r)` 四个角去查 `walls` 集合。半径 58 的方框中间的格子完全没被检查，长条墙和立柱可以从中间穿过去——实测出现过流沙坑直接盖在一根立柱上（`g546` 首轮截图）。

已改成 `isWallArea(x, y, r)`（16px 步长面积采样，内部仍走 `isWall`），流沙用 `52`（给 58 的坑留 6px 余量）、熔岩地裂用 `44`。改完重拍，坑落在空沙地上。

> 注意：这条只改了「生成位置过滤」，没有改 `zones` 数量、半径、伤害与 `pressure()` 统计口径。

## 验收结果

| 项 | 结果 |
|---|---|
| `npm run audit` | 49 关 / 108 屏 / 6 Boss / 35 过渡 全 PASS |
| `npm run smoke` | SMOKE OK |
| `npm run audit:terrain-scope` | **17/17 PASS**（新增 1 项：沙海流沙必须是 `Graphics`，不得再是 `Arc` 光圈） |
| `npm run audit:touch-hud` | 960 / 640 / 844 全 OK |
| `npm run audit:touch-flows` | 960 / 640 / 844 全 OK |
| `npm run audit:font` | CHARS 1460 / CMAP 3940 / MISSING 0 |
| `npm run audit:room-props`（终章） | `chapters=1 stages=1 rooms=1 errors=0`，PASS |
| 六章套件命中 | 6/6，见 `docs/audit/B2-TERRAIN-CATALOG.json` |
| 图集 | 231 KB / 243 切片（无新增素材） |
| 首屏 | **2054 KB / gzip 844 KB**（超 2.00 MB 目标线 6 KB，未超 2.25 MB 硬上限） |
| 单文件 | `web/game.html` 2174 KB |
| 构建产物 | `dist/game.9f367c4e.js`、`assets.439db7e2.js`、`sw.js`（`na-b18-8defde1d`） |
| Pages 线上复核 | 入口已切到 `game.9f367c4e.js`；`BASE_URL=https://elijah-lin-dancer.github.io/game-dev node tools/shots_quicksand.mjs` 在 `desert:1` 取到 2 个 `quicksand:Graphics`，固定机位实拍无白环、无压墙，见 `docs/revamp/playtest/b2p-quicksand-960.png` 与 `docs/audit/PLAYTEST-QUICKSAND-G5-46-PAGES.json` |

**关于 room-props 全量**：本批先跑无 `CH` 过滤的全量（960+844），24 分钟只有 6 秒 CPU、无输出，判定为该脚本在这台机器上会长时间空转（G5-45 那次全量实测约 58 分钟：`generatedAt` 10:39 → 文件落盘 11:37），已终止，改跑唯一有改动的终章。全量数值沿用 G5-45 实跑（271 房 / 99 功能房 / 162 摆件 / 0 错误），本批没动摆件、道具与关卡数据。

## 已知限制

1. 横评只取每章第 1 关的第 1 个普通房，未覆盖石龛 / 宝箱 / 商店 / 休息 / Boss 房；这些房型在各自批次里单独取证过。
2. `b2-terrain-overview.png` 的实机图是 960×540 → 480×270（nearest），细节有半像素混叠；判读纹理请看单章原图。
3. 平均色块是整图 RGB 均值，会被星尘 / 岩浆缝 / 草斑拉偏，只作色系参考，不等于主色。
4. 流沙坑现在偏「安静」：它不是攻击预警，只是减速+牵引，所以刻意做得比 G5-44 的地裂更柔。是否会「看不清导致误踩」，需要一次人工试玩确认；若要更醒目，最省事的做法是把四道沙纹的 alpha 从 0.32 提到 0.45。
5. 竹林边界问题只做了量化，没有改素材（见 BACKLOG B4）。
6. `isWall` 只查四角的问题可能还影响别处调用；本批只改了流沙与地裂两处，其余调用未逐一排查。

## 证据

- 总览图：`docs/revamp/g5-3d/b2-terrain-overview.png`
- 六章实机：`docs/revamp/playtest/b2-{bamboo,fort,desert,sunken,lava,final}-room.png`
- 流沙特写：`docs/revamp/playtest/g546-quicksand-{960,640}.png`；改前对照 `b2-desert-room-before.png`
- 套件回读：`docs/audit/B2-TERRAIN-CATALOG.json`；流沙位姿：`docs/audit/G546-QUICKSAND.json`
- 单章对照图：`fort/desert/bamboo/sunken/lava/sky-terrain-sheet.png`

**线上**：<https://elijah-lin-dancer.github.io/game-dev/> 入口 `game.9f367c4e.js`，沙海流沙坑已是软边浅坑（线上实拍 `b2p-quicksand-960.png`，`zoneKinds` 为 `quicksand:Graphics`）。
