# BATCH 48 · G5-9 熔炉核心火盆专属件

日期：2026-11-30
分支：`main`
起始 HEAD：`a9daf7a docs(audit): record G5-8 Pages pass and Lark report`

## 1. 为什么做熔炉火盆

G5-8 核对了 `web/data/chapters.json`：旧堡没有 shrine 房，`brazier` 只出现在熔炉特殊关 `forge`。熔炉关前 3 间各有一处火盆，原先是通用 `campfire` 放大 3 倍并染金，和熔岩主题的黑铁/火山岩不搭。

这一轮把 `forge` 的火盆换成专属 3D 像素件：未燃单帧 + 4 帧燃烧循环；旧堡和其他章节的逻辑不动。

## 2. 美术

源文件：`art-src/g5/forge-brazier.cjs`、`art-src/g5/render-forge-brazier.cjs`
seed：`5212`

- 黑铁底盘 + 四短脚，火山岩墩，铁箍中柱；
- 火山岩火盆，下窄上宽，黑铁口沿和铆钉；
- 盆内冷灰、黑炭、交叉黑柴，少量暗红余烬；
- 点燃后主火焰三层锥体、两侧小火苗、飞散火星；4 帧改变倾斜和高度；
- 未燃不加暖光；燃烧帧在透明像素上叠半径 19px、最大 alpha 0.17 的橙光，不覆盖盆体。

源图：

| 文件 | 尺寸 | alpha bbox | bytes |
|---|---|---|---|
| `docs/revamp/g5-3d/forge-brazier.png` | 48×64 | `(1,22)-(47,49)` | 438 |
| `docs/revamp/g5-3d/forge-brazier-lit.png` | 192×64（4×48×64） | `(1,10)-(191,49)` | 1,215 |

运行时副本：`assets/01-primary/world/forge-brazier.png`、`forge-brazier-lit.png`。

## 3. 运行时

- `tools/build.mjs`：新增 `forgeBrazier` / `forgeBrazierLit`，`FRAME [48,64]`。
- `src/scenes/boot.js`：新增 `forge-brazier-burn`，帧 0–3，8 fps，循环。
- `src/scenes/play.js` 火盆分支：
  - `forge` 关卡用 `forgeBrazier` / `forgeBrazierLit`，scale 1.5；
  - 未燃 `tint 0xffffff`，点燃后换 `forgeBrazierLit` 并播放 `forge-brazier-burn`，清 tint；
  - 非 `forge` 仍回退通用 `campfire` scale 3 + `campfire-burn`；
  - `lightBrazier()` 只在纹理为 `forgeBrazier` 时换燃烧图，其他分支保持原逻辑。

未改：`brazierTotal`、`room.brazierUsed`、`braziersLit`、`refreshDoorLocks()`、门锁、刷怪、Boss。

## 4. 定向验证

直接以 `stage.special='forge'` 启动 play；第 1 间用真实键盘 E 点燃，随后进入第 2/3 间继续点燃。为了检查门锁，测试脚本把第 1 间强制置为 `room.cleared=true`，只用于验证 `brazierShut` 分支，不代表完整通关。

| 视口 | 门方向 | 点火前锁 | 点火后锁 | 首间火盆 | 最终火盆 |
|---|---|---|---:|---:|---:|---:|
| 960×540 | r | 可见 | 隐藏 | 0→1 | 3/3 |
| 640×360 | l | 可见 | 隐藏 | 0→1 | 3/3 |
| 844×390 | l | 可见 | 隐藏 | 0→1 | 3/3 |

三视口都验证到：未燃 `forgeBrazier` → 按 E → `forgeBrazierLit`、`forge-brazier-burn`、`used:true`、`room.brazierUsed:true`，锁由可见变隐藏。

截图：

- `docs/revamp/playtest/forge-g59-brazier-unlit-960.png`
- `docs/revamp/playtest/forge-g59-brazier-lit-960.png`
- `docs/revamp/playtest/forge-g59-brazier-unlit-640.png`
- `docs/revamp/playtest/forge-g59-brazier-lit-640.png`
- `docs/revamp/playtest/forge-g59-brazier-lit-844.png`
- `docs/revamp/playtest/forge-g59-brazier-alllit-960.png`

机读记录：`docs/audit/PLAYTEST-FORGE-G5-9.json`（`passed:true`，`playthrough:false`）。

## 5. 构建与验收

- `dist/assets.58b10d6c.js`：133,557 B
- `dist/game.1ff5849f.js`：392,695 B
- 首屏：1951 KB / gzip 756 KB
- 图集：193 切片 / 154,064 B
- 单文件：`web/game.html` 2,093,027 B（2,044 KB）
- `sw.js`：`na-b18-db850afe`

自动验收：

- `npm run smoke`：`SMOKE OK`
- `npm run audit`：49/49 关、108/108 屏、6 Boss、35 过渡，`AUDIT OK`
- `npm run audit:font`：1425 / 3939 / 0，`GLYPHS OK`
- `npm run audit:font:single`：`passed: true`
- `npm run audit:font:ui`：`passed: true`、`errors: []`

Pages 线上验收：`passed:true`、`errors:[]`，入口 `./dist/assets.58b10d6c.js` / `./dist/game.1ff5849f.js`，`sw:true`，world `mire-6` 36/36、visible 1312、missing `[]`。

首次 audit 的 `sw:false` 是 600ms 时 SW 尚未 `clients.claim()` 的采样假阴性；`tools/audit_pages.mjs` 已加最多 5s 的 controller 等待，复核为 `sw:true`。

飞书报告：https://my.feishu.cn/file/CMZebBUilokpMjxLc2RcOSTbnvg

## 6. 已知限制

- 没有跑完整熔炉特殊关，也没有走地图特殊关入口；当前是 `stage.special='forge'` 的定向验证，`playthrough:false`。
- 第 1 间为检查门锁强制 `room.cleared=true`；第 2/3 间用 `__dbg.jump` 直接进入，只验证火盆交互与计数，不冒充真实过门。
- 844 的未燃截图被天赋面板遮挡，未作为证据；844 只保存点燃后截图。
- 熔炉关 Boss 和整关结算未在本轮重跑。

## 7. 改动文件

- `art-src/g5/forge-brazier.cjs`
- `art-src/g5/render-forge-brazier.cjs`
- `docs/revamp/g5-3d/forge-brazier.png`
- `docs/revamp/g5-3d/forge-brazier-lit.png`
- `assets/01-primary/world/forge-brazier.png`
- `assets/01-primary/world/forge-brazier-lit.png`
- `tools/build.mjs`
- `src/scenes/boot.js`
- `src/scenes/play.js`
- `assets/CREDITS.md`
- `docs/audit/PLAYTEST-FORGE-G5-9.json`
- `docs/audit/PAGES-AUDIT.json`
- `tools/audit_pages.mjs`
- 截图见上
- 构建产物：`dist/assets.58b10d6c.js`、`dist/game.1ff5849f.js`、`index.html`、`sw.js`、`web/game.html`、`web/atlas/*`、`web/fonts/game.woff2`
