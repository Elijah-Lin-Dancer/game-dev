# BATCH68 · G5-29 旧堡最深战斗房重型残骸

日期：2026-12-02
状态：本地 18 个关卡样本、特殊关回归、构建、`smoke`、全量 `audit`、字体审计、Pages 线上复核均通过；功能提交已推送，在线构建已切换到 G5-29。
前序：BATCH67 / G5-28（旧堡战斗房地面小杂物）

## 1. 本轮目标

G5-28 给旧堡战斗房补了 64×64 低矮地面杂物，但每关第 4 房仍然只有零散小件，缺少一个能一眼认出的“重型陈设”。G5-29 只处理这一类房间：

- 旧堡每关 `room.idx === 3` 的战斗房增加 1 件 96×96 重型残骸；
- 大物不占 32px 碰撞格、不进入 `this.props`、不参与 `nearestProp` 与交互扫描；
- 不改刷怪、门锁、Boss 状态机、奖励、存档或特殊规则；
- 不碰 `rest / gate / boss / shop / treasure` 等已有专属构图的房间。

### 1.1 从“精英房”改为“最深战斗房”

最初按“精英房补 96px 大件”设计，但旧堡 6 关的 `__dbg.plan()` 全部是：

```text
0:battle, 1:battle, 2:rest, 3:battle, 4:gate, 5:rest, 6:boss
```

旧堡主线没有 `elite` 房型；`cellar` 为 `0:battle,1:battle,2:boss`，`fists` 为 `0:battle,1:battle,2:battle,3:battle,4:boss`。为避免“精英房”语义错误，本轮改为 **旧堡最深战斗房重型残骸**，资源键从 `fortElite*` 统一改为 `fortWreck*`。

## 2. 新美术：三件套

三件均为 ink-studio 3D 像素、透明 RGBA、96×96、固定 seed。

| 资源键 | 物件 | seed | 源图 | 大小 |
| --- | --- | ---: | --- | ---: |
| `fortWreckCart` | 废弃手推车：车斗、两轮、断辕、石料 | 5601 | `docs/revamp/g5-3d/fort-wreck-cart.png` | 1,256 B |
| `fortWreckRack` | 倒塌武器架：断柱、横梁、三根矛、圆盾 | 5602 | `docs/revamp/g5-3d/fort-wreck-rack.png` | 760 B |
| `fortWreckMill` | 立在碎石上的破石磨：磨盘、轴孔、缺口 | 5603 | `docs/revamp/g5-3d/fort-wreck-mill.png` | 1,156 B |

生成器：`art-src/g5/fort-wreck.cjs`
渲染入口：`art-src/g5/render-fort-wreck.cjs`

共同参数：

- `dist 2.8–3.2`、`pitch 0.44–0.52`；
- `detail 18`、`dither 0.18`、`radius 4`；
- 调色板：暗木、冷灰铁、锈红、石灰、少量黄铜；
- 透明底，无高杆火光、无交互提示、无大块投影。

三件套总览：`docs/revamp/g5-3d/fort-wreck-contact.png`（700 × 268，8,172 B）。
G5-28 普通战斗房 / G5-29 最深战斗房对照：`docs/revamp/g5-3d/fort-wreck-before-after.png`（1236 × 378，154,562 B）。

## 3. 运行时接入

`src/scenes/play.js`：

- `spawnRoomProps()` 末尾先执行 G5-28 小杂物，再执行 G5-29 重物：
  - `fortTheme && (t === 'battle' || t === 'elite')` → `spawnFortDebris(room)`；
  - `fortTheme && t === 'battle' && room.idx === 3` → `spawnFortWreck(room)`；
- `spawnFortDebris` 数量改为：首房 `1`，其余战斗房最多 `2`；不再依赖不存在的 `elite` 房型；
- 新增 `spawnFortWreck(room)`：
  - 固定锚点 8 个，覆盖房间左右两侧中部；抖动 x ±14、y ±10；
  - 锚点全失败时，在房间中部 240 次扫描兜底，保证每关都有 1 件；
  - 用 `isWallArea(x, y, 48)` 按整块面积查墙，避免 96px 大物被长条墙从侧边穿入；
  - 拒绝出生中心 `100×100` 方块、距已有 `props <96`、距已有 decor `<100`；
  - 顶部 HUD 安全线：`screenY <145` 拒绝；底部 HUD 安全线：`screenY > cam.height -132` 拒绝；
  - 随机横向限制在 `TILE*4 .. RW*0.72`，避免落到屏幕左右边缘；
  - `scale 1.0`、`alpha 0.94`、`depth 0.44 + y/10000`，随机 `setFlipX`，加入 `roomWrap`；
  - `this.decor.push({ key, spr, x, y, scale, heavy: true })`，不进 `this.props`。

