# BATCH111 · G5-73 引擎分包（B5 第三阶段：Phaser 精简构建）

> 2026-12-18 · 《归途：星火之章》G5「美术 + 可玩性」第 73 步
> 收口 B5「首屏预算（2.00 MB 目标线）」：把 Phaser 引擎从 1154 KB 拆成按实际用法裁剪的 725 KB 精简包。

## 1. 本轮目标

BATCH88 / BATCH89 已把地板、Boss 石台 / 符印拆成按章懒加载，首屏 1998 / 2048 KB 只剩约 50 KB。本轮只做引擎：

1. 不再用官方全量 `phaser.min.js`（3.80.1，1154 KB），改为从 `phaser@3.80.1` 源码按本作实际用法裁剪、用 esbuild 打成单个 IIFE 的 `web/vendor/phaser.min.js`。
2. 构建脚本 `tools/build_phaser.mjs`（`npm run build:engine`）可复现：把用到的模块清单写在脚本里，源码来自 devDependency `phaser@3.80.1`，产物入库，`npm run build` 不需要重建引擎。
3. 顺手修两处构建问题：字体子集每次写入当前时间导致 `web/fonts/game.woff2` 字节漂移；Service Worker 版本没算引擎与字体 hash（缓存优先会拿到旧引擎）。
4. 不动任何游戏逻辑、美术、数据；验收沿用现有 9 项冒烟 + 全量审计 + 12 套探针 + Pages 复核。

## 2. 实现

### 2.1 保留 / 裁掉的 Phaser 模块

| 类别 | 保留（本作实际用到） | 裁掉（确实未用） |
|---|---|---|
| 核心 | Scene / Game / Scale / Textures / Loader / Animations / Tweens / Time / Cameras / Sound / Input / Cache / Renderer / Plugins / Events / Structs / Math / Geom / Display.Color / BlendModes / FX / Data | — |
| 对象 | Image、Sprite、Text、TileSprite、NineSlice、Container、Graphics、Particles(ParticleEmitter)、Shape（Rectangle / Ellipse / Arc·circle / Triangle）及对应 Factory | BitmapText、DynamicBitmapText、Video、DOMElement、Blitter、Rope、RenderTexture、Layer、Zone、Group、Mesh、Shader、PointLight、Plane、Extern、PathFollower |
| 系统 | — | Physics（Arcade / Matter / Impact 全裁）、Tilemaps、Actions、Curves、DOM |
| Loader | 仅 `image`、`audio` 两种 FileType（本作只调 `this.load.image` / `this.load.audio`） | 其余 20 余种 FileType（atlas / spritesheet / json / tilemap / video / bitmapFont …） |
| 命名空间 | `Geom.Rectangle` + `Geom.Intersects.RectangleToRectangle`、`Display.Color.HexStringToColor`、`Math`（全量：Config 引用了 `Math.RND`） | `Phaser.Utils`、`Phaser.Actions`、`Phaser.Curves` 等未用导出 |

- 入口清单写在 `tools/build_phaser.mjs` 顶部注释里；`src/` 源码新增任何 Phaser 用法（例如 `add.group`、`physics`、`BitmapText`）前先核对清单，缺模块就补进 `ENTRY` 后重跑 `npm run build:engine`。
- 构建时同样把官方 webpack DefinePlugin 的 8 个标志替换成字面量（`CANVAS_RENDERER/WEBGL_RENDERER=true`、`WEBGL_DEBUG/PLUGIN_3D/PLUGIN_CAMERA3D/PLUGIN_FBINSTANT=false`、`EXPERIMENTAL/FEATURE_SOUND=true`），共替换 52 个源文件。
- 产物用 esbuild `format=iife, globalName=Phaser, minify=true, target=es2020`（官方为 webpack UMD），顶层 `var Phaser = ...` 与原先全局 `Phaser` 用法一致；文件头保留 Phaser MIT 版权声明；脚本里校验源码版本必须是 3.80.1。
- Phaser 自家 `src/structs/RTree.js` 有 3 处重复键（上游源码既有），esbuild 会告警，构建脚本把日志级别设为 `error` 避免每次刷屏。

### 2.2 可复现与缓存

