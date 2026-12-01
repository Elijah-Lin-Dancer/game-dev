# BATCH64 · G5-25 特殊关 Boss 场石台覆盖

日期：2026-12-02
状态：本地 39/39、Pages 13/13、构建与全量回归均通过；已提交并推送。
前序：BATCH63 / G5-24（旧堡第六张 Boss 场石台）

## 1. 本轮目标

G5-21 到 G5-24 已经把六个主线章节的 Boss 房补齐了符印 / 石台，但 13 个特殊关的 Boss 房仍是空台。特殊关和主线共用同一套房间绘制，却在 `BOSS_DAIS` 里没有独立 key，所以 `__dbg.dais()` 一直是 `null`。

G5-25 的目标不是再画 13 张完全不同的石台，而是：

- 让 13 个特殊关的 Boss 房全部有石台；
- 有来源章节的特殊关，沿用该章节的群系石台；
- 没有来源章节的隐藏 / 条件关，按主题回退；
- 野地主题的「苦无试炼」补一张独立试炼台，避免草地关套用竹林苔台；
- 特殊关不新增符印，`seal` 继续为 `null`。

## 2. 新美术：野地试炼台

- 源文件：`docs/revamp/g5-3d/boss-dais-trial.png`
- 运行时副本：`assets/01-primary/world/boss-dais-trial.png`
- 尺寸：256 × 256；大小：8,111 B
- 生成器：`art-src/g5/boss-dais.cjs` 新增 `trial` 变体；`render-boss-dais.cjs` 的 `VARIANTS` 扩到 7 张
- 生成器 seed：`7401`（七张共用固定 seed，靠调色板与结构分支区分）
- 调色板：暗橄榄、灰苔、浅石、干草；和竹林的鲜绿、旧堡的锈红区分
- 结构：8 块浅石楔、4 段断开的白垩外环、6 道短兵痕、4 簇干草、8 枚边缘碎屑；中心仍是低矮石眼 + 16 段内环
- 刻意不做：不画法阵、不画符文、不做机关。它是一块被反复踩过的旧练武台，不是祭坛

七张石台总览：`docs/revamp/g5-3d/boss-dais-contact.png`（4×2 深色底，1084 × 596）。

## 3. 运行时映射

`src/scenes/play.js` 新增主题回退：

```js
const BOSS_DAIS_BY_THEME = {
  bamboo: 'bossDaisBamboo',
  fort:   'bossDaisFort',
  desert: 'bossDaisDesert',
  water:  'bossDaisSunken',
  lava:   'bossDaisLava',
  sky:    'bossDaisSky',
  field:  'bossDaisTrial',
  dungeon:'bossDaisTrial',
};

function bossDaisKeyFor(spec) {
  if (!spec) return null;
  if (BOSS_DAIS[spec.chapterId]) return BOSS_DAIS[spec.chapterId];
  if (spec.special && spec.special.chapter && BOSS_DAIS[spec.special.chapter]) {
    return BOSS_DAIS[spec.special.chapter];
  }
  return BOSS_DAIS_BY_THEME[spec.chapter.theme] || null;
}
```

解析顺序：

1. 主线章节 id 直接命中 `BOSS_DAIS`；
2. 特殊关有来源章节（`special.chapter`）时，沿用来源章节的石台；
3. 没有来源章节时按主题回退；
4. `field / dungeon` 回退到新试炼台。

13 个特殊关的实际结果：

| 特殊关 | 来源 / 主题 | 石台 |
| --- | --- | --- |
| 萤火虫之森 `firefly` | 竹林 / field | `bossDaisBamboo` |
| 旧堡地窖 `cellar` | 旧堡 / fort | `bossDaisFort` |
| 商队遗骸 `caravan` | 沙海 / desert | `bossDaisDesert` |
| 沉船货舱 `ship` | 沉水 / water | `bossDaisSunken` |
| 熔炉核心 `forge` | 熔岩 / lava | `bossDaisLava` |
| 灰烬之后 `epilogue` | 终章 / sky | `bossDaisSky` |
| 无光回廊 `darkhall` | 隐藏 / sky | `bossDaisSky` |
| 镜之屋 `mirror` | 隐藏 / water | `bossDaisSunken` |
| 灰烬墓 `ashfall` | 隐藏 / sky | `bossDaisSky` |
| 苦无试炼 `kunai` | 条件 / field | `bossDaisTrial` |
| 赤手空拳 `fists` | 条件 / fort | `bossDaisFort` |
| 贫者之路 `poor` | 条件 / desert | `bossDaisDesert` |
| 商队速递 `speedrun` | 条件 / desert | `bossDaisDesert` |

`BOSS_SEAL` 未改，所有 `sp_*` 的 `__dbg.seal()` 仍为 `null`。G5-23 的外圈障碍避让规则继续作用于所有有石台的 Boss 房；特殊关仍保留 4 块 2×2 障碍，全部 `overlap:0`。

## 4. 本地验收：13 个特殊关 × 3 分辨率

