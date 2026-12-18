# BATCH112 / G5-74 · B25 商店棚体全高碰撞与顾客实体

- 日期：2026-12-18
- 对应 BACKLOG：B25（`docs/BACKLOG.md`）
- 范围：六套商店摊位（旧堡 / 沙海 / 竹林 / 熔岩 / 沉水 / 通用）棚体碰撞盒补满 + 摊前顾客站定后的身体碰撞；只改玩家走位，不改墙、寻路、顾客路线、交互距离与美术。

## 1. 目标

BATCH110 / G5-72 的 `shopBlock` 只覆盖柜台正面（高 16.9–22.5px），玩家能从左右或背后绕进摊主身后；摊前顾客也只是贴图，不挡玩家。B25 补两件事：

1. **棚体全高实体**：整座摊棚（棚顶 + 立柱 + 摊主 + 柜台）成为不可穿过的障碍；正面站位与按 E 交互距离保持不变。
2. **顾客实体**：顾客绕到摊前站定后，玩家不能穿过顾客身体；入场 / 离场途中与售罄离开后不挡。

## 2. 实现

### 2.1 棚体碰撞盒 `SHOP_STALL`（取代 G5-72 的 `SHOP_COUNTER`）

坐标取 64×64 贴图**不透明像素的外接框**（像素边坐标），运行时乘摊主基准缩放落到世界坐标（`spot.y` 为贴图底边）。底边与旧柜台盒完全相同，因此正面停点、按 E 交互与价签 / 对话距离不变；只向上补到棚顶、向两侧补到棚体外沿。

| 章节 | 贴图 | 像素框 `x0..x1 / y0..y1` | 缩放 | 世界盒 宽×高 | 盒顶相对 `spot.y` |
|---|---|---|---|---|---|
| 旧堡 | `fortShop` | 8..56 / 7..51 | 1.6 | 76.8 × 70.4 | −91.2 |
| 沙海 | `desertShop` | 8..56 / 7..51 | 1.3 | 62.4 × 57.2 | −74.1 |
| 竹林 | `bambooShop` | 7..58 / 10..55 | 1.5 | 76.5 × 67.5 | −81.0 |
| 熔岩 | `lavaShop` | 9..55 / 8..51 | 1.3 | 59.8 × 55.9 | −72.8 |
| 沉水 | `sunkenShop` | 8..56 / 7..51 | 1.5 | 72.0 × 66.0 | −85.5 |
| 通用 | `genericShop` | 14..50 / 13..48 | 1.5 | 54.0 × 52.5 | −76.5 |

- 底边相对 `spot.y` 的抬升：旧堡 / 沙海 / 熔岩 / 沉水 13px × 缩放（20.8 / 16.9 / 16.9 / 19.5），竹林 9 × 1.5 = 13.5，通用 16 × 1.5 = 24——与 BATCH110 实测旧柜台底边一致。
- `shopBlock` 仍是 `{ x, y, w, h }`，由商店生成时同一段代码从 `SHOP_STALL[vSpr.texture.key]` 计算；`hitsShopBlock(px, py, r)` 逻辑不变（AABB × 玩家半径方框）。
- 吊牌 / 店名 / 绳索仍是纯装饰容器，不进碰撞；`shopFoot`（176×64）与 G5-71 的 L 形顾客路线不变。

### 2.2 顾客身体碰撞 `hitsCustomer`

- 常量 `CUSTOMER_BOX = { w: 24, h: 26, cy: -13 }`：世界像素盒，中心在顾客脚底上方 13px，覆盖 `villager` 16×16 帧 × 2.0–2.05 缩放立绘的躯干与腿。
- `hitsCustomer(px, py, r)` 只匹配 `kind==='npc' && type==='shopCustomer' && !gone && entryLeg==='done' && spr` 的 prop，按 `p.x, p.y`（落位终点）做 AABB 重叠判定。
- 入场两段 tween（`entryLeg = 'side' → 'front' → 'done'`）途中不启用；`customerLeave` 一进来就置 `gone = true`，离场途中不挡，走完从 `props` 移除。
- 实测停点：横撞时玩家中心距顾客中心 22.2–24.0px（盒半宽 12 + 玩家半径 10 = 22px 理论值，步进粒度造成 0–2px 提前）；停住后继续向顾客方向按仍被 `hitsCustomer` 挡住。

