# BATCH 92 · G5-54 六章休息点补齐：沙海沙炕 / 沉水暖泉 / 终章星火堆

## 结论

飞书归档：https://my.feishu.cn/file/VJJIbnv6YomSpgxnZOpch7SEnZb

对照图：https://my.feishu.cn/file/H1b5bSaBeoyut9xPbgWcLWL5nod

六章的休息点现在各有各的件：旧堡石环、熔岩火塘、竹炉茶灶、**沙炕暖灶**、**暖泉石池**、**星火堆**。三套新件都是 ink-studio 现渲的 48×64×4，共用同一套相机与出帧流程，只做了 3 张图、进共享图集，首屏 **1978 → 1982 KB**（gzip 768 → 771），图集 153 → 155 KB（226 → 229 切片）。

但只补素材是「看不见的」：沙海、沉水、终章的主线房型里本来就没有 `rest`，三张新图无处可放。所以这批同时把三条支线的**首领前一房**改成休息点（替换同位置的战斗房，房数不变），新素材才有真实落点，支线也补上一次补血机会。

| 项 | 改前 | 改后 |
|---|---|---|
| 休息点专属件 | 3 套（旧堡 / 熔岩 / 竹林） | **6 套** |
| 沙海 / 沉水 / 终章休息房 | 无（主线房型无 rest） | 三支线各 1 处（首领前一房） |
| 首屏 | 1978 KB / gzip 768 KB | **1982 KB / gzip 771 KB** |
| 图集 | 153 KB / 226 切片 | **155 KB / 229 切片** |
| 单文件 `web/game.html` | 2345 KB | **2350 KB** |

## 三套新件

| 素材 | 尺寸 | 题材 | 缩放 | 名字 / 文案 |
|---|---|---|---|---|
| `desert-rest-fire.png` | 48×64×4，1.4 KB | 被风磨圆的砂岩环 + 铜壶 + 卷毯 + 交叉干柴 | 1.7× | 沙炕暖灶 / 沙炕还温着，坐一会儿再走。 |
| `sunken-rest-fire.png` | 48×64×4，1.2 KB | 抬高的石盆，盆里发亮的泉水 + 石块盆沿 + 布巾/贝壳 | 1.7× | 暖泉石池 / 泉水还温着，坐一会儿再走。 |
| `sky-rest-fire.png` | 48×64×4，1.4 KB | 白石环 + 石缝里的紫白星火 + 悬浮星尘 | 1.5× | 星火堆 / 星火没熄，坐一会儿再走。 |

沉水这套中途改过一次构图：贴地水洼在 48px 下和湿石地板糊成一片，改成「立起来的石盆」才有轮廓。石盆的盆沿是用 9 块石头围出来的，不能用实心车削——实心会把盆里的水面整个盖住，这条写进了源码注释。

## 玩法接线

`specialSpec` 现在认 `rest: true`：模板取母章前 N 房 → 补 `battle` → **首领前一房换成 `rest`** → 末房强制 `boss`。房数不变，Boss 位置不变，只是少一间战斗、多一次补血。

| 支线 | 母章 | 房数 | 改前房型 | 改后房型 |
|---|---|---|---|---|
| 商队遗骸 `caravan` | desert | 5 | battle, battle, treasure, battle, boss | battle, battle, treasure, **rest**, boss |
| 沉船货舱 `ship` | sunken | 4 | battle, battle, battle, boss | battle, battle, **rest**, boss |
| 灰烬之后 `epilogue` | final | 3 | battle, battle, boss | battle, **rest**, boss |

美术与文案都按 `artChapter`（G5-52 的母章身份）取：`REST_PROFILE` 一张表管六套的贴图键、动画键、缩放、名字、可用文案、用过文案；`openRest` 不再只有竹林有自定义文案，旧堡 / 熔岩也一并从「篝火」改成「旧堡石环 / 火山岩火塘」。房名横幅同样按表取，否则温泉房里会飘一个「篝火」。免费规则与首领门前特例仍只按真实 `chapterId === 'fort'`，支线休息点照价 2 金币回 6 血。

