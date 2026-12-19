# BATCH118 / G5-80 · B6 支线美术身份继承复核与收口

- 日期：2026-12-19
- 对应 BACKLOG：B6（`docs/BACKLOG.md`）
- 范围：只改 `tools/probe_side_art.mjs`（探针全文重写为 G5-80 全量版），**不动 `src/` 任何文件**。构建产物与 BATCH117 / G5-79 逐字节一致（哈希见 §6.1）。
- 结论先说：B6 的 `artChapter` 支线身份继承**仍然成立且无缺口**——G5-52 之后新增的母章专属件（休息点六套、旧堡引路人、吊牌、店名、摊前顾客、摊棚碰撞盒、熔炉火盆）全部在支线里正确继承母章；6 条有母章的支线在 960 本地、单文件、Pages 线上均为 **6/6 PASS**，无光回廊（隐藏关）对照 **PASS**。本轮唯一发现的真实问题是**探针本身失修**（G5-58 给旧堡加了 `fortGuide 守堡人老栓` 后，G5-52 的探针 `cellar` 仍期望通用 `villager`），随探针重写修正，游戏代码无缺口。

## 1. 目标

B6 已在 BATCH90 / G5-52 实现并关闭，但有两处需要收口：

1. `docs/BACKLOG.md` B3 里「支线只做了宝箱贴图兜底，石龛 / 商店 / 休息 / 引路人仍回退通用件」的遗留句已与 B6 已完成的事实矛盾。
2. G5-52 的探针之后没有更新：既没有覆盖 G5-54 ~ G5-76 新增的母章专属件，也还带着 G5-58 之前对旧堡引路人的旧期望，重跑会 FAIL，且会覆写 G5-52 的历史证据文件（`G552-*`）。

本批要做的是：把探针升级成覆盖全部继承点的全量复核工具 → 对 6 条支线 + 隐藏关对照跑本地 / 单文件 / Pages 三套验收 → 修缺口 → 更新 BACKLOG → 出报告并归档。

## 2. 复核内容（探针覆盖的继承点）

| 继承点 | 期望（母章件） | 探针取证方式 |
| --- | --- | --- |
| 地形套件 | 地板 `floor-<母章>`、墙 `<母章>Wall`、墙脚阴影 `<母章>Shadow` | 逐房读 `roomWrap` 子节点：地板 `displayTexture.key` + 帧名 `__BASE`，墙/阴影按 `*Wall` / `*Shadow` 贴图键；另查 `textures.exists(floor)` |
| 引路人 | 立绘 / 名牌 / 开场白 | 真调 `interactWith(guide)` → 读 `dlg.name`、`dlg.lines[0]`，再 `advance()` 关掉对话 |
| 宝箱 / 石龛 | 母章专属贴图 | 房内 `props` 贴图键 |
| 休息点（G5-54 / G5-55） | `*Rest` 贴图 + `*-rest-burn` 动画 + `REST_PROFILE` 面板标题 | 巡检读贴图/动画；`jumpType('rest')` 跳回休息房 → `interactWith(rest)` → 读 `panel.title.text` |
| 火盆（G5-9） | 熔岩 `forgeBrazier` × 3 | 全房 `kind==='brazier'` 数量 + 贴图键 |
| 商店整组（G5-60/63/66/74/75） | 摊主 / 吊牌 / 店名 / 摊前顾客立绘 + 名字 / 棚体碰撞盒 / 面板标题 | 巡检读 `room.vendorProp`、`kind==='sign'` 贴图与 `name`、`room.customerProp` 贴图与 `lineName`、`shopBlock` 尺寸；`jumpType('shop')` 跳回商店房 → `openShop(vendorProp)` → 读 `panel.title.text` |
| Boss 房 | 母章石台 `bossDais*` + 统一试炼印 `bossSealTrial`（G5-27 既有决定） | Boss 房 `bossDais` / `bossSeal` 贴图键 |
| 隐藏对照（无光回廊） | `artChapter=null`、`floorDungeon`、无墙套件、通用 `villager`、通用杂货摊（`genericShop` / `shopSignGeneric` / `shopNameGeneric` / `genericCustomer` /「杂货摊」/ 碰撞盒存在）、`bossDaisSky` + `bossSealTrial`、无页面异常 | 同上；首间临时改 `room.type='shop'` + `spawnRoomProps` 现场造一个通用摊 |

## 3. 复核结果（6 条支线 + 隐藏关对照，960 本地）

