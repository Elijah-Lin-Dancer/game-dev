# BATCH 81 · G5-43 沉水神殿地形套件

## 结论

飞书归档：<https://my.feishu.cn/file/At1kbaqVso1LiMxEmGOccmkGnJh>

沉水神殿（`sunken`）8 个固定关从「通用花砖底 + 水蓝染色 + 蓝色叠光」换成 ink-studio 专用地形套件：湿石板可平铺地面、16 帧四邻接叠石墙体、冷色墙脚阴影。三层染色（`setTint(0x9fd8e8)` + 加色辉光层）整体摘除——地面本身就是蓝青石面，不再需要给通用素材套滤镜。

配合本批，图集打包从 `1024` 宽改 `1280` 宽、去掉 1px 间距，把新增一张 256×256 地板带来的 +9 KB 抵掉还倒赚：图集从 220 KB 降到 217 KB，首屏 2039 KB 仍在 2 MB 内。

## 素材设计

| 项 | 参数 | 说明 |
|---|---|---|
| 地面 `sunken-floor.png` | 256×256，索引色 128 色 | 3D 只出连续湿石纯底（起伏 0.006）；砖缝 / 积水 / 苔藓 / 焦散全在 2D |
| 墙体 `sunken-wall.png` | 512×32（16 帧 × 32px） | 帧位 `N\|E\|S\|W`；顶面暗苔青 + 苔斑，南侧 9px 湿石立面 |
| 阴影 `sunken-shadow.png` | 32×32 RGBA | 冷色 `rgb(2,8,12)`，顶部 12px 不透明度 96→0 |
| 生成器 | `art-src/g5/sunken-terrain.cjs`（seed 9377） | 复用 fort/desert/bamboo 的 builder/sculpt 结构 |
| 渲染 | `art-src/g5/render-sunken-terrain.cjs` | 3D 纯底 → 亮度重映射到湿青石色板 → 2D 石砖/水/苔/焦散；输出后调 `quantize-png.cjs` |
| 量化 | `art-src/g5/quantize-png.cjs` | 索引色 PNG，90 KB → 15 KB，像素画视觉无差 |

**三个让画面「读得对」的关键决定**：

1. **砖缝按 8px 段独立决定，不做整行开关**。第一版用「整行哈希」决定这一行画不画缝，结果 30% 的行变成贯穿全屏的直线，整片地面读作黄蓝横条纹布。改成每 8px 一段独立判断后，砖缝才断续自然。
2. **淹水遮罩**：叠一层 5/11 周期值噪声，`>0.44` 的区域连缝都不画。水淹平的地方读作整块大石台，砖缝只在「露出水面」的区域出现——这比「全图均匀砖缝」更像沉没的建筑。
3. **两族色相分工**：地面走蓝青（`[68,104,120]` 基底），墙顶面走苔青（`[40,58,50]`）。2.5D 俯视只有南侧有立面，左右两侧墙只能靠顶面色差读边界；同色相会直接糊成一片（沙海那次踩过，竹林靠压暗解决，沉水靠换色相解决）。

**水下焦散**：两组错相正弦（`sin(x+y·0.55)·sin(y−x·0.32)` 等）叠成 ±8.5% 的亮网，是「这是水底」最便宜的视觉信号。没有它，深色石地只会读作山洞。

## 运行时接入

| 改动 | 位置 | 说明 |
|---|---|---|
| `TERRAIN_KIT` 增 `sunken` 项 | `src/scenes/play.js` 顶部 | `{floor:'sunkenFloor', wall:'sunkenWall', shadow:'sunkenShadow', lockTint:0x8ad0e0}` |
| 地面染色自动摘除 | 约 689 行 | 现有分支是 `if (!fortTerrain && (water\|lava\|sky))`，有套件后走不到，无需改代码 |
| `tools/build.mjs` | `SHEETS` + 尺寸表 | 新增 3 条 SHEETS 与 `[256,256]/[32,32]/[32,32]` |
| `tools/build.mjs` | 图集布局 | `atlasWidth` 1024 → **1280**（装箱更紧，横向多塞一行） |
| `tools/pack_atlas.py` | `PAD = 1` → `PAD = 0` | 引擎 `pixelArt: true`（NEAREST 采样），无需出血边 |
| `package.json` | scripts | 新增 `shots:sunken-terrain` |