- `tools/build_phaser.mjs`：复制 `node_modules/phaser/src` 到临时目录 → 替换构建标志 → 写入自定义入口 → esbuild 打包 → 写回 `web/vendor/phaser.min.js` → 清理临时目录；连跑两次产物 sha1 一致（`fbbac38289`）。
- `tools/subset_font.py`：`font.recalcTimestamp = False`，不再在保存时改写 `head.modified`；连跑两次 `web/fonts/game.woff2` 的 sha256 一致。因保留的是源字体的固定时间戳，压缩后字节从 133,884 → 134,020 B（+136 B），字形覆盖不变（1514 字符 / 缺 `≈` 为既有问题）。
- `tools/build.mjs`：`swVersion` 除 assets / game / core / 地板 / 石台外，新增引擎与字体 sha；本批缓存名 `na-b18-51119a07` → `na-b18-1e387a5f`，旧 `na-b18-*` 缓存在 activate 时清掉。
- `package.json`：新增 `build:engine` 脚本与 devDependency `phaser@3.80.1`（仅重建引擎时需要 `npm install`；日常 `npm run build` 直接读入库的 `web/vendor/phaser.min.js`）。

## 3. 体积

| 项 | BATCH110 | BATCH111 | 变化 |
|---|---:|---:|---:|
| 引擎 `web/vendor/phaser.min.js` | 1,181,917 B / 1154 KB | **742,494 B / 725 KB** | **−439,423 B（−37.2%）** |
| 引擎 gzip | 313,864 B / 307 KB | **206,129 B / 201 KB** | −107,735 B |
| 首屏合计 | 2,046,310 B / 1998 KB | **1,607,023 B / 1569 KB** | **−439,287 B** |
| 首屏 gzip | 778 KB | **673 KB** | −105 KB |
| 2.00 MB 余量 | 约 50 KB | **约 479 KB** | +429 KB |
| 单文件 `web/game.html` | 2,424,712 B / 2368 KB | **1,985,509 B / 1939 KB** | −439,203 B |
| 逻辑 `dist/game.604d0751.js` | 428,244 B | 428,244 B | 0 |
| 素材数据 `dist/assets.2973b62c.js` | 137,219 B | 137,219 B | 0 |
| 字体 `web/fonts/game.woff2` | 133,884 B | 134,020 B | +136 B（固定时间戳） |
| 图集 `web/atlas/core.png` | 162,956 B / 249 切片 | 162,956 B / 249 切片 | 0 |
| SW 缓存名 | `na-b18-51119a07` | **`na-b18-1e387a5f`** | 纳入引擎 + 字体 sha |

- 首屏分项：index.html + manifest + 引擎 725 KB + 字体 131 KB + 图集 159 KB + assets 134 KB + game 418 KB。
- 引擎 725 KB 仍是首屏第一大头；剩余大头变为 引擎 725 / 逻辑 418 / 图集 156 / assets 134 / 字体 131 KB。

## 4. 验收

### 4.1 本地冒烟 + 全量审计

- `node tools/smoke.mjs`：**9/9**（Title / story 9 / chars 3、Title→Map、Map→Select、Select→Play、WASD、攻击、暂停恢复、存档、触屏攻击 / 摇杆互斥）——`SMOKE OK`。
- `node tools/audit_full.mjs`：49/49 关、108/108 屏、6/6 Boss、35/35 过渡——**AUDIT OK**（`docs/audit/FULL-AUDIT.json`）。

### 4.2 本地 12 套探针

| 套件 | 960 | 640 | 单文件 | 结果 |
|---|---:|---:|---:|---|
| 五章商店 | 5/5 | 5/5 | 5/5 | 15/15 |
| 五章售罄离场 | 5/5 | 5/5 | 5/5 | 15/15 |
| 通用小摊 | 1/1 | 1/1 | 1/1 | 3/3 |
| 摊位边界 | 6/6 | 6/6 | 6/6 | 18/18 |

- JSON：`docs/audit/G573-{MAIN-SHOP,SOLD,GENERIC-SHOP,SHOP-BLOCK}-{960,640,SINGLE}.json`。
- 截图：960 `docs/revamp/playtest/g573-*`、640 `640/g573-*`、单文件 `single/g573s-*`（各 72 张，含商店 / 售罄 / 绕摊 / 摊位边界）。
- 人工抽查 960 竹林商店截图：HUD、招牌、货架、价签、角色、对话 / 面板、遮罩与 BATCH110 一致。

### 4.3 构建可复现

- 连续执行两次 `npm run build`：`web/vendor/phaser.min.js`、`web/fonts/game.woff2`、`sw.js`、`web/game.html` 字节完全相同（sha1 不变）；第二次构建不再改写任何产物。
- 单独重建引擎两次：`node tools/build_phaser.mjs` 两次输出 sha1 均为 `fbbac38289`。

### 4.4 字形审计

`python3 tools/audit_glyphs.py`：`CHARS 1514 / CMAP 3943 / MISSING 1`，仅 `≈(U+2248)`。与 BATCH110 相同（HEAD 全量引擎时期的字体同样缺该字符），非本批回归。

### 4.5 Pages 线上复核

