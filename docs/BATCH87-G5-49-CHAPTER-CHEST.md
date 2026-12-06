# BATCH 87 · G5-49 三章宝箱房：把 G5-40 搁在货架上的三套箱子接回主线

## 结论

飞书归档：<https://my.feishu.cn/file/Hx6ybUnCZoozplxXqBNcX1PWnjd>

B3 悬了三批，本批收口。做了三件事：

1. **竹林 / 沙海 / 旧堡三章补上 `treasure` 房**，G5-40 做好又搁进 `shelved/` 的竹匣 / 沙金箱 / 堡箱三套 96×48 素材接回图集，运行时按 `chapterId` 选箱子；连同沉水 / 熔岩，六章里五章有专属宝箱。
2. **修掉一个会让宝箱永远打不开的设计漏洞**：宝箱要 1 把钥匙，而钥匙只从精英掉、商店买。旧堡既没精英也没商店，竹林 / 沙海在箱子之前也拿不到——箱子放进去就是摆设。现在**宝箱房的 2 个守卫里有 1 个必掉钥匙**，宝箱房的循环变成「杀守卫 → 捡钥匙 → 开箱」。
3. **支线按母章主题兜底箱子贴图**：`sp_*` 的 `chapterId` 是伪 id，原本会退回通用木箱；现在按 `spec.chapter.theme` 兜一层，萤火虫之森这类竹林支线也能看到竹匣。真正的「石龛 / 商店 / 休息一起继承」仍留 B3 附带线索，单独一批做。

验收：`npm run audit` **49 关 / 108 屏 / 6 Boss / 35 过渡全过**；三章宝箱探针 960 与 640 各 3/3；`audit:terrain-scope`、`audit:touch-hud`、`audit:touch-flows`（顺带改成按房型找商店）、`audit:talent-defer`、`audit:font`、`smoke` 全绿；`audit:room-props` 竹林 / 沙海 / 旧堡三章 0 错误；Pages 线上同探针 3/3。

## 房型表：哪一章动了哪里

| 章节 | 改前 | 改后 | 动法 |
|---|---|---|---|
| 竹林村 | `battle, shrine, shop, rest, boss`（5 房） | `battle, treasure, shrine, shop, rest, boss`（6 房） | **加 1 房**，插在首战之后 |
| 沙海遗迹 | `battle, battle, battle, elite, shrine, shop, boss`（7 房） | `battle, battle, treasure, battle, elite, shrine, shop, boss`（8 房） | **加 1 房**，插在第三战之后 |
| 旧堡 | `battle, battle, rest, battle, gate, rest, boss`（7 房） | `battle, battle, rest, treasure, gate, rest, boss`（7 房） | **等长替换**，把第 3 个 `battle` 换成 `treasure` |

为什么不是三章统一等长替换：

- **竹林只有 1 个 `battle`**。换掉它整章就没有普通战斗，只剩 Boss；换 `shrine` 会丢 G5-38 专门做的竹林石龛，换 `shop` 丢商店（也是钥匙的兜底来源），换 `rest` 丢 Boss 前回血点。四个都亏，所以**加房**：5 → 6，首战之后开箱，节奏是「打一场 → 开箱 → 升级 → 买货 → 回血 → Boss」，第一章的教学链路反而更完整。
- **沙海有 3 个 `battle`**，本可等长替换。但沙海是 7 房长线，`elite` 在箱子后面才是钥匙来源；把箱子放在精英前、又不能打的章节会变成死箱。加 1 房把箱子放在第三战之后、精英之前，既保住 3 场战斗的密度，也让「守卫带钥匙」这条兜底先教会玩家。
- **旧堡 7 房里有 3 个 `battle`**，等长替换最划算，房数与总时长都不变。

关数、Boss、解锁条件（`unlock`）一律没动，只动 `rooms[]` 与 `roomTemplate`。

## 关键机制：守卫里那个「带钥匙的」

宝箱判定从来没变：`openChest()` 要 `keyCount > 0`，开完变敞开帧、发武器 + 金币 + 强化。变的是钥匙来源：

```js
// 改前：宝箱房只刷 2 个守卫，清完场箱子仍锁着等钥匙
for (let i = 0; i < 2; i++) spawn(this.pickKind(room.idx), 150);

// 改后：其中一个守卫带钥匙，死了必掉 1 把（只掉一次，防鞭尸重复掉）
const guards = [];
for (let i = 0; i < 2; i++) guards.push(spawn(this.pickKind(room.idx), 150));
const carrier = guards.filter(Boolean)[0];
if (carrier) carrier.forceKey = true;
```

`killEnemy()` 里加了一段：`e.forceKey` 为真时先置 false 再 `dropItem(..., 'key')`，飘字「守卫掉落 · 钥匙」。这样：

- 旧堡这种没精英没商店的章节，箱子不再是死箱；
- 竹林 / 沙海即使玩家先把商店的钥匙花掉，也能靠守卫补一把；
- 沉水 / 熔岩原本就靠 2 个精英供钥匙，多一条来源只是保险，不改变「精英必掉」的既有规则；
- 钥匙仍是**掉落物**，要自己走过去捡（和精英一致），不会凭空进背包。

## 验收数据

### 三章宝箱探针（`tools/probe_chapter_chest.mjs`）

每个章节跑一遍：`jumpType('treasure')` 进房 → 读箱子贴图 / 缩放 / 守卫数 / 带钥匙守卫数 → `__dbg.clear()` 清场 → 验钥匙掉落 → 验「0 钥匙打不开、1 钥匙能开、开完是第 2 帧」。