`tools/build.mjs`：

- 新增 `fortWreckCart / fortWreckRack / fortWreckMill` 三个资源键；
- `FRAME` 均为 `[96,96]`；
- 图集切片 `220 → 223`。

`assets/CREDITS.md` 新增三件套署名。

## 4. 本地验收

脚本：`/tmp/test-fort-wreck-g529.mjs`
记录：`docs/audit/PLAYTEST-FORT-WRECK-G5-29.json`

结果：

- `passed:true`
- `fortRuns:18`
- `specialRuns:2`
- `fortRooms:78`
- `specialRooms:8`
- `errors:[]`
- `roomErrors:0`
- `fortDecor:107`
- `heavy:18`

### 4.1 旧堡 6 关 × 3 视口

| 视口 | 关卡样本 | 房间检查 | decor 实例 | 重型件 | 结果 |
| --- | ---: | ---: | ---: | ---: | --- |
| 960×540 | 6 | 42 | 35 | 6 | PASS |
| 640×360 | 6 | 18 | 36 | 6 | PASS |
| 844×390 | 6 | 18 | 36 | 6 | PASS |
| 合计 | 18 | 78 | 107 | 18 | PASS |

每个重型房逐项检查：

- 资源 key 必须是 `fortWreckCart / Rack / Mill`；
- 数量 1，缩放 `1.0`，alpha `>=0.9`，`visible`，`depth <1`，尺寸 `96×96`；
- `isWall` 8 / 48 / `isWallArea 48` 均不得压墙；
- 不得压出生中心、已有 props、已有 decor；
- 非 `room.idx === 3` 的战斗房不得出现重型件；
- 非旧堡 `bamboo:2` 必须 0 decor。

### 4.2 特殊关覆盖

| 特殊关 | 检查房间 | decor 实例 | 重型件 | 结果 |
| --- | ---: | ---: | ---: | --- |
| `sp_cellar` | 3（2 战斗 + 1 Boss） | 3 | 0 | PASS |
| `sp_fists` | 4 个战斗房 + 1 Boss | 8 | 1 | PASS |

`fists` 的 room 3 有 1 件重型件，截图 `g529-special-fists-wreck-960.png`；`cellar` 无 idx3，保持小杂物。

### 4.3 非旧堡回归

`bamboo:2` 所有房间均 0 decor，截图 `g529-bamboo-clean-960.png`。

### 4.4 截图

正式截图共 28 张：

- `g529-fort-{1..6}-wreck-{960,640,844}.png`（18）
- `g529-special-fists-wreck-960.png`（1）
- `g529-bamboo-clean-960.png`（1）
- `g529-pages-fort-{1..6}-960.png`（6）
- `g529-pages-special-fists-wreck-960.png`（1）
- `g529-pages-bamboo-clean-960.png`（1）

人工观察：

- 960 下三件套轮廓可读，手推车能看出两轮与车斗，石磨能看出磨盘与轴孔；
- 640 / 844 下大物约 60–90px，细节明显变小，但比 64px 小杂物更抢眼；
- 大物已避开顶部 HUD、出生中心和主要墙面，不再出现“压在玩家脚下”或“钻到 HUD 后面”；
- `fortWreckRack` 仍偏“圆盾 + 断矛架”的混合轮廓，辨识度弱于手推车和石磨。

## 5. 构建与全量回归

- `node tools/build.mjs --single`
- 首屏 `2015 KB / 2.00 MB`，gzip `809 KB`
- `dist/assets.018b0549.js` 135,556 B / 132 KB
- `dist/game.3d1fcd48.js` 402,165 B / 393 KB
- 图集 `web/atlas/core.png` 208,329 B / `223` 切片
- 单文件 `web/game.html` 2,177,072 B（约 2,126 KB）
- `web/fonts/game.woff2` 133,924 B
- `sw.js` `na-b18-8b5a4d70`
- `index.html` entry：`./dist/assets.018b0549.js` / `./dist/game.3d1fcd48.js`
- `npm run smoke`：9 项 PASS，`SMOKE OK`
- `npm run audit`：`49/49` 关、`108/108` 屏、`6` Boss、`35` 过渡，`AUDIT OK`
- `npm run audit:font`：`CHARS 1442 / CMAP 3939 / MISSING 0`，`GLYPHS OK`
- `npm run audit:font:single`：`passed:true`
- `npm run audit:font:ui`：960 / 640 / 844 均 `passed:true`

