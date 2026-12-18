# BATCH110 · G5-72 摊位边界实体化（玩家绕柜台）

> 2026-12-18 · 《归途：星火之章》G5「美术 + 可玩性」第 72 步
> 收口 B23 遗留「玩家与顾客都没有实体碰撞，摊位边界只约束顾客路线」。

## 1. 本轮目标

BATCH109 把顾客路线改成绕摊 L 形，但 `shopFoot` 只在顾客 tween 里当边界用，玩家仍能从摊主 / 柜台正中间直接穿过去——摊位看起来像一块贴图，而不是一个摆在地面上的柜台。BATCH110 只做「玩家撞柜台」这一件事，不动摊位美术、货架、面板、售罄压暗，也不改顾客路线：

1. 六套摊位（五章 + 通用）各按 64×64 贴图里的**柜台正面像素框 × 摊主缩放**建一个 `shopBlock` 小碰撞盒。
2. `moveActor` 只在 `spr === this.player` 时检查这个盒：x / y 分轴阻挡，顶着柜台斜走会沿柜台正面滑开；已和柜台重叠时放行，避免传送 / 换房后卡死。
3. 不写入 `walls`，不改 `reachableTiles()` / 刷怪 / 门位 / `isWall()`；顾客的 `shopFoot` 与 L 形路线保持原样。
4. 新增 `tools/probe_shop_block.mjs`：真实键盘正面顶停、停下按 E 交互、斜走绕到柜台后方，六套摊位全断言。

## 2. 实现

### 2.1 碰撞盒：贴图柜台框 × 摊主缩放

```js
const SHOP_COUNTER = {
  fortShop:    { x0: 10, x1: 54, y0: 38, y1: 51 },
  desertShop:  { x0: 10, x1: 54, y0: 38, y1: 51 },
  bambooShop:  { x0: 9,  x1: 55, y0: 40, y1: 55 },
  lavaShop:    { x0: 11, x1: 53, y0: 38, y1: 51 },
  sunkenShop:  { x0: 10, x1: 54, y0: 38, y1: 51 },
  genericShop: { x0: 15, x1: 49, y0: 33, y1: 48 },
};
```

- 坐标是贴图内的像素框（贴图 64×64，摊主 `origin(0.5, 1)` 底边对齐 `spot.y`），运行时乘摊主缩放落到世界坐标：`left = spot.x - (32 - x0) * sc`、`top = spot.y - (64 - y0) * sc`，存为 `this.shopBlock = { x, y, w, h }`（中心 + 宽高，与 `shopFoot` 同口径）。
- 只取柜台下半部（柜台正面 + 底座），不挡遮阳棚上方；高度 16.9–22.5px，宽度 51–70.4px。

| 摊位 | 贴图 | 缩放 | 贴图框 x0..x1 / y0..y1 | 世界尺寸 w × h | 盒下缘 |
|---|---|---:|---|---:|---:|
| 旧堡拾荒摊 | `fortShop` | 1.6 | 10..54 / 38..51 | 70.4 × 20.8 | `spot.y - 20.8` |
| 沙海行商 | `desertShop` | 1.3 | 10..54 / 38..51 | 57.2 × 16.9 | `spot.y - 16.9` |
| 竹棚茶摊 | `bambooShop` | 1.5 | 9..55 / 40..55 | 69 × 22.5 | `spot.y - 13.5` |
| 熔渣铺 | `lavaShop` | 1.3 | 11..53 / 38..51 | 54.6 × 16.9 | `spot.y - 16.9` |
| 沉水货摊 | `sunkenShop` | 1.5 | 10..54 / 38..51 | 66 × 19.5 | `spot.y - 19.5` |
| 通用杂货摊 | `genericShop` | 1.5 | 15..49 / 33..48 | 51 × 22.5 | `spot.y - 24` |

