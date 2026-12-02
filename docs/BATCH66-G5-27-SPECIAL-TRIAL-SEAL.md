# BATCH66 · G5-27 特殊关通用试炼符印

日期：2026-12-02
状态：本地 50/50、Pages 19/19、构建与全量回归均通过；功能已提交并推送。
前序：BATCH65 / G5-26（旧堡专属 Boss 符印与石台压暗）

## 1. 本轮目标

G5-25 给 13 个特殊关的 Boss 房补了石台，但特殊关仍然 `seal:null`；G5-26 给主线旧堡补了第六枚章节符印后，主线六个 Boss 房都有印记，13 个特殊关反而成了唯一没有地面符号的 Boss 房。

G5-27 不把 13 个特殊关硬套来源章节的符印，而是新增**一枚共用的“试炼印”**：

- 主线六章继续用自己的章节符印，语义不变；
- 13 个特殊关统一用 `bossSealTrial`，表示“这是一次试炼”，不冒充任何群系；
- 特殊关的石台继续沿用 G5-25 的映射，`cellar / fists` 仍用压暗的 `bossDaisFort`；
- 不改碰撞、刷怪、门锁、Boss 状态机、奖励或特殊规则。

这样既补上了 13 个空台，又没有把“章节印记”的语义稀释成 13 份。

## 2. 新美术：第七枚试炼印

- 源文件：`docs/revamp/g5-3d/boss-seal-trial.png`
- 运行时副本：`assets/01-primary/world/boss-seal-trial.png`
- 尺寸：128 × 128；大小：3,638 B
- 生成器：`art-src/g5/boss-seal.cjs` 新增 `trial` 变体
- 渲染入口：`art-src/g5/render-boss-seal.cjs` 的 `VARIANTS` 扩到 7 张，`trial` 的辉光偏骨白 `[210,190,140]`
- 固定 seed：`SEEDS.trial = 7307`
- 调色板：冷灰石 + 黄铜断链 + 余烬橙 + 骨白高光

结构：

- 六段断链弧，断口比旧堡铁印更多，避免读成完整法阵；
- 六枚朝内矛钉，末端为骨白小钉帽；
- 中央空心菱核，内部留黑孔，中心一枚余烬点；
- 六道短刻痕补足 128px 缩放后的方向感。

它和六章符印的区分：

| 符印 | 第一眼结构 |
| --- | --- |
| 竹林 | 三根竹节 + 竹叶 |
| 旧堡 | 四段铁箍 + 方形铁芯 |
| 沙海 | 中央日盘 + 十二道光刺 |
| 沉水 | 同心潮汐螺线 + 珍珠 |
| 熔岩 | 六边熔核 + 裂纹 |
| 星火 | 八道星芒 + 白核 |
| **试炼** | **六段断链 + 六枚矛钉 + 空心菱核** |

七枚符印总览：`docs/revamp/g5-3d/boss-seal-contact.png`（4×2 深色底，1180 × 644，53,840 B）。

## 3. 运行时接入

`src/scenes/play.js`：

- 新增 `BOSS_SEAL_TRIAL = 'bossSealTrial'`；
- 符印解析改为：
  - 主线章节：`BOSS_SEAL[spec.chapterId]`；
  - 特殊关：没有章节命中时，`spec.special` 存在 → `bossSealTrial`；
  - 未来新增特殊关自动获得试炼印，不需要逐个补 key。
- 试炼印 `scale 1.6`，`alpha 0.56`，tween 峰值 `0.76`，1700ms yoyo repeat；
- 主线符印参数保持：普通章节 `0.52 / 0.72`，旧堡 `0.60 / 0.78`；
- 试炼印仍放在 `roomWrap`，不占 32px 碰撞格、不参与刷怪 / 门锁 / Boss 判定。

`tools/build.mjs`：

- 新增 `bossSealTrial` 资源键，路径 `assets/01-primary/world/boss-seal-trial.png`；
- `FRAME` 新增 `bossSealTrial: [128,128]`；
- 图集切片由 `215` 增至 `216`。

`assets/CREDITS.md` 符印署名扩为 7 张：

`boss-seal-{bamboo,fort,desert,sunken,lava,sky,trial}.png — G5-21/26/27 各章 Boss 场印记 + 特殊关试炼印 7 张 128×128`

## 4. 本地验收：13 个特殊关 × 3 分辨率

脚本：`/tmp/test-trial-seal-g527.mjs`
记录：`docs/audit/PLAYTEST-TRIAL-SEAL-G5-27.json`
截图：`docs/revamp/playtest/g527-trial-seal-sp-<id>-{960,640,844}.png`，共 39 张

每关启动对应特殊关，`__dbg.jump('boss')` 进 Boss 房，等待 2600ms 后读取并截图。

| 特殊关 | 石台 | 石台 alpha | 符印 | 960 | 640 | 844 |
| --- | --- | --- | --- | --- | --- | --- |
| firefly | `bossDaisBamboo` | 0.88 | `bossSealTrial` | PASS | PASS | PASS |
| cellar | `bossDaisFort` | 0.74 | `bossSealTrial` | PASS | PASS | PASS |
| caravan | `bossDaisDesert` | 0.88 | `bossSealTrial` | PASS | PASS | PASS |
| ship | `bossDaisSunken` | 0.88 | `bossSealTrial` | PASS | PASS | PASS |
| forge | `bossDaisLava` | 0.88 | `bossSealTrial` | PASS | PASS | PASS |
| epilogue | `bossDaisSky` | 0.88 | `bossSealTrial` | PASS | PASS | PASS |
| darkhall | `bossDaisSky` | 0.88 | `bossSealTrial` | PASS | PASS | PASS |
| mirror | `bossDaisSunken` | 0.88 | `bossSealTrial` | PASS | PASS | PASS |
| ashfall | `bossDaisSky` | 0.88 | `bossSealTrial` | PASS | PASS | PASS |
| kunai | `bossDaisTrial` | 0.88 | `bossSealTrial` | PASS | PASS | PASS |
| fists | `bossDaisFort` | 0.74 | `bossSealTrial` | PASS | PASS | PASS |
| poor | `bossDaisDesert` | 0.88 | `bossSealTrial` | PASS | PASS | PASS |
| speedrun | `bossDaisDesert` | 0.88 | `bossSealTrial` | PASS | PASS | PASS |

