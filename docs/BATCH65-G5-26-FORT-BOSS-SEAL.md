# BATCH65 · G5-26 旧堡专属 Boss 符印与石台压暗

日期：2026-12-02
状态：本地 18/18、特殊关回归 39/39、Pages 19/19、构建与全量回归均通过；功能已提交并推送。
前序：BATCH64 / G5-25（13 个特殊关 Boss 石台覆盖）

## 1. 本轮目标

G5-21 的主线六章符印里，旧堡一直借用了别的章节语义：石台有了、Boss 房有了，但没有一枚“只属于旧堡”的地面印记。旧堡的棕砖地面和锈红石台又都偏暖，直接叠一枚灰符印会糊在一起。

G5-26 只收口两件事：

- 给旧堡补第六枚专属符印 `bossSealFort`，不新增系统、不改碰撞、不改刷怪；
- 把旧堡石台从 `0.88` 压到 `0.74`，让符印在棕砖地上读得出来；
- 旧堡来源的特殊关继续共用暗石台，但**不获得符印**，保持“主线章节符印”的语义。

## 2. 新美术：旧堡铁印

- 源文件：`docs/revamp/g5-3d/boss-seal-fort.png`
- 运行时副本：`assets/01-primary/world/boss-seal-fort.png`
- 尺寸：128 × 128；大小：3,228 B
- 生成器：`art-src/g5/boss-seal.cjs` 新增 `fort` 变体
- 渲染入口：`art-src/g5/render-boss-seal.cjs` 的 `VARIANTS` 扩到 6 张，`fort` 的辉光偏橙 `[230,120,60]`
- 固定 seed：`SEEDS.fort = 7306`
- 调色板：`0x1a1411 / 0x2a211a / 0x4a3020 / 0x7a4020 / 0xa84a20 / 0xd8662a / 0xf0a060 / 0xffd090`

结构上刻意“像铁箍，不像法阵”：

- 四段断开的铁箍弧，每段之间留缺口；
- 四枚斜角铁钉 + 四枚朝内锈钉；
- 中央暗铁方板、锈红边、黑孔，两道余烬裂缝；
- 四角浅铁钉帽，作为缩到游戏内 `1.6×` 后的读点；
- 不画完整封闭环，不做传送阵 / 机关暗示。

第一版生成后偏灰，在灰色石台上对比不足；随后把断弧、斜角钉、朝内钉、中央边框改用更亮的 `ringHot / accent / glow`，并提高运行时 alpha，最终在 960 / 640 / 844 下都能读出“方芯 + 橙锈断环”。

六枚符印总览：`docs/revamp/g5-3d/boss-seal-contact.png`（3×2 深色底，888 × 644，44,609 B）。旧堡是方芯 + 断环，和竹节、日盘、潮汐、熔核、星火区分明显。

## 3. 运行时接入

`src/scenes/play.js`：

- `BOSS_SEAL` 由 5 项扩为 6 项，新增 `fort: 'bossSealFort'`；
- 旧堡 Boss 房 `__dbg.seal()` 现在返回 `bossSealFort`，坐标 `(384, 416)`，`scale 1.6`；
- 旧堡石台 `alpha = 0.74`，其他主题保持 `0.88`；
- 旧堡符印 `alpha = 0.60`，tween 峰值 `0.78`；其他主题保持 `0.52 / 0.72`；
- `BOSS_SEAL` 仍按 `chapterId` 直接取，不做主题回退。因此 `cellar / fists` 等 `fort` 主题特殊关只共用暗石台，`seal` 仍为 `null`。

`tools/build.mjs`：

- 新增 `bossSealFort` 资源键，路径 `assets/01-primary/world/boss-seal-fort.png`；
- `FRAME` 新增 `bossSealFort: [128,128]`；
- 图集切片由 `214` 增至 `215`。

`assets/CREDITS.md` 的符印署名扩为：

`boss-seal-{bamboo,fort,desert,sunken,lava,sky}.png — G5-21/26 各章 Boss 场印记 6 张 128×128`

## 4. 本地验收：旧堡 6 关 × 3 分辨率

脚本：`/tmp/test-boss-seal-g526.mjs`
记录：`docs/audit/PLAYTEST-BOSS-SEAL-G5-26.json`
截图：`docs/revamp/playtest/g526-fort-seal-{1..6}-{960,640,844}.png`，共 18 张

每关启动旧堡对应关卡，`__dbg.jump('boss')` 进 Boss 房，等待 2600 ms 后读取并截图。

| 关卡 | Boss HP | 960 | 640 | 844 | 石台 | 符印 | 障碍 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| fort:1 | 39 | PASS | PASS | PASS | `bossDaisFort / 0.74` | `bossSealFort / 1.6` | 4 / 0 |
| fort:2 | 39 | PASS | PASS | PASS | 同上 | 同上 | 4 / 0 |
| fort:3 | 37 | PASS | PASS | PASS | 同上 | 同上 | 4 / 0 |
| fort:4 | 43 | PASS | PASS | PASS | 同上 | 同上 | 4 / 0 |
| fort:5 | 40 | PASS | PASS | PASS | 同上 | 同上 | 4 / 0 |
| fort:6 | 46 | PASS | PASS | PASS | 同上 | 同上 | 4 / 0 |

18/18 `passed:true`、`errors:[]`。共同结果：

- 石台 `visible:true`、坐标 `x384 y416`、`scale 1.2`、`alpha 0.74`；
- 符印 `visible:true`、`scale 1.6`、`alpha` 实测在 `0.66–0.67` 之间（tween 期间采样）；
- `theme:'fort'`；
- `obstacles.count:4`、`overlap:0`；
- `banner:[]`；
- `status.roomType:'boss'`。