- 六个盒都落在顾客 `shopFoot`（176×64，中心 `spot.x, spot.y - 32`）内，也都在 `findRoomPropSpot` 已保证的 ±56px 无墙区内（探针 `wallInBlock === false`）。
- `this.shopBlock = null` 在 `create()`、`enterRoom()`、`__dbg.forceEvent` 三处清空，离开商店房不会残留。

### 2.2 碰撞规则

```js
hitsShopBlock(px, py, r) {
  const b = this.shopBlock;
  if (!b) return false;
  return px + r > b.x - b.w / 2 && px - r < b.x + b.w / 2
    && py + r > b.y - b.h / 2 && py - r < b.y + b.h / 2;
}

moveActor(spr, dx, dy, r) {
  const inShop = spr === this.player && this.hitsShopBlock(spr.x, spr.y, r);
  if (dx && !this.isWall(spr.x + dx, spr.y, r)
    && (inShop || !this.hitsShopBlock(spr.x + dx, spr.y, r))) spr.x += dx;
  if (dy && !this.isWall(spr.x, spr.y + dy, r)
    && (inShop || !this.hitsShopBlock(spr.x, spr.y + dy, r))) spr.y += dy;
  ...
}
```

- 只对玩家生效（`spr === this.player`）；玩家半径 10，与 `isWall` 同口径。敌人、顾客、掉落、飞行物都不受影响；商店房本身就是 `cleared` 房，没有敌人。
- x / y 分轴移动：正面顶住柜台时 y 停住、x 仍能走 → 按住 上+右 会沿柜台下缘滑到摊侧，再从摊侧绕到柜台后方。
- 已重叠放行：若玩家被传送到柜台内部，允许先走出来，不会卡死。
- 撞停时不是被墙挡的：探针断言停点处 `wall === false`、`stepUpBlocked === true`。

### 2.3 交互与顾客

- 停下后仍够得着摊主 / 货架：`nearestProp(56)`、触屏 `tapPropAt` 的 96px 判定都没改。停在柜台正前方按 E：
  - 旧堡 / 竹林：摊主离得更近 → 先弹「行脚商」对话（对话结束接价目面板）。
  - 沙海 / 熔岩 / 沉水 / 通用：玩家停在中货架正前方（`shelfY = spot.y - 6`），中间那件货更近 → 直接开价目面板，提示语是「E 看货」（与站在货架旁按 E 一致）。
  - 两种都算交互成功，探针记录 `mode: dialog | panel` 与面板标题。
- 顾客的 `shopFoot`、`routeX / routeY`、两段入场 / 离场全部未动；探针新增 `customerOut` 断言顾客落点不在碰撞盒内。

### 2.4 探针

- 新增 `tools/probe_shop_block.mjs`（960 / 640 / 单文件 / Pages 通用）：
  - `geoOk`：`shopBlock` 存在、贴图 / 世界尺寸与 `SHOP_COUNTER × 缩放` 一致、居中于 `vendor.x`、下缘 `<= vendor.y - 10`、落在 `shopFoot` 内、盒内无墙、顾客落点在盒外。
  - `frontOk`：把玩家放到柜台正下方 34px，真实按住 `ArrowUp` 900ms，停在柜台下缘外 `[+9.6, +13.6]px` 内，`x` 不变，停点 `wall === false` 且再往上 2px 即被盒挡。
  - `interactOk`：停住后真实按 `KeyE`，必须弹出「行脚商 / 杂货摊主」对话或对应店名的价目面板。
  - `aroundOk` / `neverInside` / `slid`：把玩家放回柜台正下方，按住 `ArrowUp + ArrowRight`，全程不进入碰撞盒；先在柜台下缘高度沿边滑行（`slid`），最后 `x >= right + 10` 且 `y <= top - 10`（整只脚离到柜台后方）。
  - 证据截图：每套摊位 `-shop-block-front`（顶住柜台）与 `-shop-block-around`（绕到后方）各一张。
- 既有 `probe_main_shop.mjs` / `probe_shop_sold.mjs` / `probe_generic_shop.mjs` 未改一行，作回归。

