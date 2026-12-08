# BATCH101 / G5-63 五章中文店名：把符号吊牌换成竖排「茶摊 / 行商 / 炉铺 / 拾荒 / 货摊」

飞书报告：https://my.feishu.cn/file/TiMqbnCjXoSzddxiUeecBWUNncg
飞书店名素材对照：https://my.feishu.cn/file/PD1XbLCEQoowGOxOWnXcuUaOnYd
飞书五章实机对照：https://my.feishu.cn/file/WJakbxKiLoc36gxBhsxcmNRannf
飞书实拍：960 https://my.feishu.cn/file/VKbdbjO3YomYN7x5mAVcUFdpn3c；640 https://my.feishu.cn/file/EE9EbKLq0oioaKxbgAbcFU8jn5g

## 结论

BATCH98 给五章摊位挂了 48×48 章色吊牌，但牌面只有符号：竹林茶碗、沙海八芒沙日、熔岩金焰、旧堡铜钥匙、沉水双水波。站在摊位前能看出「这是个摊」，却读不出摊名；B13 一直把「图标是符号不是中文店名」留作遗留。

本批在旧吊牌中心叠一块 **24×40 竖排中文店名**：

| 章节 | 旧符号 | 新店名 |
|---|---|---|
| 竹林 | 茶碗 | 茶摊 |
| 沙海 | 八芒沙日 | 行商 |
| 熔岩 | 金焰 | 炉铺 |
| 旧堡 | 铜钥匙 | 拾荒 |
| 沉水 | 双水波 | 货摊 |

旧 3D 吊牌不删，继续提供木框、章色和挂点；名字牌盖住中心图标，随吊牌一起 ±1.1° 轻摆，售罄时随摊主一起压暗。

## 店名对照

![五章中文店名对照](revamp/g5-3d/g563-shop-name-compare.png)

旧吊牌（左）与新吊牌（右）同为 48×48；下方是五章名字牌，按章节换牌面色：

- 竹林：米白牌 + 深棕字；
- 沙海：砂纸牌 + 锈红字；
- 熔岩：铁灰牌 + 琥珀字；
- 旧堡：旧纸牌 + 炭黑字；
- 沉水：青灰牌 + 深青字。

## 实现

| 位置 | 改动 |
|---|---|
| 新素材 | `assets/01-primary/world/shop-name-{bamboo,desert,lava,fort,sunken}.png`，均 24×40 透明单帧 |
| `tools/build.mjs` | 新增 `shopNameBamboo/Desert/Lava/Fort/Sunken` 五个纹理键，尺寸均 `[24,40]` |
| `src/scenes/play.js` 吊牌块 | 在 `board` 上叠 `namePlate`，局部坐标 `x=0`、`y=board.displayHeight/2`；容器 `[board, namePlate]`，统一 1.22× |
| 容器 / 动效 | 名字牌是 `holder` 的子对象，随吊牌同一条 `angle 1.1 / 2300+` tween 轻摆；`holder.namePlate = namePlate` 供探针读取 |
| 售罄联动 | `markShopSold` 压的是 `holder.alpha`，名字牌与旧吊牌一起变暗，不需要单独处理 |
| 探针 | `tools/probe_main_shop.mjs` 增加 `nameOk`：`tex` 必须是对应 `shopName*`、`scale 1`、`dx 0`、`dy 24`、`inView true` |

名字牌用系统 Noto Sans CJK Bold 16px 渲染后阈值化成 1-bit，再按 24×40 排两字；不依赖运行时字体，640 下仍能读。

## 验收

| 场景 | 结果 | 关键读数 | 证据 |
|---|---|---|---|
| 960 五章商店 | **5/5 PASS** | 五章 `name.tex` 全对；`scale 1`、`dx 0`、`dy 24`、`inView true`；旧 `signOk` / `tagOk` 全过 | `docs/audit/G563-NAME-960.json`；`docs/revamp/playtest/g563-*-shop-960.png` |
| 640 五章商店 | **5/5 PASS** | 同 960 店名读数；店名完整落在 HUD 安全区 | `docs/audit/G563-NAME-640.json`；`docs/revamp/playtest/640/g563-*-shop-640.png` |
| 单文件五章 | **5/5 PASS** | 同 960 店名读数；单文件包内五个店名纹理可用 | `docs/audit/G563-NAME-SINGLE.json`；`docs/revamp/playtest/single/g563-*-shop-960.png` |
| 960 五章买空 | **5/5 PASS** | 买空逻辑不回归；摊主 `0.72`、吊牌 `0.55`，名字牌随容器一起压暗 | `docs/audit/G563-SOLD-960.json`；`docs/revamp/playtest/g563-*-sold-960.png` |
| 640 五章买空 | **5/5 PASS** | 同 960；三枚售罄牌不压底部操作条 | `docs/audit/G563-SOLD-640.json`；`docs/revamp/playtest/640/g563-*-sold-640.png` |
| 单文件五章买空 | **5/5 PASS** | 同 960；售罄牌 / 空货架断言全过 | `docs/audit/G563-SOLD-SINGLE.json`；`docs/revamp/playtest/single/g563-*-sold-960.png` |
| 全量结构审计 | **49/49 关、108/108 屏、6/6 Boss、35/35 过渡** | `SUMMARY {"stagesExpected":49,"stagesRun":49,"stagesPass":49,"screensExpected":108,"screensPass":108,"bossesPass":6,"transitionsPass":35}` | `docs/audit/FULL-AUDIT.json`；`AUDIT OK` |

