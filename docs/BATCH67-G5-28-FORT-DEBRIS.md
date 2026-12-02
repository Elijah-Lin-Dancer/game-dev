# BATCH67 · G5-28 旧堡战斗房地面杂物

日期：2026-12-02
状态：本地 6 关 × 3 视口、特殊关回归、构建、`smoke`、全量 `audit`、Pages 线上复核均通过；功能已提交并推送，在线构建已切换到 G5-28。
前序：BATCH66 / G5-27（特殊关通用试炼符印）

## 1. 本轮目标

G5-25 / G5-26 / G5-27 把 Boss 房补成了“石台 + 符印”的完整构图，但旧堡普通 / 精英战斗房仍然只有棕砖地面、少量 2×2 障碍和红色刮痕。玩家反复经过这些空房时，场景缺少“这里打过仗、住过人、被反复踩过”的生活痕迹。

G5-28 只处理这一类房间：

- 在旧堡普通战斗房、精英战斗房增加低矮地面杂物；
- 杂物不占 32px 碰撞格、不进入 `this.props`、不参与 `nearestProp` / 交互扫描；
- 不改刷怪、门锁、Boss 状态机、奖励、存档或特殊规则；
- 不碰 `rest / gate / boss / shop / treasure` 等已有专属构图的房间。

范围选择上，`fortTheme` 同时覆盖主线旧堡和 `cellar / fists` 这类旧堡主题特殊关；`fortRoom` 仍只负责原有 `gate / rest` 专属件判定，避免把 G5-7 的作用域改坏。

## 2. 新美术：四件套

四件均为 ink-studio 3D 像素、透明 RGBA、64×64、固定 seed。

| 资源键 | 物件 | seed | 源图 | 大小 |
| --- | --- | ---: | --- | ---: |
| `fortDebrisBlade` | 断矛 / 断刃 + 散落铁片 | 5501 | `docs/revamp/g5-3d/fort-debris-blade.png` | 523 B |
| `fortDebrisChain` | 半埋锈铁链圈 + 钩子 | 5502 | `docs/revamp/g5-3d/fort-debris-chain.png` | 572 B |
| `fortDebrisHelm` | 压扁裂盔 + 护手残片 | 5503 | `docs/revamp/g5-3d/fort-debris-helm.png` | 550 B |
| `fortDebrisRubble` | 塌砖 / 碎砖堆 + 烧黑梁 | 5504 | `docs/revamp/g5-3d/fort-debris-rubble.png` | 433 B |

生成器：`art-src/g5/fort-debris.cjs`
渲染入口：`art-src/g5/render-fort-debris.cjs`

共同参数：

- 相机：`dist 2.9`、`pitch 0.78`、`target y 0.12`；
- 细节：`detail 17`（铁链 `16`）、`dither 0.18`、`radius 3`；
- 调色板 30 色：冷灰铁、暗砖、锈红、少量黄铜 / 余烬；
- 低矮轮廓，不出现高杆、火光、可交互提示或大块投影。

四件套总览：`docs/revamp/g5-3d/fort-debris-contact.png`（744 × 222，5,795 B）。
空房基线 / 战斗房对照：`docs/revamp/g5-3d/fort-debris-before-after.png`（1236 × 378，201,597 B）。

## 3. 运行时接入

`src/scenes/play.js`：

- 新增 `this.decor = []`，在构造与 `enterRoom` 时重置；
- `spawnRoomProps()` 末尾按主题分流：
  - `fortRoom = this.spec && this.spec.chapterId === 'fort'`；
  - `fortTheme = this.spec && this.spec.chapter && this.spec.chapter.theme === 'fort'`；
  - `fortTheme && (room.type === 'battle' || room.type === 'elite')` → `spawnFortDebris(room)`；
- `fortRoom` 继续只用于原有 `gate / rest` 的 `fortGate / fortRest` 判定；
- `fortTheme` 额外覆盖 `cellar / fists`，这两类特殊关的普通战斗房也能读到旧堡生活痕迹。

`spawnFortDebris(room)`：

