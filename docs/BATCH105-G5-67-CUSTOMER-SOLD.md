# BATCH105 / G5-67：商店顾客售罄台词与入离场

> 飞书报告：<https://my.feishu.cn/file/QJyHb6IYvomSWmxrw2CcPAT1nmd>
>
> 实拍：五章售罄待客 <https://my.feishu.cn/file/P5wTb8tBCoEEDNxtlOHcqIzvnob>；逐章台词 <https://my.feishu.cn/file/GKK0beIu1oKMIlxLmlRcviO0nNf>；说完离场 <https://my.feishu.cn/file/ZYOqbVoxjo4oaWxsz4acMfkXnIg>；入场两态 <https://my.feishu.cn/file/GWtJbxh7voXB76xK82McLbeHntt>。

## 结论

BATCH104 让五章商店摊前有了人，但那位顾客是「站桩」：从屏幕里凭空出现，卖空后只说一句全章通用的「货都卖完了，摊主在数钱。」BATCH105 把这两件事收掉：

- 顾客从摊外侧半步（±26px）滑进来，560ms、半透明淡入，不再凭空出现；
- 五章各有一句售罄台词，卖空后说完就向摊外走掉，走完从 `props` 移除，交互 / 提示不再选中；
- 入场与离场都只改运行时，不新增图集切片。

## 实现

| 位置 | 改动 |
|---|---|
| `SHOP_CUSTOMER` | 每章新增 `sold` 字段：竹 / 沙 / 堡 / 熔 / 沉各一句离场台词 |
| `spawnRoomProps()` 商店段 | 顾客终点仍在 `spot.x ± 84`；起点再向外 26px，`alpha 0.55 → 1`，560ms `Sine.easeOut`；`prop.x` 先落终点，交互判定不等动画 |
| `interactWith()` 顾客分支 | 卖空后取 `p.soldLine`，并传 `onDone: customerLeave(p)`；未卖空仍只交谈、不接价目面板 |
| `customerLeave()` | 先 `p.gone=true`，向 `exitDir` 外移 86px、下沉 6px、alpha→0，680ms；结束后销毁 sprite、移出 `props`、清 `room.customerProp` |
| `nearestProp()` / `tapPropAt()` | 跳过 `p.gone`，离场中的顾客不再被 E / 点按选中 |
| 探针 | `probe_main_shop` 增加 `soldLine` / `spawnDx` / `enterOk`；`probe_shop_sold` 增加售罄台词、说完离场、props 清零断言 |

五章售罄台词：

| 章 | 顾客 | 售罄后 |
|---|---|---|
| 竹林茶摊 | 挑茶客 | 茶摊空了，挑茶客也该回去看灶了。 |
| 沙海行商 | 歇脚人 | 水囊还在，货没了；歇脚人也该走了。 |
| 旧堡拾荒摊 | 拾荒客 | 灯油卖完了，拾荒客要去别处捡。 |
| 熔岩炉铺 | 守炉人 | 炉铺空了，守炉人还得回去添煤。 |
| 沉水货摊 | 水客 | 摊子空了，水客要下潜了。 |

## 验收

| 套件 | 结果 |
|---|---|
| 960 商店主流程（含入场 / 顾客交谈） | **5/5 PASS** |
| 640 商店主流程 | **5/5 PASS** |
| 单文件商店主流程 | **5/5 PASS** |
| 960 售罄（含逐章台词 / 离场） | **5/5 PASS** |
| 640 售罄 | **5/5 PASS** |
| 单文件售罄 | **5/5 PASS** |
| 全量审计 | **49/49 关、108/108 屏、6/6 Boss、35/35 过渡**，`AUDIT OK` |

关键断言：

- 入场：每章 `customerCount:1`、`tex:'villager'`、`spawnDx ±26`、`enterOk:true`、在屏内；
- 未售罄交谈：`panelOpen:false`、`talking:true`、对话框姓名 / 整句等于 `customer.line`；
- 售罄：`customer.soldLine` 等于该章表；对话 body 等于售罄句；说完后 `customerCount:0`、`roomCustomer:false`；
- 售罄面板：仍只显示「离开」，正文仍提示空货架。