| 支线（母章） | 实际房间计划 | 引路人（立绘 / 名 / 开场白） | 继承到的母章专属件 | 检查项 |
| --- | --- | --- | --- | --- |
| firefly（竹林） | 0 战斗 · 1 宝箱 · 2 石龛 · 3 商店 · 4 Boss | `bambooHermit` 竹隐「雾里有脚步声，跟紧竹节。」 | `bambooChest`、`bambooShrine`、`bambooShop` + `shopSignBamboo` + `shopNameBamboo` + `bambooCustomer` 挑茶客（碰撞盒 76.5×67.5）、面板「竹棚茶摊」、`bossDaisBamboo` | 19 项全过 |
| cellar（旧堡） | 0 战斗 · 1 商店 · 2 Boss | `fortGuide` 守堡人老栓「墙根的风会割人，跟紧我的灯。」 | `fortShop` + `shopSignFort` + `shopNameFort` + `fortCustomer` 拾荒客（碰撞盒 76.8×70.4）、面板「拾荒摊」、`bossDaisFort` | 17 项全过 |
| caravan（沙海） | 0 战斗 · 1 战斗 · 2 宝箱 · 3 休息 · 4 Boss | `desertNomad` 沙婆阿砾「沙海的风会抹平脚印。」 | `desertChest`、`desertRest`（动画 `desert-rest-burn`，面板「沙炕暖灶」）、`bossDaisDesert` | 14 项全过 |
| ship（沉水） | 0 战斗 · 1 战斗 · 2 休息 · 3 Boss | `mireKeeper` 守泽人阿芦「水底的声音慢半拍。」 | `sunkenRest`（动画 `sunken-rest-burn`，面板「暖泉石池」）、`bossDaisSunken` | 13 项全过 |
| forge（熔岩） | 0 战斗 · 1 战斗 · 2 战斗 · 3 Boss | `volcanoSmith` 熔匠赤砧「炉火只认铁，不认路。」 | `forgeBrazier` × 3、`bossDaisLava` | 12 项全过 |
| epilogue（终章） | 0 战斗 · 1 休息 · 2 Boss | `villager`「引路人」（终章无 `GUIDE_PROFILE.final`，走通用，见 §7） | `skyRest`（动画 `sky-rest-burn`，面板「星火堆」）、`bossDaisSky` | 13 项全过 |

六条支线的首房地板 / 墙 / 阴影均命中母章套件（`floor-bamboo / floor-fort / floor-desert / floor-sunken / floor-lava / floor-final`，帧 `__BASE`；`bambooWall / fortWall / desertWall / sunkenWall / lavaWall / skyWall` 及对应 `*Shadow`），所有房间的墙键一致；Boss 房全部是「母章石台 + `bossSealTrial`」。

隐藏对照（无光回廊，`theme=sky`）：

| 项 | 实测 |
| --- | --- |
| `artChapter` | `null` |
| 地板 | `floorDungeon`（帧 `322`，非 `floor-*` 套件） |
| 墙套件 | 无 |
| 引路人 | `villager` |
| 通用杂货摊 | `genericShop` / `shopSignGeneric` / `shopNameGeneric` / `genericCustomer` / 面板「杂货摊」/ 碰撞盒存在 |
| Boss 房 | `bossDaisSky` + `bossSealTrial` |
| 页面异常 | 无 |

对照 12 项检查全过。

## 4. 旧探针失修点（本轮唯一真实发现问题）

- **旧期望过时**：G5-58 给旧堡主线加了 `fortGuide 守堡人老栓`，G5-52 的探针 `GUIDE` 表只有 bamboo / desert / sunken / lava，`cellar` 仍期望 `villager` → 旧探针在 `cellar` 上必 FAIL。这是探针失修，**不是**游戏缺口（实测 `cellar` 引路人立绘 / 名字 / 开场白都是 `fortGuide`）。
- **覆盖面不足**：旧探针只检查地板 / 墙 / 引路人 / 宝箱 / 石龛 / 商店摊主 / Boss 石台；G5-54 之后新增的休息点（贴图 / 动画 / 面板标题）、吊牌、店名、摊前顾客、棚体碰撞盒、火盆都没有检查。
- **会覆写历史证据**：旧探针默认输出 `docs/audit/G552-SIDE-ART.json` 与 `g552-*.png`，重跑会覆盖 G5-52 的证据 → 新版默认写 `G580-*`（`docs/audit/G580-SIDE-ART.json`、`docs/revamp/playtest/g580-*.png`）。

## 5. 探针升级要点（全部在 `tools/probe_side_art.mjs`）

- `CASES`：6 条支线的期望表（`floor / wall / shadow / guide{tex,name,line0} / rooms{treasure,shrine,rest{tex,anim,title},brazier{tex,count},shop{vendor,sign,name,customer,customerName,title}} / dais`）+ `darkhall` 隐藏对照。
- `sweepRooms`：按序号 `__dbg.jump(i)` 逐房巡检（每步清怪重进房）；进房若弹天赋三选一先 `__dbg.pick(0)`；收集每间房的地板 / 墙 / 阴影 / 各摆件贴图与碰撞盒。
  - 地板键读 `displayTexture.key`、帧名读 `displayFrame.name`：Phaser 3.80 的 `TileSprite` 会把渲染画布包成一张随机 UUID 纹理，`texture.key` 不是原图键（首轮 7 个 FAIL 全由此类取证写法导致，均已修）。
