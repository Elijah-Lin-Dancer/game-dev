# BATCH 86 · G5-48 触屏链路偶发归零：三选一「没弹出」的真因与补发

## 结论

飞书归档：<https://my.feishu.cn/file/UMCdbaHJkoLlmXxqm6RcFVnAnNd>

上一批报告里留了个尾巴：`audit:touch-flows` 5 次挂 1 次（844，「石龛房未弹出三选一」），且 G5-44 也记过一次。本批把它查清并修掉，**两处问题、两个修法**。

1. **真因是「脚本死等 600ms」，不是游戏没弹**。给脚本加上「进房 → 三选一弹出」的耗时打点后，连续 6 轮 × 3 视口的实测是 **497–1028ms**，其中 960 视口有两次在 984 / 1028ms——超过旧脚本的 600ms 死等。旧脚本等 600ms 就断言，机器一慢就判失败。改成轮询到开或 2.5s 超时。
2. **顺带查出一个真游戏 bug**：`offerTalent()` 在 `panelOpen || talking` 时直接 `return`，注释写着「下次二选一再给」——意思是**这一层的三选一就永久丢了**。玩家如果在进第 2/4/6 房那一刻正开着面板（商店/背包）或正在看引路人对话，这一层就没有天赋可拿。改成挂一个 8 秒有效、同房间有效的待办，等挡板关掉后补发。

## 取证方法

给 `tools/audit_touch_flows.mjs` 加三样东西（都是为了「下次失败能自己说话」）：

| 加的东西 | 作用 |
|---|---|
| `waitForFunction(talentOpen \|\| dead \|\| won, 2500ms)` | 替换死等 600ms；轮询到开或真超时 |
| `talentWaitMs` 打点 | 从 `__dbg.next()` 到面板出现的实测耗时，直接暴露「慢到多少」 |
| 失败落盘 `*-FAIL.png` + `diag` | 失败时记录 `roomsEntered / roomIdx / roomType / talking / panelOpen / dead / won / player / guide / waitMs`，不用再靠猜 |

有了 `waitMs`，偶发就不再是「玄学」：6 轮数据如下（单位 ms，旧脚本的阈值是 600）。

| 轮次 | 960 | 640 | 844 |
|---|---|---|---|
| 1 | **984** | 504 | 572 |
| 2 | 550 | 497 | 581 |
| 3 | 511 | 531 | 562 |
| 4 | 543 | 520 | **919** |
| 5 | **1028** | 527 | 590 |
| 6 | 510 | 570 | 590 |

18 个样本里 6 个超过 600ms，**33% 的失败率**，与「5 次挂 1 次、偶发在 844」的观感一致（844 的移动端模拟更慢，右尾更长）。

## 运行时修复：被挡掉的三选一不再丢

改前：

```js
offerTalent() {
  if (this.talentOpen || this.dead || this.won) return;
  if (this.panelOpen || this.talking) return;   // 面板/对话占着就先跳过，下次二选一再给
```

改后：

```js
if (this.panelOpen || this.talking) {
  this.talentDeferred = { roomIdx: this.room.idx, key: this.spec.key, until: this.time.now + 8000 };
  return;
}
```

在 `update()` 里补一段：只要还在同一间房、未超 8 秒、且面板与对话都已关闭，就清掉待办并补发。换房时（`enterRoom` 里 `roomsEntered += 1` 之后）直接作废旧待办，避免在下一间房突然弹面板。

三个边界都想过了：

- **不会重复发**：`offerTalent` 自身有 `talentOpen` 守卫，补发后 `talentOpen` 为 true，不会二次触发。
- **不会跨房发**：待办带 `roomIdx + spec.key`，换房即作废。
- **不会无限等**：8 秒上限；超时就放弃（等同于旧行为，但不再是无条件放弃）。

新增回归脚本 `npm run audit:talent-defer`：进第 2 房前人为把 `panelOpen` 占住 1.2 秒，验证挡板关掉后三选一仍会弹出（`cards: 3`）。

## 验收结果

| 项 | 结果 |
|---|---|
| `npm run audit` | 49 关 / 108 屏 / 6 Boss / 35 过渡 全 PASS |
| `npm run smoke` | SMOKE OK |
| `npm run audit:terrain-scope` | 17/17 PASS |
| `npm run audit:touch-hud` | 960 / 640 / 844 全 OK |
| `npm run audit:touch-flows` | 修复后连跑 3 次全 PASS（每次三视口 9 项） |
| `npm run audit:talent-defer` | `DEFER PASS`（挡 1.2s 后仍弹出 3 张卡） |
| `npm run audit:font` | MISSING 0 |
| 构建产物 | `dist/game.462fbfbf.js`（逻辑有变，hash 更新）、`assets.439db7e2.js`、`sw.js` |
| 首屏 | 2055 KB / gzip 844 KB（+1 KB，来自 update 里的补发判断） |
| Pages 线上复核 | 入口 `game.462fbfbf.js`、SW `na-b18-4f6c7114`；`BASE_URL=https://… node tools/audit_touch_flows.mjs` **960/640/844 三视口全 OK**，`probe_talent_defer` 线上同样 `DEFER PASS`（`docs/audit/PLAYTEST-TOUCH-FLOWS-G5-48-PAGES.json`） |

## 已知限制

1. `waitMs` 只是**面板出现**的耗时，不含玩家点卡后的关闭动画；点击后的断言仍是固定 420ms，若后续出现「点卡后面板未关闭」的偶发，需要同样改成轮询。
2. 补发窗口 8 秒是拍的数：引路人对话最长可能十几秒，超过 8 秒仍会丢。要彻底解决得让 `offerTalent` 在对话结束时主动触发，本批没做（改动面更大）。
3. 只修了「进房给天赋」这一处被挡就丢的逻辑；`healOnRoom` 等其它进房结算仍是无条件生效，未审计。
4. 这次没有复现出「失败现场」，`*-FAIL.png` 与 `diag` 的真机收益要等下一次真失败才能验证。

## 证据

- 脚本：`tools/audit_touch_flows.mjs`（轮询 + waitMs + 失败落盘）、`tools/probe_talent_defer.mjs`
- 运行时：`src/scenes/play.js`（`offerTalent` 待办 + `update` 补发 + `enterRoom` 作废）
- 数据：`docs/audit/PLAYTEST-TOUCH-FLOWS-G5-39.json`（含每视口 `talentDiag.waitMs`）

**线上**：<https://elijah-lin-dancer.github.io/game-dev/> 入口 `game.462fbfbf.js`（SW `na-b18-4f6c7114`）。线上触屏全链路三视口 PASS，补发逻辑线上同样有效。
