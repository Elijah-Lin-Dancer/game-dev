# BATCH59 · G5-20 四群系引路人统一收口

## 结论

G5-20 把 `bamboo` / `desert` / `sunken` / `lava` 四个章节第 1 房的引路人统一成一套 `GUIDE_PROFILE`：四个群系各用既有 NPC 立绘，带专属名字和一句群系开场白，再接原来的四条教学台词。`fort` / `final` 保持原样，不强行套立绘。

同时把 G5-19 竹林引路人的开场白缩短为一行，避免打字机未完成时看起来像被截断；G5-19 的 960 / 640 / 844 三档也已用新文案回归。

这是一次批量收口，不是单件小步：四章运行时映射、十二档本地回归、四章 Pages 验收、构建、审计、提交与 push 一次完成。

## 配置

| 章节 | 立绘 | 名字 | 首句 |
| --- | --- | --- | --- |
| `bamboo` | `bambooHermit` | 竹隐 | 雾里有脚步声，跟紧竹节。 |
| `desert` | `desertNomad` | 沙婆阿砾 | 沙海的风会抹平脚印。 |
| `sunken` | `mireKeeper` | 守泽人阿芦 | 水底的声音慢半拍。 |
| `lava` | `volcanoSmith` | 熔匠赤砧 | 炉火只认铁，不认路。 |

`GUIDE_PROFILE` 放在 `src/scenes/play.js` 顶部；四个立绘都来自世界 NPC，无新增源图、无新增图集切片。`fort` / `final` 未命中配置，继续 `villager`。

## 运行时接线

| 文件 / 项 | 改动 |
| --- | --- |
| `src/scenes/play.js` | 新增 `GUIDE_PROFILE`，四章首房引路人按 `chapterId` 取 `asset / scale / name / intro` |
| `src/scenes/play.js` | 第 1 房 `guideProfile` 命中时用 `findHudSafeSpot(130, 170, W*0.20, W*0.78)`，`scale 1.8`；未命中仍 `findFreeSpot(120)` + `villager` |
| `src/scenes/play.js` | `interact()` 的 `guide` 分支优先用配置名与首句；首句只在首次对话插入，原四条教学台词保持原顺序 |
| 构建 | 图集仍 202 切片；`bambooHermit` / `desertNomad` / `mireKeeper` / `volcanoSmith` 均已存在 |
| `docs/BATCH58-G5-19-BAMBOO-GUIDE.md` | 增加一行说明：G5-20 已将竹林首句缩短，旧报告保留历史口径 |

## 验证

测试脚本：`/tmp/test-guides-multi.mjs` + `/tmp/test-bamboo-guide.mjs`；记录：

- `docs/audit/PLAYTEST-GUIDES-MULTI-G5-20.json`：desert / sunken / lava × 960 / 640 / 844，共 9 档。
- `docs/audit/PLAYTEST-BAMBOO-GUIDE-G5-19.json`：bamboo × 960 / 640 / 844，共 3 档（新文案回归）。

| 章节 | 960×540 | 640×360 | 844×390 |
| --- | --- | --- | --- |
| bamboo | `bambooHermit / 1.8`；竹隐；5 行 | 同左 | 同左 |
| desert | `desertNomad / 1.8`；沙婆阿砾；5 行 | 同左 | 同左 |
| sunken | `mireKeeper / 1.8`；守泽人阿芦；5 行 | 同左 | 同左 |
| lava | `volcanoSmith / 1.8`；熔匠赤砧；5 行 | 同左 | 同左 |

- 引路人世界坐标均为 `x384 y516`；屏幕位置由 `findHudSafeSpot` 约束。
- 12 档 `errors:[]`，`passed:true`；截图 `g519-bamboo-guide-*`（6 张）与 `g520-guide-{desert,sunken,lava}-*`（18 张）。

### Pages 线上

- 地址：`https://elijah-lin-dancer.github.io/game-dev/`
- entry：`./dist/assets.9b4b9434.js` / `./dist/game.9a507b8c.js`
- `sw.js`：`na-b18-802f2234`
- 960×540 四章各测一次，`serviceWorkers:'block'`；四章纹理 / 缩放 / 名字 / 首句均匹配，`errors:[]`，`passed:true`。
- 记录：`docs/audit/PLAYTEST-GUIDES-MULTI-PAGES-G5-20.json`；截图 `g520-guide-pages-{bamboo,desert,sunken,lava}-960-{before,dialog}.png`。

## 构建与审计

- `npm run build`：首屏 1961 KB / 2.00 MB（gzip 762 KB）。
- `dist/assets.9b4b9434.js` 134,131 B；`dist/game.9a507b8c.js` 396,984 B；`web/game.html` 2,104,370 B（单文件 2055 KB）。
- `web/atlas/core.png` 158,825 B / 202 切片；`web/fonts/game.woff2` 133,856 B。
- `npm run build:single`、`npm run smoke` 通过；`sw.js` `na-b18-802f2234`。
- `npm run audit`：49/49 关、108/108 屏、6 Boss、35 过渡。
- 字体：`CHARS 1439 / CMAP 3939 / MISSING 0`；`audit:font`、`audit:font:single`、`audit:font:ui`、`audit:pages`、`audit:font:pages` 均 passed。

## 已知限制

- 四个立绘全部复用世界 NPC，没有新增美术；`sunken` 借用了 `mireKeeper`，和雾泽委托 NPC 同源，可能被读成同一个人。
- 「通道」是房间自带出口标签，引路人落点仍可能和它在屏幕上部分重叠；本轮没有重排标签层级。
- 只验证每章第 1 房引路人，未完整跑四个章节，`playthrough:false`。
- `fort` / `final` 没有专属引路人配置；`final` 只有 Boss 房，不需要引路人。

## 交付

- 功能提交：`94ba9c4 feat(g5): unify biome guides across bamboo desert sunken lava`
- 报告：本文件
- 线上：`https://elijah-lin-dancer.github.io/game-dev/`
- 飞书：`https://my.feishu.cn/file/FiW5bSawNooy4DxtTKNcziJ7n7g`
