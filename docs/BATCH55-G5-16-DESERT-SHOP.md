# BATCH55 · G5-16 沙海行商

## 结论

G5-16 把 `desert` 固定商店房 `5:shop` 的通用蓝染 `villager2` 换成专属「沙海行商」场景件：砂岩柜台、赭红 / 米白条纹布棚、黄铜箍、日盘铺号、铜灯与水罐，掌柜站在柜台后。同时把该章商店面板从全局「行商 / 他把三件货摆在地上」改为沙海专属标题与文案，避免柜台场景和「摆在地上」互相打架。

`lava` 继续保留 G5-14 的熔渣铺，其他章节继续回退通用 `villager2`。本次只验证 `desert:1` 的 `5:shop` 单房，未完整跑完 `desert:1`；记录标记 `playthrough:false`。

## 选择依据

- `desert` 固定 7 房：`battle ×3 → elite → shrine → shop → boss`，第 5 房固定是商店；当前仍用通用蓝染 `villager2`，三件货悬浮在脚边。
- G5-14 已把 `lava` 固定商店换成熔渣铺，`desert` 是第二个固定商店，适合用同规格 64×64 场景件收口。
- 不改变商店规则：仍是 `rollShopStock()` 随机三件货（武器 / 回血 +6 / 钥匙），金币不足时 `buy()` 提示且不扣钱。
- 沙海用暖砂岩、赭红布棚和黄铜，和熔渣铺的黑石、炉管、熔岩火色区分。

## 美术

| 项 | 值 |
| --- | --- |
| 生成器 | `art-src/g5/desert-shop.cjs` |
| 渲染器 | `art-src/g5/render-desert-shop.cjs` |
| seed | `7001` |
| 调色板 | 32 色：砂岩 / 赭红 / 米白 / 黄铜 / 靛蓝袍 |
| 源图 | `docs/revamp/g5-3d/desert-shop.png`，64×64 |
| 运行时副本 | `assets/01-primary/world/desert-shop.png`，936 B |
| bbox | `(8,7)-(56,51)` |
| 8× 预览 | `docs/revamp/playtest/g516-desert-shop-art-8x.png` |

造型要点：底部砂岩台基；后墙风蚀砂岩板、赭红织毯和太阳徽记；前柜台厚砂岩台面、黄铜箍、陶土嵌条和正面铜框日盘；台面摆黄铜秤、陶水罐和卷毯；两侧木柱撑起赭红 / 米白竖条布棚，右柱挂黄铜沙灯，左柱挂铺号。

掌柜造型迭代了三版：初版米白大布棚读成「米白大板 + 团块」；第二版球头 / 布棚投影把脸挤成一条；最终改为扁平头、前探脸、蓝袍压到柜台后，保留蓝面巾和白眼珠，避免 64px 下变成无脸团块。

## 运行时接线

| 文件 / 项 | 改动 |
| --- | --- |
| `tools/build.mjs` | 新增 `img.desertShop`；`FRAME.desertShop = [64,64]`；图集切片 199 → 200 |
| `src/scenes/play.js` | 新增 `desertRoom` 判断；shop 分支按 `lavaRoom → lavaShop`、`desertRoom → desertShop`、其他 `villager2` 选择纹理；沙海商店 `scale 1.3` |
| `src/scenes/play.js` | `shelfShop = lavaRoom || desertRoom`；货架 `spread 44`、`shelfY = spot.y - 6`、普通货 `1.5`、钥匙 `1.8` |
| `src/scenes/play.js` | 沿用 `findHudSafeSpot(150,170)`，避免 64×64 大件被 HUD 顶栏压住 |
| `src/scenes/play.js` | `openShop` 增加 `desert` 专属标题「沙海行商」与文案「沙海的风很大，三件货摆在台上，价钱写在木牌上，不还价。」；其他章节继续用全局 `story.rooms.shop` |
| `assets/CREDITS.md` | 新增 G5-16 行（工具 MIT；成品自制） |

## 验证

测试脚本：`/tmp/test-desert-shop.mjs`；记录：`docs/audit/PLAYTEST-DESERT-SHOP-G5-16.json`。

启动 `desert:1`，计划 `0:battle … 5:shop … 6:boss`，`__dbg.jump(5)` 到商店房，清除弹层天赋面板后真实键盘 `E`。每档统一给 15 金币、HP 压到 10，再买第 2 项「回血 +6 · 4 金币」。

| 视口 | 掌柜位置（世界坐标） | 纹理 / 缩放 | 面板 | 购买后 |
| --- | --- | --- | --- | --- |
| 960×540 | `x590 y718` | `desertShop` / `1.3` | `vendor`；标题「沙海行商」；三件货 + 离开 | 金币 15→11；HP 10→16；面板关闭 |
| 640×360 | `x536 y739` | `desertShop` / `1.3` | 同上 | 金币 15→11；HP 10→16；面板关闭 |
| 844×390 | `x270 y622` | `desertShop` / `1.3` | 同上 | 金币 15→11；HP 10→16；面板关闭 |

三档 `errors:[]`；货架与掌柜同 `y-6`、`spread 44`；货件随机武器（魔杖 / 巨剑）、回血、钥匙。截图 `g516-desert-shop-{960,640,844}-{before,dialog,panel,after}.png`，共 12 张。

## 构建与审计

- `npm run build`：首屏 2,099,769 B / gzip 780,312 B；`dist/assets.7198fa73.js` 134,007 B；`dist/game.f86d2b19.js` 395,111 B；`web/game.html` 2,099,769 B；`sw.js` `na-b18-0d42f41f`。
- `web/atlas/core.png` 156,982 B / 200 切片；`web/fonts/game.woff2` 133,744 B。
- `npm run smoke`：`SMOKE OK`。
- `npm run audit`：49/49 关、108/108 屏、6 Boss、35 过渡。
- `npm run audit:font`：`CHARS 1433 / CMAP 3939 / MISSING 0`；`audit:font:single` / `audit:font:ui` passed。
- `npm run audit:pages`：passed，entry `./dist/assets.7198fa73.js` / `./dist/game.f86d2b19.js`；world `mire-6` 36/36、visible 1312、missing `[]`。
- `npm run audit:font:pages`：passed，线上字体 133,744 B，960/640/844 map 无溢出。

## 线上 Pages

`https://elijah-lin-dancer.github.io/game-dev/` 直接 `desert:1 → 5:shop`，`desertShop` 纹理存在，面板标题「沙海行商」、沙海文案完整，购买后金币 15→11、HP 10→16，`errors:[]`；入口 `dist/assets.7198fa73.js` / `dist/game.f86d2b19.js`。截图 `g516-desert-shop-pages-960-{before,panel,after}.png`；记录 `docs/audit/PLAYTEST-DESERT-SHOP-PAGES-G5-16.json`。

## 提交

- `251d455 feat(art): G5-16 desert caravan shop stall and chapter-specific shop text`（已 push）
- 文档提交：本报告 + 测试记录 + Pages 记录 / 截图

## 已知限制

- 只验证 `desert:1` 的 `5:shop` 单房；未完整跑 `desert:1`，`playthrough:false`。
- 最终掌柜在 64px 下仍是符号化人物：蓝面巾 + 白眼珠，肤色脸没有完整读出；960 / 640 能读出「有人的摊位」，但不如 G5-14 炉渣掌柜清晰正脸。
- 商店货件仍是随机武器 / 回血 / 钥匙，没有沙海专属货品或专属价格。
- 沙海专属文案只覆盖 `desert`；`lava` 熔渣铺仍沿用全局「行商」文案。
- 未完整实机通关；不把单房通过写成整关已过。