`main` 推送后 Pages 约 65s 从旧版 SW `na-b18-51119a07` / 引擎 1,181,917 B 切到 `na-b18-1e387a5f` / 引擎 742,494 B；逻辑仍是 `game.604d0751.js`、素材 `assets.2973b62c.js`（哈希不变）。

| 套件 | 960 线上 | 单文件线上 | 证据 |
|---|---:|---:|---|
| 五章商店 | **5/5** | **5/5** | `docs/audit/PLAYTEST-G573-MAIN-SHOP-{PAGES,SINGLE-PAGES}.json` |
| 五章售罄离场 | **5/5** | **5/5** | `docs/audit/PLAYTEST-G573-SOLD-{PAGES,SINGLE-PAGES}.json` |
| 通用小摊 | **1/1** | **1/1** | `docs/audit/PLAYTEST-G573-GENERIC-SHOP-{PAGES,SINGLE-PAGES}.json` |
| 摊位边界 | **6/6** | **6/6** | `docs/audit/PLAYTEST-G573-SHOP-BLOCK-{PAGES,SINGLE-PAGES}.json` |

- `node tools/audit_pages.mjs`（Pages 线上入口审计）：**passed true**、errors 0；入口 6 章 / 36 关 / 36 屏 / 6 Boss；`lava:9` 10 房逐房走通并写星 3；世界 `mire-6`（36/36 屏）`missing: []`；`scripts` 仍为 vendor + assets + game 三份；SW 已接管（`docs/audit/PAGES-AUDIT.json`）。
- 线上截图：960 `docs/revamp/playtest/pages/g573p-*`（72 张），单文件 `docs/revamp/playtest/pages/g573sp-*`（72 张）。

## 5. 已知限制

1. 自定义精简引擎只含当前用到的 Phaser 模块：以后若写 `add.group / physics / Tilemaps / BitmapText / Video / RenderTexture / Layer / Zone / Phaser.Actions / Phaser.Curves` 等会被裁掉的 API，会在运行时才报错。新增用法时先补 `tools/build_phaser.mjs` 的入口并重跑 `npm run build:engine`（本报告 §2.1 有清单）。
2. 重建引擎依赖 devDependency `phaser@3.80.1`（本地 `node_modules` 约 146 MB；不入库）。日常 `npm run build` 不需要它；`package-lock.json` 已记录版本，脚本也校验源码必须是 3.80.1。
3. 精简引擎用 esbuild 打包（官方用 webpack UMD）：已通过冒烟、49 关全量审计、12 套探针与 Pages 复核，但未做逐屏像素级对照 / 真机人工抽样；`Phaser.VERSION` 与全局 `Phaser` 形态保持原样（顶层 `var Phaser`）。
4. `Phaser.Sound` 保留但只在浏览器里 try/catch 调用，自动化验收无法听音，与往批一致。
5. 首屏 1569 / 2048 KB，余约 479 KB；仍未拆 `assets.js` 里的 base64 音效（约 74 KB）与 `world / play` 场景逻辑包（418 KB），若后续再加大量内容可继续。
6. 字体固定时间戳使 `web/fonts/game.woff2` 体积 +136 B（133,884 → 134,020 B），换来每次构建字节稳定；字形覆盖与渲染不变。

## 6. 提交与发布

- 功能 + 构建脚本 + 字体 / SW 修正 + 本地验收 JSON / 截图 + 报告 + BACKLOG：`b34da91`（`perf(g5-73): 精简 Phaser 引擎包（首屏 1998 → 1569 KB）`）。
- Pages：`https://elijah-lin-dancer.github.io/game-dev/` → 引擎 742,494 B（精简版）、SW `na-b18-1e387a5f`、逻辑 `game.604d0751.js`。
- 本批 Pages 复核 JSON、线上截图与报告回填随后续文档提交推送（`490880a`，`docs(g5-73): Pages 复核与报告回填`）。
- 飞书归档：报告 `https://my.feishu.cn/file/R5O6bQumvok04mxQZ6ScaZe56ib`；线上竹林商店 960 截图 `https://my.feishu.cn/file/XZWlbRcS1oq5WjxpwrTcbaH86Hf`。

## 7. 建议下一步

- **B25 · 商店棚体上半部碰撞 / 顾客实体**：补「棚体不能从左右穿进摊主背后」与「顾客可碰撞」，但会改到摊前站位与 49 关机器人，需单独开批。
- 或继续 **B5 后续（可选）**：把 `assets.js` 里的 11 段 base64 音效（约 74 KB）拆成按需加载，或把 `world.js / play.js` 按场景拆包（逻辑 418 KB 里两场景约 230 KB 源码）；当前余量 479 KB，不急于做。