# BATCH56 · G5-17 竹棚茶摊

## 结论

G5-17 把 `bamboo` 固定商店房 `2:shop` 的通用蓝染 `villager2` 换成专属「竹棚茶摊」：竹篾后屏、竹柱与草席顶、竹编茶台、陶茶壶 / 茶杯、红灯笼、茶牌和斗笠掌柜。`lava` 保留 G5-14 的熔渣铺，`desert` 保留 G5-16 的沙海行商，其他章节继续回退通用 `villager2`。

该章计划固定为 `battle → battle → shop → rest → boss`，每个 `bamboo` 关卡都会经过商店房；本轮只验证 `bamboo:1` 的 `2:shop` 单房，未完整跑 `bamboo:1`，记录标记 `playthrough:false`。

## 选择依据

- `bamboo` 固定商店房仍是通用 `villager2`，三件货悬在脚边；G5-14（lava）、G5-16（desert）之后，竹林是第三个固定商店，适合用同规格 64×64 场景件收口。
- 竹林主题是竹青、草黄、茶褐，和沙海暖砂岩 / 熔渣黑石区分；商店做成「茶摊」而不是杂货铺，和竹林村的安静气质一致。
- 不改变商店规则：仍是 `rollShopStock()` 随机三件货（武器 / 回血 +6 / 钥匙），金币不足时 `buy()` 提示且不扣钱。

## 美术

| 项 | 值 |
| --- | --- |
| 生成器 | `art-src/g5/bamboo-shop.cjs` |
| 渲染器 | `art-src/g5/render-bamboo-shop.cjs` |
| seed | `7101` |
| 调色板 | 31 色：竹青 / 竹黄 / 草席 / 茶褐 / 陶土 / 一点红 |
| 源图 | `docs/revamp/g5-3d/bamboo-shop.png`，64×64 |
| 运行时副本 | `assets/01-primary/world/bamboo-shop.png`，1,033 B |
| bbox | `(7,10)-(58,55)` |
| 8× 预览 | `docs/revamp/playtest/g517-bamboo-shop-art-8x.png` |

造型要点：底部竹台基；后屏用竖向竹篾和横向竹竿交错；中央挂红底米白块茶幡；竹编茶台正面有竖篾与两道横箍；台面放陶茶壶、三只茶杯、竹篮和茶罐；四根竹柱撑草席顶，前檐压草束；左柱挂茶牌，右柱挂红灯笼。掌柜为竹青袍、宽檐斗笠、深色眉眼和短须，避免再出现 G5-16 的白眼珠骷髅感。

## 运行时接线

| 文件 / 项 | 改动 |
| --- | --- |
| `tools/build.mjs` | 新增 `img.bambooShop`；`FRAME.bambooShop = [64,64]`；图集切片 200 → 201 |
| `src/scenes/play.js` | 新增 `bambooRoom` 判断；shop 分支按 `lavaRoom → lavaShop`、`desertRoom → desertShop`、`bambooRoom → bambooShop`、其他 `villager2` 选择纹理；竹林茶摊 `scale 1.5` |
| `src/scenes/play.js` | `shelfShop = lavaRoom || desertRoom || bambooRoom`；货架 `spread 44`、`shelfY = spot.y - 6`、普通货 `1.5`、钥匙 `1.8` |
| `src/scenes/play.js` | `findHudSafeSpot` 增加可选 `minScreenX / maxScreenX`；竹林商店使用 `W * 0.20 ~ W * 0.78`，避免 960 下钻到左侧武器栏 / 右侧累计金币下面 |
| `src/scenes/play.js` | `openShop` 增加 `bamboo` 专属标题「竹棚茶摊」与文案「竹棚里很静，三件货摆在竹台上，价钱写在竹牌上，不还价。」；lava / desert / 其他章节保持原分支 |
| `assets/CREDITS.md` | 新增 G5-17 行（工具 MIT；成品自制） |

## 验证

测试脚本：`/tmp/test-bamboo-shop.mjs`；记录：`docs/audit/PLAYTEST-BAMBOO-SHOP-G5-17.json`。

