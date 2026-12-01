# BATCH63 · G5-24 旧堡 Boss 场群系石台

日期：2026-12-01
状态：本地 18/18、Pages 6/6、构建与全量回归均通过；已提交并推送。
前序：BATCH62 / G5-23（Boss 场石台外圈避让 + 房名横幅回归）

## 1. 本轮目标

G5-21 给竹林、沙漠、沉水、熔岩、终章五章 Boss 房接了符印；G5-22 又给这五章铺了群系石台；G5-23 修掉了随机 2×2 障碍压住石台外圈的问题。

旧堡是主线六章里唯一还没有 Boss 场石台的章节。G5-24 只做一件事：补上旧堡的第六张石台，让六个主线 Boss 房在“脚下有台”这件事上保持一致，同时不改旧堡已有的暗褐砖地、铁灰摆件和锈红点缀。

## 2. 美术：旧堡专属石台

- 源文件：`docs/revamp/g5-3d/boss-dais-fort.png`
- 运行时副本：`assets/01-primary/world/boss-dais-fort.png`
- 尺寸：256 × 256；大小：7,850 B
- 生成器：`art-src/g5/boss-dais.cjs` 新增 `fort` 变体；`art-src/g5/render-boss-dais.cjs` 的 `VARIANTS` 扩到 6 张
- 生成器 seed：`7401`（fort 与其余五张共用固定 seed，靠调色板与结构分支区分）
- 调色板：旧堡暗褐、铁灰、锈红；和竹绿、沙黄、水青、熔橙、星紫拉开
- 结构：8 枚铁锈边板、三段断开的旧砖缝、4 条短锈蚀裂缝、4 枚铁钉、10 个暗红余烬碎屑；中心仍是低矮石眼 + 16 段内环
- 刻意不做：不加法阵、机关、符文。旧堡没有 G5-21 符印，石台保持“旧堡自己的一块旧石盘”，Boss 直接站在石台上

六张石台总览：`docs/revamp/g5-3d/boss-dais-contact.png`（3×2 深色底，816 × 548）。

## 3. 运行时接入

`src/scenes/play.js`：

```js
const BOSS_DAIS = {
  bamboo: 'bossDaisBamboo',
  fort:   'bossDaisFort',
  desert: 'bossDaisDesert',
  sunken: 'bossDaisSunken',
  lava:   'bossDaisLava',
  final:  'bossDaisSky',
};
```

- 旧堡 Boss 房创建石台：位置 `(384,416)`、`scale 1.2`、`alpha 0.88`、`depth 0.36`，加入 `roomWrap`
- `BOSS_SEAL` 仍为 5 项，不加 `fort`；旧堡 Boss 房 `__dbg.seal()` 返回 `null`
- G5-23 的障碍避让条件直接复用：`room.isBoss && this.bossDais && bx 6–16 && by 7–17` 时重抽
- 旧堡 Boss 房仍保留 4 块 2×2 障碍，不删碰撞格；`__dbg.obstacles()` 与 `__dbg.banner()` 协议不变

`tools/build.mjs`：

- 新增 `bossDaisFort` 资源键，路径 `assets/01-primary/world/boss-dais-fort.png`
- `FRAME` 新增 `bossDaisFort: [256,256]`
- 图集切片 `212 → 213`

`assets/CREDITS.md` 石台署名已改为 6 张：

```text
boss-dais-{bamboo,fort,desert,sunken,lava,sky}.png — G5-22/24 各章 Boss 场群系石台 6 张 256×256
```

## 4. 本地验收：旧堡 6 关 × 3 分辨率

脚本：`/tmp/test-boss-dais-g524.mjs`
记录：`docs/audit/PLAYTEST-BOSS-DAIS-G5-24.json`
截图：`docs/revamp/playtest/g524-boss-dais-fort-{1..6}-{960,640,844}.png`，共 18 张

每关启动对应 `fort` 关卡，`__dbg.jump('boss')` 进 Boss 房，等待 2600 ms 后读取状态并截图。

