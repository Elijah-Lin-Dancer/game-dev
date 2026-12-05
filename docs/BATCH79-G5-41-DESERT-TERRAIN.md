# BATCH 79 · G5-41 沙海地形套件

## 结论

- 飞书归档：https://my.feishu.cn/file/JJYJb9zybocFxrxjyVFctHuLnCb（file_token `JJYJb9zybocFxrxjyVFctHuLnCb`，version 7715806103618981042）
- Pages：https://elijah-lin-dancer.github.io/game-dev/ ，线上入口 `game.5d0bbfe0.js`，`PLAYTEST-DESERT-TERRAIN-G5-41-PAGES.json` 两项 PASS

沙海遗迹（`desert`）7 个固定关卡从「旧石砖地板 + 染色」换成 ink-studio 专用地形套件：256×256 可平铺沙地、16 帧四邻接砂岩墙体、墙脚阴影。碰撞、门位、刷怪、Boss 台、摆件全部未动，`audit` 49 关 / 108 屏 / 6 Boss / 35 过渡全过。

本批同时处置了上一轮被取证否掉的 G5-40：三套「章节宝箱」在 `bamboo / fort / desert` 里没有 treasure 房可落，已从构建回滚并归档到 `docs/revamp/g5-3d/shelved/`，不进图集、不占切片。

## 为什么做这一批

- B2「49 关全量地形重做」的推进方式是逐章替换：旧堡（G5-3/5/6）已完成，竹林的专属摆件刚补齐（G5-38），石龛与触屏链路已收口（G5-38/39），下一章按顺序与工作量都应轮到沙海。
- 沙海此前只有「石砖底板 + `TINT 0xf2cf9a` + 暖光叠加」的近似写法，地面与旧堡/沉水共用一张 `floorDungeon`，7 关观感靠染色区分，没有自己的地面与墙体。

## 素材设计

| 项 | 参数 | 说明 |
|---|---|---|
| 地面 `desert-floor.png` | 256×256，RGB | 8×8 变体板的连续沙面；主干在 3D 里只做碎石与掉角，大尺度色差、单像素颗粒、风纹全部放在 2D 后处理，避免 3D 色块出现硬边方格 |
| 墙体 `desert-wall.png` | 512×32（16 帧 × 32px） | 帧位 `N|E|S|W`，与旧堡同一几何：厚顶板 + 南侧 11px 砂岩立面；接邻居一侧铺到格边，拼起来连续 |
| 阴影 `desert-shadow.png` | 32×32 RGBA | 顶部 12px 不透明度 92→0，压在下一格地面 |
| 生成器 | `art-src/g5/desert-terrain.cjs`（seed 7311） | 复用 `fort-terrain.cjs` 的 builder/sculpt 结构，只换色板与风化图案 |
| 渲染 | `art-src/g5/render-desert-terrain.cjs` | 1024→256 最近邻；16 帧 512→32 后横排；2D 修面做砖缝、压暗墙顶、北侧亮边 |

调色板方向：沙地走「晒白的夯沙」（`#9c7548 → #f0dcb6` 区间），砂岩墙顶比地面更深一档，保证 32px 下墙是墙、地是地。第一版墙顶过亮与沙地几乎同色，墙读成「浮起的纸片」，改为 2D 压暗 0.60/0.54/0.46 并只给北侧留亮边后解决。

## 运行时接入

