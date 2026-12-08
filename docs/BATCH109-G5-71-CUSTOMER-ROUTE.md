# BATCH109 · G5-71 商店顾客绕摊路线与摊位边界

> 2026-12-08 · 《归途：星火之章》G5「美术 + 可玩性」第 71 步
> 收口 B20「顾客只横滑」与 B22「顾客不绕摊」两条遗留。

## 1. 本轮目标

BATCH107 的顾客入场是「40px 横滑 + 680ms」，离场是「侧 20px + 直行 86px」。虽然换了四帧行走，路线仍是一条直线，看起来像在摊前平移，而不是从摊侧绕出来。BATCH108 报告把这一点记在 B22 遗留里。

BATCH109 只做路线与边界，不动摊位美术、货架、面板、售罄压暗：

1. 入场改成固定 L 形：先在摊侧向下走，再横一步进摊前。
2. 离场改成固定 L 形：先绕到摊侧，再斜向下离开。
3. 把摊位底部 176×64 记为 `shopFoot`，顾客起点与两段路线都在边界外侧。
4. 探针补 `routeX / routeY / shopFoot / entryLeg / leaveLeg` 断言，并修掉售罄探针的两处时序脆弱点。

## 2. 实现

### 2.1 入场两段

| 段 | 起点 | 终点 | 时长 / 缓动 | 动画 |
|---|---|---|---|---|
| ① 摊侧下走 | `routeX = customerX + dir*36`，`routeY = customerY - 68` | `routeX, customerY` | 300ms / `Sine.easeOut` | `villager-walk-down` |
| ② 横步进摊 | `routeX, customerY` | `customerX, customerY` | 380ms / `Sine.easeInOut` | `villager-walk-left/right` |

- 起点 alpha 0.55，第一段抬到 0.78，第二段落到 1。
- 合计 680ms 不变；`prop` 坐标仍先落在终点，交互判定不等动画。
- `entryLeg` 记录 `side → front → done`，探针在 180ms 抓到的必须是 `side` + `villager-walk-down`，且 `x` 还在 `routeX`。
- 天赋 / 面板排队逻辑沿用 BATCH107：`talentPending || panelOpen || talentOpen` 时每 60ms 轮询，面板关掉才起步。
- 保留 `prop.spr.scene` 与 `this.scene.isActive()` 守卫，避免审计逐关 `stop('play')` 后旧 tween 回调访问已销毁 Sprite。

### 2.2 离场两段

| 段 | 起点 | 终点 | 时长 / 缓动 | 动画 |
|---|---|---|---|---|
| ① 绕到摊侧 | `customerX, customerY` | `routeX, customerY` | 220ms / `Sine.easeOut` | `walkKey` |
| ② 斜向离开 | `routeX, customerY` | `routeX + dir*38, customerY + 54`，alpha 0 | 460ms / `Sine.easeIn` | `walkKey` |

- 合计 680ms；`leaveLeg` 记录 `side → away`。
- 先侧移 36px 再斜向下，路线从柜台下缘绕开，不直穿摊位中心。
- 保留销毁守卫；走完才 `destroy` 并从 `props / room.customerProp` 移除。

### 2.3 摊位边界

```js
customer.shopFoot = { x: spot.x, y: spot.y - 32, w: 176, h: 64 };
```

- 176×64 是摊位底部柜台区，不包含吊牌和棚顶。
- `routeX` 距摊位中心 `120px`，大于半宽 88px + 12px 余量；`customerY` 在边界下缘再往下 46px。
- 边界只约束顾客路线，**不参与玩家碰撞**；玩家仍可照旧穿过摊位，避免 49 关机器人路径被新碰撞改变。

### 2.4 探针

- `probe_main_shop.mjs` / `probe_generic_shop.mjs`：
  - 180ms 抓拍断言 `entryLeg === 'side'`、`anim === 'villager-walk-down'`、`x ≈ routeX`、`y` 在 `routeY` 与 `targetY` 之间；
  - 落位断言 `shopFoot` 与 `routeX` 的边界距离；
  - 不再把「入场动画 = 左右 walkKey」当作正确。
- `probe_shop_sold.mjs`：
  - 等天赋面板真正挂上再选，修掉沙漠关卡天赋 1s 后才出现、顾客还停在入场起点的问题；
  - 等打字机把整句打完再截图，避免沙漠长句被截断；
  - 250ms 抓第一段、再 300ms 抓第二段斜向离场，断言 `leaveLeg === 'away'` 且 `y` 已下沉 ≥12px。
- `probe_customer_walk_strip.mjs`：证据脚本用 `tweens.timeScale = 0.25` 慢放，抓 4 帧入场 + 3 帧离场。

## 3. 构建

| 项 | BATCH108 | BATCH109 | 变化 |
|---|---:|---:|---:|
| 首屏 | 1997 KB | **1998 KB** | +1 KB |
| 首屏 gzip | 778 KB | **778 KB** | 0 |
| 图集 | 249 切片 / 159 KB | **249 切片 / 159 KB** | 0 |
| 逻辑 | 417 KB / 427,110 B | **417 KB / 427,493 B** | +383 B |
| assets | 134 KB / 137,219 B | **134 KB / 137,219 B** | 0 |
| 单文件 | 2,423,582 B | **2,423,945 B** | +363 B |
| 字体 | 133,832 B | **133,852 B** | +20 B（新文案子集） |
| 首屏图集 | 162,956 B | **162,956 B** | 0 |
| SW | `na-b18-fe62cd8b` | **`na-b18-aafd4278`** | 构建重算 |

