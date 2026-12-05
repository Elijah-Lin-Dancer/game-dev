# 批 75 · G5-36：隐藏 / 条件关首房引路人真实进门可见性

> 范围：7 个隐藏 / 条件关（`darkhall` / `mirror` / `ashfall` / `kunai` / `fists` / `poor` / `speedrun`）首房引路人，以及主线 36 关首房 guide 的可见性复核。  
> 不改房间布局、战斗数值、存档与主线四群系的 guide 立绘规则。  
> 交付：运行时修复、新审计脚本、三视口证据、单文件重建、报告归档。

## 1. 结论

G5-36 修复了**没有 `GUIDE_PROFILE` 的章节（隐藏关 / 条件关）首房引路人落到屏幕外或被 HUD 压住**的问题。

- 根因：`spawnRoomProps` 的 guide 分支里，有 `GUIDE_PROFILE` 的四个群系走 `findHudSafeSpot`，旧堡走 G5-34 的 `findFortGuideSpot`，**其余章节全部退回 `findFreeSpot(120)`**——这个函数只查墙体、可达格和与玩家的距离，完全不看相机。7 个特殊关因此全在裸奔。
- 修复：这条兜底路径改用 G5-35 的 `findRoomPropSpot(room, fromDir, 48, 48, { needReach, padTop: 10, hudLeft: true })`，并新增 `hudLeft` 约束（`sx ≥ 120 && sy ≥ 145`），把引路人从左上武器栏和顶部 HUD 文字行里挪开。
- 结果：本地三视口 108 次关卡开场 / 105 个主线首房 guide + 21 次特殊关 / 21 个 guide，`PASS=true`、0 错误；7 个特殊关的 guide 名义框全部落在 `x 142..514 / y 188..236` 的安全区内。
- 同时把 G5-35 遗留的「29 处 guide 名义越界」用统一口径收口：判定改用**人物 48px 名义框**（剔除 3D 立绘帧的透明留白），贴图原始 bbox 仍写入 JSON 作对照。

## 2. 修复前实测

960×540 逐关启动探针（`scene.start('play', {stage:{special}}) → __dbg.plan()`，量 guide 中心与安全线）：

| 特殊关 | 房数 | guide 名义框 | 判定 |
| --- | --- | --- | --- |
| `darkhall` | 6 | `[142,232,48,48]` | 安全（碰巧落在中部） |
| `mirror` | 5 | `[450,232,48,48]` | 安全（碰巧） |
| `ashfall` | 7 | `[450,−112,48,48]` | **完全在屏幕上方** |
| `kunai` | 5 | `[67,438,48,48]` | **压在左上武器栏与底部 HUD** |
| `fists` | 5 | `[444,188,48,48]` | 安全（旧堡主题，走 G5-34 路径） |
| `poor` | 6 | `[450,−6,48,48]` | **被顶部 HUD 压住** |
| `speedrun` | 5 | `[8,414,48,48]` | **贴左边缘，落在 HUD 里** |

4 / 7 有实际问题。修复前截图里 `ashfall` 首房只能看到「通道」提示和玩家，引路人根本不在画面里。

主线对照（不计入本批改动）：四个群系 guide 贴图 bbox 都是 115×115，实际人物只占中间约 48px，按原 bbox 判定会得到 5–9px 的「名义越界」；按人物名义框判定，`bamboo/desert/sunken/lava` 首房全部在 `[296,238]–[344,286]`，安全。

## 3. 实现

`src/scenes/play.js`：

- guide 兜底分支：`findFreeSpot(120)` → `findRoomPropSpot(room, fromDir, 48, 48, { needReach: true, padTop: 10, hudLeft: true })`。
- `findRoomPropSpot` 新增 `opts.hudLeft`：拒绝 `sx < 120 || sy < 145` 的落点，专门给引路人避开左上武器栏与顶部 HUD 文字行。
- 四个群系（`GUIDE_PROFILE`）与旧堡（`fortTheme`）路径**未改动**，避免已验收的立绘落点回退。

## 4. 审计

新增 `tools/audit_special_guides.mjs`，`npm run audit:special-guides`。

口径：

- 每关只查**第 1 房**（玩家进关卡看到的那一间）；首领单房关（`final:1`）豁免——Boss 房 `spawnRoomProps` 提前返回，本就没有引路人。
- 判定用**人物名义 48px 框**（以脚点为中心）：`left ≥ 120`、`top ≥ 145`、`right ≤ cam.w − 30`、`bottom ≤ cam.h − 42`。
- 同时记录贴图原始 bbox（`art` 字段），用于说明 115px 帧的透明留白。
- 主线 36 关 × 3 视口 + 7 特殊关 × 3 视口；测量前清天赋面板并等相机 scroll 连续 3 帧不动。

### 4.1 本地

| 视口 | 主线关 | 主线 guide | 特殊关 | 特殊 guide | 错误 |
| --- | --- | --- | --- | --- | --- |
| 960×540 | 36 | 35 | 7 | 7 | 0 |
| 640×360 | 36 | 35 | 7 | 7 | 0 |
| 844×390 | 36 | 35 | 7 | 7 | 0 |
| **合计** | **108** | **105** | **21** | **21** | **0** |