## 3. 构建

| 项 | BATCH109 | BATCH110 | 变化 |
|---|---:|---:|---:|
| 首屏 | 1998 KB | **1998 KB** | 0 |
| 首屏 gzip | 778 KB | **778 KB** | 0 |
| 图集 | 249 切片 / 159 KB | **249 切片 / 159 KB** | 0 |
| 逻辑 | 417 KB / 427,493 B | **418 KB / 428,244 B** | +751 B |
| assets | 134 KB / 137,219 B | **134 KB / 137,219 B** | 0 |
| 单文件 | 2,423,945 B | **2,424,712 B** | +767 B |
| 字体 | 133,852 B | **133,884 B** | +32 B（子集扫描源码注释，新增 4 个字） |
| 首屏图集 | 162,956 B | **162,956 B** | 0 |
| SW | `na-b18-aafd4278` | **`na-b18-51119a07`** | 构建重算 |

- 逻辑包：`dist/game.604d0751.js`（428,244 B）
- 素材包：`dist/assets.2973b62c.js`（137,219 B）
- 单文件：`web/game.html`（2,424,712 B / 2368 KB）
- 首屏预算 1998 / 2048 KB，余约 50 KB；本轮无新素材、无新图集切片。

## 4. 验收

### 4.1 本地 12 套

| 套件 | 960 | 640 | 单文件 | 结果 |
|---|---:|---:|---:|---|
| 五章商店（回归） | 5/5 | 5/5 | 5/5 | 15/15 |
| 五章售罄离场（回归） | 5/5 | 5/5 | 5/5 | 15/15 |
| 通用小摊（回归） | 1/1 | 1/1 | 1/1 | 3/3 |
| 摊位边界（新增） | 6/6 | 6/6 | 6/6 | 18/18 |

- 摊位边界 960 / 640 / 单文件：`docs/audit/G572-SHOP-BLOCK-{960,640,SINGLE}.json`
- 五章商店 960 / 640 / 单文件：`docs/audit/G572-MAIN-SHOP-{960,640,SINGLE}.json`
- 五章售罄 960 / 640 / 单文件：`docs/audit/G572-SOLD-{960,640,SINGLE}.json`
- 通用小摊 960 / 640 / 单文件：`docs/audit/G572-GENERIC-SHOP-{960,640,SINGLE}.json`

摊位边界 6 套明细（960）：六套 `geoOk / frontOk / interactOk / aroundOk / neverInside / slid` 全 true，页面错误 0；停点距柜台下缘 10.0–10.2px；绕摊采样 17–23 帧，全程 `inside === false`。

### 4.2 全量审计

`node tools/audit_full.mjs`：

- 49/49 关
- 108/108 屏
- 6/6 Boss
- 35/35 过渡
- **AUDIT OK**

### 4.3 证据

- 对照条带：`docs/revamp/g5-3d/g572-shop-block-strip.png`（竹林：正面顶住柜台 / 从摊侧绕到柜台后）
- 960：`docs/revamp/playtest/g572-{fort,desert,bamboo,lava,sunken,generic}-shop-block-{front,around}-960.png`
- 640：`docs/revamp/playtest/640/g572-*-shop-block-{front,around}-640.png`
- 单文件：`docs/revamp/playtest/single/g572s-*-shop-block-{front,around}-960.png`

### 4.4 Pages 线上复核

`main` 推送后 Pages 约 70s 从旧版 `game.54748653.js / na-b18-aafd4278` 切到 `game.604d0751.js / na-b18-51119a07`。