## 验收结果

| 项 | 结果 |
|---|---|
| `npm run audit` | 49 关 / 108 屏 / 6 Boss / 35 过渡 全 PASS |
| `npm run audit:terrain-scope` | **10/10 PASS**（新增 3 项：沉水用 sunkenFloor、墙体阴影为 sunken*、地面 tint 为白即未染色） |
| `npm run smoke` | SMOKE OK |
| `npm run audit:touch-hud` | 960 / 640 / 844 全 OK |
| `npm run audit:touch-flows` | 960 / 640 / 844 全 OK |
| `npm run audit:font` | CHARS 1455 / CMAP 3939 / MISSING 0 |
| 图集 | **217 KB / 237 切片**（G5-42 时 220 KB / 234 切片；新增一张地板反而更小） |
| 首屏 | **2039 KB / gzip 829 KB**（2 MB 预算内，余量 9 KB） |
| 单文件 | `web/game.html` 2154 KB，单文件自测通过 |
| 构建产物 | `dist/game.f48b8cbf.js`、`sw.js`（`na-b18-0272ac24`） |
| Pages 线上复核 | 入口已切到 `game.f48b8cbf.js`；`tools/probe_pages_sunken.mjs` 在 sunken:1 / sunken:8 各取一房 **2/2 PASS**（`sunkenFloor` 纹理在、墙体键仅 `sunkenWall`、阴影 `sunkenShadow`、113 面墙），结果见 `docs/audit/PLAYTEST-SUNKEN-TERRAIN-G5-43-PAGES.json`，线上截图 `docs/revamp/playtest/g543-pages-room.png` |
| 取证 | `tools/shots_sunken_terrain.mjs`：960 / 640 × 普通房 / 墙角 / 宝箱房（含开箱前后面板）/ 石龛房 / Boss 房；墙体数 110（普通）/ 113（Boss），墙体键仅 `sunkenWall`、阴影仅 `sunkenShadow` |

## 已知限制

1. 砖缝虽然按段随机，但横向缝每 16px 仍然是一条「同高度」的线，密集视野下仍有一点点横纹节奏；彻底消除需要把砖高做成 12/16/20 混排，属于下一批的地形精修。
2. 墙顶面只能靠色相差（苔青 vs 蓝青）读边界，亮度差不足以独立成立；如果玩家把亮度调很低，边界会变弱。
3. 焦散是静态纹理，不随水流漂移；动态需要 shader 或两层 tileSprite 反向平移，本批没做。
4. 湿石板只有 256×256 一个平铺周期（房间 768×832 约 3×3.2 个周期），空旷大房仔细看仍有重复节奏。

**线上**：<https://elijah-lin-dancer.github.io/game-dev/> 入口 `game.f48b8cbf.js`，沉水神殿 1–8 关地形已生效。

## 证据

- 对照图：`docs/revamp/g5-3d/sunken-terrain-sheet.png`（墙体 16 帧 ×3 / 地面 2×2 平铺 / 改造前 vs 改造后 / 墙角 / 石龛房 / 宝箱房 / Boss 960 / 640 视口）
- 素材：`docs/revamp/g5-3d/sunken-floor.png`、`sunken-wall.png`、`sunken-shadow.png`
- 截图：`docs/revamp/playtest/g543-before-960.png`、`g543-room-{960,640}.png`、`g543-corner-{960,640}.png`、`g543-treasure-{960,640}.png`、`g543-treasure-open-{960,640}.png`、`g543-shrine-{960,640}.png`、`g543-boss-{960,640}.png`

**改造前**：通用花砖（`floorDungeon` 322 帧）叠 `0x9fd8e8` 染色 + 蓝色加色辉光，密度高、颜色假。
**改造后**：湿石板 + 焦散 + 水淹大石台，砖缝断续，苔藓沿缝生长。
