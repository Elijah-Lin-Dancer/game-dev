# BATCH 89 · G5-51 Boss 石台与符印按章懒加载：首屏再降 48 KB 到 1978 KB

## 结论

飞书归档：https://my.feishu.cn/file/Ed5DbJDLKon2udxlm31cTW2Pnzc

首屏从 BATCH88 的 **2026 KB 降到 1978 KB**（gzip 815 → 768 KB），2.00 MB 目标线下余量从 22 KB 回到 **70 KB**。做法和地板同一条思路：七套 Boss 石台（256×256，约 7.7–8.1 KB/张）与七张符印（128×128，约 3.2–3.6 KB/张）合计 **78 KB** 从 `core.png` 拆成 14 个独立文件，进章时随地板一起拉（约 11 KB/章），只服务每章末尾那一个 Boss 房。

| 指标 | BATCH88 | BATCH89 | 变化 |
|---|---|---|---|
| 首屏关键文件 | 2026 KB | **1978 KB** | −48 KB |
| gzip | 815 KB | **768 KB** | −47 KB |
| 共享图集 | 201 KB / 240 切片 | **153 KB / 226 切片** | −48 KB / −14 切片 |
| Boss 石台+符印 | 在首屏图集里 | 14 个文件共 78 KB，按章拉 | 约 11 KB/章 |
| 单文件版 | 2305 KB | 2345 KB | +40 KB（内联 base64） |

图集侧的收益（48 KB）小于源文件总量（78 KB），是因为这 14 张在共享调色板里压缩得更狠；和地板一样，真正的价值是**它们不在首屏路径上了**。

## 实现要点

- `tools/build.mjs`：`bossSeal*` / `bossDais*` 从 `img` 与尺寸表移除；新增 `BOSS_ART` 映射（纹理键 → `boss-dais-<id>` / `boss-seal-<id>`），构建时复制到 `web/atlas/`、累计字节与 sha1 前 10 位；SW 版本号纳入这批哈希（`na-b18-1f2443b7`），`CORE` 预缓存 14 个文件；单文件 `singleAssets.bossArt` 以 base64 内联；预算日志新增一行。
- `src/scenes/play.js`：新增 `BOSS_ART_FILE` 纹理键→文件名表；`preload()` 里按 `bossDaisKeyFor(spec)` 与 `BOSS_SEAL[chapterId] || (special ? 试炼印 : null)` 只加载本章会用到的两张；`create()` 里绘制前加 `this.textures.exists(...)` 兜底，拉不到就不画，不黑块不报错。
- 纹理键保持原样（`bossDaisBamboo` 等），所以 G5-21/22/24 的取图、缩放、透明度、呼吸补间全部不动。

## 验收

| 项 | 结果 |
|---|---|
| `npm run audit` | 49 关 / 108 屏 / 6 Boss / 35 转场 全 PASS |
| `audit:terrain-scope` | 17 项 PASS |
| `audit:touch-flows` | 960 / 640 / 844 三视口 PASS |
| `npm run smoke` | SMOKE OK |
| 本地六章探针 | 6/6 PASS：每章只请求自己那两张，Boss 房 `bossDais*` / `bossSeal*` 贴图存在且已绘制（缩放 1.2 / 1.6） |
| 试炼关（苦无试炼，无章节身份） | PASS：回落到 `bossDaisTrial` + `bossSealTrial` |
| 断网兜底 | PASS：两张图都被掐掉时 Boss 房照常可进，只是没有石台/符印 |
| 单文件版 2345 KB | PASS：六章 6/6，零网络请求（data URL 内联） |
| PWA 断网 | PASS：竹林 Boss 房石台/符印来自 SW 预缓存，地板也在 |

证据：`docs/audit/G551-BOSS-LAZY.json`、`docs/audit/G551-SINGLE.json`、`docs/audit/G551-BOSS-PWA.json`、截图 `docs/revamp/playtest/g551-*`。

## 已知限制

- 石台/符印是**进章时**拉，不是进 Boss 房才拉；每章约 11 KB，换来的是 Boss 房零等待、不做房间级二次加载。
- 首屏 1978 KB 仍余 70 KB，但下一批如果再加大图（摆件、Boss 动画帧）还会吃掉；引擎 1154 KB 与逻辑包 405 KB 才是下一个量级，需要分包而不是继续拆图。
- 终章 `bossDaisSky` 直径约 500px 占屏一半的老问题仍在，未在本批调整。

## 改动文件

- `tools/build.mjs`、`src/scenes/play.js`
- `tools/probe_boss_lazy.mjs`（新增）、`tools/probe_boss_pwa.mjs`（新增）
- 产物：`web/atlas/boss-*.png`（14 张）、`web/atlas/core.png`（153 KB / 226 切片）、`dist/game.d862d364.js`、`dist/assets.7c2589af.js`、`sw.js`、`index.html`、`web/game.html`
- `docs/BACKLOG.md`（B5 状态推进）

## 线上

- 部署：`game.d862d364.js` / `assets.7c2589af.js` / SW `na-b18-1f2443b7`（Pages 已换新）。
- 复核：`BASE_URL=https://elijah-lin-dancer.github.io/game-dev SKIP_FALLBACK=1 node tools/probe_boss_lazy.mjs` → **6/6 + 试炼 PASS**：每章只请求自己那两张 `boss-dais-<ch>.png` / `boss-seal-<ch>.png`，Boss 房贴图存在且已绘制，苦无试炼回落到 trial 套件，无 pageerror。证据 `docs/audit/PLAYTEST-BOSS-LAZY-G5-51-PAGES.json`、截图 `docs/revamp/playtest/pages/g551-*-boss-960.png`。
