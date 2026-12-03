# BATCH71 · G5-32 旧堡 gate / rest 真实进房可见性

**状态**：功能、三视口本地审计、Pages 验收、构建、全量回归、飞书归档均已完成；文档提交后工作树保持 clean。  
**范围**：只修旧堡主线 `fort:1..6` 的 gate / rest 房陈设落点，不改机关 / 篝火的交互、数值、掉落和碰撞。

## 1. 本轮起点

G5-31 给旧堡 gate / rest 房补了火把、铺盖和吊锅，但留下一个明确边界：`rest` 篝火沿用旧的 `findFreeSpot(120)`，部分房型进房后会先看到铺盖 / 吊锅，再向下走才看到火；gate 机关本体也常用 `findFreeSpot(170)`，在真实门方向进房后跑到屏幕上方或屏外。

根因不是“道具尺寸太大”，而是 **生成时机与相机时机错位**：

- `spawnRoomProps()` 在 `enterRoom()` 里先执行，玩家随后才被放到“进门对面的门口”；
- 旧 `findFreeSpot()` 以玩家 / 房间中心估算落点，使用的是进房前的相机状态；
- `camera.centerOn(player)` 真正滚动后，同一个 world 坐标在屏幕上的位置会整体偏移；
- 旧 G5-31 的屏幕检查只挡了左右安全横带和固定 `scrollY`，没有按真实门方向预测最终相机，也没有对已有 `props` 做包围盒避让。

G5-31 实拍可见：`g531-960-fort-2-gate-4.png` 只剩“机关”提示、机关本体不在屏内；`g531-960-fort-2-rest-5.png` 只剩“篝火”提示、火在屏幕上方。两张图与 G5-32 同房新图已做成左右对照。

## 2. 交付物

| 类型 | 文件 / 键 | 说明 |
| --- | --- | --- |
| 运行时 | `src/scenes/play.js` | gate / rest 预测相机落点、包围盒避让、camp 成对布局 |
| 审计脚本 | `tools/audit_fort_visibility.mjs` | 960 / 640 / 844 三视口，真实 `__dbg.next()` 进门遍历 |
| npm 入口 | `package.json` → `audit:fort-visibility` | `node tools/audit_fort_visibility.mjs` |
| 本地审计 | `docs/audit/PLAYTEST-FORT-VISIBILITY-G5-32.json` | 126 房，`passed: true` |
| gate 对照 | `docs/revamp/g5-3d/fort-visibility-gate-before-after.png` | 1920×640，G5-31 / G5-32 同房 |
| rest 对照 | `docs/revamp/g5-3d/fort-visibility-rest-before-after.png` | 1920×640，G5-31 / G5-32 同房 |
| 本地截图 | `docs/revamp/playtest/g532-{960,640,844}-*` | 54 张，覆盖三视口全部 gate / rest 房 |

本批 **不新增美术资源**，继续使用 G5-31 的 `fortTorch` / `fortBedroll` / `fortCampPot` / `fortGate` / `fortRest`。

## 3. 运行时改动

### 3.1 真实进门预测

`enterRoom()` 现在把真实门方向传给陈设生成：

```js
this.spawnRoomProps(room, fromDir);
```

新增四个基础方法：

| 方法 | 作用 |
| --- | --- |
| `playerEntryPos(fromDir)` | 按 `OPPOSITE[fromDir]` 预测玩家进房后落点（左 / 右 / 上 / 下门，否则房中心） |
| `cameraScrollAt(pos)` | 用 `cam.width/height`、`RW/RH` 计算最终相机滚动 |
| `screenBoxOk(x,y,w,h,fromDir,bottomOrigin)` | 要求完整包围盒在 `x 34..cam.width-34`、`top 86`、`bottom cam.height-54` 内 |
| `bboxClearOfProps(...)` | 用 `Phaser.Geom.Intersects.RectangleToRectangle` 对已有 prop 的 `getBounds()` 做真实包围盒避让 |

`screenBoxOk` 的边距不是“美术留白”，而是 HUD 与视口裁切的下限：顶部 86 避开血条 / 关卡条，左右 34 避开武器栏和金币栏，底部 54 避开操作提示。

### 3.2 gate 房

新增 `findFortGateSpot(room, fromDir)`：

- `fortGate` 尺寸 58×77，底部原点；
- 候选先按最终相机取 `0.50 / 0.34 / 0.66 / 0.25 / 0.75` 横带，`y` 取 `0.47–0.58`；
- 要求可达 tile、`isWallArea(x,y,34)`、距进门点 ≥96、无 prop 包围盒相交；
- 网格兜底仍保持“先候选、后全房”。