39/39 `passed:true`、`errors:[]`。共同结果：

- 符印 `bossSealTrial`、`scale 1.6`、`visible:true`，实测 alpha `0.66–0.67`（tween 期间采样）；
- 13 个特殊关石台映射全部保持 G5-25 的结果；
- `obstacles.count:4`、`overlap:0`；
- `banner:[]`；
- `status.roomType:'boss'`。

人工检查 `firefly-960`、`cellar-960`、`kunai-640`：竹台、旧堡暗台、野地试炼台上试炼印都读得出来；640 下符印仍在石台范围内，未裁切；中央菱核在玩家站立时会部分被遮住，但六枚矛钉与断链仍可辨。

## 5. 主线分流回归

### 旧堡 6 关 × 960

| 关卡 | 符印 | 石台 | 结果 |
| --- | --- | --- | --- |
| fort:1–6 | `bossSealFort` | `bossDaisFort / 0.74` | 6/6 PASS |

### 其余五章 × 960

| 章节 | 期望符印 | 结果 |
| --- | --- | --- |
| bamboo | `bossSealBamboo` | PASS |
| desert | `bossSealDesert` | PASS |
| sunken | `bossSealSunken` | PASS |
| lava | `bossSealLava` | PASS |
| final | `bossSealSky` | PASS |

记录：`docs/audit/PLAYTEST-MAIN-SEAL-REGRESS-G5-27.json`，5/5 通过。主线五章没有误落到 `bossSealTrial`。

本地合计：特殊关 39 + 旧堡 6 + 其余五章 5 = **50/50**。

## 6. 构建与全量回归

- `npm run build`：首屏 `2009 KB / 2.00 MB`，gzip `805 KB`
- `dist/assets.2fcc0d29.js`
- `dist/game.e9cb8a75.js`
- 图集 `web/atlas/core.png` `200 KB / 216 切片`
- `npm run build:single`：单文件 `2119 KB`，`web/game.html`
- `sw.js`：`na-b18-77b47855`
- `npm run smoke`：9 项 PASS，`SMOKE OK`
- `npm run audit`：49/49 关、108/108 屏、6 Boss、35 过渡，`AUDIT OK`
- `npm run audit:font`：`CHARS 1440 / CMAP 3939 / MISSING 0`
- `npm run audit:font:single`、`npm run audit:font:ui`：均 `passed:true`

## 7. Pages 线上复核

功能提交推送后，Pages 线上 entry 已切到：

- `./dist/assets.2fcc0d29.js`
- `./dist/game.e9cb8a75.js`

线上验收：

- `npm run audit:pages`：`passed:true`，entry 6 章 / 36 关 / 6 Boss / 36 屏；`stage` 为 `lava:9`，10 房；`world` 为 `mire-6`，`errors:[]`；
- `npm run audit:font:pages`：960 / 640 / 844 均通过；线上字体 `133764 B`，`passed:true`；
- `npm run audit:font:pwa`：在线 SW 接管、断网标题 / 地图字体正常，`passed:true`。

Boss 房线上验收：`docs/audit/PLAYTEST-TRIAL-SEAL-PAGES-G5-27.json`

- 13 个特殊关 × 960：13/13 通过；符印全部 `bossSealTrial`；
- 旧堡 6 关 × 960：6/6 通过；符印仍为 `bossSealFort`；
- 石台映射与 alpha 规则与本地一致；`errors:[]`；
- 截图：`docs/revamp/playtest/g527-trial-seal-pages-sp-<id>-960.png` 共 13 张。

## 8. 已知边界

- 本轮只验证“进入 Boss 房”的单房状态；没有完整游玩 13 个特殊关或旧堡 6 关。
- 13 个特殊关共用同一枚试炼印，不按来源章节区分；这是“试炼”语义，不是第七个章节印记。
- 若未来某个特殊关需要独立符号，应另开专属 key，不要改 `bossSealTrial` 的全局语义。
- 玩家站在符印中心会遮住部分菱核；这是俯视构图下的正常遮挡，不代表渲染缺失。
- Pages 只做了 960 的 19 个 Boss 房；640 / 844 的线上适配没有逐关复跑，本地 39 档已覆盖。
- 试炼印不占碰撞格，不影响刷怪 / 攻击 / 障碍避让 / 门锁 / 存档。

## 9. 提交与产物

- 功能提交：`8f393d8 feat(g5): G5-27 trial seal for special boss rooms`
- 文档提交：本轮报告与 Pages 验收记录随后提交
- 远端：`https://github.com/Elijah-Lin-Dancer/game-dev.git`，分支 `main`
- Pages：`https://elijah-lin-dancer.github.io/game-dev/`
- 线上 entry：`./dist/assets.2fcc0d29.js` / `./dist/game.e9cb8a75.js`
- SW cache：`na-b18-77b47855`

飞书归档：https://my.feishu.cn/file/JagObWivvozajOxyuRicD7YcnZd