| 项 | 规则 |
| --- | --- |
| 数量 | 首房 `1`；普通战斗房最多 `2`；精英房最多 `3` |
| 去重 | 同房间用 `picked` 排除已选变体 |
| 固定锚点 | `[0.28,0.60]`、`[0.70,0.50]`、`[0.30,0.48]`、`[0.68,0.60]`，以房间宽高换算 |
| 抖动 | x ±18、y ±12 |
| 拒绝条件 | `isWall(x,y,30)`；距玩家出生中心 `<70`；距已有 `props` `<66`；距已有 decor `<92` |
| 缩放 | blade `1.16`、chain `1.06`、helm `0.96`、rubble `1.08` |
| alpha | `0.94` |
| 深度 | `0.46 + y/10000`，加入 `roomWrap`，随机 `setFlipX` |
| 碰撞 / 交互 | 不加入 `this.props`，不占格，不参与 `nearestProp` |

`__dbg.decor` 暴露 `{k,x,y,s}`，用于逐房验收。

`tools/build.mjs`：

- 新增 `fortDebrisBlade / fortDebrisChain / fortDebrisHelm / fortDebrisRubble` 四个资源键；
- `FRAME` 均为 `[64,64]`；
- 图集切片 `216 → 220`。

`assets/CREDITS.md` 新增四件套署名。

## 4. 本地验收

脚本：`/tmp/test-fort-debris-g528.mjs`
记录：`docs/audit/PLAYTEST-FORT-DEBRIS-G5-28.json`

结果：

- `passed:true`
- `fortRuns:18`
- `specialRuns:2`
- `errors:[]`
- `fortRoomErrors:0`
- `specialRoomErrors:0`
- `nonFortErrors:0`

### 4.1 旧堡 6 关 × 3 视口

| 视口 | 关卡样本 | 房间检查 | 杂物实例 | 结果 |
| --- | ---: | ---: | ---: | --- |
| 960×540 | 6 | 42（6 关全部房间） | 30 | PASS |
| 640×360 | 6 | 12（每关代表战斗房） | 12 | PASS |
| 844×390 | 6 | 12（每关代表战斗房） | 11 | PASS |
| 合计 | 18 | 54 | 53 | PASS |

每个 960 战斗房逐项检查：

- 资源类型、期望数量、变体 key、缩放、alpha、`visible`、`depth < 1`；
- 不压墙（`isWall(x,y,8)` false）；
- 不压已有摆件（距离 `<60` 视为压叠）；
- `rest / gate / boss / shop / treasure` 必须 0 杂物。

数量分布：

- 首房 1 件；
- 普通战斗房 2 件为上限，落点被占时允许 1 件；
- 精英房 3 件；
- 非战斗房 0 件。

`fort:4` 的 844 普通战斗房最终只落 1 件，仍在 `1–2` 允许区间内，验收未报错；960 / 640 同房均为 2 件。

### 4.2 特殊关覆盖

| 特殊关 | 检查房间 | 杂物实例 | 结果 |
| --- | ---: | ---: | --- |
| `sp_cellar` | 3（2 战斗 + 1 Boss） | 3 | PASS |
| `sp_fists` | 4 个战斗房 + 1 Boss | 7 | PASS |
| `sp_fists` 临时精英房 | 同房改 `elite` 复核 | 3 | PASS |

`fists` 额外把 room 2 临时改成 `elite`，验证 3 件套；截图 `g528-special-fists-elite-960.png`。

### 4.3 非旧堡回归

`bamboo:2` 所有房间均 0 杂物，截图 `g528-bamboo-clean-960.png`。说明 `fortTheme` 没有漏到竹林。

### 4.4 截图

正式截图共 22 张：

- `g528-fort-{1..6}-battle-960.png`（6）
- `g528-fort-{1..6}-battle-640.png`（6）
- `g528-fort-{1..6}-battle-844.png`（6）
- `g528-special-cellar-960.png`、`g528-special-fists-960.png`、`g528-special-fists-elite-960.png`（3）
- `g528-bamboo-clean-960.png`（1）

人工观察：

- 960 下普通房能读到 1–2 处小型杂物，和棕砖、刮痕、2×2 障碍有区分；
- 640 / 844 下杂物不裁切、不压 HUD，但细节明显变小；
- 玩家出生中心 70×70 区域已排除，未再出现“杂物放在玩家脚下”；
- 杂物保持低对比，不抢玩家 / 敌人 / 可交互物。

## 5. 构建与全量回归

