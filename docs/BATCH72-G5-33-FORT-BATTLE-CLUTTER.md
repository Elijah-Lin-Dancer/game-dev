# BATCH 72 · G5-33 旧堡战斗房 debris / wreck 真实进门可见性

日期：2026-12-03  
范围：旧堡主线 `fort:1..6` 战斗 / 精英房的小杂物（debris）与最深房 96px 重型残骸（wreck）。  
结论：真实 `__dbg.next()` 进门后，三类陈设都落在 HUD 下方与屏幕安全区内；本批没有改交互、数值、碰撞或房门逻辑。

## 1. 问题与根因

旧版 G5-28 / G5-29 的 `spawnFortDebris` / `spawnFortWreck` 只按“玩家在房间中心、相机居中”推屏幕坐标：

```js
const scrollY = Math.max(0, RH / 2 - cam.height / 2);
```

当玩家从下方门进入最深房时，玩家在 `y ≈ RH - 40`，真实相机 `scrollY ≈ 472`，而不是代码假设的 `112`。结果：

- 从下门进房时，残骸 / 杂物被画到屏幕上方甚至负 Y；
- 从上门进房时，同类陈设可能贴近 HUD 或底部；
- 旧版 `fort:2` 第 4 房（展示序号 4，实际 `room.idx=3`）真实进门后，三件陈设包围盒为：
  - `fortDebrisRubble`：`[436, 0, 69, 69]`
  - `fortDebrisHelm`：`[485, -82, 61, 61]`
  - `fortWreckRack`：`[39, -53, 96, 96]`

三件都不在玩家正常视野内。旧版对照截图：`docs/revamp/playtest/g533-before-960-fort-2-wreck-4.png`（来自 detached `13b7916` 工作树，不是当前构建）。

## 2. 修复设计

### 2.1 按真实进门方向预测相机

`spawnRoomProps(room, fromDir)` 把 `fromDir` 继续传给：

```js
this.spawnFortDebris(room, fromDir);
this.spawnFortWreck(room, fromDir);
```

两处都复用 G5-32 的 `playerEntryPos(fromDir)` / `cameraScrollAt(pos)` / `screenBoxOk(...)`，按真实门方向预测最终相机，不再用固定的“房间中心”偏移。

### 2.2 包围盒避让，而不是中心距离

新增 `bboxClearOfDecor(x, y, w, h, pad = 4)`：用 `Phaser.Geom.Rectangle` 与已有 `decor.spr.getBounds()` 做相交判断。它和 G5-32 的 `bboxClearOfProps` 一起保证：

- 96×96 残骸不压住已有道具、地形装饰或其他残骸；
- 64×64 小杂物不压住残骸、道具和彼此；
- 透明边按 `pad` 留出 4–6px 空隙。

### 2.3 wreck 与 debris 的落点规则

`spawnFortWreck(room, fromDir=null)`：

- 96×96，仅最深战斗房放 1 件；
- 先过 `screenBoxOk(x, y, 96, 96, fromDir)`；
- 避开墙体（`isWallArea(x, y, 48)`）；
- 避开进门点（100px）；
- 避开已有 props / decor；
- 锚点失败后在 16px 网格内补找屏幕内、无包围盒冲突的点；仍找不到才不放，避免把残骸强行塞到墙里或屏外。

`spawnFortDebris(room, fromDir=null)`：

- 64×64，第一间战斗房 1 件，其余战斗房 2 件；
- `screenBoxOk(x, y, 64, 64, fromDir)`；
- 避开墙体（`isWallArea(x, y, 30)`）；
- 避开进门点（70px）；
- 避开 props / decor；
- 锚点失败后同样按 16px 网格补找；仍找不到才少放一件。

没有采用“全局把旧堡陈设整体下移”的做法：那会破坏非垂直进门、横向进门和不同视口的既有位置，也会把本已正确的 G5-31 gate / rest 位置再次挤乱。

## 3. 本地审计

脚本：`tools/audit_fort_battle_clutter.mjs`  
命令：`npm run audit:fort-clutter`  
结果：`docs/audit/PLAYTEST-FORT-CLUTTER-G5-33.json`

审计用 `__dbg.next()` 走真实门，按真实的 `__state.roomIdx`（展示序号，从 1 起）换算 `room.idx`（代码序号，从 0 起），避免把 `room.idx=3` 误当成展示第 3 房。