启动 `bamboo:1`，计划 `0:battle … 2:shop … 4:boss`，`__dbg.jump(2)` 到商店房，清除弹层天赋面板后真实键盘 `E`。每档统一给 15 金币、HP 压到 10，再买第 2 项「回血 +6 · 4 金币」。

| 视口 | 掌柜位置（世界坐标） | 纹理 / 缩放 | 面板 | 购买后 |
| --- | --- | --- | --- | --- |
| 960×540 | `x469 y623` | `bambooShop` / `1.5` | `vendor`；标题「竹棚茶摊」；三件货 + 离开 | 金币 15→11；HP 10→16；面板关闭 |
| 640×360 | `x372 y621` | `bambooShop` / `1.5` | 同上 | 金币 15→11；HP 10→16；面板关闭 |
| 844×390 | `x312 y710` | `bambooShop` / `1.5` | 同上 | 金币 15→11；HP 10→16；面板关闭 |

三档 `errors:[]`；货架与掌柜同 `y-6`、`spread 44`；货件随机武器（魔杖 / 巨剑 / 苦无）、回血、钥匙。截图 `g517-bamboo-shop-{960,640,844}-{before,dialog,panel,after}.png`，共 12 张。

首轮 960 测试时掌柜落在 `x70 y491`，被左侧武器栏压住；增加 `minScreenX / maxScreenX` 后，三档分别落在 `x469 / x372 / x312`，不再与 HUD 重叠。该改动只对 `bamboo` 商店传入新参数，其他章节默认行为不变。

## 构建与审计

- `npm run build`：首屏 1958 KB / 2.00 MB（gzip 760 KB）；`dist/assets.cf6573e9.js` 134,069 B；`dist/game.efacba5b.js` 395,615 B；`web/game.html` 2,101,295 B；`sw.js` `na-b18-5b24efcf`。
- `web/atlas/core.png` 157,637 B / 201 切片；`web/fonts/game.woff2` 133,812 B。
- `npm run smoke`：`SMOKE OK`。
- `npm run audit`：49/49 关、108/108 屏、6 Boss、35 过渡。
- `npm run audit:font`：`CHARS 1434 / CMAP 3939 / MISSING 0`；`audit:font:single` / `audit:font:ui` passed。
- `npm run audit:pages`：passed，entry `./dist/assets.cf6573e9.js` / `./dist/game.efacba5b.js`；world `mire-6` 36/36、visible 1312、missing `[]`。
- `npm run audit:font:pages`：passed，线上字体 133,812 B，960/640/844 map 无溢出。

## 线上 Pages

`https://elijah-lin-dancer.github.io/game-dev/` 直接 `bamboo:1 → 2:shop`，`bambooShop` 纹理存在，`scale 1.5`，面板标题「竹棚茶摊」、竹林文案完整，购买后金币 15→11、HP 10→16，`errors:[]`；入口 `dist/assets.cf6573e9.js` / `dist/game.efacba5b.js`。截图 `g517-bamboo-shop-pages-960-{before,panel,after}.png`；记录 `docs/audit/PLAYTEST-BAMBOO-SHOP-PAGES-G5-17.json`。

## 提交

- `4d7a57d feat(art): G5-17 bamboo tea stall and screen-safe shop placement`（已 push）
- 文档提交：本报告 + 测试记录 + Pages 记录 / 截图

## 已知限制

- 只验证 `bamboo:1` 的 `2:shop` 单房；未完整跑 `bamboo:1`，`playthrough:false`。
- 64px 下斗笠檐仍压住眉眼，掌柜更像「戴斗笠的茶摊主」而不是清晰正脸；茶壶在 8× 下也偏陶罐块。
- 商店货件仍是随机武器 / 回血 / 钥匙，没有竹林专属货品或专属价格。
- 竹林专属文案只覆盖 `bamboo`；lava 熔渣铺、desert 沙海行商仍各自沿用已有文案。
- 未完整实机通关；不把单房通过写成整关已过。