`spawnFortGateTorch(room, fromDir, gate)` 改为以 gate 为中心，左右优先各取 `gate.x ± 84~102`、`gate.y -2~+16`；任一侧被墙体占住时，`findFortDecorSpot` 走全房网格兜底，仍保证两件火把可见，但不强求严格对称。无 gate 时保留旧的绝对锚点兜底。

### 3.3 rest 房

新增 `findFortRestSpot(room, fromDir)` 与 `findFortCampAt(fire, fromDir, reach)`：

- `fortRest` 尺寸 77×102，底部原点；先按真实进门方向选 `prefX`（`back='r'` → 0.30，`back='l'` → 0.70，否则 0.50）；
- 候选 `0.58 / 0.62 / 0.55 / 0.68`，每个火点都要通过屏幕、可达、墙体、进门距离、prop 包围盒和已有 decor 间距检查；
- 找到火点后，以火为中心尝试铺盖 `±105 / ±86 / ±122 / ±70`、吊锅对称偏移；
- 铺盖与吊锅间距 ≥92，且都要通过同一套屏幕 / 墙体 / 可达 / prop 检查；只有成对落点才返回。

`spawnFortCamp(room, fire, fromDir, camp)` 优先使用 `spot.camp` 已算好的成对落点；兜底仍走 `findFortDecorSpot`，宁可少放一件，也不把陈设塞到屏外。

### 3.4 共用 decor

`findFortDecorSpot(..., fromDir)` 也改为：

- 用 `screenBoxOk` 取代旧固定 `scrollY` 检查；
- 用 `bboxClearOfProps` 取代旧中心距离 64 检查；
- 出生点按 `playerEntryPos` 拒绝，不再按房间中心拒绝。

## 4. 本地审计

脚本：`tools/audit_fort_visibility.mjs`  
审计：`docs/audit/PLAYTEST-FORT-VISIBILITY-G5-32.json`

真实 `__dbg.next()` 从每个 `fort:1..6` 的首房走到第 7 房，共 18 关 × 7 房 = 126 房；960 / 640 / 844 三视口全部执行。

| 视口 | 关卡 | 房间 | gate 房 | rest 房 | gate 本体 | 火把 | 铺盖 | 吊锅 | errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 960×540 | 6 | 42 | 6 | 12 | 6 | 12 | 12 | 12 | 0 |
| 640×360 | 6 | 42 | 6 | 12 | 6 | 12 | 12 | 12 | 0 |
| 844×390 | 6 | 42 | 6 | 12 | 6 | 12 | 12 | 12 | 0 |
| **合计** | **18** | **126** | **18** | **36** | **18** | **36** | **36** | **36** | **0** |

`passed: true`，`roomErrors: 0`，`failures: []`，`errors: []`。

自动检查覆盖：

- 每个 gate 房恰好 1 件 `fortGate`、2 件 `fortTorch`；
- 每个 rest 房恰好 1 件 `fortRest`、1 件 `fortBedroll`、1 件 `fortCampPot`；
- 每件 gate / 火把 / 篝火 / 铺盖 / 吊锅的屏幕包围盒都在 HUD 下方、左右边缘内，`safe` 全部为 true；
- gate 与任一火把、两火把之间均无包围盒相交；
- rest 篝火与铺盖 / 吊锅、铺盖与吊锅之间均无包围盒相交；
- 18 个 gate 房均用 `__dbg.pull()` 打开，`gate.open: true`；
- 36 个 rest 房均通过 `interact()` 弹出 `rest` 面板，选项为「旧堡 · 免费回满 / 离开」或「首领门前 · 免费回满 / 离开」。

## 5. 视觉证据

### 5.1 gate 同房对照

左：G5-31，机关本体在屏外，只剩火把与「机关」提示。  
右：G5-32，机关本体 + 两把火把完整可见；该房左侧被墙占住，火把落在右侧，仍不重叠。

![G5-32 gate before/after](revamp/g5-3d/fort-visibility-gate-before-after.png)

### 5.2 rest 同房对照

左：G5-31，篝火在屏幕上方，仅剩「篝火」提示。  
右：G5-32，篝火 / 铺盖 / 吊锅完整可见。

![G5-32 rest before/after](revamp/g5-3d/fort-visibility-rest-before-after.png)

### 5.3 单张实拍

| 场景 | 文件 |
| --- | --- |
| 960 / fort:2 / gate | `docs/revamp/playtest/g532-960-fort-2-gate-5.png` |
| 960 / fort:2 / rest | `docs/revamp/playtest/g532-960-fort-2-rest-6.png` |
| 640 / fort:2 / gate | `docs/revamp/playtest/g532-640-fort-2-gate-5.png` |
| 640 / fort:2 / rest | `docs/revamp/playtest/g532-640-fort-2-rest-6.png` |
| 844 / fort:2 / gate | `docs/revamp/playtest/g532-844-fort-2-gate-5.png` |
| 844 / fort:2 / rest | `docs/revamp/playtest/g532-844-fort-2-rest-6.png` |

