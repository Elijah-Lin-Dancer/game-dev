# BATCH 83 · G5-45 星火之巅地形套件（B2 收口）

## 结论

飞书归档：<https://my.feishu.cn/file/Xk0ObTOmBo4igMxlolWcAx8JnKh>

终章「星火之巅」（`final`，1 关 1 房 Boss）从「通用石砖底 + 靛紫染色 + 58 颗随机星点 + 4.2× 紫色 aura 光晕」换成专用地形套件：靛青星辉石板地面、16 帧四邻接星辉石台墙体、冷黑墙脚阴影。

**B2「49 关全量地形重做」到此全部收口**：旧堡 / 沙海 / 竹林 / 沉水 / 熔岩 / 终章，六章 49 关都有专属地形套件，不再有章节依赖通用砖面加染色。

同 G5-44，本批顺手停用了会在新地面上变成「巨大紫色光环」的旧 aura 装饰，并把 `audit:terrain-scope` 从 13 项扩到 16 项。

## 素材设计

| 项 | 参数 | 说明 |
|---|---|---|
| 地面 `sky-floor.png` | 256×256，索引色 128 色，4 KB | 3D 只出靛青石纯底（起伏 0.012）；石板缝 / 倒角 / 冷光段 / 星尘 / 云影全在 2D |
| 墙体 `sky-wall.png` | 512×32（16 帧 × 32px） | 帧位 `N\|E\|S\|W`；顶面钉到靛黑 `[26,24,44]`，南侧 9px 立面做四段倒角，砖缝透冷光 |
| 阴影 `sky-shadow.png` | 32×32 RGBA | `rgb(6,6,16)`，顶部 12px 不透明度 96→0 |
| 生成器 | `art-src/g5/sky-terrain.cjs`（seed 7703） | 与前五套同一 builder/sculpt 结构 |
| 渲染 | `art-src/g5/render-sky-terrain.cjs` | 3D 亮度重映射到 `ROCK [46,42,72]` → 石板缝 → 倒角 → 星尘 → 云影 → 墙体；输出量化 128 色（9 KB → 4 KB） |

**三个让画面「读得对」的关键决定**：

1. **石板放大到 64×48，不再用 32×16 的砖**。前五套都是砖，终章只有 1 房，画面里除了 Boss 和符印不该再有第三个抢眼的东西。放大石板 + 稀疏缝，把地面的信息密度压到最低。
2. **墙顶不能只乘亮度系数**。第一版沿用熔岩的做法「原色 × 0.40」，结果墙和地面同出一块 3D 石面，乘完还是同一片色，墙完全读不出来。改成「保留 ±4 的起伏抖动，但整体钉到 `WTOP = [26,24,44]`」，靠色相与明度双差才立住。立面同时做成四段倒角（亮檐口 → 暗线 → 亮立面 → 暗底），补上左墙只有顶面可读的短板。
3. **旧 aura 光晕必须停用**。原 `theme === 'sky'` 分支会在地面上方加一枚 `scale 4.2`、`tint 0xd8c8ff`、`alpha 0.1` 的 aura——在新暗靛地面上就是一圈巨大的紫色光环，和 G5-44 那两个橙色圆环是同一个病。已改为 `if (!fortTerrain)` 才画。

## 运行时接入

| 改动 | 位置 | 说明 |
|---|---|---|
| `TERRAIN_KIT` 增 `final` 项 | `src/scenes/play.js` 顶部 | `{floor:'skyFloor', wall:'skyWall', shadow:'skyShadow', lockTint:0xa8b4dc}`（按 `chapterId` 取，终章 id 是 `final` 而 `theme` 是 `sky`，这正是 G5-42 改键控的原因） |
| 旧紫色 aura 停用 | 约 743 行 | 包一层 `if (!fortTerrain)`，注释写明与 G5-44 橙色圆环同源 |
| 地面染色自动摘除 | 约 691 行 | 现有分支 `if (!fortTerrain && (water\|lava\|sky))` 已走不到 |
| `tools/build.mjs` | `SHEETS` + 尺寸表 | 新增 3 条 SHEETS 与 `[256,256]/[32,32]/[32,32]` |
| `package.json` | scripts | 新增 `shots:sky-terrain` |

## 验收结果