| 章节 | 房间序号 | 贴图 | 缩放 | 守卫 | 带钥匙 | 清场得钥匙 | 0 钥匙 | 1 钥匙 |
|---|---|---|---|---|---|---|---|---|
| 竹林村 | 1 / 6 | `bambooChest` | 1.7 | 2 | 1 | ✅ | 拒绝（帧 0） | 开（帧 1） |
| 沙海遗迹 | 2 / 8 | `desertChest` | 1.7 | 2 | 1 | ✅ | 拒绝（帧 0） | 开（帧 1） |
| 旧堡 | 3 / 7 | `fortChest` | 1.7 | 2 | 1 | ✅ | 拒绝（帧 0） | 开（帧 1） |

960 与 640 两个视口各跑一遍，均 3/3 通过。640 那一轮沙海出现「清场瞬间钥匙被自动吸走」，`keys=1 / 地面掉落=0`，属正常拾取，探针断言已改为「钥匙到手（地面或背包）」。

支线兜底：`sp_firefly`（萤火虫之森，母章竹林）进宝箱房读出 `bambooChest`，不再退回通用木箱。

### 构建与预算

| 项 | 值 |
|---|---|
| 入口 | `dist/game.6df2c4d0.js` |
| 图集 | 232 KB / 246 切片（+3 张宝箱，+1 KB） |
| 首屏 | 2056 KB / gzip 845 KB（与上批 2055 KB 基本持平，未越 2.00 MB 目标线由 2.25 MB 硬上限兜底） |

### 全量审计（`npm run audit`）

`SUMMARY {"stagesExpected":49,"stagesRun":49,"stagesPass":49,"screensExpected":108,"screensPass":108,"bossesPass":6,"transitionsPass":35}` / `AUDIT OK`。

机器人把 6 房竹林、8 房沙海、7 房旧堡全部打通，说明加房没有破坏路径与刷怪节奏。

## 已知限制

- **钥匙仍是地面掉落**，玩家不捡就离开房间会丢。旧堡没有商店，丢一把就等于这局的箱子锁死（不影响通关，只少一份战利品）。按「和精英掉钥匙一致」处理，暂不改成自动入包。
- **支线只做了贴图兜底**，石龛 / 商店 / 休息 / 引路人仍回退通用件。完整继承要补 `themeChapter` 并改 `play.js` 的取键逻辑，单独一批。
- **竹林 5 → 6 房、沙海 7 → 8 房**，单关时长会涨。机器人通关只说明可通，不说明「手感不拖」——真机时长与疲劳仍要人工抽样。
- 三套箱子缩放统一 1.7（和沉水一致）。旧堡地面偏暗，箱子在暗底上对比度一般，是否提到 2.0 建议看真机再定。

## 证据

- 对照图：`docs/revamp/g5-3d/b3-chapter-chests.png`（竹匣 / 沙金箱 / 堡箱，合盖 + 开盖，4× 放大）
- 实机 960：`docs/revamp/playtest/g549-{bamboo,desert,fort}-treasure-960.png`、`g549-*-treasure-open-960.png`
- 实机 640：同名 `-640.png`
- 探针数据：`docs/audit/G549-CHAPTER-CHEST.json`（960）、`G549-CHAPTER-CHEST-640.json`
- 全量审计：`docs/audit/FULL-AUDIT.json`

## 改动文件

- `src/scenes/play.js`：宝箱按章节选贴图 / 缩放；宝箱守卫带钥匙；`killEnemy` 掉钥匙；支线按母章主题兜底
- `web/data/chapters.json`：竹林 / 沙海 / 旧堡 `roomTemplate` 与 `rooms`
- `tools/build.mjs`：`bambooChest / desertChest / fortChest` 三张 96×48 进图集
- `assets/01-primary/world/{bamboo,desert,fort}-chest.png`：从 `docs/revamp/g5-3d/shelved/` 接回
- `tools/probe_chapter_chest.mjs`、`tools/probe_side_chest.mjs`、`tools/make_chest_sheet.mjs`：新增
- `docs/revamp/g5-3d/b3-chapter-chests.png`、`docs/revamp/playtest/g549-*`、`docs/audit/G549-*`

## 线上

- 入口：<https://elijah-lin-dancer.github.io/game-dev/> → `game.6df2c4d0.js`（assets `ba7b363c`），SW 缓存 `na-b18-7ba591f2`
- 线上探针（`BASE_URL=... node tools/probe_chapter_chest.mjs`）：竹林 / 沙海 / 旧堡 **3/3 PASS**，箱贴图分别为 `bambooChest / desertChest / fortChest`，守卫 2 / 带钥匙 1，0 钥匙拒绝、1 钥匙开箱
- 数据：`docs/audit/PLAYTEST-CHAPTER-CHEST-G5-49-PAGES.json`
- 线上实拍：`docs/revamp/playtest/pages/g549-*-960.png`

## 顺带修掉的脚本问题

`audit:touch-flows` 原来写死「第 3 房是商店」。竹林加宝箱房后商店后移到第 4 房，三视口全挂「商店房未见摊主」。改成**按房型找商店**后暴露第二层问题：商店房正好落在第 4 房，进房先弹这一层的三选一，挡住摊主。真人也是先选卡再逛店，脚本照做（用 `__dbg.pick(0)` 选第一张）。两处都改完，960 / 640 / 844 全 PASS。
