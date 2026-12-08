# BATCH104 / G5-66 商店摊前顾客：让摊位不只是一座功能台

飞书报告：https://my.feishu.cn/file/CUAqb4KD5oLqUxxBah1cCgmOnLc
飞书摊前有人 / 没有人两态：https://my.feishu.cn/file/IyRvbQFQBoyXyZxudFYcntUMnkf
飞书五章顾客：https://my.feishu.cn/file/Gs09bBRWGoSHqOxqIwvc8AugnEd
飞书 960 / 640 顾客对话：https://my.feishu.cn/file/BuK7bxrRoo2GJyxecRMcEuVinhe

## 结论

BATCH95–103 把五章商店的摊主、货架、价签、售罄和买不起的状态都补齐了；摊前仍然只有玩家和摊主，功能很完整，但像一座「打开面板的机器」。

本批在五章商店各站一位路人：

| 章节 | 顾客 | 站位 | 台词 |
|---|---|---|---|
| 竹林茶摊 | 挑茶客 | 货架外侧、朝房间中线 | 「这茶摊的钥匙比村口便宜五枚，我每回都捎一把。」 |
| 沙海行商 | 歇脚人 | 同上 | 「行商的水囊不卖，只卖货；别问他水在哪。」 |
| 旧堡拾荒摊 | 拾荒客 | 同上 | 「拾荒摊的灯油味重，东西倒是真。」 |
| 熔岩炉铺 | 守炉人 | 同上 | 「炉铺的价签一热就发红，别看花了眼。」 |
| 沉水货摊 | 水客 | 同上 | 「货摊的老板耳朵背，价签写多少就是多少。」 |

顾客是 `kind:'npc'` 的独立摆件，可交谈；交谈时不会像摊主一样直接打开价目面板。三件货卖光后，台词换成「货都卖完了，摊主在数钱。」

## 实现

| 位置 | 改动 |
|---|---|
| `src/scenes/play.js` 新增 `SHOP_CUSTOMER` | 五章 + 通用回退各一套：tint、站位、缩放、朝向、姓名、台词 |
| `src/scenes/play.js` `spawnRoomProps()` | 商店摆完三件货后，在房间中线一侧 `spot.x ± 84`、摊主脚下 `spot.y + 46` 放一位 `villager`；`setTint`、`setFlipX`、`idleNpc()` 呼吸 + 轻摆 |
| `src/scenes/play.js` `interactWith()` | 先拦 `p.type === 'shopCustomer'`：只 `talk`，不接 `openShop`；售罄时读 `soldLine` |
| `tools/probe_main_shop.mjs` | 读顾客 `tex / x / y / dxVendor / scale / flipX / tint / name / line / inView`；点顾客交谈，断言 `talking`、`hasDlg`、不打开面板、对话框姓名与整句台词；新增 `-shop-customer-*.png` 实拍 |

## 验收

| 场景 | 结果 | 关键读数 | 证据 |
|---|---|---|---|
| 960 五章商店 | **5/5 PASS** | 每章 `customerCount:1`；`tex:'villager'`；`inView:true`；姓名分别为拾荒客 / 歇脚人 / 挑茶客 / 守炉人 / 水客；交谈后 `panelOpen:false`、`talking:true`、对话框整句与 `got.customer.line` 完全一致 | `docs/audit/G566-CUSTOMER-960.json`；`docs/revamp/playtest/g566-*-shop-960.png`、`-shop-customer-960.png` |
| 640 五章商店 | **5/5 PASS** | 同 960；顾客仍在货架外侧，不压价签；对话框 640 下完整可读 | `docs/audit/G566-CUSTOMER-640.json`；`docs/revamp/playtest/640/g566-*` |
| 单文件五章 | **5/5 PASS** | 同 960；单文件包内顾客、台词、面板隔离一致 | `docs/audit/G566-CUSTOMER-SINGLE.json`；`docs/revamp/playtest/single/g566-*` |
| 960 / 640 / 单文件买空回归 | **各 5/5 PASS** | 售罄牌、价签灰态、摊主压暗、面板「离开」保持原样；顾客不影响买空流程 | `docs/audit/G566-SOLD-{960,640,SINGLE}.json` |
| 全量结构审计 | **49/49 关、108/108 屏、6/6 Boss、35/35 过渡** | `AUDIT OK` | `docs/audit/FULL-AUDIT.json` |

