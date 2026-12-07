# BATCH 90 · G5-52 支线关卡继承母章美术身份

## 结论

飞书归档：https://my.feishu.cn/file/HNJnbKSk7oT1agxMZh1cF052nCh

六条有母章的支线（萤火虫之森 / 旧堡地窖 / 商队遗骸 / 沉船货舱 / 熔炉核心 / 灰烬之后）以前 `chapterId` 是 `sp_*` 伪 id，所有「按章节取美术」的地方都落到通用件：草地 + 通用砖、通用木箱、通用雕像、通用摊主、通用篝火。这批加了一层**美术身份**解析，让它们沿用母章的地形套件、引路人、石龛、宝箱、商店、篝火与 Boss 石台。

| 支线 | 母章 | 地形 | 引路人 | 专属摆件（原先 → 现在） |
|---|---|---|---|---|
| 萤火虫之森 | 竹林 | 竹林草地 + 竹篱 | 竹隐 | 石龛 雕像→竹龛；宝箱 木箱→竹匣；商店 蓝染摊→竹棚茶摊 |
| 旧堡地窖 | 旧堡 | 旧堡红砖 + 堡墙 | 村民 | Boss 石台 通用→堡台 |
| 商队遗骸 | 沙海 | 沙地板 + 沙墙 | 沙婆阿砾 | 宝箱 木箱→沙金箱 |
| 沉船货舱 | 沉水 | 湿石 + 神殿墙 | 守泽人阿芦 | Boss 石台→沉水台 |
| 熔炉核心 | 熔岩 | 玄武岩 + 熔墙 | 熔匠赤砧 | Boss 石台→熔岩台 |
| 灰烬之后 | 终章 | 星火地板 + 星墙 | 村民 | Boss 石台→星火台 |

三条隐藏关（无光回廊 / 镜之屋 / 灰烬墓）与四条条件关（苦无试炼 / 赤手空拳 / 贫者之路 / 商队速递）没有母章身份，**保持原样**：通用地形、theme 兜底石台、试炼印。

## 实现要点

- `src/scenes/play.js` 新增 `artChapterOf(spec)`：主线返回自己；有母章的支线返回母章（且母章必须真有一套 `TERRAIN_KIT`）；其余返回 `null`。`create()` 存成 `this.artChapter`。
- 改成读 `artChapter` 的地方（**只限美术**）：`preload()` 的地板与石台/符印、`paintTerrain()` 地形套件、burn 房的 `hasKit` 压暗判定、首房引路人与交互时的引路人名称/开场白、`fortRoom` / `lavaRoom` / `sunkenRoom` / `desertRoom` / `bambooRoom` 这组房间组件判定、石龛 `SHRINE_PROFILE`、宝箱/商店/篝火文案。
- **故意不动**（仍按真实 `chapterId`，避免支线被主线数值加成串味）：旧堡 `fortHpBonus` / `fortDmgBonus`、竹林新手怪数封顶 `early`、旧堡怪池与同房双远程限制、`fortBossMul` 0.85、篝火免费规则与首领门前特例。等于「长得像母章，打起来还是支线自己的强度」。
- 符印沿用 G5-27 的决定：特殊关统一用试炼印，不套母章符印（石台按 G5-22/24 的既有逻辑本来就用母章）。所以现在是「母章石台 + 试炼印」，两者各按各自的历史决定，没在本批改动。

## 验收

| 项 | 结果 |
|---|---|
| `npm run audit` | 49 关 / 108 屏 / 6 Boss / 35 转场 全 PASS |
| `audit:terrain-scope` | 17 项 PASS |
| `audit:touch-flows` | 960 / 640 / 844 三视口 PASS |
| `npm run smoke` | SMOKE OK |
| 支线探针（本地 960） | **6/6 + 隐藏关 PASS**：每条的 `artChapter`、地板贴图与请求、墙体键、引路人立绘全对；萤火虫之森的宝箱/石龛/商店三件、商队遗骸宝箱均命中母章素材 |
| 单文件版 | 6/6 + 隐藏关 PASS（地板/石台走内联 data URL，无网络请求） |
| Pages 线上 | **6/6 + 隐藏关 PASS** |

截图：`docs/revamp/playtest/g552-*-{first,treasure,shrine,shop,boss}-960.png`；证据 `docs/audit/G552-SIDE-ART.json`、`docs/audit/G552-SINGLE.json`。

## 已知限制

- Boss 石台 1.2× 缩放的直径约 500px（960 视口下一半屏），旧堡地窖这种 3 房短关尤其显眼；这是老问题，改它会影响六章已定稿的 Boss 房观感，单独一批再定。
- 支线的篝火 / 机关仍只有旧堡与熔岩两套专属件，竹林 / 沙海 / 沉水 / 终章的休息点还是通用篝火——本批只保证「母章有的它就有」，没有新增素材。
- 支线房间模板仍从母章模板截取，萤火虫之森 5 房有石龛 + 商店 + 宝箱，密度偏高，是否减房留待手感抽样。

## 改动文件

- `src/scenes/play.js`
- `tools/probe_side_art.mjs`（新增）
- `dist/game.fef2c89c.js`、`sw.js`、`index.html`、`web/game.html` 重建
- `docs/BACKLOG.md`

## 线上

- 部署：`game.fef2c89c.js` / SW `na-b18-b42d7ebd`（Pages 已换新）。
- 复核：`BASE_URL=https://elijah-lin-dancer.github.io/game-dev node tools/probe_side_art.mjs` → **6/6 + 隐藏关 PASS**：六条支线的 `artChapter`、地板贴图与请求、墙体键、引路人立绘全部命中母章；萤火虫之森三件（竹匣/竹龛/竹棚茶摊）与商队遗骸沙金箱均在线；无光回廊仍是通用地形 + theme 石台 + 试炼印。证据 `docs/audit/PLAYTEST-SIDE-ART-G5-52-PAGES.json`、截图 `docs/revamp/playtest/pages/g552-*`。