### 2.3 `moveActor` 与 `canPlayerStep`

```js
canPlayerStep(spr, x, y, r) {
  if (spr !== this.player) return true;
  if (!this.hitsShopBlock(spr.x, spr.y, r) && this.hitsShopBlock(x, y, r)) return false;
  if (!this.hitsCustomer(spr.x, spr.y, r) && this.hitsCustomer(x, y, r)) return false;
  return true;
}
```

- `moveActor` 仍按 x / y 分轴：`!isWall(...) && canPlayerStep(...)` 才移动。每个障碍独立「已重叠则放行」：玩家若因换房 / 顾客刚落位而与某一障碍重叠，可以走出，不会被卡死，也不会因此获得穿过另一障碍的权限。
- 非玩家（敌人等）直接返回 `true`，行为与改动前完全相同；商店房无敌人，`walls` / 寻路 / 弹道均未改。

### 2.4 探针更新 `tools/probe_shop_block.mjs`

保留真实键盘驱动与 6 套摊位（fort / desert / bamboo / lava / sunken / generic），把旧「绕到柜台后方」断言改为 G5-74 语义，共 10 项检查 × 6 套：

| 检查 | 内容 |
|---|---|
| `geoOk` | 盒宽高 = 贴图外接框 × 摊主缩放；中心与摊主 x 偏差 ≤1px；底边 = 旧柜台底边；盒顶盖过 `shopFoot` 上沿；10×10 采样 `isWall` 盒内无墙；顾客站位在两盒外 |
| `frontOk` | 从正下方按住 上 900ms，停在盒底外 10–13.6px，不是墙挡，继续上按被挡 |
| `interactOk` | 原地按 E 仍触发摊主对话（旧堡 / 竹林 / 沉水）或价目面板（沙海 / 熔岩 / 通用） |
| `sideOk` | 从摊位右侧、与摊主同高按住 左 900ms，停在盒右缘外（G5-72 时可从这里穿进摊主背后） |
| `topOk` | 从摊位正上方（摊主背后）按住 下 900ms，停在盒顶外 |
| `custOk` | 等 `entryLeg='done'` 后，从无墙方向横 / 纵撞向顾客 900ms，停在身体盒外，继续按被 `hitsCustomer` 挡住 |
| `orbitOk` / `neverInside` / `slid` | 从下方按住 上+右 2.6s：沿柜台底边滑开后从棚体外侧绕行；52 个采样全程不进入棚体 / 顾客盒，结束点在外侧且不卡墙 |
| `noErrs` | 无 pageerror |

- 顾客接近方向自动在「摊外侧横向 → 下方 → 上方」候选里选起点与 18px 路径都不撞墙 / 棚体的一组，避免房间靠墙时误判为顾客挡住。
- 截图 4 张 / 套：`-front` / `-side` / `-behind` / `-customer`。

## 3. 构建与体积

- 无新素材、无新图集切片、未改引擎 / 字体 / 数据文件。
- `dist/game.604d0751.js` 428,244 B → `dist/game.db77e8a5.js` **428,594 B**（+350 B）；`index.html` 引用新逻辑包。
- `web/game.html` 1,985,509 → **1,985,859 B**（+350 B）。
- 首屏 1570 KB（gzip 673 KB；此前 1569 KB 因 +350 B 进位），余量约 479 KB。
- SW 缓存版本 `na-b18-1e387a5f` → **`na-b18-ae8667a2`**；引擎 742,494 B / sha1 `fbbac38289`、字体 134,020 B、素材 `assets.2973b62c.js` 137,219 B 不变。

## 4. 验收

### 4.1 本地 960 / 640 / 单文件

| 探针 | 960 | 640 | 单文件（`web/game.html`） |
|---|---|---|---|
| `probe_shop_block.mjs`（6 套 × 10 检查） | 6/6 PASS | 6/6 PASS | 6/6 PASS |
| `probe_main_shop.mjs`（五章商店回归） | 5/5 PASS | 5/5 PASS | 5/5 PASS |
| `probe_shop_sold.mjs`（五章售罄 / 离场） | 5/5 PASS | 5/5 PASS | 5/5 PASS |
| `probe_generic_shop.mjs`（通用小摊） | 1/1 PASS | 1/1 PASS | 1/1 PASS |