- `node tools/build.mjs --single`
- 首屏 `2012 KB / 2.00 MB`，gzip `807 KB`
- `dist/assets.9d455226.js` 135,363 B / 132 KB
- `dist/game.16d611ed.js` 400,470 B / 391 KB
- 图集 `web/atlas/core.png` 206,224 B / `220` 切片
- 单文件 `web/game.html` 2,172,288 B（约 2,121 KB）
- `sw.js` `na-b18-dac11eca`
- `index.html` entry：`./dist/assets.9d455226.js` / `./dist/game.16d611ed.js`
- `npm run smoke`：9 项 PASS，`SMOKE OK`
- `npm run audit`：`49/49` 关、`108/108` 屏、`6` Boss、`35` 过渡，`AUDIT OK`
- `npm run audit:font`：`CHARS 1442 / CMAP 3939 / MISSING 0`，`GLYPHS OK`
- `npm run audit:font:single`：`passed:true`
- `npm run audit:font:ui`：960 / 640 / 844 均 `passed:true`

`npm run audit` 保留既有提示 `WARN dist entry not the G4-9 hash`；不是本轮失败项。

## 6. Pages 线上复核

功能提交 `506b0dc` 推送后，Pages 线上入口已切换为：

- `./dist/assets.9d455226.js`
- `./dist/game.16d611ed.js`

`npm run audit:pages`：

- `passed:true`
- entry 6 章 / 36 关 / 6 Boss / 36 屏
- `stage` 为 `lava:9`，10 房
- `world` 为 `mire-6`
- `errors:[]`

`npm run audit:font:pages`：

- 960 / 640 / 844 均通过
- 线上字体 `133856 B`
- `passed:true`

`npm run audit:font:pwa`：

- 在线 SW 接管，断网标题 / 地图字体正常
- `passed:true`

旧堡线上专项记录：`docs/audit/PLAYTEST-FORT-DEBRIS-PAGES-G5-28.json`

| 组 | 关卡 | 房间检查 | 杂物实例 | 结果 |
| --- | ---: | ---: | ---: | --- |
| 旧堡 6 关 × 960 | 6 | 42 | 29 | PASS |
| `cellar / fists` × 960 | 2 | 8 | 10 | PASS |
| 合计 | 8 | 50 | 39 | PASS |

- `passed:true`、`errors:[]`；
- 线上 entry 与本地一致；
- 线上 `fort:5` 的一个战斗房落 1 件，其余符合 `1–2` 区间；
- 截图：`docs/revamp/playtest/g528-pages-fort-{1..6}-960.png`（6 张）。

## 7. 已知边界

- 四件套是 64×64 低对比地面件；640 / 844 下只能读到轮廓，不适合承担强叙事或远距离识别。
- 普通战斗房“最多 2 件”，落点被已有 props / 其它 decor / 出生中心占满时允许 1 件；不是硬性双件。
- 仅覆盖 `battle / elite`；`rest / gate / boss / shop / treasure` 保持 0 杂物。
- `cellar / fists` 通过 `theme === 'fort'` 自动获得杂物；这是本轮范围选择。若未来只想让主线旧堡生效，应收窄为 `chapterId === 'fort'`。
- 杂物不占碰撞格，不影响走位、攻击、刷怪、门锁或存档；也没有交互提示。
- 线上只复核 960 的 6 个旧堡关卡 + 2 个特殊关；640 / 844 线上没有逐关复跑，本地 18 个关卡样本已覆盖。
- `audit:font:pwa` 的 `online.cache` 字段是脚本硬编码旧值，不能拿来判断线上 SW 实际缓存；线上 `sw.js` 实测为 `na-b18-dac11eca`。

## 8. 提交与产物

- 功能提交：`506b0dc feat(g5): G5-28 fort battle room debris`
- 远端：`https://github.com/Elijah-Lin-Dancer/game-dev.git`，分支 `main`
- Pages：`https://elijah-lin-dancer.github.io/game-dev/`
- 线上 entry：`./dist/assets.9d455226.js` / `./dist/game.16d611ed.js`
- 本地 SW：`na-b18-dac11eca`

关键产物：

- `art-src/g5/fort-debris.cjs`
- `art-src/g5/render-fort-debris.cjs`
- `docs/revamp/g5-3d/fort-debris-{blade,chain,helm,rubble}.png`
- `assets/01-primary/world/fort-debris-{blade,chain,helm,rubble}.png`
- `docs/audit/PLAYTEST-FORT-DEBRIS-G5-28.json`
- `docs/audit/PLAYTEST-FORT-DEBRIS-PAGES-G5-28.json`
- `docs/revamp/g5-3d/fort-debris-contact.png`
- `docs/revamp/g5-3d/fort-debris-before-after.png`

飞书归档：https://my.feishu.cn/file/V9mUbZWiuoca8hxuF3Qc2RiinCg
