# BATCH70 · G5-31 旧堡 gate / rest 生活痕迹

**状态**：功能、美术、本地验收、Pages 验收、全量回归已完成；文档提交后工作树保持 clean。  
**范围**：只补旧堡主线 gate / rest 房的环境陈设，不新增房型、不新增交互、不改碰撞与掉落。

## 1. 本轮起点

G5-30 已完成旧堡最深战斗房的重型残骸，但 gate / rest 两类房间仍偏空：

- `gate` 房在 fort 主题下只有 `fortGate` 机关本体，两侧没有环境件；
- `rest` 房在 fort 主题下只有 `fortRest` 篝火，没有铺盖、炊具等“住过人”的痕迹；
- 两类房间的 `decor` 在 G5-30 验收中均为空。

G5-31 的目标是给这两类房间补 **只读环境陈设**，让玩家在拉机关、烤火前能读到“这里曾被驻守 / 扎营”，同时不影响原有交互和走位。

## 2. 交付物

| 类型 | 文件 / 键 | 说明 |
| --- | --- | --- |
| 生成器 | `art-src/g5/fort-camp.cjs` | torch / bedroll / pot 三件，固定 seed |
| 渲染入口 | `art-src/g5/render-fort-camp.cjs` | 64×64 透明 RGBA |
| 源图 | `docs/revamp/g5-3d/fort-camp-{torch,bedroll,pot}.png` | 64×64 |
| 运行时副本 | `assets/01-primary/world/fort-camp-{torch,bedroll,pot}.png` | 64×64 |
| 资源键 | `fortTorch` / `fortBedroll` / `fortCampPot` | `tools/build.mjs` 注册 |
| 总览 | `docs/revamp/g5-3d/fort-camp-contact.png` | 720×270，6,348 B |
| gate 前后对照 | `docs/revamp/g5-3d/fort-camp-gate-before-after.png` | 960×270，135,567 B |

素材均为 ink-studio 3D 像素、透明 RGBA、固定 seed：

| 资源 | 物件 | seed | 透明包围盒（约） |
| --- | --- | ---: | --- |
| `fortTorch` | 门侧立式火把 | 5704 | 26×44 |
| `fortBedroll` | 铺盖卷 | 5702 | 55×38 |
| `fortCampPot` | 三脚吊锅 | 5703 | 44×28 |

## 3. 运行时接入

`src/scenes/play.js` 只加了两处调用：

```js
// gate 分支
if (fortRoom) this.spawnFortGateTorch(room);

// rest 分支
if (fortRoom) this.spawnFortCamp(room);
```

`fortRoom` 仍只指主线旧堡 6 关；`cellar` / `fists` 这类 `fortTheme` 特殊关不新增本批陈设，避免把特殊关的机关房改得过满。

### 3.1 共用落点

新增 `findFortDecorSpot()`：

- 先试每类物件的手工锚点，锚点带小幅随机抖动；
- 锚点全被墙 / props / 已有 decor 占住时，按 16px 网格收集候选；
- 候选先按偏好侧找，再退回全房；
- 安全横带统一限制在 `0.14–0.84 RW`，避免 640 视口下贴左右边裁切；
- `isWallArea(x, y, 34)` 检查墙体；
- 屏幕纵坐标限制 `150` 到 `cam.height - 130`；
- 出生中心 `80×80` 拒绝；
- 距已有 props `<64`、距已有 decor `<84` 拒绝。

### 3.2 gate 房

`spawnFortGateTorch()` 固定放 2 面火把，左 / 右各 1，右面水平翻转。每面：

- `fortTorch`，`scale 0.95`；
- `alpha 0.94`；
- `depth 0.45 + y/10000`；
- 只进 `this.decor`，不进 `this.props`，不占格、不交互。

### 3.3 rest 房

`spawnFortCamp()` 固定放：

- 左侧 `fortBedroll`；
- 右侧 `fortCampPot`。

两件同样只进 `decor`，`scale 0.95`、`alpha 0.94`、`depth 0.45 + y/10000`。`fortRest` 仍是休息房唯一的可交互篝火，位置和交互逻辑沿用既有实现。

## 4. 本地验收

审计：`docs/audit/PLAYTEST-FORT-CAMP-G5-31.json`

| 视口 | 旧堡关卡 | 房间 | gate 房 | rest 房 | torch | bedroll | pot | 新增 decor | errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 960×540 | 6 | 42 | 6 | 12 | 12 | 12 | 12 | 36 | 0 |
| 640×360 | 6 | 42 | 6 | 12 | 12 | 12 | 12 | 36 | 0 |
| 844×390 | 6 | 42 | 6 | 12 | 12 | 12 | 12 | 36 | 0 |
| **合计** | **18** | **126** | **18** | **36** | **36** | **36** | **36** | **108** | **0** |