960 竹林：茶碗符号变成「茶摊」，仍然挂在原来的墨绿吊牌上。

![竹林茶摊中文店名 960](revamp/playtest/g563-bamboo-shop-960.png)

960 熔岩：铁灰牌 + 琥珀「炉铺」，在熔岩地面里比金焰图标更好认。

![熔岩炉铺中文店名 960](revamp/playtest/g563-lava-shop-960.png)

960 五章同尺度：

![五章中文店名实机](revamp/g5-3d/g563-shop-name-ingame.png)

640 竹林：两字竖排仍在摊位上方，不压 HUD。

![竹林茶摊中文店名 640](revamp/playtest/640/g563-bamboo-shop-640.png)

## 构建

| 项 | 数值 |
|---|---|
| 首屏预算 | **1990 KB / 2.00 MB（gzip 775 KB）**，较 BATCH100 +1 KB |
| 图集 | 158 KB / **246 切片**（241 → 246，+5 店名） |
| 素材数据 | 134 KB → `dist/assets.fe0c6016.js` |
| 游戏逻辑 | 411 KB → `dist/game.737f36d5.js` |
| 单文件 | 2360 KB → `web/game.html` |
| PWA | `sw.js` `na-b18-f01e2c21` |

## 已知限制

1. 名字牌是盖在旧 48×48 吊牌上的覆盖层，旧图标没有从图集删除；以后若改店名，旧图标仍在但不可见。
2. 统一只做两字：面板标题「熔渣铺」在牌面上缩成「炉铺」，不是逐字对应。
3. 名字牌仍直接压在棚檐 / 吊牌上，不是绳索吊挂；B13 的「绳索」遗留没动。
4. 五章牌面配色不同，但字形 / 字号完全一致；没有书法体或每章专属字形。
5. `villager2` 通用小摊没有章色吊牌，也不会出现中文店名。
6. 名字牌用 Noto Sans CJK 16px 阈值化，和 3×5 数字价签的像素字形不是同一套；近看能看出笔画比价签数字圆一点。

## 改动文件

- 新增：`assets/01-primary/world/shop-name-{bamboo,desert,lava,fort,sunken}.png`
- 新增：`docs/revamp/g5-3d/shop-name-{bamboo,desert,lava,fort,sunken}.png`（48×48 合成预览）
- 新增：`docs/revamp/g5-3d/g563-shop-name-compare.png`、`g563-shop-name-ingame.png`
- 修改：`tools/build.mjs`、`src/scenes/play.js`、`tools/probe_main_shop.mjs`、`docs/BACKLOG.md`
- 新增：`docs/audit/G563-NAME-{960,640,SINGLE}.json`、`G563-SOLD-{960,640,SINGLE}.json`
- 截图：`docs/revamp/playtest/g563-*-shop-960.png`、`g563-*-sold-960.png`；`640/`、`single/` 同名族

## 线上

- Pages：`https://elijah-lin-dancer.github.io/game-dev/`
- 线上版本：`game.737f36d5.js` / `assets.fe0c6016.js` / SW `na-b18-f01e2c21`
- 线上复核：常规商店 **5/5 PASS**（五章 `name.tex` 全对，`scale 1 / dx 0 / dy 24 / inView true`）；买空 **5/5 PASS**（售罄牌 / 空货架 / 摊主 0.72 / 吊牌 0.55 不回归）
- 证据：`docs/audit/PLAYTEST-SHOP-NAME-G5-63-PAGES.json`、`docs/audit/PLAYTEST-SHOP-NAME-SOLD-G5-63-PAGES.json`；`docs/revamp/playtest/pages/g563-*-shop-960.png`、`g563-*-sold-960.png`
- 部署后轮询：`index.html` 与 `sw.js` 均已切到上述版本
