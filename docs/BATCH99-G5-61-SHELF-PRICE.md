# BATCH99 / G5-61 货架价签：三件货的价格直接摆在图标下

飞书报告：https://my.feishu.cn/file/WQvxbM0aqozf54xeevhcJlZWnKc
飞书价签对照：https://my.feishu.cn/file/Xtc8bEX1powIeOx3INGcAnNVnBf
飞书实拍：960 https://my.feishu.cn/file/BWflbEqRxolkCSxYaz8cO9PIn6f；640 https://my.feishu.cn/file/BDfsbX7nWopsfTxJYiFcV5IPnof

## 结论

BATCH98 给五个摊位挂了店招，但货架仍是「三个悬浮图标」：武器 / 回血 / 钥匙的价格只有打开摊主面板才看得到，站在摊位前无法一眼比较。 本批给每个货架图标加一枚 34×18 的小价签，摆在图标下沿，随货一起做 5px 浮动：

- 左端一枚金币，右端 4 / 5 / 10 三档价格；
- 米白签面 + 木框 + 右上角挂孔，和摊位 / 吊牌同一套木色；
- 只做读价，不进交互、不进碰撞；点货仍按原图标判定。

## 价签

源文件直接用 Python + PIL 生成，不依赖 3D 相机：3×5 像素数字放大 2 倍，34×18 透明底，金币 / 木框 / 签面 / 挂孔逐像素画。

| 档位 | 用途 | 素材 |
|---|---|---|
| `priceTag4` | 回血 +6 | `assets/01-primary/world/price-tag-4.png` |
| `priceTag5` | 钥匙 ×1 | `assets/01-primary/world/price-tag-5.png` |
| `priceTag10` | 武器 | `assets/01-primary/world/price-tag-10.png` |

![三档价签](revamp/g5-3d/g561-price-tag-sheet.png)

签面 34×18 在 1.15× 下约 39×21 px，三件货间距 44 px，刚好不重叠；数字用 3×5 点阵放大 2 倍，960 与 640 下都能读。

## 实现

| 位置 | 改动 |
|---|---|
| `tools/build.mjs` | 新增 `priceTag4/5/10` 三个纹理键，尺寸均 `[34,18]` |
| `src/scenes/play.js` 商店货架循环 | 每个货架图标下加 `tag = this.add.image(x, tagY, 'priceTag'+o.price)`；`tagY = y + 20`（通用摊 +22），`scale 1.15`、`depth 2.9` |
| 浮动同步 | 图标与价签各挂一条 620ms、5px、`yoyo/repeat -1` 的 tween，起始 y 同步，看起来是「货和价签一起浮」 |
| 清理 | `clearRoom` 与 `forceEvent` 的道具销毁改为 `p.spr.destroy(); p.tag.destroy()`，换房 / 清房都不留孤图 |
| 探针 | `tools/probe_main_shop.mjs` 新增 `shelfTags` 断言：三张纹理顺序必须是 `priceTag10,priceTag4,priceTag5`，`dx 0`、`dy 20`、`inView true` |

价签不是独立 prop，不进入 `nearestProp` / `tapPropAt`；玩家点货仍命中图标本体，不会出现「点价签打开面板」的错位。

## 验收

| 场景 | 结果 | 关键读数 | 证据 |
|---|---|---|---|
| 960 五章商店 | **5/5 PASS** | 三价签 `dx 0 / dy 20 / inView true`；纹理顺序全对；商店 / 吊牌 / 面板断言全过 | `docs/audit/G561-SHELF-PRICE-960.json`；`docs/revamp/playtest/g561-*-shop-960.png` |
| 640 五章商店 | **5/5 PASS** | 价签完整落在 HUD 安全区内，未压底部操作条 | `docs/audit/G561-SHELF-PRICE-640.json`；`docs/revamp/playtest/640/g561-640-*-shop-640.png` |
| 单文件五章 | **5/5 PASS** | 同 960 断言 | `docs/audit/G561-SHELF-PRICE-SINGLE.json`；`docs/revamp/playtest/single/g561-single-*-shop-960.png` |
| 全量结构审计 | **49/49 关、108/108 屏、6/6 Boss、35/35 过渡** | `SUMMARY {"stagesExpected":49,"stagesRun":49,"stagesPass":49,"screensExpected":108,"screensPass":108,"bossesPass":6,"transitionsPass":35}` | `docs/audit/FULL-AUDIT.json`；`AUDIT OK` |

960 竹林：三件货下方 10 / 4 / 5，心形回血与钥匙图标不再需要开面板问价。

![竹林茶摊价签 960](revamp/playtest/g561-bamboo-shop-960.png)

960 旧堡：价签压在柜台上，和铁牌 / 吊牌同色系。

![旧堡拾荒摊价签 960](revamp/playtest/g561-fort-shop-960.png)

640 竹林：价签仍在底部操作条上方。

![竹林茶摊价签 640](revamp/playtest/640/g561-640-bamboo-shop-640.png)

## 构建

| 项 | 数值 |
|---|---|
| 首屏预算 | **1988 KB / 2.00 MB（gzip 774 KB）**，较 BATCH98 +1 KB |
| 图集 | 158 KB / **240 切片**（237 → 240，+3） |
| 素材数据 | 133 KB → `dist/assets.a42cb145.js` |
| 游戏逻辑 | 410 KB → `dist/game.906da823.js` |
| 单文件 | 2357 KB → `web/game.html` |
| PWA | `sw.js` `na-b18-4e29952b` |

## 已知限制

1. 价签只画三档固定价（4 / 5 / 10）；以后改价必须同时补新纹理，否则 `priceTag${price}` 会缺图。
2. 数字没有「金币」单位，只靠左端金币图标表意；远看是一枚硬币 + 数字。
3. 价签与货一起浮动，站在摊位正面时偶尔会压到地砖缝 / 柜台下沿；不挡交互。
4. 价签本身不可点；触屏仍要点上面的货图标才能看货 / 购买。
5. 通用 `villager2` 小摊也会挂三张价签（价格相同），但没有章色吊牌。

## 改动文件

- 新增：`assets/01-primary/world/price-tag-{4,5,10}.png`
- 新增：`docs/revamp/g5-3d/g561-price-tag-sheet.png`
- 修改：`tools/build.mjs`、`src/scenes/play.js`、`tools/probe_main_shop.mjs`
- 新增：`docs/audit/G561-SHELF-PRICE-{960,640,SINGLE}.json`
- 截图：`docs/revamp/playtest/g561-*-shop-960.png`、`docs/revamp/playtest/640/g561-640-*-shop-640.png`、`docs/revamp/playtest/single/g561-single-*-shop-960.png`

## 线上

- Pages：`https://elijah-lin-dancer.github.io/game-dev/`
- 线上版本：`game.906da823.js` / `assets.a42cb145.js` / SW `na-b18-4e29952b`
- 线上复核：**5/5 PASS**（三价签 `dx 0 / dy 20 / inView true`，纹理顺序 `priceTag10,priceTag4,priceTag5`）；证据 `docs/audit/PLAYTEST-SHELF-PRICE-G5-61-PAGES.json`、`docs/revamp/playtest/pages/g561-pages-*-shop-960.png`
- 部署后轮询：`index.html` 与 `sw.js` 均已切到上述版本
