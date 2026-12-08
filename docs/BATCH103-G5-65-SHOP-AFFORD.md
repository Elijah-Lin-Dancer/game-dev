# BATCH103 / G5-65 价签随金币变灰与差额提示：摊前先看出买不买得起

飞书报告：https://my.feishu.cn/file/WEeVb0xD5oO9e2xVxJDc0vPXnbd
飞书 20 金币 / 0 金币价签两态：https://my.feishu.cn/file/KYhqbFQxyoMGIKxKvmDcsWd9nqb
飞书五章 0 金币货架：https://my.feishu.cn/file/Pd70bYVpmoGandxW70Zc8zcpn1f
飞书面板差额 960 / 640：https://my.feishu.cn/file/OwZfbV2hGo2ZhJx7AXNcaKX8n9c
飞书 Pages 960 20 金币 / 0 金币：https://my.feishu.cn/file/I8q9bFVwXo8mM9xjFhWcZRMknEf 、https://my.feishu.cn/file/YYw7bbqdbomcmnxMsSBc5bkKnZc

## 结论

BATCH102 把「买不起」收进了面板：选项置灰、点下去不扣钱。但面板打开前，货架上的价签仍是统一金色，玩家站在摊前看不出哪件能买；打开面板后也只写「不足」，不告诉玩家差多少。

本批把购买力前移到货架：

| 状态 | 价签 | 面板 |
|---|---|---|
| 金币 ≥ 价格 | 原色、alpha 1 | 正常可买 |
| 金币 < 价格 | 压灰 `0x8f8a80`、alpha 0.72 | 置灰 + 「· 差 10 / 差 4 / 差 5」 |
| 已买走 | 「售罄」牌，不参与压灰 | 不再列出 |

价签压灰是实时状态：拾取金币、买货扣钱、重开房间都会经 `updateHud()` 刷新；钱够回来会 `clearTint()` 复原。

## 实现

| 位置 | 改动 |
|---|---|
| `src/scenes/play.js` 新增 `syncShelfTags()` | 遍历 `props` 里的 `shelf`；跳过 `sold`；`coins < price` 时 `setTint(0x8f8a80)` + `setAlpha(0.72)`，否则 `clearTint()` + `setAlpha(1)` |
| `src/scenes/play.js` `updateHud()` | 末尾调用 `syncShelfTags()`；主循环、面板打开、金币变化时都会走到 |
| `src/scenes/play.js` `openShop()` | 买不起的 label 从「· 不足」改成「· 差 N」，N = `price - coins`；`dim` 与 `act` 的金币守卫不变 |
| `tools/probe_main_shop.mjs` | 读取 `shelfTags` 的 `tint/alpha`；20 币断言 `tint:null, alpha:1`；0 币断言 `tint:9407104, alpha:0.72`；面板断言含「差 N」；新增 0 币价签实拍 |

## 验收

| 场景 | 结果 | 关键读数 | 证据 |
|---|---|---|---|
| 960 五章商店 | **5/5 PASS** | 20 币三枚 `tint:null / alpha:1`；0 币三枚 `tint:9407104 / alpha:0.72`；三项 label 含 `差 10 / 差 4 / 差 5`；0 币点第一项仍 `coins:0 / sold:false` | `docs/audit/G565-AFFORD-960.json`；`docs/revamp/playtest/g565-*-shop-960.png`、`-shop-poor-tags-960.png`、`-shop-poor-960.png` |
| 640 五章商店 | **5/5 PASS** | 同 960；`武器 · 10 金币 · 差 10`、`回血 · 4 金币 · 差 4`、`钥匙 · 5 金币 · 差 5` 全部落在卡片内 | `docs/audit/G565-AFFORD-640.json`；`docs/revamp/playtest/640/g565-*` |
| 单文件五章 | **5/5 PASS** | 同 960；单文件包内 tint / alpha / 差额文案一致 | `docs/audit/G565-AFFORD-SINGLE.json`；`docs/revamp/playtest/single/g565-*` |
| 960 / 640 / 单文件买空回归 | **各 5/5 PASS** | 售罄牌 `tagHit:false`，`syncShelfTags` 跳过 sold，不把售罄牌压灰；摊主 0.72、吊牌 0.55、面板只剩「离开」 | `docs/audit/G565-SOLD-{960,640,SINGLE}.json`；`docs/revamp/playtest/g565-*-sold-960.png` 等 |
| 全量结构审计 | **49/49 关、108/108 屏、6/6 Boss、35/35 过渡** | `SUMMARY {"stagesExpected":49,"stagesRun":49,"stagesPass":49,"screensExpected":108,"screensPass":108,"bossesPass":6,"transitionsPass":35}` | `docs/audit/FULL-AUDIT.json`；`AUDIT OK` |