| 改动 | 位置 | 说明 |
|---|---|---|
| `TERRAIN_KIT` | `src/scenes/play.js` 顶部 | `fort` / `desert` 两套 `{floor, wall, shadow, lockTint}`；未列主题继续走 `floorDungeon + 染色` |
| `paintFortWalls` → `paintTerrainWalls(wrap, cells, kit)` | 约 644 行 | 图集键参数化，旧堡行为等价 |
| 地面分支 | `paintFloorAndWalls` 约 673 行 | `kit.floor` 直接 `tileSprite`，32px 格子不变 |
| 染色层收窄 | 约 679 行 | `desert` 退出 `TINT/GLOW` 叠加（地面已自带色）；`water / lava / sky` 不变 |
| 贴花透明度 | 约 703 行 | 沙海降到 0.34（地面已有碎石），旧堡仍 0.32 |
| 门锁块 | 约 831 行 | 用 `kit.wall` + `kit.lockTint`（沙海 `0xd9a86e`），旧堡仍 `0xc08a6a` |
| `tools/build.mjs` | `SHEETS` + 尺寸表 | 新增 `desertFloor/desertWall/desertShadow` 三条与 `[256,256] / [32,32] / [32,32]` |

## 验收结果

| 项 | 结果 |
|---|---|
| `npm run audit` | 49 关 / 108 屏 / 6 Boss / 35 过渡全 PASS（含旧堡 6 关走同一参数化路径的回归） |
| `npm run smoke` | SMOKE OK（移动 / 攻击 / 暂停 / 存档 / 触屏摇杆互斥） |
| `npm run audit:touch-hud` | 960 / 640 / 844 三视口 OK |
| `npm run audit:font` | CHARS 1454 / CMAP 3939 / MISSING 0 |
| 图集 | 231 切片 / 213 KB（G5-39 时 231 切片 / 206 KB） |
| 单文件 | `web/game.html` 2147 KB，单文件自测通过 |
| 构建产物 | `dist/game.5d0bbfe0.js`、`dist/assets.185a11cf.js`、`sw.js`（`na-b18-aab8ba99`） |
| 取证脚本 | `tools/shots_desert_terrain.mjs`：960 / 640 × 普通房 / 石龛房 / Boss 房，记录 `theme`、地面帧、`desertWall` / `desertShadow` 键与墙体数量（普通房 110 块、Boss 房 113 块） |

## 已知限制

1. 2×2 内部障碍改用沙岩墙块后，与沙地的明度差比旧堡小，远看仍能认出是「凸起块」，但不如深色石块醒目。若要更强，需单独给障碍一套深色贴图或叠暗色，留作后续批次。
2. 沙面 256px 平铺周期在空旷大房里能看出节奏；已用 8×8 变体 + 低频噪声削弱，未彻底消除。
3. 沙尘气候粒子、光柱仍沿用旧逻辑，本批只换地形，不改粒子。

## G5-40 处置（章节宝箱）

- 取证结论：`bamboo`（5 房 `battle,shrine,shop,rest,boss`）、`fort`（7 房）、`desert`（7 房）的固定模板里都没有 `treasure` 房，只有 `sunken`（第 6 房）与 `lava`（第 7 房）有，且这两章早已有专属箱。
- 因此 `bambooChest / desertChest / fortChest` 三张 96×48 素材在固定主线中不可达，已从 `tools/build.mjs`、`play.js` 的 `CHEST_PROFILE` 回滚；素材与生成脚本归档到 `docs/revamp/g5-3d/shelved/`，等将来真的扩宝箱房时再用。
- 顺带核实：支线 `specialSpec()` 只暴露伪 `chapterId`（`sp_*`）与母章节的 `theme`，所以支线里的石龛 / 宝箱仍回退通用件；若要给支线继承母章专属件，需要单独一批在 spec 上补 `themeChapter`。

## 证据

- 对照图：`docs/revamp/g5-3d/desert-terrain-sheet.png`（墙 16 帧 / 地面 2×2 平铺 / 普通房 / Boss 房 / 石龛房）
- 素材：`docs/revamp/g5-3d/desert-floor.png`、`desert-wall.png`、`desert-shadow.png`
- 截图：`docs/revamp/playtest/g541-room-960.png`、`g541-shrine-960.png`、`g541-boss-960.png`、`g541-room-640.png`、`g541-shrine-640.png`、`g541-boss-640.png`
