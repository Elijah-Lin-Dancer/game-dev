# BATCH106 / G5-68 通用 villager2 小摊：吊牌、竖排「杂货」与补货口吻

飞书报告：https://my.feishu.cn/file/TlwJbKe9NoA9K4xskRkcfQWrnGb
飞书对照：https://my.feishu.cn/file/KCVjbfRdEo9KyKxLqdfc55LHnUd
飞书素材：https://my.feishu.cn/file/Yyspb1seJoC8KjxF860cVmknnrg
飞书实拍：960 https://my.feishu.cn/file/HXKSbQ4sioXBb4xZCaNcuQEmnPf；补货 https://my.feishu.cn/file/HD4UbnSYCotLddxYfKRcdG5In2f

## 结论

B13 / B16 一直留着一句「通用 `villager2` 小摊无牌」，B15 也留着「通用小摊没有独立补货对话」。五章摊位已经有章色吊牌 + 中文店名，但隐藏关 / 条件关里那类没有章色套件的通用小摊，仍然是一张蓝染 NPC 加三件悬浮货，远看分不出是商店。

本批把通用小摊补成一套完整的「路边杂货摊」：

| 项 | 旧 | 新 |
|---|---|---|
| 吊牌 | 无 | 48×48 青灰木板吊牌，三只杂货木箱 |
| 店名 | 无 | 24×40 竖排「杂货」，叠在吊牌中心 |
| 面板标题 | 行商 | 杂货摊 |
| 摊主称呼 | 行脚商 | 杂货摊主 |
| 售罄 | 弹空价目面板 | 摊主只交代「明早去镇上补一批」 |

五章摊位的章色吊牌、店名、售罄压暗保持原样；通用小摊走自己的 `SHOP_GENERIC` 文案，不串章色。

## 新素材

![通用小摊吊牌与店名](revamp/g5-3d/g568-generic-sign-assets.png)

| 素材 | 规格 | 内容 |
|---|---|---|
| `shop-sign-generic.png` | 48×48 透明单帧 | 青灰木板 + 奶油色三只杂货木箱 + 两侧挂钉 |
| `shop-name-generic.png` | 24×40 透明单帧 | 深青牌 + 米白竖排「杂货」 |

店名沿用 G5-63 的做法：Noto Sans CJK Bold 16px 渲染后阈值化成 1-bit，再按 24×40 排两字；不依赖运行时字体。生成脚本 `tools/make_generic_shop_assets.py`，改字 / 改色可复现。

## 实现

| 位置 | 改动 |
|---|---|
| `src/scenes/play.js` `SHOP_GENERIC` | 新增通用小摊档案：`name 杂货摊`、`vendorName 杂货摊主`、`text`、`sold`、`restock` |
| 吊牌选择 | 无章色套件时回退 `shopSignGeneric` / `shopNameGeneric`；五章仍走原有 `shopSign* / shopName*` |
| 吊牌高度 | 通用 `villager2` 摊主比五章摊主矮，吊牌单独上提 **34px**；五章摊位 0px，不受影响 |
| 摊主身份 | 通用摊主 `lineName = '杂货摊主'`、`restockLine = '货架空了，明早去镇上补一批。'` |
| 售罄对话 | `interactWith` 先算 `room.shopStock.every(o => o.sold)`；通用摊主有 `restockLine` 时只交谈，不弹空价目面板 |
| 面板文案 | `openShop` 有章色档案时沿用原 `SHOP_NAME / SHOP_TEXT / R.soldText`；无章色时用 `SHOP_GENERIC` 三句 |
| 构建 | `tools/build.mjs` 新增 `shopSignGeneric`（48×48）/ `shopNameGeneric`（24×40）纹理键 |

## 验收

| 场景 | 结果 | 关键读数 | 证据 |
|---|---|---|---|
| 960 通用小摊 | **1/1 PASS** | `artChapter:null`、`shopSignGeneric`、`shopNameGeneric`、标题「杂货摊」、三件货、补货对话、售罄压暗 0.72 / 0.55 | `docs/audit/G568-GENERIC-960.json` |
| 640 通用小摊 | **1/1 PASS** | 同 960；店名完整落在 HUD 安全区 | `docs/audit/G568-GENERIC-640.json` |
| 单文件通用小摊 | **1/1 PASS** | 同 960；单文件包内两张新纹理可用 | `docs/audit/G568-GENERIC-SINGLE.json` |
| 960 五章商店 | **5/5 PASS** | 五章摊主 / 吊牌 / 店名 / 价签 / 顾客全不回归 | `docs/audit/G568-MAIN-SHOP-960.json` |
| 640 五章商店 | **5/5 PASS** | 同上；640 价签热区不串位 | `docs/audit/G568-MAIN-SHOP-640.json` |
| 单文件五章 | **5/5 PASS** | 同上；单文件仍可用五章吊牌与店名 | `docs/audit/G568-MAIN-SHOP-SINGLE.json` |
| 960 五章售罄 | **5/5 PASS** | 售罄牌 / 摊主 0.72 / 吊牌 0.55 / 顾客离场不回归 | `docs/audit/G568-SOLD-960.json` |
| 640 五章售罄 | **5/5 PASS** | 同上 | `docs/audit/G568-SOLD-640.json` |
| 单文件五章售罄 | **5/5 PASS** | 同上 | `docs/audit/G568-SOLD-SINGLE.json` |
| 全量结构审计 | **49/49 关、108/108 屏、6/6 Boss、35/35 过渡** | `SUMMARY {"stagesExpected":49,"stagesRun":49,"stagesPass":49,"screensExpected":108,"screensPass":108,"bossesPass":6,"transitionsPass":35}` | `docs/audit/FULL-AUDIT.json`，`AUDIT OK` |

