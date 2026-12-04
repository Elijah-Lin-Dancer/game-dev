# 批 73 · G5-34：旧堡首房引路人真实进门可见性

> 范围：旧堡主线 `fort:1..6` 六关首房引路人（guide NPC），并抽样旧堡主题特殊关 `cellar / fists` 首房。  
> 不改动其他章节的 guide 规则；不改变房间布局、战斗数值或存档结构。  
> 交付：功能提交 `731f0ae`、本地审计、Pages 审计、前后对照图、单文件版重建。

## 1. 结论

G5-34 已修复旧堡首房引路人在**按真实门方向进门后落到屏幕外 / HUD 下方**的问题。

- 根因：旧堡没有 `GUIDE_PROFILE`，首房 guide 走 `findFreeSpot(120)`；该函数只检查墙体、可达格和与玩家的距离，不检查相机屏幕边界，也不避让顶部武器 HUD。
- 修复：新增 `findFortGuideSpot(room, fromDir)`，以 `screenBoxOk` + 武器 HUD 安全线 + props/decor 包围盒 + 16px 网格兜底选点；旧堡主线与 `cellar / fists` 等 `fortTheme` 特殊关统一生效。
- 结果：本地 3 视口 / 18 个 stage / 126 房，首房 guide 18/18 安全；特殊关 6 个首房 guide 6/6 安全；Pages 8 个 stage / 56 房 + 特殊关 6 首房，全部通过。
- 单文件 `web/game.html` 已在 G5-34 重建，G5-33 留下的“单文件未同步”边界在本批关闭。

## 2. 修复前实测

修复前用 960×540 真实进门探针遍历 `fort:1..6`，42 房中 6 个问题**全部集中在首房 guide**：

| 关 | 房 | guide 屏幕 bbox | 越界 |
| --- | --- | --- | --- |
| `fort:1` | 1 | `[42,465,32,32]`，bottom 497 | bottom > 360−42 |
| `fort:2` | 1 | `[585,175,32,32]`，right 617 | right > 640−30 |
| `fort:3` | 1 | `[633,157,32,32]`，right 665 | right > 610 |
| `fort:4` | 1 | `[282,384,32,32]`，bottom 416 | bottom > 318 |
| `fort:5` | 1 | `[108,500,32,32]`，bottom 532 | bottom > 318 |
| `fort:6` | 1 | `[609,-178,32,32]`，top −178 | 完全在屏外 |

修复前截图 `docs/revamp/playtest/g534-before-960-fort-1-guide-1.png` 里，首房右侧只有通道提示和玩家，guide 已落到屏幕下方，开局看不到引路人。

## 3. 实现

### 3.1 运行时

`src/scenes/play.js`：

- 新增 `findFortGuideSpot(room, fromDir = null)`：
  - `screenBoxOk(x, y, 32, 32, fromDir)` 做真实相机硬边界；
  - 额外拒绝 `sx < 120 || sy < 150`，避开左上武器 HUD 和顶部 HUD；
  - `isWallArea(x, y, 28)`、与真实进门点距离 70px、`bboxClearOfProps`、`bboxClearOfDecor`；
  - 先试 6 个手工锚点（左右中部、左右中下、中央），再 16px 网格兜底。
- `spawnRoomProps` 的 guide 分支：
  - 旧堡（`fortTheme` 且无 `GUIDE_PROFILE`）优先 `findFortGuideSpot`；
  - 其他章节保持 `GUIDE_PROFILE` 的 `findHudSafeSpot`；
  - 无 `GUIDE_PROFILE` 且非旧堡的章节继续走原 `findFreeSpot(120)`，不改动。
- 把 `fortRoom` / `fortTheme` 声明提前到 guide 分支之前，供 guide 与后续 gate / rest / 杂物共用；没有重复声明。

### 3.2 旧堡特殊关

`fortTheme` 同时覆盖 `cellar`、`fists`。这两个特殊关首房也走 `findFortGuideSpot`；本批只对首房做抽样，不改变其房型模板。

## 4. 审计

新增脚本：`tools/audit_fort_guides.mjs`，`npm run audit:fort-guides`。

口径：

- 用 `__dbg.next()` 走真实门，逐房记录 `__state.roomIdx`；
- 每关展示第 1 房期望恰好 1 个 `guide`；其他房 0 个；
- guide 安全框：`x>=30`、`y>=145`、`right<=cam.w-30`、`bottom<=cam.h-42`（y≥145 避开左上武器 HUD）；
- 3 视口：960×540 / 640×360 / 844×390。

### 4.1 本地

| 视口 | stage | 房 | 首房 guide | guide 总数 | 错误 |
| --- | --- | --- | --- | --- | --- |
| 960 | 6 | 42 | 6 | 6 | 0 |
| 640 | 6 | 42 | 6 | 6 | 0 |
| 844 | 6 | 42 | 6 | 6 | 0 |
| **合计** | **18** | **126** | **18** | **18** | **0** |

特殊关：

| 视口 | special runs | rooms | 首房 guide | 错误 |
| --- | --- | --- | --- | --- |
| 960 | 2 | 8 | 2 | 0 |
| 640 | 2 | 8 | 2 | 0 |
| 844 | 2 | 8 | 2 | 0 |
| **合计** | **6** | **24** | **6** | **0** |

