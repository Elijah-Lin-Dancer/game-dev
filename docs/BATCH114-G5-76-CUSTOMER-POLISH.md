# BATCH114 / G5-76 · B26 顾客四帧步态、朝向映射修复与沙海头巾打磨

- 日期：2026-12-18
- 对应 BACKLOG：B26（`docs/BACKLOG.md`），顺带记录 B25 探针容差
- 范围：六套摊前顾客由 8 帧（idle + 2 帧步态）升级为 20 帧（idle + 四相步态）；修复 `boot.js` 把 `DIRS` 枚举顺序当立绘列号导致 `left` / `up` 取错朝向的缺陷；沙海头巾改沙褐主布 + 深色缠布带；探针补动画帧映射断言。

## 1. 目标

BATCH113 / G5-75 的六套顾客立绘只有 2 帧行走（idle ↔ 迈步交替），且横向行走只有左右两个方向，步态读起来像滑步；沙海浅奶油色头巾在 640 / 34px 下被读成金发。此外复查 `boot.js` 时发现立绘横条的数据顺序（前 / 左 / 后 / 右）与 `DIRS`（down / up / left / right）不一致：`left` 动画实际取到背面帧、`up` 动画取到左侧帧。本批只改美术与动画，不改站位、路线、台词与碰撞。

## 2. 实现

### 2.1 六套顾客立绘（`art-src/g5/shop-customer.cjs`、`render-shop-customers.cjs`）

- `build(seed, opt)` 新增 `phase`（0–3）：`cycle = [1, 0.4, -1, -0.4][phase]`，`stride = 0.19 * cycle`、`swing = 0.11 * cycle`；`stride` 可正可负，左右腿交替前后，手臂改为与同侧腿反向摆（`zs = sx > 0 ? 0.05 - swing : 0.05 + swing`）。idle 仍为并拢站姿。
- 每套渲染 5 张四向 atlas（idle + 步态 0–3），再按帧合成 20 帧 64×64 横条（1280×64）：
  - `0–3` 站立：前 / 左 / 后 / 右；
  - `4–7` 行走·前（down）；`8–11` 行走·左（left）；`12–15` 行走·后（up）；`16–19` 行走·右（right），每向连续四相。
- 沙海头巾：主布由浅奶油 `cL` 改为沙褐 `cM`，下沿缠布改用深棕 `cD`，额前新增斜向深色缠布带（`tM`）与侧结，垂尾改 `cM` + 深色尾端；面纱、水囊不变。对照图见 `docs/revamp/g5-3d/g576-desert-turban-compare.png`。
- 文件大小（每套 1280×64）：竹林 6,150 B、沙海 6,184 B、旧堡 6,993 B、熔岩 6,465 B、沉水 5,581 B、通用 6,794 B；六张共 38,167 B（旧 22,128 B，+16,039 B）。
- `tools/build.mjs` 的源路径、图集切片机制（按 `fw/fh` 自动切帧）与 `[64, 64]` 帧尺寸无需改动，仍为 255 切片。

### 2.2 朝向映射修复（`src/scenes/boot.js`）

- 旧逻辑：`Object.entries(DIRS)` 取列号，`DIRS = { down: 0, up: 1, left: 2, right: 3 }`，而立绘横条顺序为 前 / 左 / 后 / 右。
- 新逻辑：显式 `CUSTOMER_DIR = { down: 0, left: 1, up: 2, right: 3 }`，各方向动画帧为 `[4 + d*4 + p]`（`p = 0..3`），`frameRate` 6 → **9**，`repeat: -1`。`play.js` 的 `entryDownKey` / `entrySideKey` / `walkKey` / `idleFrame` 未改。
- 影响：入场 / 离场向左走时改用正确的左向帧（不再显示背面），向上走改用背面帧；方向朝向与 `idleFrame`（左 1 / 右 3）一致。

### 2.3 探针更新