`PASS=true`，22 张截图；JSON：`docs/audit/PLAYTEST-SPECIAL-GUIDES-G5-36.json`。

修复后特殊关 guide 名义框范围：960 `x 142..450 / y 188..222 / bottom ≤ 270`；640 `x 142..459 / y 172..222`；844 `x 187..514 / y 222..236 / bottom ≤ 284`。三视口都在安全线内。

### 4.2 Pages

线上入口 `https://elijah-lin-dancer.github.io/game-dev/`，索引已切到 `dist/game.cc56572e.js`。

| 视口 | 主线关 | 主线 guide | 特殊关 | 特殊 guide | 错误 |
| --- | --- | --- | --- | --- | --- |
| 960×540 | 36 | 35 | 7 | 7 | 0 |
| 640×360 | 36 | 35 | 7 | 7 | 0 |
| 844×390 | 36 | 35 | 7 | 7 | 0 |
| **合计** | **108** | **105** | **21** | **21** | **0** |

`PASS=true`、22 张 `g536-pages-*` 截图；JSON：`docs/audit/PLAYTEST-SPECIAL-GUIDES-PAGES-G5-36.json`。线上与本地数字完全一致，说明修复随构建一起生效，不是本地服务特例。

### 4.3 截图

- 960：`g536-960-special-{darkhall, mirror, ashfall, kunai, fists, poor, speedrun}-guide-1.png` + `g536-960-{bamboo, desert, sunken, lava, fort}-1-guide-1.png`
- 640 / 844：`g536-{640,844}-special-{ashfall, poor, speedrun}-guide-1.png`、`g536-{640,844}-{bamboo, fort}-1-guide-1.png`
- Pages：`g536-pages-960-*` 12 张、`g536-pages-640-*` / `g536-pages-844-*` 各 5 张
- 修复前证据：`g536-before-960-special-{ashfall, poor, kunai}-guide-1.png`

## 5. 视觉

`docs/revamp/g5-3d/special-guide-before-after.png`（1076×1372，三组同位置 2× 放大对照）：

- 灰烬墓：修复前该点只有地砖，修复后橙色引路人清晰可见；
- 贫者之路：修复前该点是空地，修复后被引路人占住；
- 苦无试炼：修复前整块空地，修复后引路人居中。

## 6. 构建

| 项 | 值 |
| --- | --- |
| 游戏逻辑 | `dist/game.cc56572e.js` 409,512 B（旧 `game.cdf48e8f.js` 已删） |
| 素材数据 | `dist/assets.111a2f71.js` 135,742 B |
| 图集 | `web/atlas/core.png` 209,054 B / 226 切片 |
| 字体 | `web/fonts/game.woff2` 133,848 B |
| 首屏预算 | 2024 KB / 2.00 MB（gzip 812 KB） |
| SW 缓存 | `na-b18-1152cf15` |
| 单文件 | `web/game.html` 2,185,381 B（2,134 KB） |
| 入口 | `index.html` → `./dist/assets.111a2f71.js` + `./dist/game.cc56572e.js` |

## 7. 回归

| 回归项 | 结果 |
| --- | --- |
| `npm run audit:special-guides` | 108 关开场 / 126 个 guide / 0 错误 / PASS |
| `BASE_URL=… npm run audit:special-guides`（Pages） | 108 关 / 126 guide / 0 错误 / PASS |
| `npm run smoke` | `SMOKE OK`（移动 / 攻击 / 暂停 / 存档 v11 / 触屏互斥全 PASS） |
| `npm run audit` | 49/49 关、108/108 屏、Boss 6、transitions 35 / OK |
| `npm run audit:fort-guides`（G5-34） | 126 房 / 18 首房 guide + 6 特殊关 / PASS |
| `npm run audit:room-props`（G5-35） | 813 房 / 255 功能房 / 444 摆件 / 0 错误 / PASS |
| `npm run audit:font` | `CHARS 1451 / CMAP 3939 / MISSING 0` |
| `npm run audit:font:single` / `:pwa` | `passed: true` |

## 8. 提交与部署

- 提交：见 `git log`（`fix(g5): G5-36 ...`）；
- Pages：`https://elijah-lin-dancer.github.io/game-dev/`，入口已切到 `dist/game.cc56572e.js`，线上三视口复核 `PASS=true`；
- 飞书：`https://my.feishu.cn/file/YelXb11e7owtOuxXQrIcIWPwn2c`（`file_token=YelXb11e7owtOuxXQrIcIWPwn2c`）。

## 9. 边界

- 只覆盖第 1 房；第 2 房以后不再生成 guide（`room.idx === 0` 才生成），因此不需要逐房走查。
- 四个群系与旧堡的 guide 落点本次未动，仍由 G5-19 / G5-34 的路径负责；它们的证据见 `PLAYTEST-FORT-GUIDES-G5-34.json` 与本次主线 36 关记录。
- 「名义 48px 框」是测量约定，不是几何真相：3D 立绘帧内含透明留白，用原 bbox 会持续产生假失败。两份 JSON 都保留了 `art` 原始 bbox，可按需复核。