修复后 960 首房 guide 全部落在 `x 448..468 / y 184..198 / bottom 216..230`；640 视口 `fort:5` 落在左下 `x 127 / y 255`，仍在安全框内；844 视口 `x 519..527 / y 185..198`。三视口均无 props / HUD 重叠。

本地 JSON：`docs/audit/PLAYTEST-FORT-GUIDES-G5-34.json`，`passed: true`、`failures: []`、`errors: []`。

截图 10 张：

- `docs/revamp/playtest/g534-960-fort-{1..6}-guide-1.png`
- `docs/revamp/playtest/g534-640-fort-2-guide-1.png`
- `docs/revamp/playtest/g534-844-fort-2-guide-1.png`
- `docs/revamp/playtest/g534-960-special-cellar-guide-1.png`
- `docs/revamp/playtest/g534-960-special-fists-guide-1.png`

### 4.2 Pages

线上入口 `https://elijah-lin-dancer.github.io/game-dev/`，索引已切到 `dist/game.8ed0975b.js`。

| 视口 | stage | 房 | 首房 guide | 特殊 runs | 错误 |
| --- | --- | --- | --- | --- | --- |
| 960 | 6 | 42 | 6 | 2 | 0 |
| 640 | 1 | 7 | 1 | 2 | 0 |
| 844 | 1 | 7 | 1 | 2 | 0 |
| **合计** | **8** | **56** | **8** | **6** | **0** |

Pages JSON：`docs/audit/PLAYTEST-FORT-GUIDES-PAGES-G5-34.json`；`passed: true`、`summary {stages:8,rooms:56,firstRoomGuides:8,guides:8,specialRuns:6,specialRooms:24,specialGuides:6,screenshots:10}`。

Pages 截图 10 张：`g534-pages-960-fort-{1..6}-guide-1.png`、`g534-pages-640-fort-2-guide-1.png`、`g534-pages-844-fort-2-guide-1.png`、`g534-pages-960-special-cellar-guide-1.png`、`g534-pages-960-special-fists-guide-1.png`。

## 5. 视觉

修复前后同房对照：

`docs/revamp/g5-3d/fort-guide-before-after.png`（1920×640，左 960 修复前 / 右 960 修复后）

- 右图 guide 位于房间右中部、HUD 下方，完整可读；
- 左图首房 guide 已落到屏幕下方，开局只剩通道提示与玩家。

单文件版实拍：`docs/revamp/playtest/g534-single-960-fort-1-guide-1.png`，`__SINGLE__: true`，guide bbox `[456,202,32,32]`，bottom 234。

## 6. 构建

| 项 | 值 |
| --- | --- |
| 游戏逻辑 | `dist/game.8ed0975b.js` 408,216 B |
| 素材数据 | `dist/assets.111a2f71.js` 135,742 B |
| 图集 | `web/atlas/core.png` 209,054 B / 226 切片 |
| 字体 | `web/fonts/game.woff2` 133,840 B |
| 首屏预算 | 2022 KB / 2.00 MB（gzip 812 KB） |
| SW 缓存 | `na-b18-028af0cf` |
| 单文件 | `web/game.html` 2,184,165 B（2,133 KB） |
| 入口 | `index.html` → `./dist/assets.111a2f71.js` + `./dist/game.8ed0975b.js` |

## 7. 回归

| 回归项 | 结果 |
| --- | --- |
| `npm run audit:fort-guides` | 3 视口 / 126 房 + 6 特殊 runs / 0 错误 / PASS |
| `npm run smoke` | 9/9 PASS |
| `npm run audit` | 49/49 关、108/108 屏、Boss 6、transitions 35 / OK |
| `npm run audit:fort-clutter`（G5-33 回归） | 126 房 / 54 战斗 / 18 wreck 房 / 90 debris / 16 截图 / PASS |
| `npm run audit:font` | `CHARS 1448 / CMAP 3939 / MISSING 0` |
| `npm run audit:font:ui` | PASS |
| `npm run audit:font:pwa` | PASS |
| `npm run audit:font:single` | PASS |
| `npm run audit:font:pages` | PASS，线上字体 status 200 / 133,840 B |
| `npm run audit:pages` | 6 章 / 36 关 / 36 屏 / PASS |

## 8. 提交与部署

- 功能提交：`731f0ae feat(g5): G5-34 fort first-room guide visibility`
- 已 push `main`：`ac286e1..731f0ae`
- Pages：`https://elijah-lin-dancer.github.io/game-dev/`
- 单文件：`web/game.html` 已重建并推送，不再停留在 G5-30 版本。

## 9. 边界

- 本批只修 guide 落点；不改动其他章节 `GUIDE_PROFILE` 的 `findHudSafeSpot` 路径。
- 特殊关只抽样首房（`cellar` 3 房、`fists` 5 房），未逐房审计其全部 guide；guide 只应在首房，其他房数量的全量核验仍以主线 126 房为准。
- 本批不涉及新的美术素材、Boss、房型、战斗数值或存档结构。