## 6. Pages 线上复核

功能提交 `da62223` 推送后，Pages 线上入口已切换为：

- `./dist/assets.018b0549.js`
- `./dist/game.3d1fcd48.js`

`npm run audit:pages`：

- `passed:true`
- entry 6 章 / 36 关 / 6 Boss / 36 屏
- `stage` 为 `lava:9`，10 房
- `world` 为 `mire-6`
- `errors:[]`

`npm run audit:font:pages`：

- 960 / 640 / 844 均通过
- 线上字体 `133852 B`
- `passed:true`

`npm run audit:font:pwa`：

- 在线 SW 接管，断网标题 / 地图字体正常
- `passed:true`

旧堡线上专项记录：`docs/audit/PLAYTEST-FORT-WRECK-PAGES-G5-29.json`

| 组 | 关卡 | 房间检查 | decor 实例 | 重型件 | 结果 |
| --- | ---: | ---: | ---: | ---: | --- |
| 旧堡 6 关 × 960 | 6 | 42 | 34 | 6 | PASS |
| `cellar / fists` × 960 | 2 | 8 | 11 | 1 | PASS |
| 合计 | 8 | 50 | 45 | 7 | PASS |

- `passed:true`、`errors:[]`；
- 线上 entry 与本地一致；
- 线上 `fort:3` 等房的小杂物落 1 件，仍在 `1–2` 允许区间；
- 截图：`docs/revamp/playtest/g529-pages-fort-{1..6}-960.png`（6 张）。

## 7. 已知边界

- 旧堡主线没有 `elite` 房型；G5-29 是“最深战斗房”方案，不是精英房方案。若未来旧堡增加 `elite`，需要重新定义触发条件。
- 96px 大物仍是 2D 图像，不占碰撞格；可穿行，不能作为掩体。
- 线上 `fort:4` 960 的重型件贴近右侧边缘，部分轮廓可能被屏幕裁切；自动验收不报错，视觉上留待下一轮收紧横向落点。
- `fortWreckRack` 的圆盾占比偏大，远看仍像“盾牌堆”，武器架语义不够强。
- 640 / 844 下大物细节有限，不适合承担强叙事或远距离识别。
- `audit:font:pwa` 的 `online.cache` 字段是脚本硬编码旧值，不能拿来判断线上 SW 实际缓存；线上 `sw.js` 实测为 `na-b18-8b5a4d70`。
- 线上只复核 960 的 6 个旧堡关卡 + 2 个特殊关；640 / 844 线上没有逐关复跑，本地 18 个关卡样本已覆盖。

## 8. 提交与产物

- 功能提交 1：`bdd2539 feat(g5): G5-29 fort deep battle wreck`
- 功能提交 2：`b4119fc fix(g5): G5-29 keep deep wreck clear of HUD`
- 功能提交 3：`da62223 fix(g5): check wreck as area against fort walls`
- 远端：`https://github.com/Elijah-Lin-Dancer/game-dev.git`，分支 `main`
- Pages：`https://elijah-lin-dancer.github.io/game-dev/`
- 线上 entry：`./dist/assets.018b0549.js` / `./dist/game.3d1fcd48.js`
- 本地 SW：`na-b18-8b5a4d70`

关键产物：

- `art-src/g5/fort-wreck.cjs`
- `art-src/g5/render-fort-wreck.cjs`
- `docs/revamp/g5-3d/fort-wreck-{cart,rack,mill}.png`
- `assets/01-primary/world/fort-wreck-{cart,rack,mill}.png`
- `docs/audit/PLAYTEST-FORT-WRECK-G5-29.json`
- `docs/audit/PLAYTEST-FORT-WRECK-PAGES-G5-29.json`
- `docs/revamp/g5-3d/fort-wreck-contact.png`
- `docs/revamp/g5-3d/fort-wreck-before-after.png`

飞书归档：https://my.feishu.cn/file/EY5dbZzdDohsIlxlQFUccq0rn1m