| 关卡 | 960 | 640 | 844 | Boss HP | 障碍 |
| --- | --- | --- | --- | --- | --- |
| fort:1 | PASS | PASS | PASS | 39 | 4 块 / overlap 0 |
| fort:2 | PASS | PASS | PASS | 39 | 4 块 / overlap 0 |
| fort:3 | PASS | PASS | PASS | 37 | 4 块 / overlap 0 |
| fort:4 | PASS | PASS | PASS | 43 | 4 块 / overlap 0 |
| fort:5 | PASS | PASS | PASS | 40 | 4 块 / overlap 0 |
| fort:6 | PASS | PASS | PASS | 46 | 4 块 / overlap 0 |

18/18 `passed:true`、`errors:[]`。每档共同结果：

- 石台 `key:'bossDaisFort'`，`x384 y416`，`scale 1.2`，`visible:true`
- `seal:null`；`theme:'fort'`
- `banner:[]`
- `obstacles.count:4`、`overlap:0`
- Boss `bossKind:'sam'`

已人工检查 `fort-1-960`、`fort-1-640`、`fort-6-844`：石台完整落在旧堡石砖地面，640 下接近满宽但未裁切；障碍在石台外圈，无压边；Boss 与玩家正常生成。

## 5. 构建

- `npm run build`：首屏 `2001 KB / 2.00 MB`，gzip `799 KB`
- `dist/assets.20b9be3d.js`
- `dist/game.e17f6250.js`
- 图集 `web/atlas/core.png` `193 KB / 213 切片`
- `npm run build:single`：单文件 `2108 KB`，`web/game.html`
- `sw.js`：`na-b18-83c62baa`

## 6. 回归与 Pages

本地：

- `npm run smoke`：9 项 PASS，`SMOKE OK`
- `npm run audit`：49/49 关、108/108 屏、6 Boss、35 过渡，`AUDIT OK`
- `npm run audit:font`：`CHARS 1440 / CMAP 3939 / MISSING 0`
- `npm run audit:font:single`：`passed:true`
- `npm run audit:font:ui`：960 / 640 / 844 均 `passed:true`

Pages：

- `npm run audit:pages`：`passed:true`，entry 6 章 / 36 关 / 6 Boss / 36 屏，脚本切到 `assets.20b9be3d.js`、`game.e17f6250.js`
- `npm run audit:font:pages`：960 / 640 / 844 均通过；线上字体 `133788 B`，`passed:true`
- `npm run audit:font:pwa`：在线 SW 接管、离线标题 / 地图字体正常，`passed:true`

旧堡 Boss 房线上验收：`docs/audit/PLAYTEST-BOSS-DAIS-PAGES-G5-24.json`，6/6 通过；截图 `docs/revamp/playtest/g524-boss-dais-pages-fort-{1..6}-960.png`。每关 `bossDaisFort`、`seal:null`、`obstacles.overlap:0`、`banner:[]`。

## 7. 已知边界

- 本轮只验证“进入 Boss 房”的单房状态，没有做旧堡 6 关完整 playthrough。
- 旧堡仍没有专属符印；石台中心是石眼。若后续要给旧堡补符印，需要单独一轮，和 G5-21 五章符印的语义分开设计。
- `sp_*` 特殊关仍没有 `BOSS_DAIS` 映射；是否给特殊 Boss 房补通用或专属石台，尚未拍板。
- 旧堡石台在 640 下接近满宽但未裁切；若后续觉得偏大，可把 `scale` 从 `1.2` 下调到 `1.1`，但会同时改变六章共用的视觉比例，需单独评估。

## 8. 提交与产物

- 功能提交：`80b82f0 feat(g5): G5-24 fort boss dais`
- 文档提交：本轮报告与验收记录随后提交
- 远端：`https://github.com/Elijah-Lin-Dancer/game-dev.git`，分支 `main`
- Pages：`https://elijah-lin-dancer.github.io/game-dev/`
- 线上 entry：`./dist/assets.20b9be3d.js` / `./dist/game.e17f6250.js`

飞书归档：https://my.feishu.cn/file/YcNgbQiPAoP5MpxYyNGcx04ynGd