- 逻辑包：`dist/game.54748653.js`（427,493 B）
- 素材包：`dist/assets.2973b62c.js`（137,219 B）
- 单文件：`web/game.html`（2,423,945 B / 2367 KB）

## 4. 验收

### 4.1 本地 9 套

| 套件 | 960 | 640 | 单文件 | 结果 |
|---|---:|---:|---:|---|
| 五章商店 | 5/5 | 5/5 | 5/5 | 15/15 |
| 五章售罄离场 | 5/5 | 5/5 | 5/5 | 15/15 |
| 通用小摊 | 1/1 | 1/1 | 1/1 | 3/3 |

- 主摊 960 / 640 / 单文件：`docs/audit/G571-MAIN-SHOP-{960,640,SINGLE}.json`
- 售罄 960 / 640 / 单文件：`docs/audit/G571-SOLD-{960,640,SINGLE}.json`
- 通用 960 / 640 / 单文件：`docs/audit/G571-GENERIC-SHOP-{960,640,SINGLE}.json`

### 4.2 全量审计

`node tools/audit_full.mjs`：

- 49/49 关
- 108/108 屏
- 6/6 Boss
- 35/35 过渡
- **AUDIT OK**

### 4.3 Pages 线上复核

`main` 推送后 Pages 约 70s 从旧版 `game.ceea8b41.js / na-b18-fe62cd8b` 切到 `game.54748653.js / na-b18-aafd4278`。

| 套件 | 结果 | JSON |
|---|---|---|
| 五章商店 960 | **5/5** | `docs/audit/PLAYTEST-G571-MAIN-SHOP-PAGES.json` |
| 五章售罄 960 | **5/5** | `docs/audit/PLAYTEST-G571-SOLD-PAGES.json` |
| 通用小摊 960 | **1/1** | `docs/audit/PLAYTEST-G571-GENERIC-PAGES.json` |
| 单文件通用摊 960 | **1/1** | `docs/audit/PLAYTEST-G571-GENERIC-SINGLE-PAGES.json` |

- `index.html`、`dist/game.54748653.js`、`dist/assets.2973b62c.js`、`web/game.html`、`web/atlas/core.png`、`web/fonts/game.woff2`、`sw.js` 均返回 200。
- 线上截图：`docs/revamp/playtest/pages/g571p-*`。

### 4.4 证据

- 绕摊 7 帧条带：`docs/revamp/g5-3d/g571-route-strip.png`
- 分帧原图：`docs/revamp/g5-3d/g571-strip/entry-00..03.png`、`leave-00..02.png`
- 960 入场 / 落位：`docs/revamp/playtest/g571-bamboo-customer-enter-960.png`、`g571-bamboo-shop-customer-960.png`
- 960 售罄 / 离场：`docs/revamp/playtest/g571-bamboo-sold-customer-960.png`、`g571-bamboo-leave-away-960.png`
- 640 / 单文件对应 `docs/revamp/playtest/640/g571-*`、`docs/revamp/playtest/single/g571s-*`
- Pages 对应 `docs/revamp/playtest/pages/g571p-*`

## 5. 已知限制

1. 路线是固定 L 形，不读取房间墙体 / 摆件做寻路；只保证不穿过摊位底部边界，其他摆件仍可能被压到。
2. `shopFoot` 只约束顾客路线，玩家仍可穿摊位，顾客也没有实体碰撞。
3. 顾客走路覆盖左右 + 下，没有用上；入场不是从街外进来，仍是「摊侧两步」。
4. 960 是 640×360 画布 1.5× 非整数放大，脚缘与转角仍有半像素偏粗。
5. 自动验收是 Playwright 指针，不是真机触屏；触屏站位与走位手感未人工抽样。
6. 本轮只收路线，不改摊位美术、货架、面板与售罄压暗。

## 6. 提交与发布

- 功能 + 验收 + 报告：`fc7f2b7`（`feat(g5-71): 顾客绕摊路线与摊位边界`），已 push `main`。
- 线上：`https://elijah-lin-dancer.github.io/game-dev/`，当前 `game.54748653.js` / SW `na-b18-aafd4278`。
- 飞书报告：`https://my.feishu.cn/file/MJHQbauaYoJTXnxfON0cKtuUndY`
- 飞书图：绕摊条带 `UVuubiairoLfidxAIPscBIU2nCb`、入场 `Kl4obWKFaoJAJexet8lcQTWOnIe`、离场 `I86zbgS7LohbLcxuQSfcua2VnSh`、落位 `YWWLblydEorXjqxpUtDc8dmnnSd`、通用摊 `L3EcbGGWuowRHrxMf95ct32xnEf`

## 7. 建议下一步

**B24 · 摊位边界实体化（玩家绕柜台）**：把 `shopFoot` 变成只挡柜台正面的小碰撞盒，让玩家也必须从摊侧绕过去，而不是从摊主身上穿过去。需要同时回归 49 关机器人路径与商店 `needReach` 判定，风险高于本轮。

如果先保预算，则启动 **B5 引擎分包**：首屏 1998 / 2048 KB，只剩约 50 KB，下一张章节大图就会顶线。
