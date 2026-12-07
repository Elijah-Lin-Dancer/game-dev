# BATCH96 / G5-58 旧堡首房引路人「守堡人老栓」

飞书报告：https://my.feishu.cn/file/NiMWbwmZEoJzR1xK3WAcZYPBng0
飞书对照图：https://my.feishu.cn/file/Xyupb2G4zoRXvPxr2IrcQ6W3njd

## 结论

旧堡首房原本回退通用 `villager`（小橙头蓝衣），和旧堡的锈铁、残堡、冷灰气质不搭。本批补一名专属引路人「守堡人老栓」：铁盔 + 护鼻 + 蒙面旧布 + 单眼琥珀 + 破披风 + 圆铜壳提灯长杆，64×64 单帧。只换首房 NPC 的贴图、名字与首句，不改房型、不改数值、不改 49 关结构。旧堡母章的支线（`cellar` / `fists` 等）随 `artChapter = 'fort'` 一起继承新引路人。

## 美术定稿

| 部件 | 做法 | 64px 下的读法 |
|---|---|---|
| 头部 | 铁灰盔体 + 横向盔沿 + 竖向护鼻 + 锈红铆钉 | 不是普通布帽，第一眼是「戴盔的守夜人」 |
| 面部 | 下半张蒙旧布，左眼琥珀、右眼压暗 | 只露一只灯色眼睛，和「提灯守夜」呼应 |
| 身体 | 旅行者剪影，外披破斗篷，肩甲锈红旧铁片 | 比村民更宽、更沉，站在首房像门神 |
| 色彩 | 铁灰 / 锈红 / 旧棕为主，红围巾与绿工具袋做小色点 | 暗底旧堡里不糊成一团，也不抢玩家 |
| 提灯 | 长杆 + 铜钩 + 圆铜壳 + 琥珀灯芯 + 顶盖/底坠 | 最初方框黄块像招牌，改圆壳后才读成「提灯」 |

源文件 `art-src/g5/fort-guide.cjs`（`seed 7401`，`cam target [0,0.92,0.06], dist 4.3, pitch 0.16, yaw 0.24`），渲染 `art-src/g5/render-fort-guide.cjs` 输出 64×64 单帧；入库 `assets/01-primary/world/fort-guide.png`（767 B），源图留档 `docs/revamp/g5-3d/fort-guide.png`。

## 运行接线

| 文件 | 改动 |
|---|---|
| `tools/build.mjs` | 新增纹理键 `fortGuide`，尺寸 `[64,64]`，打进 `core` 图集 |
| `src/scenes/play.js` | `GUIDE_PROFILE` 新增 `fort` 行：`asset: 'fortGuide'`、`scale: 1.8`、`name: '守堡人老栓'`、`intro: '墙根的风会割人，跟紧我的灯。'`；注释补 G5-58 |
| `src/scenes/play.js` | 首房生成逻辑不变：有 `guideProfile` 时仍走 `findHudSafeSpot(130,170, W*0.20, W*0.78)`；旧堡不再落到 `findFortGuideSpot` |
| 支线 | `artChapterOf()` 让 `cellar` / `fists` 等旧堡母章支线返回 `fort`，自动继承新引路人；隐藏关 / 条件关仍回退通用 `villager` |

## 验收

正式探针 `tools/probe_guide_profile.mjs`：进五章首房，断言 `guide` 贴图 / 缩放 / 首房位置 / 落屏，挪玩家到侧边触发对话，断言 `dlg.name` 与首句，截「房内」和「对话」两张图。

| 场景 | 结果 | 证据 |
|---|---|---|
| 960 五章 | 5/5 PASS | `docs/audit/G558-GUIDE-PROFILE.json`；`docs/revamp/playtest/g558-*-guide-960.png`、`g558-*-guide-dialog-960.png` |
| 640 五章 | 5/5 PASS | `docs/audit/G558-GUIDE-640.json`；`docs/revamp/playtest/640/g558-*-guide-640.png` |
| 单文件五章 | 5/5 PASS | `docs/audit/G558-GUIDE-SINGLE.json`；`docs/revamp/playtest/single/g558-*-guide-960.png` |
| 全量结构审计 | 49/49 关、108/108 屏、6/6 Boss、35/35 过渡 | `docs/audit/FULL-AUDIT.json`；`SUMMARY {"stagesExpected":49,"stagesRun":49,"stagesPass":49,"screensExpected":108,"screensPass":108,"bossesPass":6,"transitionsPass":35}` + `AUDIT OK` |

五章同尺度对照：

![五章引路人对照](revamp/g5-3d/g558-guide-compare.png)

旧堡 960 实机（左：房内；右：对话）：

![旧堡引路人房内](revamp/playtest/g558-fort-guide-960.png)

![旧堡引路人对话](revamp/playtest/g558-fort-guide-dialog-960.png)

## 构建

| 项 | 数值 |
|---|---|
| 首屏预算 | **1984 KB / 2.00 MB（gzip 772 KB）**，与 BATCH95 持平 |
| 图集 | 156 KB / **232 切片**（+1：`fort-guide`） |
| 素材数据 | 133 KB → `dist/assets.8b6006e3.js` |
| 游戏逻辑 | 408 KB → `dist/game.8be56924.js` |
| 单文件 | 2353 KB → `web/game.html` |
| PWA | `sw.js` `na-b18-4a751a83` |

## 已知限制

1. 五章引路人全是单帧静态立绘，没有呼吸 / 待机动画；本批只补旧堡身份，不动其余四章。
2. 提灯在 64×64 下只有约 8×10 像素，能读成「提灯」但读不出铜壳细节；要做灯罩纹理得升到 96 或 128 源图。
3. 引路人站位仍由 `findHudSafeSpot` 随机落在左侧 20%–78% 区域，不同局可能左右不同；本批未固定坐标。
4. 旧堡首房是战斗房，引路人不会挡路，但玩家需要主动靠近才能触发对话；无「自动招手」提示。
5. 支线继承的是贴图与文案，引路人是否出现仍按原房间逻辑；没有为支线单独加引路人。

## 改动文件

- 新增：`art-src/g5/fort-guide.cjs`、`art-src/g5/render-fort-guide.cjs`、`assets/01-primary/world/fort-guide.png`、`docs/revamp/g5-3d/fort-guide.png`、`docs/revamp/g5-3d/g558-guide-compare.png`
- 新增工具：`tools/probe_guide_profile.mjs`、`tools/make_guide_sheet.mjs`
- 修改：`tools/build.mjs`、`src/scenes/play.js`
- 构建产物：`dist/game.8be56924.js`、`dist/assets.8b6006e3.js`、`index.html`、`sw.js`、`web/atlas/core.*`、`web/fonts/game.woff2`、`web/game.html`
- 证据：`docs/audit/G558-GUIDE-PROFILE.json`、`G558-GUIDE-640.json`、`G558-GUIDE-SINGLE.json`、`docs/audit/FULL-AUDIT.json`；`docs/revamp/playtest{,/640,/single}/g558-*`

## 线上

- Pages：https://elijah-lin-dancer.github.io/game-dev/
- 版本：`game.8be56924.js` / `assets.8b6006e3.js` / SW `na-b18-4a751a83`
- 部署后复核：五章引路人 **5/5 PASS**（`docs/audit/PLAYTEST-GUIDE-G5-58-PAGES.json`）；截图 `docs/revamp/playtest/pages/g558-*-guide-960.png`、`g558-*-guide-dialog-960.png`

![Pages 旧堡引路人](revamp/playtest/pages/g558-fort-guide-960.png)
