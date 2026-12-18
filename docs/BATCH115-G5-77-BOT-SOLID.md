# BATCH115 / G5-77 · B25 收尾：机器人寻路纳入摊棚与顾客挡路格

- 日期：2026-12-18
- 对应 BACKLOG：B25（`docs/BACKLOG.md`）
- 范围：把商店摊棚碰撞盒（B25 的「棚体上半部碰撞」）与站定顾客的碰撞盒折算成 32px 挡路格，接进自动试玩机器人的 BFS；新增六套商店专项探针 `tools/probe_bot_solid.mjs`。不改玩家碰撞、不改美术、不改站位与台词。

## 1. 目标

B25 起 `probe_shop_block.mjs` 只验证「玩家撞不撞得进摊子」，而 `tools/playtest_ch1.mjs` 的机器人 BFS 一直只读 `walls`：摊棚与顾客在寻路图里是空气，机器人会朝摊主直着走、贴着柜台磨，能不能进门全看运气。这一直挂在遗留清单里（B25 条目「机器人 BFS 不读摊棚 / 顾客」）。本批把两者接上，并用可复现的探针证明：机器人拿到的挡路格确实覆盖摊棚和顾客、入口到出口门仍可达、换房后挡路格不会残留到下一间。

## 2. 实现

### 2.1 运行时折算（`src/scenes/play.js`）

- 新增 `solidTiles(r = 11)`：把 `this.shopBlock`（六套摊棚的像素外接框）与「`entryLeg === 'done'` 且未离场」顾客的 `CUSTOMER_BOX`（24×26，中心在脚底上方 13px）按 32px 格子外扩 `r` 采样——格心落在「框 + r」内即标记为挡路格。`r = 11` = 玩家移动判定半径 10 + 1px 余量，宁可多让机器人绕一格，也不让它贴着柜台磨。
- `__dbg.solid: () => this.solidTiles()` 紧邻 `__dbg.wallAt` 暴露，供探针与机器人读取。
- 换房清理无需改动：`shopBlock` 在换房时置空、`props` 统一 `destroy + this.props = []`，探针实测换房后 `solid` 必为空数组。

### 2.2 机器人接入（`tools/playtest_ch1.mjs`）

- 新增 `solidOf(s)`：合并 `s.walls + s.solid`；`state()` 增加 `solid` 字段。
- 10 处 `new Set(s.walls)`（追击、拾心、绕障、开门、Boss 接近等分支）与 `openRun` 的初始集合全部换成 `new Set(solidOf(s))`，保证 BFS 与「能不能站」一致。

### 2.3 专项探针（`tools/probe_bot_solid.mjs`，新增）

六套商店（竹林 / 沙海 / 旧堡 / 熔岩 / 沉水 / 通用）各起一间商店房，等顾客入场结束，读出 `walls`、`solid`、`shopBlock`、摊主与顾客坐标，在 Node 侧用同一套 24×26 / 32px 口径复刻 BFS，断言六项：

| 判据 | 含义 |
| --- | --- |
| `solidNonEmpty` | 挡路格非空 |
| `stallCenterBlocked` | 摊棚中心格在 `solid` 内 |
| `customerInSolid` | 至少一颗挡路格落在顾客盒（含 11px 余量）内 |
| `entryToDoor` | 入口格 → 出口门格在「墙 + 挡路格」上仍连通 |
| `noLeakNextRoom` | 换房后 `solid` 为空、`shopBlock` 已清 |
| `noErrs` | 无 pageerror |

另输出信息项 `counterStandable`（距摊主 ≤72px、按玩家真实半径 10 物理可站、且 BFS 可达的格数），用来说明「机器人真要买东西时站得到柜台前」。

### 2.4 证据图（`tools/shots_bot_solid.mjs`，新增）

在六套商店里把 `__dbg.solid()` 画成红色半透明格（depth 120000），产出 `docs/revamp/g5-3d/g577-bot-solid-six.png`：可以看到红色区域正好压在棚体上半部与顾客身上，摊位左右下三侧留出可走格。

## 3. 构建与体积

| 项 | 数值 |
| --- | --- |
| 游戏逻辑 | `dist/game.2ba6b7f9.js` **429,702 B**（上一版 `game.c1ec1600.js` 429,153 B，+549 B） |
| 素材数据 | `dist/assets.e78359d5.js` 137,605 B（未变） |
| 图集 | `web/atlas/core.png` 181,101 B（未变） |
| 引擎 | `web/vendor/phaser.min.js` 742,494 B（未变） |
| 单文件 | `web/game.html` **2,011,545 B**，sha1 `6e6107407e…` |
| SW | `na-b18-22149a6a` |

本批无新素材，体积增量全部来自 `solidTiles` 与机器人合并集合的代码。

## 4. 验收

### 4.1 专项探针

六套商店 960 全部 PASS，数据如下（`docs/audit/G577-BOT-SOLID.json`）：

