# BATCH58 · G5-19 竹林引路人「竹隐」

## 结论

G5-19 把 `bamboo` 第 1 房的通用 `villager` 引路人换成既有「竹隐」立绘 `bambooHermit`，运行时 `scale 1.8`，并把对话名改为「竹隐」。首次对话在原有四条教学台词前加一句竹林描写，教学信息不删。

这是 G5 竹林线的第三个专属件：G5-17 商店「竹棚茶摊」、G5-18 休息「竹炉茶灶」、G5-19 首房引路人。计划仍是 `battle → battle → shop → rest → boss`，不新增房间。

## 选择依据

- 第 1 房固定有引路人，是每个 `bamboo` 关卡都会看到的 NPC；此前所有群系都用同一个 `villager`，竹林线在商店 / 休息专属化后，首房仍是最明显的缺口。
- `bambooHermit` 是 G2-1 已有的 64×64 竹隐立绘，和竹林村委托 NPC 同源；复用比再生成一张「引路人」更能保持角色一致性。
- 不改教学规则：原有「清怪开门 / 宝箱钥匙 / 篝火 / 商店 / Boss 半血变脸」四句全部保留，只在首次对话前加氛围句。

## 运行时接线

| 文件 / 项 | 改动 |
| --- | --- |
| `src/scenes/play.js` | 第 1 房新增 `bambooGuide` 判断；竹林用 `bambooHermit`，其他章节仍 `villager` |
| `src/scenes/play.js` | 竹林引路人落点用 `findHudSafeSpot(130, 170, W*0.20, W*0.78)`，避开顶部 HUD 和底部操作栏；`scale 1.8` |
| `src/scenes/play.js` | `interact()` 中竹林引路人对话名改为「竹隐」；首次对话增加 `竹雾会移位。别追声音，追竹节断口。`，再接原 `npc.lines`；重复对话仍走 `npc.repeat` |
| 图集 / 构建 | 复用 `bambooHermit`，无新增切片、无新增 PNG；图集仍 202 切片 |

未改 `assets/CREDITS.md`：`bambooHermit` 已在 G2-1 登记，G5-19 只改运行时引用。

## 验证

测试脚本：`/tmp/test-bamboo-guide.mjs`；记录：`docs/audit/PLAYTEST-BAMBOO-GUIDE-G5-19.json`。

启动 `bamboo:1`，第 1 房 `0:battle` 找到 `guide`，把玩家放到引路人右侧 44px、下方 16px（仍在 56px 交互半径内），真实键盘 `E`。

| 视口 | 引路人位置（世界坐标） | 纹理 / 缩放 | 对话 |
| --- | --- | --- | --- |
| 960×540 | `x384 y516` | `bambooHermit` / `1.8` | 名「竹隐」；首句「竹雾会移位。别追声音，追竹节断口。」；共 5 行 |
| 640×360 | `x384 y516` | 同上 | 同上 |
| 844×390 | `x384 y516` | 同上 | 同上 |

三档 `errors:[]`，`passed:true`。截图 `g519-bamboo-guide-{960,640,844}-{before,dialog}.png`，共 6 张；另有 `g519-bamboo-guide-art-8x.png`。

### Pages 线上

- 地址：`https://elijah-lin-dancer.github.io/game-dev/`
- entry：`./dist/assets.9b4b9434.js` / `./dist/game.95b4aba3.js`
- `sw.js`：`na-b18-014b193e`
- 960×540，`serviceWorkers:'block'`；`bambooHermit / 1.8`，对话名「竹隐」，首句与本地一致，共 5 行；`errors:[]`，`passed:true`。
- 记录：`docs/audit/PLAYTEST-BAMBOO-GUIDE-PAGES-G5-19.json`；截图 `g519-bamboo-guide-pages-960-{before,dialog}.png`。

## 构建与审计

- `npm run build`：首屏 1960 KB / 2.00 MB（gzip 761 KB）。
- `dist/assets.9b4b9434.js` 134,131 B；`dist/game.95b4aba3.js` 396,534 B；`web/game.html` 2,103,920 B（单文件 2055 KB）。
- `web/atlas/core.png` 158,825 B / 202 切片（无变化）；`web/fonts/game.woff2` 133,856 B。
- `npm run build:single`、`npm run smoke` 通过；`sw.js` `na-b18-014b193e`。
- `npm run audit`：49/49 关、108/108 屏、6 Boss、35 过渡。
- 字体：`CHARS 1435 / CMAP 3939 / MISSING 0`；`audit:font`、`audit:font:single`、`audit:font:ui`、`audit:pages`、`audit:font:pages` 均 passed。

## 已知限制

- 复用 `bambooHermit` 的旧立绘，左下角仍有一块米白色纸包 / 灯纸；在 8× 下看起来像一块脱离身体的色块，放大后更明显。
- 「通道」是房间自带的出口标签，随机落点可能和引路人叠在屏幕上；本轮没有重排房间标签。
- 只验证 `bamboo:1` 的第 1 房引路人，未完整跑 `bamboo:1`；其他 `bamboo` 关卡共用同一分支，未逐一回归。
- 没有新增美术，只有运行时替换和对话名 / 首句变化。

## 交付

- 功能提交：`f15d2f5 feat(g5): bamboo guide uses hermit portrait`
- 报告：本文件
- 线上：`https://elijah-lin-dancer.github.io/game-dev/`
- 飞书：`https://my.feishu.cn/file/XNZlbimMQoNZKpxeg0Hcc5mznu2`

> G5-20 已将首句统一缩短为「雾里有脚步声，跟紧竹节。」；本报告保留 G5-19 当时文案作为历史记录。
