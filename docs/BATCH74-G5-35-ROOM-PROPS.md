# 批 74 · G5-35：全章节功能房摆件真实进门可见性

> 范围：六章 36 关的 `shop` / `shrine` / `treasure` / `rest` 四类功能房摆件，以及熔炉核心的 `brazier`。  
> 不改房间布局、战斗数值、掉落与存档结构；旧堡 `gate` / `rest` 的 G5-31/32 专用路径保持不变。  
> 交付：运行时修复、审计脚本、三视口证据、单文件重建、Pages 线上复核。

## 1. 结论

G5-35 已修复功能房摆件**按真实门方向进门后整组落到屏幕外 / 压在 HUD 上**的问题。

- 根因：`treasure` 走 `findHudSafeSpot(120)`、`shop` 走 `findHudSafeSpot(150,170)`，两者只校验**中心点**的 `screenY`，不看整件高度与底边；`shrine` / `rest` / `brazier` 走 `findFreeSpot()`，完全不校验相机。于是同一间房从不同门进入时，摆件会被推到屏外。
- 修复：新增通用 `findRoomPropSpot(room, fromDir, w, h, opts)`，用真实进房门相机预测 scroll，把整件（含吊牌 / 货架 / 火苗）压进安全框，并避开墙体、门口、已有摆件与装饰。
- 结果：本地三视口 813 房 / 255 功能房 / 444 摆件 / 0 错误，`PASS=true`；修复前 960 探针的 58 个功能房越界与 29 处 guide 名义越界（留白假象，非 bug）全部清零。

## 2. 修复前实测

960×540 真实进门探针（`__dbg.next()` 逐房推进，量 `getBounds()` 减相机 scroll）：

| 类型 | 越界房 / 总数 | 说明 |
| --- | --- | --- |
| `shop` | 18 / 21 | 竹林 4/5、沙漠 7/7、熔岩 7/9；摊主 + 三件货整组下沉 |
| `shrine` | 13 / 15 | 沙漠 5/7、沉水 8/8；极端 `y −275`、`y 650` 完全不可见 |
| `treasure` | 14 / 17 | 沉水 6/8、熔岩 8/9；bottom 448..529 |
| `rest` | 13 / 26 | 竹林 4/5、熔岩 8/9、旧堡 1/12；熔岩出现 `y −268` |
| `gate` | 0 / 6 | G5-32 已修，保持正常 |
| `guide`（对照） | 29 首房 | 115px bbox 含透明留白，实拍视觉完整，**非 bug，本批不改** |

典型样本：

| 关 | 房 | 摆件屏幕 bbox | 现象 |
| --- | --- | --- | --- |
| `bamboo:1` | 3 | 只有「行商」标签 | 摊主与货架整个在屏外 |
| `desert:1` | 6 | vendor `y 342..425` | 完全落在 360 高视口下方 |
| `sunken:2` | 7 | shrine `y −275` | 在屏幕上方不可见 |
| `lava:1` | 9 | rest `y 566` | 完全屏外 |
| `sunken:1` | 6 | chest `bottom 448` | 底边被 HUD 截断 |

## 3. 实现

`src/scenes/play.js` 新增 `findRoomPropSpot(room, fromDir, w, h, opts)`（位于 `findFortGuideSpot` 之后）：

- 相机预测：`fromDir` 存在时用 `cameraScrollAt(playerEntryPos(fromDir))`，否则退回当前 `scroll`；
- 硬约束：`sx ± w/2 ∈ [34, cam.w−34]`、`sy − h − padTop ≥ 86`（避开顶部 HUD 与左上武器栏）、`sy + padBottom ≤ cam.h − 54`；
- 冲突约束：`isWallArea(x, y, max(28, min(w,h)/2))`、与进门点 96px 距离、`bboxClearOfProps(..., true)`、`bboxClearOfDecor`、可选 `needReach` 可达性；
- 选点：先试 6 个手工锚点（0.30 / 0.70 / 0.50 × 0.60 / 0.55 / 0.74 / 0.78，按 `room.idx` 轮转起点），再 16px 网格兜底，兜底取**靠下 35%** 的候选让摆件贴地面；全失败才回退房心。