## 实拍

竹林 960：左边 BATCH103 只有摊主，右边 BATCH104 摊前多了一位挑茶客。

![BATCH103 / BATCH104 竹林摊前对比](revamp/g5-3d/g566-customer-before-after.png)

五章顾客：每章一位，按章色轻微染色，站位都在货架外侧。

![五章摊前顾客](revamp/g5-3d/g566-customer-5ch.png)

交谈：960 与 640 都显示顾客姓名 + 整句见闻，不打开价目面板。

![960 / 640 顾客对话](revamp/g5-3d/g566-customer-dialog.png)

## 构建

| 项 | 数值 |
|---|---|
| 首屏预算 | **1993 KB / 2.00 MB（gzip 777 KB）**，BATCH103 为 1991 / 776；+2 KB |
| 图集 | 158 KB / **246 切片**（无新增素材） |
| 素材数据 | 134 KB → `dist/assets.fe0c6016.js` |
| 游戏逻辑 | 414 KB → `dist/game.d031aa9d.js`（BATCH103 412 KB，+2 KB） |
| 单文件 | 2362 KB → `web/game.html`（BATCH103 2361，+1 KB） |
| PWA | `sw.js` `na-b18-e3cfd119` |

## 已知限制

1. 顾客只有一帧站立 + 呼吸 / 轻摆，不会从门外走进来，也不会绕摊走动；不是完整 NPC 行为树。
2. 复用同一套 `villager` 立绘，只靠章节 tint 和姓名区分；远看仍是同一个小人。
3. 每位顾客只有一句固定见闻；售罄后会换一句通用台词，但没有逐章差别。
4. 顾客不挡路、不参与碰撞，站在摊前也不会影响货架 / 价签 / 摊主交互。
5. 自动验证是 Playwright 指针与页面状态断言，不是真机触屏；触屏点顾客的手感仍需人工抽样。
6. 960 实拍是 640×360 画布按 1.5× 放大（`image-rendering: pixelated`），12px 字体在非整数倍放大下会呈阶梯 / 加粗感；640 为 1:1，更锐利。已核实对话框只有 1 个 Text、无 shadow / stroke，不是文字双写；Pages 960 同理。

## 改动文件

- 修改：`src/scenes/play.js`（`SHOP_CUSTOMER`、商店顾客落位、交谈拦截）
- 修改：`tools/probe_main_shop.mjs`（顾客读取、交谈断言、顾客对话截图）
- 修改：`docs/BACKLOG.md`（新增 B19）
- 新增：`docs/BATCH104-G5-66-SHOP-CUSTOMER.md`
- 新增对照：`docs/revamp/g5-3d/g566-customer-before-after.png`、`g566-customer-5ch.png`、`g566-customer-dialog.png`
- 新增审计：`docs/audit/G566-CUSTOMER-{960,640,SINGLE}.json`、`G566-SOLD-{960,640,SINGLE}.json`
- 新增截图：`docs/revamp/playtest/g566-*-shop-960.png`、`-shop-customer-960.png`；`640/`、`single/` 同名族
- 构建：`index.html`、`sw.js`、`dist/game.d031aa9d.js`、`web/game.html`

## 线上

- Pages：`https://elijah-lin-dancer.github.io/game-dev/`
- 线上版本：`532b151` / `game.d031aa9d.js` / `assets.fe0c6016.js` / SW `na-b18-e3cfd119`
- 线上复核：960 顾客 **5/5**、单文件顾客 **5/5**、960 售罄 **5/5**、单文件售罄 **5/5**
  - `docs/audit/PLAYTEST-G566-CUSTOMER-PAGES.json`
  - `docs/audit/PLAYTEST-G566-CUSTOMER-SINGLE-PAGES.json`
  - `docs/audit/PLAYTEST-G566-SOLD-PAGES.json`
  - `docs/audit/PLAYTEST-G566-SOLD-SINGLE-PAGES.json`
