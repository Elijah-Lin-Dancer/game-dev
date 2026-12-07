# BATCH 93 · G5-55 主线沙海 / 沉水补休息点：房数不变，各插一间

## 结论

飞书归档：https://my.feishu.cn/file/ZUWJbB0cDobzxqx20Iec1ZRQn3f

对照图：https://my.feishu.cn/file/AYNDbTK1VoCp0hxh1V7c8xX2nXr

沙海遗迹、沉水神殿这两条最长的 8 房主线，之前一路打到底没有回血点：沙海靠第 7 房商店买 4 金币的回血，沉水连商店都没有，只能硬扛双精英。这批用章节级字段 `restAt` 把固定位置的一间战斗房换成休息房，**房数、Boss 位置、关卡总数都不变**，只把节奏从「8 连战」改成「7 战 + 1 歇」。

沙海第 4 房休息（落在精英 / 石龛 / 商店之前），沉水第 3 房休息（落在双精英之前）。支线商队遗骸、沉船货舱不再各自写 `rest: true`，改为从母章模板继承，两边的房型与 BATCH92 完全一致。

| 项 | 改前 | 改后 |
|---|---|---|
| 沙海主线房型 | battle, battle, treasure, battle, elite, shrine, shop, boss | battle, battle, treasure, **rest**, elite, shrine, shop, boss |
| 沉水主线房型 | battle, battle, battle, elite, elite, treasure, shrine, boss | battle, battle, **rest**, elite, elite, treasure, shrine, boss |
| 主线休息房 | 旧堡 / 熔岩 / 竹林 3 章有 | **5 章有**（+ 沙海 / 沉水） |
| 支线 rest 标记 | caravan / ship / epilogue 各写一份 | caravan / ship 继承母章，仅 epilogue 保留 |
| 首屏 | 1982 KB / gzip 771 KB | **1982 KB / gzip 771 KB**（无新图） |
| 单文件 `web/game.html` | 2350 KB | **2350 KB** |
| 关卡总数 | 49 | **49**（房数未变） |

## 机制

`web/data/chapters.json` 里沙海加 `"restAt": 3`、沉水加 `"restAt": 2`。`src/systems/stages.js` 的 `chapters()` 在映射模板时执行一次替换：

```js
const restAt = Number.isInteger(c.restAt) ? c.restAt : null;
if (restAt !== null && tpl[restAt] === 'battle') tpl[restAt] = 'rest';
```

只替换 `battle`，位置不是战斗房就不动（避免以后改模板时误把宝箱/商店顶掉）。替换发生在 `chapters()` 的模板层，所以：

- 主线 `stageSpec` 切前 N 房，自动拿到休息房；
- 支线 `specialSpec` 也从母章模板切片，商队遗骸第 4 房、沉船货舱第 3 房自动是 `rest`，不用各写标记；
- 房数仍由 `rooms[]` 决定，末房仍强制 `boss`。

运行时没有改：`REST_PROFILE` 早就在 BATCH92 备好沙海 / 沉水两套贴图、动画、缩放、名字与文案，休息房一出现就直接用 `desertRest` / `sunkenRest`，房名横幅也走同一张表。

## 玩法影响

| 章节 | 休息房位置 | 休息花费 | 回血 | 前后经济 |
|---|---|---|---|---|
| 沙海遗迹 | 4 / 8，精英与石龛、商店之前 | 2 金币 | 6 | 休息后第 7 房仍有商店（4 金币回 6），两条回血路线不冲突 |
| 沉水神殿 | 3 / 8，双精英之前 | 2 金币 | 6 | 本章无商店，休息点是唯一主动回血；2 金币是唯一去处，长线不再只能硬扛 |

- 休息是**可选**的：不付钱直接离开，房照样能过；付钱才算用掉本关休息（`usedRest`）。
- 用掉休息会放弃本关的「无伤 / 不吃药」类星级判定（沿用既有规则，没有为休息房开新口子）。
- 沙海休息点放在商店之前，是故意的：先给一次便宜回血，再让玩家决定要不要把金币留给武器；沉水放在双精英之前，否则双精英连战没有翻盘窗口。

## 验收

| 项 | 结果 |
|---|---|
| `npm run audit` | **49/49 关、108/108 屏、6/6 Boss、35/35 过渡全过** |
| `tools/probe_rest_art.mjs`（960） | **3/3 支线 + 5/5 主章 PASS**；沙海 `restAt=3 / rooms=8`、沉水 `restAt=2 / rooms=8`，贴图 `desertRest` / `sunkenRest`、缩放 1.7、文案「沙炕暖灶」「暖泉石池」 |
| 640 视口 | 同上，3/3 + 5/5 PASS |
| 单文件 `web/game.html` | 同上，3/3 + 5/5 PASS |
| 支线回归 | 商队遗骸 `battle,battle,treasure,rest,boss`、沉船货舱 `battle,battle,rest,boss`，与 BATCH92 一致 |
| 既有三套主章休息点 | 旧堡 1.6× / 熔岩 1.5× / 竹林 1.5× 全部仍 PASS，未被 `restAt` 影响 |

实机图：`docs/revamp/playtest/g555-core-desert-rest-960.png`、`g555-core-sunken-rest-960.png`（960 干净房间图），面板取证图 `g555-core-*-rest-panel-960.png`，640 与单文件同名在 `640/`、`single/` 子目录。

## 已知限制

- **审计是结构性的，不是难度测量**：`npm run audit` 逐关启动真实场景核对房间表、末房 Boss、纹理完整与结算写档，不测战斗平衡。这批降低了两章中段压力，真机手感（是否变得太轻松、休息房是否打断节奏）仍需要人工抽样。
- 沉水休息点在双精英之前，若玩家 0 金币进入，等于没有回血；这是经济设计，不是 bug。
- 沙海 / 沉水主线的休息房替换的是战斗房，本关击杀数上限相应少 1 间，金币总收入也会少一点；宝箱、精英、Boss 掉落未动。
- 终章 `final` 仍是纯 Boss 单房，不插休息点（没有可替换的战斗房，也不该在 Boss 前加白给回血）。
- `restAt` 目前只给沙海 / 沉水用；以后要给别的章加，需确认该章金币收入能否支撑 2 金币花费。

## 改动文件

- `web/data/chapters.json`（沙海 `restAt: 3`、沉水 `restAt: 2`；caravan / ship 去掉重复的 `rest: true`）
- `src/systems/stages.js`（`chapters()` 透出 `restAt` 并在模板层替换 `battle → rest`）
- `tools/probe_rest_art.mjs`（主章 case 扩到 5 套，加 `rooms / restAt` 计划断言；房间截图前隐藏面板并挪开玩家，拿干净摆件图）
- `docs/BACKLOG.md`
- `docs/audit/G555-REST-ART.json`、`G555-REST-ART-640.json`、`G555-REST-ART-SINGLE.json`、`FULL-AUDIT.json`
- `dist/game.5bbfdc18.js`、`dist/assets.e62a03f4.js`、`sw.js`、`index.html`、`web/game.html` 重建

## 线上

- 部署：`game.5bbfdc18.js` / `assets.e62a03f4.js` / SW `na-b18-27a86c9f`，Pages 已换新（`index.html` 与 `sw.js` 探针均命中）。
- 复核：`BASE_URL=https://elijah-lin-dancer.github.io/game-dev node tools/probe_rest_art.mjs` → **3/3 支线 + 5/5 主章 PASS**，线上截图 `docs/revamp/playtest/pages/g555-*.png`（沙海第 4/8 房、沉水第 3/8 房均拍到干净房间图）。