- 960 实测停点（玩家中心距盒边；步进粒度约 3.5–4px，理论 10px）：

| 章节 | 盒 宽×高 | 正面停点 | 右侧停点 | 背后停点 | 顾客停点（理论 22） |
|---|---|---|---|---|---|
| 旧堡 | 76.8 × 70.4 | 11.6 | 10.5 | 10.8 | 23.7 |
| 沙海 | 62.4 × 57.2 | 10.0 | 12.1 | 10.5 | 24.0 |
| 竹林 | 76.5 × 67.5 | 10.0 | 12.2 | 11.4 | 23.7 |
| 熔岩 | 59.8 × 55.9 | 10.0 | 10.0 | 10.6 | 23.5 |
| 沉水 | 72.0 × 66.0 | 10.0 | 10.6 | 12.7 | 22.2 |
| 通用 | 54.0 × 52.5 | 11.6 | 10.0 | 13.4 | 23.8 |

- 12 份 JSON：`docs/audit/G574-{SHOP-BLOCK,MAIN-SHOP,SOLD,GENERIC-SHOP}-{960,640,SINGLE}.json`；截图 84 张 / 视口：`docs/revamp/playtest/g574-*`（960）、`640/g574-*`、`single/g574*`。
- 对照条带：`docs/revamp/g5-3d/g574-stall-solid-strip.png`（竹林正面 / 右侧 / 背后 / 顾客，中文标注）。

### 4.2 冒烟与全量审计

- `node tools/smoke.mjs` → 9/9，`SMOKE OK`。
- `npm run audit` → 49/49 关、108/108 屏、6/6 Boss、35/35 过渡，`AUDIT OK`（`docs/audit/FULL-AUDIT.json`）。

### 4.3 真实键盘整关机器人回归（bamboo:1）

- `node tools/playtest_ch1.mjs --stages=1` 一次通关：`passed=true`、`ended=win`、耗时 **71,835 ms**；经过 `battle → treasure → shrine → shop → rest → boss` 6 间房（第 4 间为 shop，进入时间戳差 8,113 ms），`minHp=17`、`endHp=20`、`hitsApprox=1`、`kills=6`、`coins=1`、`gems=4`、天赋 `heavy` / `steady`、Boss `frog`。
- 机器人 BFS 仍只读 `s.walls`，不读取 `shopBlock` / 顾客；本关路上未被新碰撞卡住。
- 本次运行原本会覆写 `docs/audit/PLAYTEST-CH1.json` 与 `ch1-1-a1-win.png`；结果另存为 `docs/audit/PLAYTEST-G574-BAMBOO-S1.json` 与 `docs/revamp/playtest/g574-bamboo-s1-bot-win.png`，历史文件已 `git checkout` 还原。
- 仅重跑竹林第 1 关；其余章节 / 关卡的机器人未在本批重跑。

### 4.4 Pages 线上复核

- 线上版本：`sw.js` = `na-b18-ae8667a2`；`index.html` 引用 `assets.2973b62c.js` + `game.db77e8a5.js`；直接拉取字节：`game.db77e8a5.js` 428,594 B、`phaser.min.js` 742,494 B（sha1 `fbbac38289…`，与本地一致）、`web/game.html` 1,985,859 B（sha1 `2aa0bb7ca5…`，与本地一致）。
- 本批 GitHub Pages CDN 对单 IP 间歇 503（`server: envoy`，`upstream connect error or disconnect/reset before headers. reset reason: connection timeout`，约 25–40% 请求）；浏览器直连多次在资源加载阶段超时。探针改经本地只读重试代理（`127.0.0.1:8124`，不修改内容，对每个文件用 `curl -4` 重试直到 200 并校验关键文件 sha1 与本地一致）取线上字节后运行，因此 Pages 8 份 JSON 的 `base` 字段记录为 `http://127.0.0.1:8124/game-dev`。`tools/audit_pages.mjs` 用同一代理运行（仅临时替换 `SITE` 常量，临时文件已删除、未提交）；直接核验用 `curl -4` 重试取到上面 5 个关键文件。
- Pages 960（标准入口）与 Pages 单文件（`/web/game.html`）各四套：