## 实拍

竹林 960 两态：左边 20 金币价签是金色，右边 0 金币三枚整体压灰。

![20 金币 / 0 金币价签两态](revamp/g5-3d/g565-afford-two-state.png)

五章 0 金币货架：五章价签都变灰，说明同一套购买力状态在五章通用。

![五章 0 金币货架](revamp/g5-3d/g565-afford-5ch.png)

960 与 640 面板：置灰项右侧直接写「差 10 / 差 4 / 差 5」，640 不溢出。

![960 / 640 差额面板](revamp/g5-3d/g565-afford-panel.png)

## 构建

| 项 | 数值 |
|---|---|
| 首屏预算 | **1991 KB / 2.00 MB（gzip 776 KB）**，与 BATCH102 持平 |
| 图集 | 158 KB / **246 切片**（无新增素材） |
| 素材数据 | 134 KB → `dist/assets.fe0c6016.js` |
| 游戏逻辑 | 412 KB → `dist/game.94816fef.js` |
| 单文件 | 2361 KB → `web/game.html`（BATCH102 2360，+1 KB） |
| PWA | `sw.js` `na-b18-ae2e08fc` |

## 已知限制

1. 压灰是静态 tint，不做呼吸 / 脉冲；大量价签同时变灰时没有额外动效。
2. 差额只写在面板里，价签本身仍是纯图形，不显示「差几枚」数字；要做需把差额烘进纹理或叠加文本。
3. 售罄牌由 `sold` 分支跳过，不参与购买力 tint；买空后只保留原售罄牌色。
4. 自动验证是 Playwright 指针 / 页面状态断言，不是真机触屏；移动端 DPR 与色差仍需人工抽样。
5. 价格仍只覆盖 4 / 5 / 10 三档，改价要同步补纹理与探针期望。

## 改动文件

- 修改：`src/scenes/play.js`（`syncShelfTags`、`updateHud` 调用、差额 label）
- 修改：`tools/probe_main_shop.mjs`（tint/alpha、差额断言、0 币价签截图）
- 修改：`docs/BACKLOG.md`（B17 回填、新增 B18）
- 新增：`docs/BATCH103-G5-65-SHOP-AFFORD.md`
- 新增对照：`docs/revamp/g5-3d/g565-afford-two-state.png`、`g565-afford-5ch.png`、`g565-afford-panel.png`
- 新增审计：`docs/audit/G565-AFFORD-{960,640,SINGLE}.json`、`G565-SOLD-{960,640,SINGLE}.json`
- 新增截图：`docs/revamp/playtest/g565-*-shop-960.png`、`-shop-poor-tags-960.png`、`-shop-poor-960.png`；`640/`、`single/` 同名族
- 构建：`index.html`、`sw.js`、`dist/game.94816fef.js`、`web/game.html`

## 线上

- Pages：`https://elijah-lin-dancer.github.io/game-dev/`
- 线上版本：`c93b994`；`index.html` 指向 `game.94816fef.js`、`assets.fe0c6016.js`；`sw.js` 为 `na-b18-ae2e08fc`
- 线上复核：960 与单文件价签两态 **各 5/5 PASS**；960 与单文件买空 **各 5/5 PASS**；证据 `docs/audit/PLAYTEST-SHOP-AFFORD-G5-65-PAGES.json`、`PLAYTEST-SHOP-AFFORD-SINGLE-G5-65-PAGES.json`、`PLAYTEST-G565-SOLD-PAGES.json`、`PLAYTEST-G565-SOLD-SINGLE-PAGES.json`
- Pages 实拍：`docs/revamp/playtest/pages/g565-*-shop-960.png`、`-shop-poor-tags-960.png`、`-shop-poor-960.png`