## 6. 构建与回归

`npm run build` 当前输出：

| 项 | 值 |
| --- | --- |
| 入口 | `index.html` → `./dist/assets.111a2f71.js` + `./dist/game.9516a579.js` |
| 素材数据 | `dist/assets.111a2f71.js` 135,742 B |
| 游戏逻辑 | `dist/game.9516a579.js` 407,879 B |
| 图集 | `web/atlas/core.png` 209,054 B / 226 切片 |
| 字体 | `web/fonts/game.woff2` 133,736 B |
| 首屏预算 | 2022 KB / 2.00 MB（gzip 812 KB） |
| SW 缓存 | `na-b18-ce07471e` |

回归：

| 检查 | 结果 |
| --- | --- |
| `npm run smoke` | 9 / 9 PASS |
| `npm run audit` | 49 / 49 关，108 / 108 屏，6 Boss，35 过渡 |
| `npm run audit:font` | `CHARS 1449 / CMAP 3939 / MISSING 0` |
| `npm run audit:font:ui` | `passed: true` |
| `npm run audit:font:single` | `passed: true` |
| `npm run audit:font:pwa` | `passed: true` |

## 7. 已知边界

- 本批只改主线旧堡 `fortRoom`；`cellar` / `fists` 等旧堡主题特殊关保持原状。
- `gate` / `rest` 的交互逻辑、数值、掉落和碰撞没有改动；本批只改出生落点。
- 自动验收只检查屏幕包围盒、可达、墙体、间距和交互入口，不等同于逐像素人工审美验收。
- `findFortGateSpot` / `findFortRestSpot` 在极端墙体布局下会走网格兜底，可能出现位置不完全居中；本次六关三视口未出现。
- gate 两侧火把在墙体挤压时可能落在同侧，但两件都可见、都不与 gate 本体相交；严格对称不是本批硬约束。
- G5-28 / G5-29 的战斗房 debris / wreck 在垂直进门时仍可能被屏幕边缘裁切，未纳入本批；下一批可单独处理。
- `gate` 的实际键盘交互路径（`E` → `interact` → `pullGate`）未改；审计用 `__dbg.pull()` 验证机关打开，避免天赋面板遮挡造成的测试假阴性。

## 8. 证据索引

- 本地审计：`docs/audit/PLAYTEST-FORT-VISIBILITY-G5-32.json`
- 审计脚本：`tools/audit_fort_visibility.mjs`
- gate 对照：`docs/revamp/g5-3d/fort-visibility-gate-before-after.png`
- rest 对照：`docs/revamp/g5-3d/fort-visibility-rest-before-after.png`
- 本地截图：`docs/revamp/playtest/g532-960-*`、`g532-640-*`、`g532-844-*`

## 9. Pages 验收

站点：`https://elijah-lin-dancer.github.io/game-dev/`  
审计：`docs/audit/PLAYTEST-FORT-VISIBILITY-PAGES-G5-32.json`

线上入口已切到 `dist/assets.111a2f71.js` + `dist/game.9516a579.js`；`dist/game.9516a579.js` 线上为 407,879 B，字体线上为 133,736 B。

| 视口 | 关卡 | 房间 | gate 房 | rest 房 | gate 本体 | 火把 | 铺盖 | 吊锅 | errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 960×540 | 6 | 42 | 6 | 12 | 6 | 12 | 12 | 12 | 0 |
| 640×360 | 1 | 7 | 1 | 2 | 1 | 2 | 2 | 2 | 0 |
| 844×390 | 1 | 7 | 1 | 2 | 1 | 2 | 2 | 2 | 0 |
| **合计** | **8** | **56** | **8** | **16** | **8** | **16** | **16** | **16** | **0** |

`passed: true`，`roomErrors: 0`，`failures: []`，`errors: []`。Pages 截图共 24 张，前缀 `g532-pages-*`。

Pages 回归：

| 检查 | 结果 |
| --- | --- |
| `npm run audit:pages` | `passed: true`，6 章 / 36 关 / 36 屏 |
| `npm run audit:font:pages` | `passed: true`，线上字体 133,736 B |

## 10. 提交与飞书

- 功能提交：`ac4541c feat(g5): G5-32 fort gate rest visibility`（已 push）
- 审计脚本：`tools/audit_fort_visibility.mjs`；本地 / Pages 共用，`BASE_URL` 切换线上
- 飞书归档：https://my.feishu.cn/file/KJh9bTEERoy2rsxsz77clhx4n2b
- `file_token`：`KJh9bTEERoy2rsxsz77clhx4n2b`