| 套件 | 960 线上 | 单文件线上 | 证据 |
|---|---:|---:|---|
| 五章商店（回归） | **5/5** | **5/5** | `docs/audit/PLAYTEST-G572-MAIN-SHOP-PAGES.json` / `PLAYTEST-G572-MAIN-SHOP-SINGLE-PAGES.json` |
| 五章售罄离场（回归） | **5/5** | **5/5** | `docs/audit/PLAYTEST-G572-SOLD-PAGES.json` / `PLAYTEST-G572-SOLD-SINGLE-PAGES.json` |
| 通用小摊（回归） | **1/1** | **1/1** | `docs/audit/PLAYTEST-G572-GENERIC-SHOP-PAGES.json` / `PLAYTEST-G572-GENERIC-SHOP-SINGLE-PAGES.json` |
| 摊位边界（新增） | **6/6** | **6/6** | `docs/audit/PLAYTEST-G572-SHOP-BLOCK-PAGES.json` / `PLAYTEST-G572-SHOP-BLOCK-SINGLE-PAGES.json` |

- 线上 960 摊位边界：六套 `geoOk / frontOk / interactOk / aroundOk / neverInside / slid / noErrs` 全 true，页面错误 0；停点距柜台下缘 10.0–11.6px；绕摊采样 16–20 帧；旧堡 / 竹林 `dialog`，其余四套 `panel`（与本地一致）；`wallInBlock` 全 false。
- 线上单文件：同样 6/6；停点 10.0–11.6px；采样 17–20 帧；`wallInBlock` 全 false。
- 截图：960 `docs/revamp/playtest/pages/g572p-*`（36 张），单文件 `docs/revamp/playtest/pages/g572sp-*`（36 张）。

## 5. 已知限制

1. 只挡柜台正面那一块（宽 51–70px / 高 16.9–22.5px），不是整座摊：棚体上半部与吊牌都没有碰撞，玩家可以从左右绕到摊主背后。
2. 只作用于玩家；顾客、敌人、弹道不参与，也不写入 `walls`，机器人 BFS / 刷怪 / 门位仍不看柜台。真实键盘整关脚本 `tools/playtest_ch1.mjs` 本轮未重跑（上次记录为 2026-11-26）。
3. 停在柜台正前方按 E 时，多数章节先命中中间货架（直接开价目面板），只有旧堡 / 竹林够到摊主先弹对话；由现有 `nearestProp` 距离规则决定，本轮未改交互规则。
4. 玩家已和柜台重叠时（传送 / 换房）放行，避免卡死；此时可短暂穿过块内。
5. 停在柜台正前方时玩家立绘会压住中间那件货与价签一部分（玩家 depth 500 在货架 / 价签之上）；从摊侧半步即可看全。
6. 触屏摇杆走位仍是 Playwright 指针自动验收，未做真机人工抽样；960 的 1.5× 非整数放大仍让脚缘半像素偏粗。
7. 首屏仍 1998 / 2048 KB，余约 50 KB；下一张章节大图会顶线，仍未启动 B5 引擎分包。

## 6. 提交与发布

- 功能 + 探针 + 验收 JSON + 报告 + BACKLOG：`ef9f72e`（`feat(g5-72): 摊位边界实体化（玩家绕柜台）`）。
- Pages：`https://elijah-lin-dancer.github.io/game-dev/` → `game.604d0751.js` / SW `na-b18-51119a07`。
- 本批 Pages 复核 JSON、线上截图与报告回填随后续文档提交推送（`4bec55c`，`docs(g5-72): Pages 复核与报告回填`）。
- 飞书归档：报告 `https://my.feishu.cn/file/AggxbZynoobodpxAVe5crx106Je`；对照条带 `https://my.feishu.cn/file/XXVfbCCGrohj5vxkS2yc2YGf6ug`。

## 7. 建议下一步

- **B5 · 首屏预算（引擎分包）**：首屏 1998 / 2048 KB 只剩约 50 KB，逻辑已到 418 KB；再往商店线加内容前，先把 Phaser 引擎从首屏拆出去。
- 或 **B25 · 商店棚体上半部碰撞 / 顾客实体**：补「棚体不能从左右穿进摊主背后」与「顾客可碰撞」，但会改到摊前站位与 49 关机器人，需单独开批。