# BATCH 80 · G5-42 竹林地形套件

## 结论

飞书归档：<https://my.feishu.cn/file/ERQ4bmlgxos5DPxVEFncWxOKnCh>

竹林村（`bamboo`）5 个固定关卡从「通用草地 tile + 深绿矩形墙」换成 ink-studio 专用地形套件：256×256 可平铺草地、16 帧四邻接竹篱墙体、墙脚阴影。碰撞、门位、刷怪、石龛 / 茶摊 / 竹炉等既有专属件全部未动，`audit` 49 关 / 108 屏 / 6 Boss / 35 过渡全过。

本批顺带补上一条结构性修正：地形套件从「按主题取」改成「按 `chapterId` 取」。竹林的主题是 `field`，而普通地牢（无 `stage` 的自由局）前半段也用 `field`，按主题取会把自由局的草地房误换成竹林。新增 `audit:terrain-scope` 专门守这条边界。

## 素材设计

| 项 | 参数 | 说明 |
|---|---|---|
| 地面 `bamboo-floor.png` | 256×256，RGB | 3D 只出一块连续纯底；色差、草叶、土斑、石子、落竹叶全部在 2D 画 |
| 墙体 `bamboo-wall.png` | 512×32（16 帧 × 32px） | 帧位 `N\|E\|S\|W`；顶面深苔绿，南侧 11px 竹竿立面（8px 一轮 4 根、错位竹节、墙头垂叶） |
| 阴影 `bamboo-shadow.png` | 32×32 RGBA | 顶部 12px 不透明度 92→0 |
| 生成器 | `art-src/g5/bamboo-terrain.cjs`（seed 5147） | 复用 `fort-terrain.cjs` 的 builder/sculpt 结构 |
| 渲染 | `art-src/g5/render-bamboo-terrain.cjs` | 1024→256 最近邻；16 帧 512→32 横排；2D 草叶笔触 / 土斑 / 石子 / 落叶 / 竹竿修面 |

**这一批与沙海的做法差异**：沙海是「3D 出地面细节 + 2D 补色差」，竹林改成「3D 只出纯底、2D 出全部细节」。原因是 3D 小区块（草簇、土斑）在正交俯视下投影成规整矩形，8×8 变体板上会排成点阵，32px 下读起来像贴纸。2D 笔触能画出 3–5px 的草叶和 4–7px 的不规则土斑，密度和形状都可控。

调色过程：3D 纯底实测约 `(160,203,84)`，先整体压到 `(111,141,53)` 的中草绿，再用草叶笔触把亮部提回来，形成「底色暗、草尖亮」的绒面感；墙顶另外压到 `(56,76,38)` 一级深苔绿，否则左右两侧墙（只有顶面、没有立面）会和草地糊在一起。

## 运行时接入

| 改动 | 位置 | 说明 |
|---|---|---|
| `TERRAIN_KIT` 增 `bamboo` 项 | `src/scenes/play.js` 顶部 | `{floor:'bambooFloor', wall:'bambooWall', shadow:'bambooShadow', lockTint:0xa8b870}` |
| 取套件改按章节 | 约 675 行 | `const kit = this.spec ? (TERRAIN_KIT[this.spec.chapterId] || null) : null;`；自由局 `spec=null` 恒为 `null` |
| 草地贴花透明度 | 约 705 行 | 有套件的 `field` 房从 0.4 降到 0.28（新地面自带草叶细节） |
| `tools/build.mjs` | `SHEETS` + 尺寸表 | 新增 `bambooFloor / bambooWall / bambooShadow` 与 `[256,256] / [32,32] / [32,32]` |
| `package.json` | scripts | 新增 `audit:terrain-scope`、`shots:bamboo-terrain` |

## 验收结果

| 项 | 结果 |
|---|---|
| `npm run audit` | 49 关 / 108 屏 / 6 Boss / 35 过渡全 PASS |
| `npm run audit:terrain-scope`（新） | 7/7 PASS：自由局无套件、自由局墙体无章节件、竹林命中 bamboo、沙海仍 desert、旧堡仍 fort |
| `npm run smoke` | SMOKE OK |
| `npm run audit:touch-hud` | 960 / 640 / 844 全 OK |
| `npm run audit:touch-flows` | 960 / 640 / 844 全 OK |
| `npm run audit:font` | CHARS 1455 / CMAP 3939 / MISSING 0 |
| 图集 | 234 切片 / 220 KB（G5-41 时 231 切片 / 213 KB） |
| 单文件 | `web/game.html` 2157 KB，单文件自测通过 |
| 构建产物 | `dist/game.b8839392.js`、`sw.js`（`na-b18-df724486`） |
| Pages 线上复核 | 入口已切到 `game.b8839392.js`；`tools/probe_pages_bamboo.mjs` 在 bamboo:1 / bamboo:4 各取一房，2/2 PASS（`bambooFloor` 纹理存在、墙体键仅 `bambooWall`、阴影 `bambooShadow`、113 面墙），结果见 `docs/audit/PLAYTEST-BAMBOO-TERRAIN-G5-42-PAGES.json`，线上截图 `docs/revamp/playtest/g542-pages-room.png` |
| 取证脚本 | `tools/shots_bamboo_terrain.mjs`：960 / 640 × 普通房 / 墙角 / 石龛房（含三选一面板前后）/ Boss 房，记录 `bambooWall` / `bambooShadow` 与墙体数量（普通房 110、Boss 房 113） |

## 已知限制

1. 2.5D 俯视只有朝南的墙面有立面，左右两侧墙只能靠「顶面比草地暗两档」来读边界；竹林顶面是深苔绿，边界可辨但不如旧堡石墙醒目。
2. 竹篱立面在 32px 格子里是「4 根竖竿 + 错位竹节」，远看偏规整，接近竹排/篱笆而不是自然竹林；如果要更野，需要单独一批做「竹丛 + 藤蔓」的立体摆件。
3. 草地 256px 平铺周期在空旷大房仍能看出节奏，已用 8×8 变体与三层噪声削弱，未彻底消除。
4. 竹林 5 关的房型是 `battle, shrine, shop, rest, boss`，本批只换地形，石龛 / 茶摊 / 竹炉 / Boss 台仍用 G5-38 / G5-17 / G5-18 / G5-22 的专属件。

**线上**：<https://elijah-lin-dancer.github.io/game-dev/> 入口 `game.b8839392.js`，竹林 1–4 关地形已生效。

## 证据

- 对照图：`docs/revamp/g5-3d/bamboo-terrain-sheet.png`（墙体 16 帧 / 草地 2×2 / 改造前 vs 改造后 / 房间拼接 / Boss 房 / 左上墙角）
- 素材：`docs/revamp/g5-3d/bamboo-floor.png`、`bamboo-wall.png`、`bamboo-shadow.png`
- 截图：`docs/revamp/playtest/g542-before-960.png`、`g542-room-960.png`、`g542-corner-960.png`、`g542-shrine-panel-960.png`、`g542-shrine-960.png`、`g542-boss-960.png` 及对应 640 版
