# BATCH100 / G5-62 商店售罄：买空三件货，货架空出来、摊主收摊

飞书报告：https://my.feishu.cn/file/Xq4zbu2fCodPhqxx1CTc5SrPnhK
飞书买空前/后对照：https://my.feishu.cn/file/CijHbuWNJof95kxPMHCcBaLxnDg
飞书五章售罄对照：https://my.feishu.cn/file/ZM9bbB7B2olKpKxEFI2cqxbVnIb
飞书实拍：960 https://my.feishu.cn/file/AhecbuYFRoJZ5kxpqf3cle4Fnde；640 https://my.feishu.cn/file/KvAWbMBDToxXx1xHZINcHXpJnEf

## 结论

BATCH99 把价签摆上货架后，暴露出一个旧逻辑问题：**同一件货可以无限重复买**。`openShop` 每次都把三件货全列出来，`buy()` 只扣钱、不标记库存，卖出后价签也继续留在原地——三件货实际上不是一次性库存。

本批把它改成真正的一次性货架：

- 买走一件：货图隐藏，**价签原位换成「售罄」木牌**，空位保留，不刷新；
- 三件卖光：摊主 `alpha 0.72 + 灰调`，头顶吊牌 `alpha 0.55`，面板只剩「离开」；
- 状态写在 `room.shopStock` 的 `offer.sold` 上，同一房间内重进不会复活库存；
- 售罄货架不再进入 `nearestProp` / `tapPropAt`，站在空位前不会弹出「E 看货」。

## 买空前 / 买空后

![竹棚茶摊买空前/后](revamp/g5-3d/g562-sold-before-after.png)

左侧是 BATCH99 的三枚价签，右侧是本批买空后的三枚「售罄」牌：货图让位给空位，摊主和吊牌同时压暗。

五章同尺度售罄对照：

![五章售罄对照](revamp/g5-3d/g562-sold-compare.png)

## 实现

| 位置 | 改动 |
|---|---|
| `src/scenes/play.js` `buy()` | 金币不足返回 `false`，成功扣钱后返回 `true`；调用方据此决定是否标记售罄 |
| `sellShelf(shelf)` | `shelf.sold / used = true`；`offer.sold = true`；停掉浮动 tween，隐藏货图，价签 `setTexture('priceTagSold')` 并移回货位 `y` |
| `markShopSold(room)` | 摊主 `setTint(0x8f8a80)` + `alpha 0.72`；`kind:'sign'` 吊牌 `alpha 0.55` |
| 货架生成循环 | 读取 `o.sold`：已售货图直接 `visible=false`，价签直接用 `priceTagSold`，不再挂浮动 tween |
| `openShop()` | 只列 `!o.sold` 的货；全部卖光时正文改为「摊主把空货架收了收：今日就这些了」，选项只剩「离开」 |
| `nearestProp` / `tapPropAt` | 遇到 `kind==='shelf' && sold` 直接跳过，空货架不可再交互 |
| 纹理 | `tools/build.mjs` 新增 `priceTagSold`（34×18） |

「售罄」牌仍用 34×18 木框 + 米白签面，只是去掉金币、换成暗红双字；放在原货位而不是下沿，避免空货架空着还浮在下方。

## 验收

| 场景 | 结果 | 关键读数 | 证据 |
|---|---|---|---|
| 960 五章常规商店 | **5/5 PASS** | 未购买时仍是 3 件货 + `priceTag10/4/5`，`dx 0 / dy 20`；吊牌 / 面板断言全过 | `docs/audit/G562-MAIN-960.json`；`docs/revamp/playtest/g562-*-shop-960.png` |
| 960 五章买空 | **5/5 PASS** | `stockSold` 全 true；3 个货架 `visible=false`、贴图 `priceTagSold`；摊主 `0.72`、吊牌 `0.55`；空货架 `nearestKind !== 'shelf'`；面板只剩 1 个「离开」 | `docs/audit/G562-SHOP-SOLD-960.json`；`docs/revamp/playtest/g562-*-sold-960.png`、`g562-*-sold-panel-960.png` |
| 640 五章常规商店 | **5/5 PASS** | 同 960 价签读数；完整落在 HUD 安全区 | `docs/audit/G562-MAIN-640.json`；`docs/revamp/playtest/640/g562-*-shop-640.png` |
| 640 五章买空 | **5/5 PASS** | 三枚售罄牌不压底部操作条；面板 / 交互断言同 960 | `docs/audit/G562-SHOP-SOLD-640.json`；`docs/revamp/playtest/640/g562-*-sold-640.png`、`g562-*-sold-panel-640.png` |
| 单文件五章常规 + 买空 | **5/5 + 5/5 PASS** | 同 960 断言；单文件包内 `priceTagSold` 可用 | `docs/audit/G562-MAIN-SINGLE.json`、`G562-SHOP-SOLD-SINGLE.json`；`docs/revamp/playtest/single/g562-*-shop-960.png`、`g562-*-sold-960.png` |
| 全量结构审计 | **49/49 关、108/108 屏、6/6 Boss、35/35 过渡** | `SUMMARY {"stagesExpected":49,"stagesRun":49,"stagesPass":49,"screensExpected":108,"screensPass":108,"bossesPass":6,"transitionsPass":35}` | `docs/audit/FULL-AUDIT.json`；`AUDIT OK` |