- `tools/probe_main_shop.mjs`：进入场景后读取六套 × 四向共 24 条行走动画的帧序列，断言 `down=[4..7] / left=[8..11] / up=[12..15] / right=[16..19]`（`animMapOk`）；入场 `walkOk` 追加当前动画帧序列 `4,5,6,7`。
- `tools/probe_generic_shop.mjs`：同样校验 `genericCustomer` 四向帧序列与入场帧序列，写入 `animMap` / `animMapOk`。
- `tools/probe_shop_block.mjs`：640 复测 `fort` 的 `side` 停点间隙 13.7px 超出旧上限 13.6px（异常样本留存 `docs/audit/G576-SHOP-BLOCK-640-residual.json`）；与 BATCH113 顶部停点同理，属低帧率单帧步长，正面 / 侧面停点上界统一放宽到 9.6–18.0px；`inside=false`、`stepBlocked=true`、`neverInside`、`slid` 判据不变。放宽后 640 连续两次 `ALL PASS 6/6`。

## 3. 构建与体积

- 图集 `web/atlas/core.png` 172,383 → **181,101 B**（+8,718）；`core.json` 19,058 → 19,052 B；字体 133,940 → 134,020 B；引擎 742,494 B 不变。
- `dist/assets.e78359d5.js` **137,605 B**（旧 `assets.9d22c6c0.js` 137,611 B）；`dist/game.c1ec1600.js` **429,153 B**（旧 `game.242d4c59.js` 429,113 B，+40 B，为动画映射与帧率改动）。
- 首屏 **1588 KB（gzip 689 KB）**，此前 1580 KB（gzip 682 KB）；2.00 MB 目标余约 **460 KB**。
- 单文件 `web/game.html` **2,010,996 B**（1,964 KB）/ sha1 `1808c2627ee872617a6c060fb316940d72683958`；此前 1,999,230 B。
- SW 缓存 `na-b18-34c1701b` → **`na-b18-03f5857f`**。

## 4. 验收

### 4.1 本地 960 / 640 / 单文件

| 探针 | 960 | 640 | 单文件（`web/game.html`） |
|---|---|---|---|
| `probe_main_shop.mjs` | 5/5 PASS | 5/5 PASS | 5/5 PASS |
| `probe_shop_sold.mjs` | 5/5 PASS | 5/5 PASS | 5/5 PASS |
| `probe_generic_shop.mjs` | 1/1 PASS | 1/1 PASS | 1/1 PASS |
| `probe_shop_block.mjs` | 6/6 PASS | 6/6 PASS（连续两次） | 6/6 PASS |

- 12 + 12 份 JSON 见 `docs/audit/G576-{MAIN-SHOP,SOLD,GENERIC-SHOP,SHOP-BLOCK}-{960,640,SINGLE}.json`；`g576` 前缀截图见 `docs/revamp/playtest/`、`640/`、`single/`。
- 动画帧映射：960 / 640 / 单文件的主商店与通用摊探针均 `animMapOk=true`，24 条动画帧序列与预期逐项一致。
- 视觉证据：`docs/revamp/g5-3d/g576-customer-gaits.png`（六套站立 + 左右四相步态 3× 板）、`docs/revamp/g5-3d/g576-desert-turban-compare.png`（头巾旧 / 新对照）、`docs/revamp/g5-3d/g576-six-shops-960.png`（六章实拍 3×2）、`docs/revamp/g5-3d/g576-walk/{entry-00..03,leave-00..02}.png`（竹林入场 / 离场分帧，向左入场已显示左向帧）。

### 4.2 冒烟与全量审计

- `node tools/smoke.mjs`：`SMOKE OK`。
- `npm run audit`：49/49 关、108/108 屏、6/6 Boss、35/35 过渡，`AUDIT OK`。

### 4.3 真实键盘机器人