脚本：`/tmp/test-boss-dais-g525.mjs`
记录：`docs/audit/PLAYTEST-BOSS-DAIS-G5-25.json`
截图：`docs/revamp/playtest/g525-boss-dais-sp-<id>-{960,640,844}.png`，共 39 张

每关启动对应特殊关，`__dbg.jump('boss')` 进 Boss 房，等待 2600 ms 后读取并截图。

| 特殊关 | 960 | 640 | 844 | 石台 | Boss HP | 障碍 |
| --- | --- | --- | --- | --- | --- | --- |
| firefly | PASS | PASS | PASS | `bossDaisBamboo` | 31 | 4 / 0 |
| cellar | PASS | PASS | PASS | `bossDaisFort` | 43 | 4 / 0 |
| caravan | PASS | PASS | PASS | `bossDaisDesert` | 59 | 4 / 0 |
| ship | PASS | PASS | PASS | `bossDaisSunken` | 71 | 4 / 0 |
| forge | PASS | PASS | PASS | `bossDaisLava` | 99 | 4 / 0 |
| epilogue | PASS | PASS | PASS | `bossDaisSky` | 205 | 4 / 0 |
| darkhall | PASS | PASS | PASS | `bossDaisSky` | 69 | 4 / 0 |
| mirror | PASS | PASS | PASS | `bossDaisSunken` | 59 | 4 / 0 |
| ashfall | PASS | PASS | PASS | `bossDaisSky` | 99 | 4 / 0 |
| kunai | PASS | PASS | PASS | `bossDaisTrial` | 36 | 4 / 0 |
| fists | PASS | PASS | PASS | `bossDaisFort` | 36 | 4 / 0 |
| poor | PASS | PASS | PASS | `bossDaisDesert` | 36 | 4 / 0 |
| speedrun | PASS | PASS | PASS | `bossDaisDesert` | 36 | 4 / 0 |

39/39 `passed:true`、`errors:[]`。共同结果：

- 石台 `visible:true`，坐标 `x384 y416`，`scale 1.2`
- `seal:null`
- `obstacles.count:4`、`overlap:0`
- `banner:[]`
- `status.roomType:'boss'`

已人工检查 `kunai-960`、`firefly-960`、`darkhall-960`、`mirror-960`、`forge-960`、`kunai-640`：试炼台在草地上可读，640 下接近满宽但未裁切；竹台、星台、水台、熔台都与各自地板拉开；障碍在台外圈，无压边。

## 5. 构建

- `npm run build`：首屏 `2005 KB / 2.00 MB`，gzip `802 KB`
- `dist/assets.7279758b.js`
- `dist/game.24f38d31.js`
- 图集 `web/atlas/core.png` `197 KB / 214 切片`
- `npm run build:single`：单文件 `2114 KB`，`web/game.html`
- `sw.js`：`na-b18-fe319bc6`

## 6. 回归与 Pages

本地：

- `npm run smoke`：9 项 PASS，`SMOKE OK`
- `npm run audit`：49/49 关、108/108 屏、6 Boss、35 过渡，`AUDIT OK`
- `npm run audit:font`：`CHARS 1440 / CMAP 3939 / MISSING 0`
- `npm run audit:font:single`：`passed:true`
- `npm run audit:font:ui`：960 / 640 / 844 均 `passed:true`

Pages：

- `npm run audit:pages`：`passed:true`，entry 6 章 / 36 关 / 6 Boss / 36 屏，脚本切到 `assets.7279758b.js`、`game.24f38d31.js`
- `npm run audit:font:pages`：960 / 640 / 844 均通过；线上字体 `133804 B`，`passed:true`
- `npm run audit:font:pwa`：在线 SW 接管、离线标题 / 地图字体正常，`passed:true`

特殊关 Boss 房线上验收：`docs/audit/PLAYTEST-BOSS-DAIS-PAGES-G5-25.json`，13/13 通过；截图 `docs/revamp/playtest/g525-boss-dais-pages-sp-<id>-960.png`。

## 7. 已知边界

- 本轮只验证“进入特殊关 Boss 房”的单房状态，没有完整游玩 13 个特殊关。
- 特殊规则（限时、赤手、火盆、无金币）没有在本轮重新走完；只验证它们不会阻止 Boss 房创建石台。
- `sp_forge` 的火焰 Boss 在 960 下贴近底边，这是既有构图；石台本身完整，未因石台改动。
- 试炼台目前只服务 `field / dungeon` 回退；如果未来新增野地主题特殊关，会复用同一张。
- G5-24 的旧堡石台亮度未改；旧堡仍没有专属符印。
- 特殊关不新增符印，避免和主线 G5-21 的符印语义混淆。

## 8. 提交与产物

- 功能提交：`16cd1ca feat(g5): G5-25 special boss dais coverage`
- 文档提交：本轮报告与验收记录随后提交
- 远端：`https://github.com/Elijah-Lin-Dancer/game-dev.git`，分支 `main`
- Pages：`https://elijah-lin-dancer.github.io/game-dev/`
- 线上 entry：`./dist/assets.7279758b.js` / `./dist/game.24f38d31.js`

飞书归档：https://my.feishu.cn/file/BSeMbQhNLo4PEyx5lHRctK5VnWg