| 视口 | 关卡 | 房间 | 战斗 / 精英房 | 残骸房 | wreck | debris | errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 960×540 | 6 | 42 | 18 | 6 | 6 | 30 | 0 |
| 640×360 | 6 | 42 | 18 | 6 | 6 | 30 | 0 |
| 844×390 | 6 | 42 | 18 | 6 | 6 | 30 | 0 |
| **合计** | **18** | **126** | **54** | **18** | **18** | **90** | **0** |

`passed: true`，`roomErrors: 0`，`failures: []`，`errors: []`，截图 16 张。

自动检查覆盖：

- 展示第 4 房恰好 1 件 wreck，其余战斗房 0 件；
- 第一间战斗房恰好 1 件 debris，其余战斗房恰好 2 件；
- 所有 wreck / debris 的屏幕包围盒不越过安全线；
- 不与 props 包围盒相交；
- 残骸与小杂物彼此不相交；
- 非战斗 / 精英房不出现战斗杂物。

### 3.1 代表性屏幕坐标

960 / `fort:2` / 第 4 房，修复后：

| 陈设 | 屏幕 bbox |
| --- | --- |
| `fortWreckMill` | `x=336, y=120, w=96, h=96` |
| `fortDebrisBlade` | `x=219, y=147, w=74, h=74` |
| `fortDebrisChain` | `x=110, y=134, w=68, h=68` |

三件均在屏幕内；残骸在中央偏右，杂物分列左右，未压住彼此。

全部本地样本的边界：

- wreck：`x=80..720`、`y=88..304`（按可用的 640 / 779 宽相机分别计算）；
- debris：`x=45..706`、`y=83..309`。

审计安全线为 `x>=30, y>=80, right<=cam.w-30, bottom<=cam.h-42`，衡量的是实际的 sprite 包围盒；运行时 `screenBoxOk` 用 64×64 名义框检查，硬约束为 `x>=34, top>=86, bottom<=cam.h-54`。两者不是同一测量口径。本次样本按实际包围盒的最小 `y=83` 来自带透明边的 74px 小杂物，仍高于 HUD 下沿；没有出现裁切或 HUD 覆盖。

### 3.2 旧堡主题特殊关抽样

`fists` 特殊关同为 `fort` 主题，`sp_fists:1` 第 4 房 960 抽样：

- `fortWreckRack`：`[496, 184, 96, 96]`
- `fortDebrisHelm`：`[177, 137, 61, 61]`
- `fortDebrisChain`：`[318, 102, 68, 68]`

三件均可见。该抽样不属于 126 房正式审计；`cellar` 等未逐房列入本批。

## 4. 视觉证据

旧版 / 新版同房对照（960，`fort:2` 第 4 房，真实进门）：

![fort battle clutter before/after](revamp/g5-3d/fort-clutter-before-after.png)

左：G5-32 构建，残骸 / 杂物被推到屏幕上方，房内基本看不到。  
右：G5-33 当前构建，残骸与两件杂物完整落在屏幕内。

单张本地实拍：

| 视口 | 场景 | 文件 |
| --- | --- | --- |
| 960 | fort:2 第 4 房 wreck | `docs/revamp/playtest/g533-960-fort-2-wreck-4.png` |
| 960 | fort:2 第 2 房 debris | `docs/revamp/playtest/g533-960-fort-2-debris-2.png` |
| 640 | fort:2 第 4 房 wreck | `docs/revamp/playtest/g533-640-fort-2-wreck-4.png` |
| 844 | fort:2 第 4 房 wreck | `docs/revamp/playtest/g533-844-fort-2-wreck-4.png` |

![960 after](revamp/playtest/g533-960-fort-2-wreck-4.png)

![640 after](revamp/playtest/g533-640-fort-2-wreck-4.png)

![844 after](revamp/playtest/g533-844-fort-2-wreck-4.png)

## 5. 构建与本地回归

`npm run build` 当前输出：

| 项 | 值 |
| --- | --- |
| 入口 | `index.html` → `./dist/assets.111a2f71.js` + `./dist/game.40a18c49.js` |
| 素材数据 | `dist/assets.111a2f71.js` 135,742 B |
| 游戏逻辑 | `dist/game.40a18c49.js` 407,459 B |
| 图集 | `web/atlas/core.png` 209,054 B / 226 切片 |
| 字体 | `web/fonts/game.woff2` 133,776 B |
| 首屏预算 | 2022 KB / 2.00 MB（gzip 812 KB） |
| SW 缓存 | `na-b18-f006a7c6` |

