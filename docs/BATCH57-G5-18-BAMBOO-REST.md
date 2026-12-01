# BATCH57 · G5-18 竹林休息房「竹炉茶灶」

## 结论

G5-18 把 `bamboo` 第 3 房固定 `rest` 的通用 `campfire scale 3` 换成竹林专属「竹炉茶灶」：低矮竹席、方形陶炉、正面炉口、陶炉四足、黑铁壶与提梁短嘴、右侧茶托、左侧竹茶则、两只席边茶杯和四帧蒸汽。

该章计划固定为 `battle → battle → shop → rest → boss`，每个 `bamboo` 关卡都会经过休息房。本轮只验证 `bamboo:1` 的 `3:rest` 单房，未完整跑 `bamboo:1`，记录标记 `playthrough:false`。

## 选择依据

- `bamboo` 第 3 房固定是 `rest`，此前仍回退通用 `campfire scale 3`；G5-12 只覆盖 `lava` 的休息篝火，竹林休息房还没有专属件。
- 竹林商店 G5-17 已经做成茶摊，休息房继续用同一套竹青 / 草黄 / 茶褐语言，能把「茶」从交易场景延伸到喘息场景，比再放一堆通用篝火更连贯。
- 不改休息规则：仍是付 2 金币回 6 血，一间一次；首领门前的 `preBoss` 免费回满逻辑保持不变。

## 美术

| 项 | 值 |
| --- | --- |
| 生成器 | `art-src/g5/bamboo-rest.cjs` |
| 渲染器 | `art-src/g5/render-bamboo-rest.cjs` |
| seed | `7201` |
| 调色板 | 31 色：竹青 / 草黄 / 茶褐 / 陶土 / 铁黑 / 米白 |
| 源图 | `docs/revamp/g5-3d/bamboo-rest-fire.png`，192×64（4×48×64） |
| 运行时副本 | `assets/01-primary/world/bamboo-rest-fire.png`，1,017 B |
| 整体 bbox | `(7,21)-(186,54)` |
| 8× 预览 | `docs/revamp/playtest/g518-bamboo-rest-art-8x.png` |
| 四帧预览 | `docs/revamp/playtest/g518-bamboo-rest-art-4x-frames.png` |

造型迭代：

| 版本 | 改动 | 结果 |
| --- | --- | --- |
| v1 | 橙色陶炉 + 黑铁壶 + 四帧蒸汽 | 8× 下更像一只橙色陶罐，炉口不明确 |
| v2 | 方形炉身、竹席底 | 仍像陶罐，只是从圆变方 |
| v3 | 炉口前移、红灯笼色蒸汽 | 蒸汽被调色板索引映成红色，像感叹号 |
| v4 | 缩小火焰、红 / 米白蒸汽 | 蒸汽颜色仍受错误索引影响 |
| v5 | 修正调色板 `cream:[30] / red:[29]` | 蒸汽改为米白 / 草黄，炉口为红 |
| v6 | 席子前沿加两只小茶杯 | 茶杯给出「坐下喝茶」的动作对象，不再只是一只炉子 |

最终造型要点：竹席底压住画面下缘；陶炉为方身、正面有暗色炉口和暖光；陶炉四足落地；铁壶坐在炉顶，提梁跨过壶身，短嘴朝右；右侧茶托上一只茶杯，左侧竹茶则；席子前缘两只茶杯；蒸汽从壶嘴和壶盖两处升起，四帧左右摆。

## 运行时接线

| 文件 / 项 | 改动 |
| --- | --- |
| `tools/build.mjs` | 新增 `img.bambooRest`；`FRAME.bambooRest = [48,64]`；图集切片 201 → 202 |
| `src/scenes/play.js` | `rest` 分支新增 `bambooRoom → bambooRest`；`scale 1.5`，播 `bamboo-rest-burn` |
| `src/scenes/play.js` | `bamboo` 休息点改用 `findHudSafeSpot(130, 150, W*0.20, W*0.78)`，避开顶部 HUD 和底部操作栏 |
| `src/scenes/play.js` | `openRest` 增加 `bamboo` 专属标题「竹炉茶灶」、文案「茶灶还热着，坐一会儿再走。」、已用文案「茶灶凉了，坐不下了」 |
| `src/scenes/boot.js` | 新增 `bamboo-rest-burn`：`bambooRest` 第 0–3 帧，`frameRate 8`，`repeat -1` |
| `assets/CREDITS.md` | 新增 G5-18 行（ink-studio 工具 MIT；成品自制） |