- 面板类判据（休息点 / 商店）：巡检结束时停在 Boss 房，改为 `__dbg.jumpType('rest' | 'shop')` 跳回对应房 → 真调 `interactWith(rest)` / `openShop(vendorProp)` → 读 `panel.title.text`。
- 隐藏对照的通用摊：`__dbg.forceEvent(k)` 实际不可用（`room.eventKind` 无人读取，`spawnRoomProps` 只认 `room.type`）→ 直接把首间 `room.type='shop'`、清空重建 `spawnRoomProps` 后取证。
- 线上稳健性：启动等待 60s + 3 次重试；每个用例若**仅**因页面异常失败（Pages 偶发 503 导致 `assets.e78359d5.js` 未加载 → `Cannot read properties of undefined (reading 'pack')`）自动重跑该用例，最多 3 次；真判据失败不重试。报告记录 `errors` 与 `attempts`。
- 输出：`OUT_JSON` 默认 `docs/audit/G580-SIDE-ART.json`，截图 `docs/revamp/playtest/g580-<支线>-<first|treasure|shrine|shop|rest|boss|darkhall-shop|darkhall-boss>-<视口>.png`；env：`BASE_URL / PAGE_PATH / SINGLE / VP / TAG / SHOT_DIR / OUT_JSON`；退出码 1 表示有 FAIL。

## 6. 验收

### 6.1 冒烟与全量审计（本轮未改 `src/`，全部沿用既有基线）

| 项 | 结果 |
| --- | --- |
| `node tools/smoke.mjs` | `SMOKE OK`（WASD 移动 / 攻击 / 暂停恢复 / 存档 v11 / 触屏摇杆互斥 全部 PASS） |
| `npm run audit` | `AUDIT OK`：49/49 关、108/108 屏、6/6 Boss、35/35 过渡 |
| `node tools/check_terrain_scope.mjs` | `TERRAIN SCOPE PASS`（17 项） |
| `npm run build` 产物 | 与 BATCH117 一致，见下表 |

| 项 | 数值 |
| --- | --- |
| 游戏逻辑 | `dist/game.85c66456.js` 429,981 B，sha1 `8f374f407de7…` |
| 素材数据 | `dist/assets.e78359d5.js` 137,605 B，sha1 `b33137fb8f16…` |
| 单文件 | `web/game.html` 2,011,824 B，sha1 `f814522dbbbf…` |
| 首屏 | `index.html` sha1 `ed13f0555b9d…`；`sw.js` sha1 `a1c21bb82d30…`，SW 前缀 `na-b18-8bce9c0c` |
| `web/vendor/phaser.min.js` | sha1 `fbbac3828939…` |

补充事实：`node tools/audit_special_guides.mjs`（G5-36）本轮顺手重跑，输出 14 项 FAIL（`960/640/844` 三视口下 bamboo / fort / desert / sunken / lava 的 `room1 battle: guide out of safe`），这是 G5-36 就已记录在 `docs/audit/PLAYTEST-SPECIAL-GUIDES-G5-36.json` 的既有遗留，与本批无关；该脚本会覆写 G5-36 的历史证据文件，已 `git checkout --` 还原，未纳入本批改动。

### 6.2 支线探针 · 三套环境

| 环境 | 结果 | 证据 | 截图 |
| --- | --- | --- | --- |
| 960 本地（`http://127.0.0.1:8123`） | **6/6 + 隐藏对照 PASS**（全部第 1 次通过，0 页面异常） | `docs/audit/G580-SIDE-ART.json` | `docs/revamp/playtest/g580-*.png`（22 张） |
| 单文件版（`web/game.html`） | **6/6 + 隐藏对照 PASS** | `docs/audit/G580-SINGLE.json` | `docs/revamp/playtest/single/g580-*.png`（22 张） |
| Pages 线上 | **6/6 + 隐藏对照 PASS** | `docs/audit/G580-PAGES.json` | `docs/revamp/playtest/pages/g580-*.png`（22 张） |

单文件版流程：`npm run build:single` → `SINGLE=1 PAGE_PATH=/web/game.html OUT_JSON=docs/audit/G580-SINGLE.json SHOT_DIR=docs/revamp/playtest/single node tools/probe_side_art.mjs` → `npm run build` 恢复（恢复后 sha1 与上表一致）。

### 6.3 Pages 线上复核

