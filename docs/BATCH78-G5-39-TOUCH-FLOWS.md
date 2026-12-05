# BATCH 78 · G5-39 触屏点按交互：从「只能按 E」到「点哪件办哪件」

## 1. 结论

G5-39 把触屏从「五个固定按键 + 摇杆」补到**全域点按交互**，并新增三视口全链路审计 `npm run audit:touch-flows`。

本轮实测抓到三类真问题，全部修完并复验：

| # | 问题 | 影响 | 修复 |
| --- | --- | --- | --- |
| 1 | 触屏只能靠固定 `E` 键交互，点 NPC / 宝箱 / 石龛 / 火盆 / 货架都没有反应 | 手机玩家必须先把角色走到按键半径内再点右下角，等于把键盘逻辑硬搬到触屏 | 场景级 `tapPropAt()`：按屏幕命中框 + 玩家距离（≤96px）判定，点本件即等同于按 E |
| 2 | 货架图标的命中框落在摊主立绘内，点货会命中摊主、又重开一遍开场白 | 点货「点了没反应」或「反复听同一段话」 | 命中选择器**货优先**：命中货架且离摊主 ≤96px 就直接看货 |
| 3 | 提示文案在触屏仍写 `E 交谈 / E 开箱 / E 点燃火盆` | 触屏玩家会去找一个不存在的键 | 触屏分支把行首 `E ` 换成 `点按`（键盘文案零改动） |

## 2. 审计设计（`tools/audit_touch_flows.mjs`）

三视口（960×540 / 640×360 / 844×390），每个视口用 CDP 真实触摸事件走完四条链路：

| 链路 | 操作 | 判定 |
| --- | --- | --- |
| ① 摇杆拖动 | `touchStart → 8×touchMove（60px 向右）→ 保持 560ms → touchEnd` | 拖动期位移 ≥24px；松手 260ms 后漂移 ≤4px |
| ② 石龛三选一 | 进第 2 房（竹林 shrine）→ 点第 2 张卡中心 | 面板关闭、`talents` +1 |
| ③ 商店购买 | 站到摊主旁 → 点摊主 →「点按」推进开场白 → 点第一行货 | 面板打开且带价目、购买后金币 100→90 |
| ④ 货架点按 | 站到摊主旁 → 点货架图标 | 直接打开价目面板 |

坐标口径：所有点按都按 `canvasRect → 逻辑画布` 换算；**世界物件要先减相机 `scrollX/scrollY`**——第一次跑就是漏了这一步，把摊主点到屏幕外，误报成「点摊主没反应」。

## 3. 结果

| 视口 | 摇杆位移 | 松手漂移 | 三选一词条 | 购买金币 | 货架点按 |
| --- | --- | --- | --- | --- | --- |
| 960×540 | 51px | 0px | 0 → 1 | 100 → 90 | 打开 |
| 640×360 | 48px | 0px | 0 → 1 | 100 → 90 | 打开 |
| 844×390 | 53px | 0px | 0 → 1 | 100 → 90 | 打开 |

`TOUCH FLOWS PASS 0`（0 失败项），JSON：`docs/audit/PLAYTEST-TOUCH-FLOWS-G5-39.json`。

## 4. 实现要点

`src/scenes/play.js`：

- 新增 `tapPropAt(x, y)`：遍历 `this.props`，用 `spr.getBounds()` 与「点 + 相机滚动」做包含判定（±8px 容差），再按玩家到物件的距离排序；货架单独优先，且量距离对摊主量。
- `interact()` 拆成 `interact()`（键盘：`nearestProp(56)`）+ `interactWith(p)`（共用：门 / 火盆 / NPC / 宝箱 / 休息 / 货架 / 石龛）。
- `pointerdown` 顺序固定为：**触屏按键 → 对话推进 → 面板/暂停吞掉 → 死亡/胜利 → 触屏点道具 → 摇杆起步**。点中道具直接 `return`，不会同时把这一下当成「点击攻击」。
- 提示文案：`this.touchCtl` 存在时 `E ` → `点按`。

**为什么不做成逐精灵 `setInteractive`**：首房道具在 `TouchControls` 构造之前就生成，逐精灵绑要回绑一遍；更关键是世界物件与 HUD 输入层会互相抢事件（G5-39 第一版就是这么失败并留下 `input:false` 证据的）。改为场景级一次性判定后，顺序只有一个入口，行为可预测。

## 5. 回归

| 项 | 结果 |
| --- | --- |
| `npm run audit:touch-flows` | 三视口 12/12 项通过 |
| `npm run audit:touch-hud` | 三视口全绿（按键派发、安全距、对话框、暂停恢复未被影响） |
| `npm run smoke` | SMOKE OK |
| `npm run audit` | 49 关 / 108 屏 / Boss 6 / transitions 35 全通过 |
| `npm run build:single` | 2136 KB 自测通过 |

构建：`dist/game.1663570a.js` 401 KB 级；`sw.js` `na-b18-c30146a6`；单文件 `web/game.html` 2,136 KB。

## 6. 边界与已知限制

- 点按交互要求玩家与物件距离 ≤96px（约 3 格），不做「点远处自动走过去」；隔空点按不生效，避免误触与瞬移。
- 触屏上「点地面」仍是「点击攻击」（G5-37 之前的行为不变）；点在可交互件上时优先交互，不再出刀。
- 货架可重复购买（沿用既有商店逻辑，库存不扣），本轮只修「点不到」，不改价格与库存规则。
- 键盘路径完全未改：`interact()` 仍是 `nearestProp(56)`。

## 7. 证据

| 图 | 内容 |
| --- | --- |
| `docs/revamp/playtest/g539-talent-{960,640,844}-panel.png` | 石龛三选一面板（点按前） |
| `docs/revamp/playtest/g539-talent-*-after.png` | 点卡后词条入账、面板关闭 |
| `docs/revamp/playtest/g539-shop-*-panel.png` | 点摊主并推进开场白后的价目面板（640 实拍：金币 100） |
| `docs/revamp/playtest/g539-shop-*-after.png` | 买第一件后（960 实拍：金币 90、武器落在摊主旁） |
| `docs/revamp/playtest/g539-ware-*.png` | 点货架图标直接看货 |

## 8. 交付物

- `tools/audit_touch_flows.mjs`（新）+ `package.json` 新增 `audit:touch-flows`
- `src/scenes/play.js`：`tapPropAt` / `interactWith` / 触屏提示文案
- `docs/audit/PLAYTEST-TOUCH-FLOWS-G5-39.json`
- 本报告；飞书归档：https://my.feishu.cn/file/NfBtbKBMfoaZulxNB5BcRFbQncb
- Pages 线上复核：`docs/audit/PLAYTEST-TOUCH-FLOWS-G5-39-PAGES.json`（三视口全绿，线上入口 `game.1663570a.js`）