五处调用替换：

| 分支 | 尺寸 (w×h) | 关键参数 |
| --- | --- | --- |
| `treasure` | 熔岩 77、沉水 82、其他 125 | `padTop 6`、`needReach` |
| `shop` | 整组 176（有货架）/ 168，摊主高 96 / 83 / 64 | `padTop 8`，`padBottom` 12（货架在脚下）或 58；竹林保留左右收窄锚点 |
| `shrine` | 专属 65×86、通用雕像 128×128 | `padTop 4 / 6` |
| `rest` | 非旧堡统一 77×102 | `padTop 8`；旧堡继续 `findFortRestSpot` |
| `brazier`（熔炉） | 96×96 | `padTop 6`、`needReach` |

## 4. 审计

新增 `tools/audit_room_props.mjs`，`npm run audit:room-props`。

口径：

- 逐章逐关用 `__dbg.next()` 走真实门，`WANT = {shop:4, shrine:1, treasure:1, rest:1, gate:1}`；
- `shop` 用 `type==='vendor' || kind==='shelf'` 识别整组（货架在 props 里 `type` 是 weapon/heal/key，`kind` 才是 `shelf`）；
- 安全框 `x≥28 && y≥78 && right≤cam.w−28 && bottom≤cam.h−40`；`shop` 额外校验整组宽度不超一屏；
- 每房先 `clearPanels` 清天赋面板，再等相机 scroll 连续 3 帧不动（`settleCamera`）后才测量并截图——保证断言与证据是同一帧，消除 1~2px 抖动误判。

### 4.1 本地

| 视口 | 章节 | 关 | 房 | 功能房 | 摆件 | 错误 |
| --- | --- | --- | --- | --- | --- | --- |
| 960×540 | 6 | 36 | 271 | 85 | 148 | 0 |
| 640×360 | 6 | 36 | 271 | 85 | 148 | 0 |
| 844×390 | 6 | 36 | 271 | 85 | 148 | 0 |
| **合计** | **18** | **108** | **813** | **255** | **444** | **0** |

`PASS=true`，19 张截图。JSON：`docs/audit/PLAYTEST-ROOM-PROPS-G5-35.json`。

修复后代表 bbox（960）：沙漠 1 关商店 vendor `[368,168,…,251]`、沉水 2 关石龛 `[432,176,…,262]`、熔岩 1 关篝火 `[179,158,…,254]`、竹林 1 关摊主 `[336,120,…,216]`。

### 4.2 Pages

线上入口 `https://elijah-lin-dancer.github.io/game-dev/`，索引已切到 `dist/game.cdf48e8f.js`。

| 视口 | 章节 | 关 | 房 | 功能房 | 摆件 | 错误 |
| --- | --- | --- | --- | --- | --- | --- |
| 960×540（全量） | 6 | 36 | 271 | 85 | 148 | 0 |
| 640×360（每章首关抽样） | 6 | 6 | 38 | 12 | 21 | 0 |
| 844×390（每章首关抽样） | 6 | 6 | 38 | 12 | 21 | 0 |
| **合计** | **18** | **48** | **347** | **109** | **190** | **0** |

`PASS=true`、19 张 `g535-pages-*.png`；JSON：`docs/audit/PLAYTEST-ROOM-PROPS-PAGES-G5-35.json`。

首次线上跑曾在入口 `waitForFunction` 超时——推送到 Pages 部署生效之间存在窗口，旧 `index.html` 指向已删除的旧 bundle。已在 `openPage` 加入 3 次重试（4s 间隔），复跑全绿；这是审计脚本的可用性修补，不影响游戏运行时。

### 4.3 截图

