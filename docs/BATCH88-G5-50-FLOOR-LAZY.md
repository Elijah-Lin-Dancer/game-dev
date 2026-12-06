# BATCH 88 · G5-50 六章地板按章懒加载：首屏第一次压到 2.00 MB 以内

## 结论

飞书归档：https://my.feishu.cn/file/NgILbfNNEomhfdx6ivNcEBG1nGb

首屏预算从 B2 收口后的 **2056 KB 降到 2026 KB**，第一次低于自订的 2.00 MB 目标线（gzip 845 → 815 KB）。做的是 BACKLOG 里写的那条「把地形类大图拆成按章节懒加载」，但这批只拆了**六张 256×256 地面板**（合计 127 KB）：

- 六章地板不再打进 `web/atlas/core.png`，改成 `web/atlas/floor-<chapter>.png`；进哪一章才拉哪一张（3.4–57 KB）。
- 图集从 232 KB / 246 切片降到 **201 KB / 240 切片**；首屏关键文件 2026 KB。
- 离线不破：SW 安装时仍预缓存六张地板（后台下载，不挡首屏）；断网重开，竹林地板照样在。
- 网络失败不花屏：地板加载失败自动退回通用石砖，墙体与阴影仍是章节专属件。

同时修掉一个会丢关卡的小坑：`scene.restart()` 原来不带参数，重开时 `create()` 拿不到 `stage`，会把章节关退化成自由局。现在 `restart()` 显式带回 `{char, stage, difficulty}`，`init()` 也兜一层「沿用当前关」。

## 为什么只降了 30 KB，不是 127 KB

六张地板单独放是 127 KB，但打进同一张 1280 宽调色板 PNG 时压缩率很高——整张图集只从 232 KB 掉到 201 KB。所以：

| 指标 | 改前 | 改后 |
|---|---|---|
| 首屏关键文件 | 2056 KB | **2026 KB** |
| 首屏 gzip | 845 KB | **815 KB** |
| 图集 | 232 KB / 246 切片 | 201 KB / 240 切片 |
| 首屏要等的字节 | 含六章地板 | **只等共享件，地板进章再拉** |

真正的好处是**首屏不再等那 127 KB**：竹林 36 KB、沙海 57 KB 这种「一章一张」的重图，现在只有进到那一章才下载；代价是这一章第一次进房多一次 3–57 KB 的小请求（本地实测 20–60ms，有 SW 缓存后为 0）。

## 六张地板

| 章节 | 文件 | 大小 |
|---|---|---|
| 竹林村 | `floor-bamboo.png` | 36.4 KB |
| 沙海遗迹 | `floor-desert.png` | 57.0 KB |
| 沉水神殿 | `floor-sunken.png` | 15.1 KB |
| 熔岩地心 | `floor-lava.png` | 11.3 KB |
| 星火之巅 | `floor-final.png` | 3.7 KB |
| 旧堡 | `floor-fort.png` | 3.4 KB |

## 实现要点

1. **构建**：`tools/build.mjs` 把六张地板从 `img`（图集输入）里拿出来，单独复制到 `web/atlas/floor-<id>.png`；SW 版本号把地板哈希一起算进去（换图必换缓存）；单文件版把六张地板以 data URL 内联进 `ASSET_DATA.floors`。
2. **运行时**：`Play.init()` 先算 `spec`，`preload()` 只 `this.load.image('floor-<chapter>', ...)` 这一张；`create()` 复用 `init` 的结果。单文件模式走 `ASSET_DATA.floors`。
3. **兜底**：`kitFloorReady = textures.exists(kit.floor)`，缺图就用通用石砖；`fortTerrain` 仍按 `kit` 判定，墙体和旧染色分支不受影响。
4. **PWA**：`CORE` 预缓存列表加入六张地板；缓存名 `na-b18-188da086`。

## 验收

| 项 | 结果 |
|---|---|
| `npm run build` 首屏预算 | **2026 KB / 2.00 MB**，无警告 |
| `npm run audit` | 49 关 / 108 屏 / 6 Boss / 35 过渡全过（`AUDIT OK`） |
| `npm run audit:terrain-scope` | 17 项全 PASS（六章地板键改为 `floor-*`） |
| `npm run audit:touch-flows` | 960 / 640 / 844 全 PASS |
| `npm run smoke` | SMOKE OK |
| 六章懒加载探针 | 6/6 PASS：每章只请求自己那张地板、纹理命中、`scene.restart()` 后仍在本关 |
| 断网兜底 | PASS：拦掉 `floor-bamboo.png` 后地板退回通用石砖，墙体仍 `bambooWall`，无报错 |
| 单文件版 | 2305 KB，`file://` 进熔岩房地板正常 |
| PWA 离线 | 首访装 SW → 断网 → 进竹林，地板从缓存加载成功 |

证据：`docs/audit/G550-FLOOR-LAZY.json`、`G550-AUDIT-FINAL.log`；实机截图 `docs/revamp/playtest/g550-{bamboo,fort,desert,sunken,lava,final}-floor-960.png`、`g550-bamboo-floor-fallback-960.png`、`g550-single-lava-960.png`、`g550-pwa-offline-bamboo-960.png`。

## 已知限制

- **2.00 MB 只赢 22 KB，余量很薄**。剩下的固定大头是 Phaser 1154 KB、`game.js` 404 KB、字体 131 KB、共享图集 201 KB；下一步还能拆的是 7 张 Boss 石台（约 56 KB）与 7 张符印（约 28 KB），以及继续按章拆章节专属摆件。真正的大头得从引擎与逻辑包下手，不是美术。
- **SW 首访后仍会在后台预缓存 127 KB 地板**（为了离线完整）。如果只追求首屏字节、接受「没进过的章节离线不可玩」，可以把这六张从 `CORE` 里拿掉，让它们只走运行时缓存。
- **支线仍不继承母章地形与专属件**（`sp_*` 的 `chapterId` 是伪 id），这批没动；`themeChapter` 仍是独立一批。
- 首次进章会多一次地板请求；弱网下进房可能多等 100–300ms（有 loading 过渡遮着，未单独做地板进度条）。

## 改动文件

- `tools/build.mjs`：地板拆出图集、复制 `floor-*.png`、SW 预缓存与版本哈希、单文件内联、预算日志
- `src/scenes/play.js`：`TERRAIN_KIT` 地板键改 `floor-*`；`init/preload` 按章加载；缺图兜底；`restart()` 带回关卡
- `tools/check_terrain_scope.mjs`：地板断言改新纹理键
- `tools/probe_floor_lazy.mjs`：新增（六章 + 断网兜底）
- 产物：`web/atlas/floor-*.png`、`web/atlas/core.png`、`dist/game.dc262ea2.js`、`sw.js`

## 线上

- 部署：`game.dc262ea2.js` / `assets.b10724e7.js` / SW `na-b18-188da086`（Pages 已换新）。
- 复核：`BASE_URL=https://elijah-lin-dancer.github.io/game-dev SKIP_FALLBACK=1 node tools/probe_floor_lazy.mjs` → **6/6 PASS**，每章只请求自己那一个 `floor-<ch>.png`，`textures.exists` 为真、帧名 `__BASE`、死亡重开仍留在本章；无 pageerror。证据 `docs/audit/PLAYTEST-FLOOR-LAZY-G5-50-PAGES.json`、截图 `docs/revamp/playtest/pages/g550-*-floor-960.png`。
- 顺带修了探针两处：Pages 不能带 `--no-proxy-server`（否则连不上），已按 BASE_URL 自动判断；断网兜底在线上会被 SW 拦掉，加 `SKIP_FALLBACK=1` 跳过。