已人工检查 `fort-1-960`、`fort-1-640`、`fort-6-844`：960 下橙锈断环与方形中心清楚；640 下石台接近满宽但未裁切；844 下完整；玩家站在中心时会遮住一部分符印，但环与方芯仍可读。旧堡石台比 G5-24 明显更暗，符印没有再糊进地面。

## 5. 特殊关回归：13 关 × 3 分辨率

脚本：`/tmp/test-special-regress-g526.mjs`
记录：`docs/audit/PLAYTEST-SPECIAL-DAIS-REGRESS-G5-26.json`

| 特殊关 | 主题 | 石台 | alpha | 符印 | 障碍 |
| --- | --- | --- | --- | --- | --- |
| firefly | field | `bossDaisBamboo` | 0.88 | null | 4 / 0 |
| cellar | fort | `bossDaisFort` | 0.74 | null | 4 / 0 |
| caravan | desert | `bossDaisDesert` | 0.88 | null | 4 / 0 |
| ship | water | `bossDaisSunken` | 0.88 | null | 4 / 0 |
| forge | lava | `bossDaisLava` | 0.88 | null | 4 / 0 |
| epilogue | sky | `bossDaisSky` | 0.88 | null | 4 / 0 |
| darkhall | sky | `bossDaisSky` | 0.88 | null | 4 / 0 |
| mirror | water | `bossDaisSunken` | 0.88 | null | 4 / 0 |
| ashfall | sky | `bossDaisSky` | 0.88 | null | 4 / 0 |
| kunai | field | `bossDaisTrial` | 0.88 | null | 4 / 0 |
| fists | fort | `bossDaisFort` | 0.74 | null | 4 / 0 |
| poor | desert | `bossDaisDesert` | 0.88 | null | 4 / 0 |
| speedrun | desert | `bossDaisDesert` | 0.88 | null | 4 / 0 |

39/39 `passed:true`、`errors:[]`。13 个特殊关符印全部 `null`，石台 alpha 全部符合新规则（fort 主题 `0.74`，其余 `0.88`），障碍均为 4 块 / `overlap:0`。只额外保存 `g526-special-cellar-960.png`、`g526-special-fists-960.png` 两张实拍，确认旧堡来源特殊关没有符印、暗石台正常。

## 6. 构建与全量回归

- `npm run build`：首屏 `2007 KB / 2.00 MB`，gzip `804 KB`
- `dist/assets.c9fb233e.js`
- `dist/game.80d4afc7.js`
- 图集 `web/atlas/core.png` `199 KB / 215 切片`
- `npm run build:single`：单文件 `2116 KB`，`web/game.html`
- `sw.js`：`na-b18-ec1abca6`
- `npm run smoke`：9 项 PASS，`SMOKE OK`
- `npm run audit`：49/49 关、108/108 屏、6 Boss、35 过渡，`AUDIT OK`
- `npm run audit:font`：`CHARS 1440 / CMAP 3939 / MISSING 0`
- `npm run audit:font:single`、`npm run audit:font:ui`：均 `passed:true`

## 7. Pages 线上复核

功能提交推送后，Pages 线上 entry 已切到：

- `./dist/assets.c9fb233e.js`
- `./dist/game.80d4afc7.js`

线上验收：

- `npm run audit:pages`：`passed:true`，entry 6 章 / 36 关 / 6 Boss / 36 屏；`stage` 为 `lava:9`，10 房，`world` 为 `mire-6`，`errors:[]`；
- `npm run audit:font:pages`：960 / 640 / 844 均通过；线上字体 `133856 B`，`passed:true`；
- `npm run audit:font:pwa`：在线 SW 接管、断网标题 / 地图字体正常，`passed:true`。

Boss 房线上验收：`docs/audit/PLAYTEST-BOSS-SEAL-PAGES-G5-26.json`

- 旧堡 6 关 × 960：6/6 通过；石台 `bossDaisFort / 0.74`，符印 `bossSealFort / 1.6`，符印 alpha 实测 `0.69–0.70`；
- 13 个特殊关 × 960：13/13 通过；符印全部 `null`，石台映射和 alpha 规则与本地一致；
- 无 `errors:[]`；
- 截图：`docs/revamp/playtest/g526-fort-seal-pages-{1..6}-960.png` 共 6 张。

## 8. 已知边界

- 本轮只验证“进入 Boss 房”的单房状态，没有完整游玩旧堡 6 关，也没有完整游玩 13 个特殊关。
- 玩家站在符印正中心时会遮住方芯与部分断环，这是俯视构图下的正常遮挡，不是渲染缺失。
- 640 下旧堡石台接近满宽但未裁切；再窄的宽度未专门验证。
- 特殊关继续不获得符印，避免和主线 G5-21 的“章节印记”语义混淆；如果以后要给特殊关加专属符号，应另开一套 key，不要复用 `BOSS_SEAL`。
- 符印仍是纯地面视觉，不占碰撞格、不影响刷怪 / 攻击 / 障碍避让。
- G5-24 报告里“旧堡石台亮度未改”的说法已被本轮 `0.74` 覆盖；以本报告为准。

## 9. 提交与产物

- 功能提交：`57ec434 feat(g5): G5-26 fort boss seal and darker dais`
- 文档提交：本轮报告与 Pages 验收记录随后提交
- 远端：`https://github.com/Elijah-Lin-Dancer/game-dev.git`，分支 `main`
- Pages：`https://elijah-lin-dancer.github.io/game-dev/`
- 线上 entry：`./dist/assets.c9fb233e.js` / `./dist/game.80d4afc7.js`
- SW cache：`na-b18-ec1abca6`

飞书归档：https://my.feishu.cn/file/EgVLbCzYFoI6sIx0estcOnlanHh