- 960：`g535-960-{bamboo-1-shop-3, bamboo-1-rest-4, desert-1-shrine-5, desert-1-shop-6, fort-1-rest-3, fort-1-rest-6, sunken-1-shrine-7, sunken-1-treasure-6, lava-1-shop-8, lava-1-rest-9, lava-1-treasure-7}.png`
- 640：`g535-640-{bamboo-1-shop-3, desert-1-shop-6, sunken-1-shrine-7, lava-1-rest-9}.png`
- 844：`g535-844-{bamboo-1-shop-3, desert-1-shop-6, sunken-1-shrine-7, lava-1-rest-9}.png`
- Pages：`g535-pages-960-*` 11 张、`g535-pages-640-*` / `g535-pages-844-*` 各 4 张
- 修复前证据：`g535-before-960-{bamboo-1-shop, desert-1-shop, desert-2-guide, lava-1-rest, sunken-2-shrine}.png`

## 5. 视觉

`docs/revamp/g5-3d/room-props-before-after.png`（1962×1812，三组 960 前后对照）：

- 竹林商店：修复前只有「行商」标签，修复后摊主、货架与三件货完整落在房内；
- 熔岩篝火：修复前被挤到右下角并被底部 HUD 截断，修复后贴着地面进房可见；
- 沉水石龛：修复前压在左下 HUD 线上，修复后居中且标签与实体对齐。

## 6. 构建

| 项 | 值 |
| --- | --- |
| 游戏逻辑 | `dist/game.cdf48e8f.js` 409,439 B（旧 `game.8ed0975b.js` 已删） |
| 素材数据 | `dist/assets.111a2f71.js` 135,742 B |
| 图集 | `web/atlas/core.png` 209,054 B / 226 切片 |
| 字体 | `web/fonts/game.woff2` 133,848 B |
| 首屏预算 | 2024 KB / 2.00 MB（gzip 812 KB） |
| SW 缓存 | `na-b18-a99c20b2` |
| 单文件 | `web/game.html` 2,185,396 B（2,134 KB） |
| 入口 | `index.html` → `./dist/assets.111a2f71.js` + `./dist/game.cdf48e8f.js` |

## 7. 回归

| 回归项 | 结果 |
| --- | --- |
| `npm run audit:room-props` | 3 视口 / 813 房 / 255 功能房 / 444 摆件 / 0 错误 / PASS |
| `BASE_URL=… npm run audit:room-props`（Pages） | 347 房 / 109 功能房 / 190 摆件 / 0 错误 / PASS |
| `npm run smoke` | 9/9 PASS |
| `npm run audit` | 49/49 关、108/108 屏、Boss 6、transitions 35 / OK |
| `npm run audit:fort-clutter` | 126 房 / 54 战斗房 / 18 wreck 房 / 90 debris / 16 截图 / PASS |
| `npm run audit:fort-guides` | 126 房 / 18 首房 guide + 6 特殊关 / PASS |
| `npm run audit:font` | `CHARS 1450 / CMAP 3939 / MISSING 0` |
| `npm run audit:font:ui` / `:single` / `:pwa` | 全 `passed: true` |
| 单文件启动 | `web/game.html` → `__SINGLE__: true`、8 场景注册、0 pageerror；截图 `g535-single-960-title.png` |

## 8. 提交与部署

- 提交：见 `git log`（`fix(g5): G5-35 ...`）；
- Pages：`https://elijah-lin-dancer.github.io/game-dev/`，入口已切到 `dist/game.cdf48e8f.js`，线上三视口审计 `PASS=true`；
- 飞书：`https://my.feishu.cn/file/EmePbojdRoRjP1xs0nacO2TFnmh`（`file_token=EmePbojdRoRjP1xs0nacO2TFnmh`）。

## 9. 边界

- 首房 `guide` 的 115px bbox 名义越界（5–7px）为透明留白假象，实拍视觉完整，本批不改；如需“零名义越界”，需改用 64px 名义框复测或调 guide 锚点。
- 审计的“可见性”以 960×540 安全框为准；更矮的视口（如 360×202）未纳入口径。
- 何物在何处的**布局随机性**保留：摆件位置仍随房间与随机种子变化，本批只保证“一定落在可见区”，不保证固定坐标。