通用小摊探针用 `darkhall` 隐藏关把一间中段房强制改成 `shop`，避免随机房型抽不到商店；这不是正常进入路径，但能稳定验证无章色套件的运行时分支。

## 实拍

![960 / 640 通用小摊与补货对话](revamp/g5-3d/g568-generic-shop-compare.png)

960：吊牌上提后不再压住 `villager2` 摊主的头；「杂货」两字在 960 的 1.5× 放大下仍可读。

![960 通用小摊](revamp/playtest/g568-generic-shop-960.png)

640：同一套吊牌 1:1，店名与价签都完整落屏。

![640 通用小摊](revamp/playtest/640/g568-generic-shop-640.png)

卖空后：摊主压灰、吊牌变淡，顾客仍站在摊前；摊主只说补货，不再把三件空货列一遍。

![960 通用小摊补货](revamp/playtest/g568-generic-restock-960.png)

## 构建

| 项 | 数值 |
|---|---|
| 首屏预算 | **1995 KB / 2.00 MB（gzip 777 KB）**，较 BATCH105 +1 KB |
| 图集 | 159 KB / **248 切片**（246 → 248，+2：吊牌 + 店名） |
| 素材数据 | 134 KB → `dist/assets.5892c7f2.js` |
| 游戏逻辑 | 416 KB → `dist/game.04ee9f7b.js` |
| 单文件 | 2365 KB → `web/game.html` |
| 字体 | 133836 bytes → `web/fonts/game.woff2`（新字已在原字体子集内，未增字节） |
| PWA | `sw.js` `na-b18-1c7850fb` |

## 已知限制

1. 通用小摊仍是 `villager2` 摊主 + 三件悬浮货，没有摊位棚体；本批只补身份牌与补货口吻，不重画 3D 棚子。
2. 通用吊牌是整体上提 34px 浮在头顶，不是绳索吊挂；B13 的「绳索」遗留仍未动，五章吊牌也没改。
3. 通用摊主仍用 `story.npc.vendor` 的两句通用开场白；本批只改称呼和售罄补货句，没有写独立人物小传。
4. 「补货」只是一句对话；下一局仍按原有 `rollShopStock()` 重新生成库存，不做跨局库存记忆。
5. 通用小摊只出现在隐藏 / 条件关；五章主线仍走章色吊牌。探针强制改房型，正常随机局不保证每局都能遇到通用商店。
6. 960 截图仍是 640×360 画布按 CSS 960 的 1.5× `pixelated` 放大，字缘偏粗是缩放阶梯；640 为 1:1。

## 改动文件

- 新增：`assets/01-primary/world/shop-sign-generic.png`、`shop-name-generic.png`
- 新增：`tools/make_generic_shop_assets.py`、`tools/probe_generic_shop.mjs`
- 修改：`src/scenes/play.js`、`tools/build.mjs`、`docs/BACKLOG.md`
- 新增：`docs/revamp/g5-3d/g568-generic-shop-compare.png`、`g568-generic-sign-assets.png`
- 截图：`docs/revamp/playtest/g568-generic-{shop,restock,customer,sold}-960.png`；`640/`、`single/` 同名族
- 新增：`docs/audit/G568-GENERIC-{960,640,SINGLE}.json`、`G568-MAIN-SHOP-{960,640,SINGLE}.json`、`G568-SOLD-{960,640,SINGLE}.json`

## 线上

- Pages：`https://elijah-lin-dancer.github.io/game-dev/`
- 线上版本：`e868d36` / `game.04ee9f7b.js` / `assets.5892c7f2.js` / SW `na-b18-1c7850fb`
- 线上复核：960 五章商店 **5/5**、960 五章售罄 **5/5**、960 通用小摊 **1/1**、单文件通用小摊 **1/1**
  - `docs/audit/PLAYTEST-G568-MAIN-SHOP-PAGES.json`
  - `docs/audit/PLAYTEST-G568-SOLD-PAGES.json`
  - `docs/audit/PLAYTEST-G568-GENERIC-PAGES.json`
  - `docs/audit/PLAYTEST-G568-GENERIC-SINGLE-PAGES.json`