| 探针 | Pages 960 | Pages 单文件 960 |
|---|---|---|
| `probe_shop_block.mjs` | 6/6 PASS | 6/6 PASS |
| `probe_main_shop.mjs` | 5/5 PASS | 5/5 PASS |
| `probe_shop_sold.mjs` | 5/5 PASS | 5/5 PASS |
| `probe_generic_shop.mjs` | 1/1 PASS | 1/1 PASS |

- 8 份 JSON：`docs/audit/PLAYTEST-G574-{SHOP-BLOCK,MAIN-SHOP,SOLD,GENERIC-SHOP}-{PAGES,SINGLE-PAGES}.json`；截图 84 张 / 组：`docs/revamp/playtest/pages/g574p-*`、`g574sp-*`。
- `docs/audit/PAGES-AUDIT.json`：`passed=true`、`errors=[]`；入口 6 章 36 关 / 支线 6 / 隐藏 3 / 条件 4 / 36 屏 / 6 Boss；`scripts=[phaser.min.js, assets.2973b62c.js, game.db77e8a5.js]`、`sw=true`；代表关 `lava:9` 10 房 `save.star=3`；第 36 屏 `mire-6` 加载 `mireLampHerb`、`missing=[]`、`visible=1312`。

## 5. 已知限制与未确认

- 吊牌 / 店名 / 绳索仍是纯装饰，无碰撞；玩家在棚体上方边缘会被棚顶盒挡住，但立绘仍可能遮住吊牌（与改动前一致）。
- 只作用于玩家：敌人、弹道、其它 NPC 不读取 `shopBlock` / `hitsCustomer`；商店房本身无敌人。摊主在棚体盒内，无法从背后接触。
- 顾客实体只在 `entryLeg='done'` 后启用；入场 / 离场途中不挡；玩家若在顾客落位瞬间与其重叠，按「已重叠则放行」可走出（也可短暂穿过顾客）。
- 顾客碰撞盒固定 24×26 世界像素（六章顾客缩放 2.0–2.05，未逐章微调）；停步位置受移动步进影响，理论间隙 0–3.8px。
- 棚顶是悬挑视觉，但碰撞按整张不透明外接框实体化，摊后上方空间不可站；`findRoomPropSpot` 的 `isWallArea` 半径未随盒顶扩大，本轮六套实测 `wallHits=0`，后续若调大摊体缩放需复查靠墙站位。
- 机器人 BFS 仍不读取棚体 / 顾客；本批只重跑 `bamboo:1`（通过），其余 48 关真实键盘机器人未重跑，不能据此宣称全 49 关机器人回归通过。
- Pages 本轮受 CDN 间歇 503 影响，浏览器探针经只读重试代理完成（线上字节已校验）；未在直连 Pages 上一次跑完全部 8 套。`probe_shop_block.mjs` 的 `base` 记录为代理 URL，属环境限制，不影响被测代码字节。

## 6. 提交、发布与飞书归档

- 实现提交：`241d114` `feat(g5-74): 商店棚体全高碰撞与顾客实体`，已 push 到 `origin/main`。
- Pages 证据与报告回填：`6f7b5b8` `docs(g5-74): Pages 复核与报告回填`，已 push 到 `origin/main`。
- Pages：推送后约 65s 切换完成，`na-b18-ae8667a2` / `game.db77e8a5.js` 已上线。
- 飞书归档（Drive 根目录）：
  - 报告：https://my.feishu.cn/file/YekSbFeIAoamMkxg0C4cKU7D6Kb
  - 四格对照条带：https://my.feishu.cn/file/KRNjbrvCWoSnT3x3vmocxZ4J68g

## 7. 建议下一步

- B25 余下的小项是「吊牌 / 店名 / 绳索碰撞」与「棚体碰撞扩大到 `isWallArea` 防靠墙」；优先级低，可并入后续美术收口批。
- 主线可回到 B5 余量（约 479 KB，下一档可拆 base64 音效约 74 KB）或继续 G5 美术 + 可玩性条目；若继续改走位相关，建议顺带让机器人 BFS 读取 `shopBlock` / `hitsCustomer` 并重跑全 49 关真实键盘回归。