`fort` / `lava` 的休息分支保持原样，其他章节继续回退 `campfire scale 3`。

## 验证

测试脚本：`/tmp/test-bamboo-rest.mjs`；记录：`docs/audit/PLAYTEST-BAMBOO-REST-G5-18.json`。

启动 `bamboo:1`，计划 `0:battle … 3:rest … 4:boss`，`__dbg.jump(3)` 到休息房，清除弹层天赋面板后把玩家移到炉边，真实键盘 `E`。每档统一给 15 金币、HP 压到 10，再选第 1 项「付 2 金币 · 回 6 血」。

| 视口 | 炉位（世界坐标） | 纹理 / 缩放 / 动画 | 面板 | 休息后 |
| --- | --- | --- | --- | --- |
| 960×540 | `x421 y589` | `bambooRest` / `1.5` / `bamboo-rest-burn` | `rest`；标题「竹炉茶灶」；「付 2 金币 · 回 6 血」+「离开」 | 金币 15→13；HP 10→16；面板关闭；`used:true` |
| 640×360 | `x196 y784` | 同上 | 同上 | 同上 |
| 844×390 | `x246 y529` | 同上 | 同上 | 同上 |

三档 `errors:[]`，`passed:true`。截图 `g518-bamboo-rest-{960,640,844}-{before,dialog,panel,after}.png`，共 12 张。

休息点位置由 `findHudSafeSpot` 随机落在安全区，三档世界坐标不完全固定；关键约束是屏幕 y ≥ 150、x 在 `W*0.20 ~ W*0.78` 内，实拍三档均未被顶部 HUD、左侧武器栏或底部操作栏压住。

### Pages 线上

- 地址：`https://elijah-lin-dancer.github.io/game-dev/`
- entry：`./dist/assets.9b4b9434.js` / `./dist/game.c6132df2.js`
- `sw.js`：`na-b18-40a0b3f3`
- 960×540，`serviceWorkers:'block'`，纹理 `bambooRest`、`scale 1.5`、`bamboo-rest-burn`；面板「竹炉茶灶」；金币 15→13、HP 10→16；`errors:[]`，`passed:true`。
- 记录：`docs/audit/PLAYTEST-BAMBOO-REST-PAGES-G5-18.json`；截图 `g518-bamboo-rest-pages-960-{before,dialog,panel,after}.png`。

## 构建与审计

- `npm run build`：首屏 1960 KB / 2.00 MB（gzip 761 KB）。
- `dist/assets.9b4b9434.js` 134,131 B；`dist/game.c6132df2.js` 396,150 B；`web/game.html` 2,103,516 B（单文件 2054 KB）。
- `web/atlas/core.png` 158,825 B / 202 切片；`web/fonts/game.woff2` 133,840 B。
- `npm run build:single`、`npm run smoke` 通过；`sw.js` `na-b18-40a0b3f3`。
- `npm run audit`：49/49 关、108/108 屏、6 Boss、35 过渡。
- 字体：`CHARS 1435 / CMAP 3939 / MISSING 0`；`audit:font`、`audit:font:single`、`audit:font:ui`、`audit:pages`、`audit:font:pages` 均 passed。

## 已知限制

- 48×64 像素下，主体仍容易被读成「橙色陶炉 + 黑铁壶 + 蒸汽」；炉口火焰不够抢眼，黑铁壶的提梁 / 短嘴轮廓偏小，茶杯只有两只小点大小。
- 只验证 `bamboo:1` 的 `3:rest` 单房，未完整跑 `bamboo:1`；其他 `bamboo` 关卡的休息房共用同一分支，但未逐一回归。
- 休息点世界坐标随机，截图中的位置不能当作固定坐标；只保证 HUD 安全区约束。

## 交付

- 功能提交：`3c7e611 feat(g5): bamboo rest tea stove with 4-frame steam`
- 命名修正：`65e34e6 fix(g5): name bamboo rest tea stove accurately`
- 报告：本文件
- 线上：`https://elijah-lin-dancer.github.io/game-dev/`
- 飞书：`https://my.feishu.cn/file/YkekbEOIQoT2nTxSXO6cBRk6nGg`