- 部署：推送 `dd834a6` 后，`curl` 逐项比对线上与本地产物 sha1，**6/6 一致**：`index.html` `ed13f0555b9d`、`sw.js` `a1c21bb82d30`、`dist/game.85c66456.js` `8f374f407de7`、`dist/assets.e78359d5.js` `b33137fb8f16`、`web/game.html` `f814522dbbbf`、`web/vendor/phaser.min.js` `fbbac3828939`。
- 线上探针：`BASE_URL=https://elijah-lin-dancer.github.io/game-dev OUT_JSON=docs/audit/G580-PAGES.json SHOT_DIR=docs/revamp/playtest/pages node tools/probe_side_art.mjs` → **6/6 + 隐藏对照 PASS**。
- 复核过程中 GitHub Pages 间歇返回 503 导致的失败（技术事实保留）：
  - 第 1 次线上运行（未记录 `errors` 的探针版本）：`ship` 仅 `errs:false` 失败（5/6）。
  - 第 2 次线上运行：`caravan` 仅 `errs:false` 失败，错误文本 `TypeError: Cannot read properties of undefined (reading 'pack')`（5/6）；另出现 1 次启动等待 60s 超时。
  - 根因：`src/scenes/boot.js:10` `this.load.image('__pack', A.pack)`，`assets.e78359d5.js` 偶发 503 未加载时 `A` 为 undefined。
  - 处置：探针增加「启动 60s + 3 次重试」「仅页面异常失败时按用例重跑（最多 3 次）」；第 3 次线上运行 **6/6 + 隐藏对照 PASS**，其中 `epilogue` 第 1 次遇 `Cannot read properties of undefined (reading 'pack')`、第 2 次通过（`attempts:2`），其余 5 条与隐藏对照均第 1 次通过；启动等待共 2 次 60s 超时后重试成功。最终证据 JSON 中所有用例 `errors` 均为空数组。
  - 第 1、2 次的失败 JSON 未作为证据提交（已被重跑结果覆盖），文字事实记于本节。

## 7. 已知限制与遗留

1. **终章引路人仍是通用 `villager`**（名牌「引路人」）：`GUIDE_PROFILE` 没有 `final` 项（主线终章是单 Boss 房，不设引路人），沿用 G5-52 的决定；本批只记录，不改 `src/`。
2. **`__dbg.forceEvent(k)` 形同虚设**：`room.eventKind` 没有任何地方读取，`spawnRoomProps` 只认 `room.type`；探针的通用摊对照因此改为直接改 `room.type` + 重建 props。本批不动 `src/`。
3. **`audit:special-guides`（G5-36）14 项 `guide out of safe` FAIL 仍在**：既有遗留，不在 B6 / 本批范围。
4. **Pages 线上间歇 503**：复核期间共 3 次线上运行、前 2 次各出现 1 个用例因资源 503 未加载报页面异常，第 3 次通过（含 1 次用例重试）。属外部托管网络抖动，非游戏代码问题；探针已能容忍并在报告中记录重试次数。
5. 探针只覆盖 6 条有母章的支线 + 无光回廊对照；其余 3 个隐藏关（镜之屋 / 灰烬墓等）与 4 个条件关没有母章身份，本批未逐个纳入，只以无光回廊代表「无母章保持通用」。
6. 视口只跑 960×540（与 G5-52 相同），未跑 640 / 844。

## 8. 改动文件与提交

- `tools/probe_side_art.mjs`（全量重写，+~330 / −~90 行）
- `docs/audit/G580-SIDE-ART.json`、`docs/audit/G580-SINGLE.json`、`docs/audit/G580-PAGES.json`
- `docs/revamp/playtest/g580-*.png`（22 张）、`docs/revamp/playtest/single/g580-*.png`（22 张）、`docs/revamp/playtest/pages/g580-*.png`（22 张）
- `docs/BACKLOG.md`（B6 加「状态补充（2026-12-19，BATCH118 / G5-80）」；B3 过时遗留句收口）
- `docs/BATCH118-G5-80-SIDE-ART-AUDIT.md`（本报告）

提交：

| 提交 | 内容 |
| --- | --- |
| `fcc0ef9` | `feat(g5-80)` 支线美术身份继承探针升级为全量复核（6 条支线 + 隐藏关对照） |
| `5ff3c36` | `fix(g5-80)` 探针启动等待放宽到 60s 并支持 3 次重试 |
| `02ac308` | `fix(g5-80)` 探针报告记录页面异常文本 |
| `dd834a6` | `fix(g5-80)` 仅页面异常失败时按用例重试，刷新本地 / 单文件证据 |
| 文档提交 | 本报告 + `docs/BACKLOG.md` + Pages 证据 |

## 9. 飞书归档

https://my.feishu.cn/file/RTzGbunpaoKSCKxUrkpcn1V46kf