| 项 | 结果 |
|---|---|
| `npm run audit` | 49 关 / 108 屏 / 6 Boss / 35 过渡 全 PASS |
| `npm run smoke` | SMOKE OK |
| `npm run audit:terrain-scope` | **16/16 PASS**（新增 3 项：终章用 `skyFloor`、墙体阴影为 `sky*`、旧紫色 aura 数为 0） |
| `npm run audit:touch-hud` | 960 / 640 / 844 全 OK |
| `npm run audit:touch-flows` | 960 / 640 / 844 全 OK（G5-44 记录的 844 偶发本批未复现） |
| `npm run audit:font` | CHARS 1460 / CMAP 3940 / MISSING 0 |
| `npm run audit:room-props` | 271 房 / 99 功能房 / 162 摆件 / 0 错误，PASS |
| 图集 | **231 KB / 243 切片**（G5-44 时 231 KB / 240 切片，新增 3 张切片被既有空隙吸收，体积零增长） |
| 首屏 | **2054 KB / gzip 844 KB**（超 2.00 MB 目标线 6 KB，未超 2.25 MB 硬上限） |
| 单文件 | `web/game.html` 2156 KB |
| 构建产物 | `dist/game.6880a744.js`、`assets.439db7e2.js`、`sw.js`（`na-b18-58d3bb1d`） |
| Pages 线上复核 | 入口已切到 `game.6880a744.js`；`tools/probe_pages_sky.mjs` 在 `final:1` 取 Boss 房 **1/1 PASS**（`skyFloor` 在、墙体键仅 `skyWall`、阴影 `skyShadow`、`skyHaloCount` 为 0、116 面墙），结果见 `docs/audit/PLAYTEST-SKY-TERRAIN-G5-45-PAGES.json`，线上截图 `docs/revamp/playtest/g545-pages-room.png` |
| 取证 | `tools/shots_sky_terrain.mjs`：960 / 640 × 进房 / 左上墙角 / 开战 2s 后，6 张 |

## 已知限制

1. 终章是「1 关 1 房 Boss」，`bossDaisSky` 那枚直径约 500px 的圆形石台占了画面一半以上，地形只在大厅边缘可见。这是既有关卡美术的构图，不是本批引入；要让地形更可见需要改石台尺寸或房间尺度。
2. 36 号石板是 64×48 固定尺寸，没有 48/56 混排，768 宽的房间正好 12 列，平铺节奏仍能看出来。
3. 左墙只有顶面可读（2.5D 只有南侧有立面），这是六套共用限制；终章靠「顶面靛黑 + 立面四段倒角」把边界做出来，但侧向仍不如南墙立体。
4. 星尘是静态纹理，不闪烁；地面上的 58 颗旧星点仍是 tween 呼吸的，两层点密度叠加时局部略密。
5. 首屏 2054 KB 仍超 2.00 MB 目标线，解法同前批：按章节懒加载图集。

## 证据

- 对照图：`docs/revamp/g5-3d/sky-terrain-sheet.png`（墙体 16 帧 ×3 / 地面 2×2 平铺 / 进房 / 开战 / 墙角 960 视口）
- 素材：`docs/revamp/g5-3d/sky-floor.png`、`sky-wall.png`、`sky-shadow.png`
- 截图：`docs/revamp/playtest/g545-room-{960,640}.png`、`g545-corner-{960,640}.png`、`g545-boss-{960,640}.png`

**改造前**：通用石砖 + `0x7060a8` 靛紫染色 + `0x7a5aff` 加色辉光 + 58 颗随机星点 + 4.2× 紫色 aura 光晕（在新地面上是一圈巨大光环）。
**改造后**：靛青星辉石板 + 稀疏星尘 + 靛黑墙顶，画面只留 Boss 与符印两个焦点。

**线上**：<https://elijah-lin-dancer.github.io/game-dev/> 入口 `game.6880a744.js`，终章星火之巅地形已生效。

## B2 收口

六章 49 关的专属地形套件全部到位：

| 章节 | 套件 | 落地批 |
|---|---|---|
| 旧堡 `fort` | 石砖地面 / 16 帧堡墙 / 墙脚阴影 | G5-3 / 5 / 6 / 7 |
| 沙海 `desert` | 沙地 / 砂岩墙 / 墙脚阴影 | G5-41 |
| 竹林 `bamboo` | 草地 / 竹篱墙 / 墙脚阴影 | G5-42 |
| 沉水 `sunken` | 湿石板 / 叠石墙 / 冷阴影 | G5-43 |
| 熔岩 `lava` | 火山岩 / 断续岩浆缝 / 冷紫墙顶 | G5-44 |
| 终章 `final` | 星辉石板 / 星辉石台 / 冷黑阴影 | G5-45 |