`passed: true`，`roomErrors: 0`。

自动检查覆盖：

- 每个 gate 房恰好 2 面 `fortTorch`；
- 每个 rest 房恰好 1 件 `fortBedroll` + 1 件 `fortCampPot`；
- 每件新增 decor 的屏幕包围盒都在当前视口内，无左右 / 上下裁切；
- 每件新增 decor 中心点不在墙体内；
- 新增 decor 与 props / 彼此之间满足最小间距；
- 没有新增 props，交互入口仍只来自原有 `fortGate` / `fortRest`。

本地截图共 22 张：

- `docs/revamp/playtest/g531-960-fort-{1..6}-{gate,rest}-*.png`；
- `docs/revamp/playtest/g531-640-fort-2-{gate,rest}-*.png`；
- `docs/revamp/playtest/g531-844-fort-2-{gate,rest}-*.png`；
- `docs/revamp/playtest/g531-before-gate-960.png`。

## 5. Pages 验收

站点：`https://elijah-lin-dancer.github.io/game-dev/`  
审计：`docs/audit/PLAYTEST-FORT-CAMP-PAGES-G5-31.json`

| 视口 | 旧堡关卡 | 房间 | gate 房 | rest 房 | torch | bedroll | pot | 新增 decor | errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 960×540 | 6 | 42 | 6 | 12 | 12 | 12 | 12 | 36 | 0 |
| 640×360 | 1 | 7 | 1 | 2 | 2 | 2 | 2 | 6 | 0 |
| 844×390 | 1 | 7 | 1 | 2 | 2 | 2 | 2 | 6 | 0 |
| **合计** | **8** | **56** | **8** | **16** | **16** | **16** | **16** | **48** | **0** |

`passed: true`，`roomErrors: 0`。Pages 截图共 22 张，文件前缀 `g531-pages-*`。

线上入口：

- `dist/assets.111a2f71.js`（135,742 B）；
- `dist/game.4c1ad41a.js`（404,649 B）；
- `web/atlas/core.png` 226 切片；
- `sw.js` 缓存名 `na-b18-469de68e`。

## 6. 全量回归

| 检查 | 结果 |
| --- | --- |
| `npm run smoke` | 9 / 9 PASS |
| `npm run audit` | 49 / 49 关，108 / 108 屏，6 Boss，35 过渡 |
| `npm run audit:pages` | 6 章 / 36 关 / 36 屏，`passed: true` |
| `npm run audit:font` | `CHARS 1445 / CMAP 3939 / MISSING 0` |
| `npm run audit:font:ui` | `passed: true` |
| `npm run audit:font:single` | `passed: true` |
| `npm run audit:font:pages` | `passed: true`，线上入口已是 `assets.111a2f71.js` / `game.4c1ad41a.js` |
| `npm run audit:font:pwa` | `passed: true`；输出里的 `cache` 字段是脚本硬编码旧值，不代表实际 SW 缓存名 |

## 7. 已知边界

- 64×64 的铺盖卷在 640 视口下仍偏小，轮廓更接近“卷起的布包”而不是完整床铺；这是像素尺寸与不遮挡走位之间的取舍。
- 火把是静态 decor，没有动态光照池、没有交互提示，也不参与碰撞。
- 本批只作用于主线旧堡 `fortRoom`；`cellar` / `fists` 等旧堡主题特殊关保持原状。
- `rest` 房的 `fortRest` 篝火位置沿用既有逻辑，未在本批改动；部分房型会出现“先看到铺盖 / 锅，再向下走看到火”的阅读顺序。
- 自动验收检查屏幕包围盒和墙体中心点，不等同于逐像素人工审美验收。

## 8. 证据索引

- 本地审计：`docs/audit/PLAYTEST-FORT-CAMP-G5-31.json`
- Pages 审计：`docs/audit/PLAYTEST-FORT-CAMP-PAGES-G5-31.json`
- 三件总览：`docs/revamp/g5-3d/fort-camp-contact.png`
- gate 前后对照：`docs/revamp/g5-3d/fort-camp-gate-before-after.png`
- 本地截图：`docs/revamp/playtest/g531-960-*`、`g531-640-*`、`g531-844-*`
- Pages 截图：`docs/revamp/playtest/g531-pages-960-*`、`g531-pages-640-*`、`g531-pages-844-*`
- 功能提交：`29364e9 feat(g5): G5-31 fort gate torch and rest camp props`（已 push）

## 9. 飞书归档

- 报告：https://my.feishu.cn/file/I8Sibc7TloBbgGxK8Phc9mdGnAc
- `file_token`：`I8Sibc7TloBbgGxK8Phc9mdGnAc`
- 覆盖更新时沿用同一 `file_token`，保留原链接。