## 实拍

![五章售罄待客](revamp/g5-3d/g567-sold-customer-5ch.png)

![五章逐章售罄台词](revamp/g5-3d/g567-sold-dialog-5ch.png)

![说完离场后的五个空摊](revamp/g5-3d/g567-sold-leave-5ch.png)

![顾客入场两态](revamp/g5-3d/g567-customer-enter-compare.png)

960 截图仍是 640×360 画布 1.5× 放大，字缘有像素阶梯；640 为 1:1，字形更锐利。不是文字双写。

## 构建

| 项 | 数值 |
|---|---|
| 首屏预算 | **1994 KB / 2.00 MB（gzip 777 KB）**，BATCH104 为 1993 / 777；+1 KB |
| 图集 | 158 KB / **246 切片**（无新增素材） |
| 素材数据 | 134 KB → `dist/assets.fe0c6016.js` |
| 游戏逻辑 | 415 KB → `dist/game.939c52f9.js`（BATCH104 414 KB，+1 KB） |
| 单文件 | 2364 KB → `web/game.html`（BATCH104 2362，+2 KB） |
| PWA | `sw.js` `na-b18-20a71e86` |

## 已知限制

1. 入场是位移动画，不是四向行走帧；离场只有一条直线，不会绕摊、避墙。
2. 顾客仍不挡路、不参与碰撞；站在摊前不影响货架 / 价签 / 摊主交互。
3. 每位顾客只有一句摊前见闻 + 一句售罄台词，没有多轮对话。
4. 通用 `villager2` 小摊没有顾客；只有五章 `artChapter` 商店有。
5. 自动验证是 Playwright 指针与页面状态断言，不是真机触屏；触屏点顾客仍需人工抽样。

## 改动文件

- 修改：`src/scenes/play.js`（`SHOP_CUSTOMER.sold`、入场滑步、`customerLeave()`、交互 / 选中过滤）
- 修改：`tools/probe_main_shop.mjs`（`soldLine` / `spawnDx` / `enterOk` 断言）
- 修改：`tools/probe_shop_sold.mjs`（售罄台词 / 说完离场 / props 清零断言）
- 修改：`docs/BACKLOG.md`（B19 收口、新增 B20）
- 新增：`docs/BATCH105-G5-67-CUSTOMER-SOLD.md`
- 新增对照：`docs/revamp/g5-3d/g567-sold-customer-5ch.png`、`g567-sold-dialog-5ch.png`、`g567-sold-leave-5ch.png`、`g567-customer-enter-compare.png`
- 新增审计：`docs/audit/G567-CUSTOMER-{960,640,SINGLE}.json`、`G567-SOLD-{960,640,SINGLE}.json`
- 新增截图：`docs/revamp/playtest/g567-*-shop-customer-960.png`、`-sold-960.png`、`-sold-customer-960.png`、`-sold-leave-960.png`；`640/`、`single/` 同名族；`g567-bamboo-customer-enter-*.png`
- 构建：`index.html`、`sw.js`、`dist/game.939c52f9.js`、`web/game.html`

## 线上

- Pages：`https://elijah-lin-dancer.github.io/game-dev/`
- 线上版本：`09ed690` / `game.939c52f9.js` / `assets.fe0c6016.js` / SW `na-b18-20a71e86`
- 线上复核：960 主流程 **5/5**、单文件主流程 **5/5**、960 售罄 **5/5**、单文件售罄 **5/5**
  - `docs/audit/PLAYTEST-G567-CUSTOMER-PAGES.json`
  - `docs/audit/PLAYTEST-G567-CUSTOMER-SINGLE-PAGES.json`
  - `docs/audit/PLAYTEST-G567-SOLD-PAGES.json`
  - `docs/audit/PLAYTEST-G567-SOLD-SINGLE-PAGES.json`