## 验收

| 项 | 结果 |
|---|---|
| `npm run audit` | 49 关 / 108 屏 / 6 Boss / 35 转场 全 PASS |
| 休息点探针 960 | **3/3 支线 + 3/3 主章 PASS**（贴图键 / 缩放 / 动画 / 面板标题文案 / rest 必须在 boss 前一房） |
| 休息点探针 640 | 3/3 PASS |
| 单文件 `web/game.html` | 3/3 PASS（无网络依赖） |
| 支线美术回归（六条 + 隐藏关） | **6/6 + hidden PASS**（`docs/audit/G554-SIDE-ART.json`） |
| `npm run smoke` | SMOKE OK |
| `bash build:single` | 2350 KB，构建正常 |

证据：`docs/audit/G554-REST-ART.json`（960）、`G554-REST-ART-640.json`、`G554-REST-ART-SINGLE.json`、`G554-SIDE-ART.json`、`FULL-AUDIT.json`；对照图 `docs/revamp/g5-3d/g554-rest-compare.png`（六套 × 4 帧，4×）。

实机：`docs/revamp/playtest/g554-{caravan,ship,epilogue}-rest-960.png` 与 `-rest-panel-960.png`；640 版在 `docs/revamp/playtest/640/`；主章三套在 `docs/revamp/playtest/g554-core-{fort,lava,bamboo}-rest-960.png`。

## 已知限制

- 沙海这套底色和沙地接近，靠灰石环 + 暖光拉开对比；1.7× 是为了在沙地上站住，观感仍是六套里最「融」的一套。
- 沙海 / 沉水 / 终章的主线（8 房、8 房、纯 Boss）房型**没动**。给 8 房主线插休息点会直接改难度曲线，需要单独一批 + 全量审计，不跟美术混在一起。
- 支线休息点收费 2 金币（旧堡的免费规则不外溢）；如果玩家在支线里只剩 1 金币，仍然只能跳过。
- 沉水石盆的「水面发光」是靠发光材质 + 暖光叠加，不是真实反射；在 640 下盆口细节会糊成一团浅色。

## 改动文件

- `art-src/g5/desert-rest.cjs`、`sunken-rest.cjs`、`sky-rest.cjs`（新增场景源）
- `art-src/g5/render-rest-trio.cjs`（新增，三套一次渲完）
- `assets/01-primary/world/{desert,sunken,sky}-rest-fire.png`（新增）
- `tools/build.mjs`（三张图进图集 + 尺寸表）
- `src/scenes/boot.js`（`desert-rest-burn` / `sunken-rest-burn` / `sky-rest-burn` 三条 4 帧循环）
- `src/scenes/play.js`（`REST_PROFILE` 六套表；rest 摆件按 `artChapter` 选件；`openRest` 文案与房名横幅改走表）
- `src/systems/stages.js`（`rest: true` 支线在首领前一房插 rest）
- `web/data/chapters.json`（`caravan` / `ship` / `epilogue` 标 `"rest": true`）
- `tools/probe_rest_art.mjs`（新增，960 / 640 / 单文件 / 主章三套）
- `tools/make_rest_sheet.mjs`（新增，六套对照图）
- `docs/BACKLOG.md`
- `dist/game.*.js`、`sw.js`、`index.html`、`web/game.html`、`web/atlas/core.png` 重建

## 线上

- 部署：`game.f9c30cdb.js` / SW `na-b18-fd60a2ca`（Pages 已换新）。
- 复核：`BASE_URL=https://elijah-lin-dancer.github.io/game-dev node tools/probe_rest_art.mjs` → **3/3 支线 + 3/3 主章 PASS**，截图 `docs/revamp/playtest/pages/g554-*.png`。

飞书归档：https://my.feishu.cn/file/VJJIbnv6YomSpgxnZOpch7SEnZb

对照图：https://my.feishu.cn/file/H1b5bSaBeoyut9xPbgWcLWL5nod