960 竹林：三件货买空后，三枚「售罄」牌留在柜台上，摊主与茶碗吊牌压暗。

![竹林茶摊售罄 960](revamp/playtest/g562-bamboo-sold-960.png)

960 旧堡：拾荒摊同样三枚售罄牌，铁牌 / 吊牌一起退到背景。

![旧堡拾荒摊售罄 960](revamp/playtest/g562-fort-sold-960.png)

640 竹林：三枚售罄牌仍在底部操作条上方。

![竹林茶摊售罄 640](revamp/playtest/640/g562-bamboo-sold-640.png)

## 构建

| 项 | 数值 |
|---|---|
| 首屏预算 | **1989 KB / 2.00 MB（gzip 774 KB）**，较 BATCH99 +1 KB |
| 图集 | 158 KB / **241 切片**（240 → 241，+1 售罄牌） |
| 素材数据 | 133 KB → `dist/assets.a77b2928.js` |
| 游戏逻辑 | 411 KB → `dist/game.c64f0f51.js` |
| 单文件 | 2358 KB → `web/game.html` |
| PWA | `sw.js` `na-b18-a4a97da1` |

## 已知限制

1. 售罄牌只有一种状态，不区分「买走 / 金币不足」；金币不足时不会换牌，只飘「金币不足」。
2. 不显示剩余库存数量，三件货买完才知道空了；没有「补货 / 刷新库存」机制。
3. 卖光后摊主只是压暗，不换「收摊」姿势，也不说售罄台词；面板正文是通用一句。
4. `villager2` 通用小摊同样走这套逻辑，但没有章色吊牌，售罄后只能靠摊主变暗判断。
5. 状态写在 `offer.sold`，同一房间对象内有效；本批自动探针验证了「同房间买空后的状态」，没有额外跑「离开再重进同一房间」的完整流程。
6. 「售罄」双字用系统 Noto Sans CJK 11px 渲染后直接进图集，不是 3×5 点阵，和数字价签的像素字形略有差异。

## 改动文件

- 新增：`assets/01-primary/world/price-tag-sold.png`
- 新增：`docs/revamp/g5-3d/g562-sold-before-after.png`
- 新增：`tools/probe_shop_sold.mjs`
- 修改：`tools/build.mjs`、`src/scenes/play.js`、`docs/BACKLOG.md`
- 新增：`docs/audit/G562-MAIN-{960,640,SINGLE}.json`、`G562-SHOP-SOLD-{960,640,SINGLE}.json`
- 截图：`docs/revamp/playtest/g562-*-shop-960.png`、`g562-*-sold-960.png`、`g562-*-sold-panel-960.png`；`640/`、`single/` 同名族

## 线上

- Pages：`https://elijah-lin-dancer.github.io/game-dev/`
- 线上版本：`game.c64f0f51.js` / `assets.a77b2928.js` / SW `na-b18-a4a97da1`
- 线上复核：常规商店 **5/5 PASS**（三价签 `priceTag10/4/5`、`dx 0 / dy 20`）；买空 **5/5 PASS**（三枚 `priceTagSold`、摊主 `0.72`、吊牌 `0.55`、面板只剩「离开」）
- 证据：`docs/audit/PLAYTEST-SHOP-G5-62-PAGES.json`、`docs/audit/PLAYTEST-SHOP-SOLD-G5-62-PAGES.json`；`docs/revamp/playtest/pages/g562-*-shop-960.png`、`g562-*-sold-960.png`
- 部署后轮询：`index.html` 与 `sw.js` 均已切到上述版本