| 章 | 挡路格 | 其中棚体 | 其中顾客 | 柜台可站格 | 入口→门步数 |
| --- | --- | --- | --- | --- | --- |
| 竹林 | 11 | 9 | 2 | 8 | 11 |
| 沙海 | 8 | 6 | 2 | 11 | 12 |
| 旧堡 | 11 | 9 | 2 | 11 | 11 |
| 熔岩 | 6 | 4 | 2 | 12 | 12 |
| 沉水 | 8 | 6 | 2 | 11 | 12 |
| 通用 | 6 | 4 | 2 | 12 | 11 |

### 4.2 本地 960 / 640 / 单文件

| 套件 | 960 | 640 | 单文件 |
| --- | --- | --- | --- |
| `probe_bot_solid`（6 套商店寻路） | PASS 6/6 | — | PASS 6/6 |
| `probe_shop_block`（棚体全高 + 顾客） | PASS 6/6 | PASS 6/6 | PASS 6/6 |
| `probe_main_shop`（章商店） | PASS 5/5 | PASS 5/5 | PASS 5/5 |
| `probe_generic_shop` | PASS 1/1 | — | — |
| `probe_shop_sold`（售罄） | PASS 5/5 | — | — |

### 4.3 冒烟与全量审计

- `node tools/smoke.mjs` → `SMOKE OK`（触屏攻击 / 摇杆互斥等全部通过）。
- `npm run audit` → `{"stagesExpected":49,"stagesRun":49,"stagesPass":49,"screensExpected":108,"screensPass":108,"bossesPass":6,"transitionsPass":35}`，`AUDIT OK`。

### 4.4 真实键盘机器人（第 1 章 stage 1，3 次尝试）

| 章 | 结果 | 说明 |
| --- | --- | --- |
| bamboo | **win 66,306 ms**（第 1 次） | 6 房含商店房，绕摊正常 |
| fort | **win 103,449 ms**（第 3 次） | 7 房 battle→shop→rest→treasure→gate→rest→boss；前两次 timeout 停在 rest 房（hp 18/20 未休息） |
| desert | 3 次全 timeout | 末次停在 `mollusc hp 8`，5 房 |
| lava | 3 次全 dead | 均死在 battle 房 |
| sunken | 3 次全 dead | 均死在 battle 房 |

失败均发生在 `solid` 为空的战斗房，与本批改动无关（机器人本来就是按第 1 章调参的战斗脚本）。原始产物保留存档：`docs/audit/PLAYTEST-{DESERT,FORT,LAVA,SUNKEN}.json`、`docs/audit/PLAYTEST-G577-BAMBOO-S1.json`、截图 `docs/revamp/playtest/g577-{bamboo,desert,fort,lava,sunken}-1-a<n>-<result>.png`。

### 4.5 Pages 线上复核

推送后核对四文件 sha1 与本地一致（`index.html` `9dca51ce…`、`sw.js` `452c0ba0…`、`dist/game.2ba6b7f9.js` `9a77ca5a…`、`web/game.html` `6e610740…`），随后：

| 套件 | 结果 |
| --- | --- |
| `probe_main_shop`（Pages 标准） | PASS 5/5 |
| `probe_bot_solid`（Pages 标准） | PASS 6/6 |
| `probe_shop_block`（Pages 单文件） | PASS 6/6 |
| `probe_shop_block`（Pages 标准，首跑） | **FAIL**：`fort` 的 `frontOk`、`bamboo` 的 `topOk` 未过（`stepUpBlocked:false` / `wall:true`） |
| `probe_shop_block`（Pages 标准，重跑） | PASS 6/6 |

首跑失败的原因是房间为程序生成、探针把玩家放在摊棚正前 / 正上固定偏移处：这一局竹林摊位上方正好是墙（`wall:true`，被墙挡住而非棚体），旧堡摊前那格恰好是通行格，于是「必须由棚体挡」的判据不成立。重跑换一局布局即 6/6，代码未改动，判据本身偏严的问题记入遗留。

## 5. 已知限制与遗留

1. **机器人不买东西**：`playtest_ch1.mjs` 至今没有商店交互分支，`solid` 只是让它绕开摊子；`counterStandable` 8–12 格说明「真要买也站得到柜台前」，但购买行为本身未接入。
2. **挡路格对柜台前沿偏保守**：`r = 11` 的格心采样会把摊棚正前 1 格判为不可走（竹林最明显：棚底 519.45，正前格心 528，落在 519.45+11 内）。机器人因此从侧面或下侧绕，路径多 1–2 格；这是有意的安全侧倾斜。
3. **`probe_shop_block` 的 `frontOk` / `topOk` 依赖周边地形**：摊位紧贴墙时「必须由棚体挡」不成立，会误报。建议后续把判据改成「前进被任一障碍阻断」而非「必须被棚体阻断」。
4. **机器人战斗健壮性未修**（历史问题）：desert 的 `mollusc` 卡位、lava / sunken 战斗房连死、fort rest 房两次超时。是否单独立项待定。

## 6. 提交与发布

- 代码与证据：`e9ca9d0 feat(g5-77): 机器人寻路纳入摊棚与顾客挡路格，新增六套商店专项探针`
- 文档：本次提交（报告 + BACKLOG + 证据图）。
- 线上：`https://elijah-lin-dancer.github.io/game-dev/`，SW `na-b18-22149a6a`。