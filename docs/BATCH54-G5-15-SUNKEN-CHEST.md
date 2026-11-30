# BATCH54 · G5-15 沉水宝箱

## 结论

G5-15 在 `sunken` 的固定宝箱房 `5:treasure` 接入专属「沉水宝箱」：蓝灰沉石箱体、贝壳盖、藤壶、珍珠锁与开盖后的水腔气泡，替换该章仍使用的通用木箱。`lava` 继续保留 G5-13 的熔核宝箱，其他章节继续回退通用木箱。

本次只验证 `sunken:1` 的 `5:treasure` 单房，未完整跑完 `sunken:1`；记录标记 `playthrough:false`。

## 选择依据

- `sunken` 固定 8 房：`battle ×2 → elite ×2 → treasure → shrine → boss`，第 5 房是固定宝箱房；当前仍用通用 48×48 木箱。
- G5-13 只把 `lava` 宝箱换成熔核匣；`sunken` 的宝箱是第二个固定的通用大件，适合用同规格专属件收口。
- 先核查了 `desert` / `sunken` 休息房：两章计划里没有 `rest`，因此没有继续做休息点专属件，避免产出永远不出现的资产。
- 沉水宝箱用冷色石、贝壳和珍珠区分于熔核宝箱的暖色熔岩；不改变开箱规则（仍需 1 把钥匙）。

## 美术

| 项 | 值 |
| --- | --- |
| 生成器 | `art-src/g5/sunken-chest.cjs` |
| 渲染器 | `art-src/g5/render-sunken-chest.cjs` |
| seed | `6901` |
| 调色板 | 24 色：沉石蓝灰 / 贝壳青 / 珍珠冷光 / 珊瑚粉 / 金箍 |
| 帧 | 2 帧：合盖、开盖 |
| 源图 | `docs/revamp/g5-3d/sunken-chest.png`，96×48（2×48×48） |
| 运行时副本 | `assets/01-primary/world/sunken-chest.png`，932 B |
| bbox | `(8,11)-(88,44)` |
| 8× 预览 | `docs/revamp/playtest/g515-sunken-chest-art-8x.png` |

造型要点：沉石台座、蓝灰箱体、四角金箍、正面珍珠锁、两侧珊瑚把手、盖顶贝壳隆起与藤壶；开盖后盖板立在箱后，露出水腔、珍珠碎片、金币和上升气泡。冷光只叠在透明像素边缘，不糊箱体细节。

## 运行时接线

| 文件 / 项 | 改动 |
| --- | --- |
| `tools/build.mjs` | 新增 `img.sunkenChest`；`FRAME.sunkenChest = [48,48]`；图集切片 198 → 199 |
| `src/scenes/play.js` | 新增 `sunkenRoom` 判断；`treasure` 分支按 `lavaRoom → lavaChest`、`sunkenRoom → sunkenChest`、其他 `chest` 选择纹理；沉水宝箱 `scale 1.7`，熔岩仍 `1.6`，通用仍 `2.6` |
| `src/scenes/play.js` | 沿用 G5-13 的 `findHudSafeSpot(120)`，保证 48×48 大件不被 HUD 顶栏压住 |
| `assets/CREDITS.md` | 新增 G5-15 行（工具 MIT；成品自制） |

开箱逻辑未改：`openChest()` 仍检查 `keyCount`，成功时 `used = true`、`keyCount -= 1`、`spr.setFrame(1)`、掉落武器 / 金币 / 升级，提示变为「空箱子」。

## 验证

测试脚本：`/tmp/test-sunken-chest.mjs`；记录：`docs/audit/PLAYTEST-SUNKEN-CHEST-G5-15.json`。

启动 `sunken:1`，计划 `0:battle … 5:treasure … 7:boss`，`__dbg.jump(5)` 到宝箱房，清除弹层天赋面板后真实键盘 `E`。

| 视口 | 宝箱位置（世界坐标） | 钥匙 0 · 按 E | 钥匙 1 · 按 E | 结果 |
| --- | --- | --- | --- | --- |
| 960×540 | `x185 y547` | 钥匙 0；`frame 0`；`used:false` | 钥匙 0；`frame 1`；`used:true`；提示「E 空箱子」 | 通过 |
| 640×360 | `x176 y422` | 钥匙 0；`frame 0`；`used:false` | 钥匙 0；`frame 1`；`used:true`；提示「E 空箱子」 | 通过 |
| 844×390 | `x478 y747` | 钥匙 0；`frame 0`；`used:false` | 钥匙 0；`frame 1`；`used:true`；提示「E 空箱子」 | 通过 |

三档 `errors:[]`；宝箱纹理均为 `sunkenChest`，`scale 1.7`；开盖后掉落物可见。截图 `g515-sunken-chest-{960,640,844}-{before,locked,after}.png`，共 9 张。

无钥匙时按 E 后箱体仍未开、钥匙仍 0、`frame 0`、`used:false`；「需要 1 把钥匙」浮字未单独截图，本次只核对状态与未消耗。

## 构建与审计

- `npm run build`：首屏 1956 KB / gzip 759 KB；`dist/assets.72e64995.js` 133,945 B；`dist/game.d04319e8.js` 394,746 B；`web/game.html` 2,098,594 B；`sw.js` `na-b18-c16f0fe6`。
- `web/atlas/core.png` 156,416 B / 199 切片；`web/fonts/game.woff2` 133,752 B。
- `npm run smoke`：`SMOKE OK`。
- `npm run audit`：49/49 关、108/108 屏、6 Boss、35 过渡。
- `npm run audit:font`：`CHARS 1432 / CMAP 3939 / MISSING 0`；`audit:font:single` / `audit:font:ui` passed。
- `npm run audit:pages`：passed，entry `./dist/assets.72e64995.js` / `./dist/game.d04319e8.js`；world `mire-6` 36/36、visible 1312、missing `[]`。
- `npm run audit:font:pages`：passed，线上字体 133,752 B，960/640/844 map 无溢出。

## 线上 Pages

`https://elijah-lin-dancer.github.io/game-dev/` 直接 `sunken:1 → 5:treasure`，`sunkenChest` 纹理存在，`missing:[]`、`errors:[]`；截图 `g515-sunken-chest-pages-960.png`；记录 `docs/audit/PLAYTEST-SUNKEN-CHEST-PAGES-G5-15.json`。

## 提交

- `818fe49 feat(art): G5-15 sunken chest and HUD-safe treasure branch`（已 push）
- 文档提交：本报告 + 测试记录 + Pages 记录 / 截图

## 已知限制

- 只验证 `sunken:1` 的 `5:treasure` 单房；未完整跑 `sunken:1`，`playthrough:false`。
- 开箱提示仍为通用「E 开箱 / E 空箱子」；没有沉水专属文案或音效。
- 仅两帧（合盖 / 开盖），开盖没有逐帧动画；冷光为生成时叠在透明边缘的静态光晕。
- 未做完整 `sunken` 实机通关；不把单房通过写成整关已过。