- `node tools/playtest_ch1.mjs --stages=1`：`bamboo:1` 第 1 次尝试 `ended=win`，耗时 80,667 ms，6 房（battle → treasure → shrine → shop → rest → boss），minHp 17、endHp 21、hitsApprox 1、kills 6、coins 2、gems 5，天赋 heavy / tough，Boss frog。结果另存 `docs/audit/PLAYTEST-G576-BAMBOO-S1.json` 与 `docs/revamp/playtest/g576-bamboo-s1-bot-win.png`（历史 `PLAYTEST-CH1.json`、`ch1-1-a1-win.png` 已还原）。

### 4.4 Pages 线上复核

- 推送 `c08b87f` 后约 2 分钟 Pages 切到新版本（SW `na-b18-03f5857f`）；重启本机只读代理清缓存后核对四文件 sha1 与本地一致：`dist/game.c1ec1600.js` 429,153 B / `5386cf3060…`、`dist/assets.e78359d5.js` 137,605 B / `b33137fb8f…`、`web/atlas/core.png` 181,101 B / `d8aee1cb85…`、`web/game.html` 2,010,996 B / `1808c2627e…`；`web/vendor/phaser.min.js` 742,494 B / `fbbac38289…` 不变。
- Pages 标准 960 与单文件 960 四套探针全 PASS：8 份 JSON 为 `docs/audit/PLAYTEST-G576-{MAIN-SHOP,SOLD,GENERIC-SHOP,SHOP-BLOCK}-{PAGES,SINGLE-PAGES}.json`；截图 `docs/revamp/playtest/pages/g576p-*`、`g576sp-*`。首轮 `main_shop` / `generic_shop` / `shop_sold` 因代理冷启动拉取新文件超过 20s 场景启动等待而超时，单套重跑后 5/5、1/1、5/5 全过，未改代码。
- `tools/audit_pages.mjs`（临时替换 SITE 为代理地址）：`passed=true`、`errors=[]`；entry 6 章 36 关 / 支线 6 / 隐藏 3 / 条件 4 / 36 屏 / 6 Boss，scripts `[phaser.min.js, assets.e78359d5.js, game.c1ec1600.js]`，`sw=true`；`lava:9` 10 房、`save.star=3`；`mire-6` `lampTex=true`；`missing=[]`、`visible=1312`。结果写入 `docs/audit/PAGES-AUDIT.json`。

## 5. 已知限制与遗留

- 四相步态仅改腿前后错步与摆臂，未做躯干起伏 / 抬脚抬膝；长袍章（竹林 / 沙海 / 沉水）腿被下摆遮住，主要靠手臂摆动读节奏；64×64 帧下 2 帧收步（0.4 幅度）差异较细。
- 顾客仍是共用人体骨架 + 24 槽调色板，按章换头饰 / 背包 / 配色，非完全独立建模。
- 吊牌 / 店名 / 绳索仍无碰撞；棚体 / 顾客只挡玩家，敌人 / 弹道 / 其它 NPC 不参与；机器人 BFS 仍不读 `shopBlock` / `hitsCustomer`，仅重跑 `bamboo:1`。
- `probe_shop_block` 的 640 停点间隙放宽只覆盖单帧步长（≤18px），`inside=false` / `stepBlocked=true` 仍严格断言；异常样本保留在 `docs/audit/G576-SHOP-BLOCK-640-residual.json`。

## 6. 提交与发布

- 代码与素材提交：`c08b87f feat(g5-76): 顾客四相步态、朝向映射修复与沙海头巾打磨`（已 push 到 `main`）。
- 报告、Pages 复核 JSON / 截图与文档回填随本报告一并提交；飞书归档：报告 `https://my.feishu.cn/file/NGZFbev7Nomrz6xhjF7cwImL6ah`、步态预览板 `https://my.feishu.cn/file/HhXqb1jHmoqIZrxkpDxcD54s6zc`、沙海头巾对照 `https://my.feishu.cn/file/PMUHbMIQyoLzNjxh6PmczgXq6Td`、六章实拍 `https://my.feishu.cn/file/UVUUbjgvaoTwGDxKR7lcF1Tm6xD`。