回归：

| 检查 | 结果 |
| --- | --- |
| `npm run smoke` | 9 / 9 PASS |
| `npm run audit` | 49 / 49 关，108 / 108 屏，6 Boss，35 过渡 |
| `npm run audit:fort-clutter` | 126 房 / 54 战斗 / 18 wreck 房 / 90 debris，0 errors |
| `npm run audit:font` | `CHARS 1448 / CMAP 3939 / MISSING 0` |
| `npm run audit:font:ui` | `passed: true` |
| `npm run audit:font:pwa` | `passed: true` |

## 6. 已知边界

- 正式审计只覆盖主线旧堡 `fort:1..6`；`fists` 做 1 房抽样，`cellar` 等旧堡主题特殊关未逐房审计。
- 审计安全线与运行时硬约束相差 4–12px，用于容纳 scaled sprite 的透明边；两者测量口径不同：审计看实际包围盒，运行时看 64×64 名义框。本次实际样本没有裁切，但不能把审计通过等同于运行时名义框逐项通过。
- 陈设仍是 `decor`，不占碰撞格、不进 `props`；本批没有改走位、交互和掉落。
- wreck / debris 的位置仍有随机性，截图是每关代表房，不是逐房固定坐标。
- `web/game.html` 单文件本次没有重建；本批以网页 / PWA 构建和 Pages 验收为主。如需离线单文件，应另跑 `npm run build:single` 并验收。
- 极端墙体布局下若 96px 残骸找不到满足条件的点，会少放而不是硬塞；本批 18 个 wreck 房均成功放置。

## 7. 证据索引

- 运行时：`src/scenes/play.js`（`spawnFortWreck` / `spawnFortDebris` / `bboxClearOfDecor`）
- 审计脚本：`tools/audit_fort_battle_clutter.mjs`
- 本地 JSON：`docs/audit/PLAYTEST-FORT-CLUTTER-G5-33.json`
- 本地截图：`docs/revamp/playtest/g533-960-*`、`g533-640-*`、`g533-844-*`
- 旧版对照：`docs/revamp/playtest/g533-before-960-fort-2-wreck-4.png`
- 前后拼图：`docs/revamp/g5-3d/fort-clutter-before-after.png`

## 8. Pages 验收

站点：`https://elijah-lin-dancer.github.io/game-dev/`  
审计：`docs/audit/PLAYTEST-FORT-CLUTTER-PAGES-G5-33.json`

线上入口已切到 `dist/assets.111a2f71.js` + `dist/game.40a18c49.js`；`dist/game.40a18c49.js` 线上为 407,459 B，字体线上为 133,776 B。

| 视口 | 关卡 | 房间 | 战斗 / 精英房 | 残骸房 | wreck | debris | errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 960×540 | 6 | 42 | 18 | 6 | 6 | 30 | 0 |
| 640×360 | 1 | 7 | 3 | 1 | 1 | 5 | 0 |
| 844×390 | 1 | 7 | 3 | 1 | 1 | 5 | 0 |
| **合计** | **8** | **56** | **24** | **8** | **8** | **40** | **0** |

`passed: true`，`roomErrors: 0`，`failures: []`，`errors: []`。Pages 截图 16 张，前缀 `g533-pages-*`。

![Pages 960](revamp/playtest/g533-pages-960-fort-2-wreck-4.png)

Pages 回归：

| 检查 | 结果 |
| --- | --- |
| `npm run audit:pages` | `passed: true`，6 章 / 36 关 / 36 屏 |
| `npm run audit:font:pages` | `passed: true`，线上字体 133,776 B |

## 9. 提交与飞书

- 功能提交：`b471f98 feat(g5): G5-33 fort battle clutter visibility`（已 push）
- 审计脚本：`tools/audit_fort_battle_clutter.mjs`；本地 / Pages 共用，`BASE_URL` 切换线上
- 飞书归档：https://my.feishu.cn/file/RjNabIvq5oltRdxOd9fcA7yinMh
- `file_token`：`RjNabIvq5oltRdxOd9fcA7yinMh`
