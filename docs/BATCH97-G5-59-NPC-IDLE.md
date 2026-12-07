# BATCH97 / G5-59 活人感：引路人 / 商贩待机 + 守堡人的灯

飞书报告：https://my.feishu.cn/file/PzpdbBNt2ogN8JxCZRNc8lsrntT
飞书演示 GIF：https://my.feishu.cn/file/JvCLbDnC9oHT8vxQq9hc3cAtnQO；飞书静态图：https://my.feishu.cn/file/Hf70byAwzoMWS4xxeTxclLLXn7d

## 结论

BATCH96 补完旧堡引路人后，五章首房和五章商店的 NPC 仍是「贴图站桩」：雾里有灰尘、火把在晃，人却一动不动。本批做三件事，都不改数值、不改房型、不改交互判定：

1. **引路人待机呼吸**：五章首房引路人以 1.8 为基准做 ±1.8% 的极缓缩放，周期 1.5–1.86 秒，按 x 坐标错相，避免同屏同频。
2. **商贩待机微动**：五章摊主在呼吸之外加 ±0.9° 的左右轻摆（原点在脚底），货品原有 5px 浮动不变。
3. **守堡人的灯**：旧堡首房引路人脚下加一圈暖色光池，跟随灯芯做 0.22→0.12 的明暗脉动；只挂旧堡，不扩散到其他四章。

顺手修掉一个实机问题：640 视口下 `findHudSafeSpot` 只校验屏幕上方，引路人可能落到房间最底部、被底部操作 HUD 压住。现在加了 `maxScreenY`，旧堡 640 引路人稳定落在 HUD 上方。

## 实现

| 位置 | 改动 |
|---|---|
| `src/scenes/play.js` `idleNpc()` | 新增通用待机：`scaleX = base*1.018`、`scaleY = base*0.982`，`yoyo + repeat -1`，`Sine.easeInOut`；商贩额外 `angle: 0.9`，周期 1.7× |
| `src/scenes/play.js` `ensureGuideGlow()` | 运行时生成 128×128 径向渐变 CanvasTexture `guideGlow`，中心暖白→琥珀→透明；只生成一次 |
| `src/scenes/play.js` 引路人段 | 有 `guideProfile` 时调用 `idleNpc`；`artChapter === 'fort'` 时在 `roomWrap` 加 `guideGlow`（`scale 1.55`、`alpha 0.22`、`ADD`），tween 到 `0.12`，换房随 `roomWrap` 自动销毁 |
| `src/scenes/play.js` 商店段 | 摊主 `setScale` 后统一 `idleNpc(..., true)`；`villager2` 通用摊也生效 |
| `src/scenes/play.js` `findHudSafeSpot()` | 新增可选 `maxScreenY`；引路人调用改为 `cam.height - 140`，640 下不再压底部 HUD |

呼吸幅度只有 3% 左右（1.8 → 1.818 / 1.782），在 960 下约 1–2 px；截图单帧几乎看不出，但动起来能感到「人在喘气」。光池是唯一明显的静态变化：旧堡地面会多一圈随灯呼吸的暖光。

## 验收

正式探针 `tools/probe_npc_idle.mjs`：每章进首房采样 5 次（360ms 间隔），读 `guide.spr.scaleX/scaleY` 与 `guide.halo.alpha`；再 `jump` 到商店房，采样摊主 `angle/scale`。只看幅度，不依赖某一帧。

| 场景 | 结果 | 关键幅度 | 证据 |
|---|---|---|---|
| 960 五章引路人 + 五章商店 | **10/10 PASS** | 引路人 Δscale 0.022–0.029；旧堡光池 Δalpha 0.097；摊主 Δangle 0.27–0.46° | `docs/audit/G559-NPC-IDLE.json`；`docs/revamp/playtest/g559-*-guide-960.png`、`g559-*-shop-960.png` |
| 640 五章引路人 | **5/5 PASS** | Δscale 0.024–0.032；旧堡光池 Δalpha 0.098 | `docs/audit/G559-NPC-IDLE-640.json`；`docs/revamp/playtest/640/g559-*-guide-640.png` |
| 单文件五章 + 五章商店 | **10/10 PASS** | Δscale 0.022–0.031；摊主 Δangle 0.24–0.46° | `docs/audit/G559-NPC-IDLE-SINGLE.json`；`docs/revamp/playtest/single/g559-*` |
| 全量结构审计 | **49/49 关、108/108 屏、6/6 Boss、35/35 过渡** | `SUMMARY {"stagesExpected":49,"stagesRun":49,"stagesPass":49,"screensExpected":108,"screensPass":108,"bossesPass":6,"transitionsPass":35}` | `docs/audit/FULL-AUDIT.json`；`AUDIT OK` |

动态演示（8 帧，4fps，640×360）：

![守堡人待机演示](revamp/playtest/g559-idle.gif)

旧堡 960：引路人居中，脚下暖光池；640：落点上移后完整露出，不再压 HUD。

![旧堡 960 引路人](revamp/playtest/g559-fort-guide-960.png)

![旧堡 640 引路人](revamp/playtest/640/g559-fort-guide-640.png)

旧堡商店摊主 + 三件货（截图时已选完天赋，面板不再挡）：

![旧堡商店摊主](revamp/playtest/g559-fort-shop-960.png)

## 构建

| 项 | 数值 |
|---|---|
| 首屏预算 | **1986 KB / 2.00 MB（gzip 773 KB）**，较 BATCH96 +2 KB |
| 图集 | 156 KB / 232 切片（未变） |
| 素材数据 | 133 KB → `dist/assets.8b6006e3.js` |
| 游戏逻辑 | 409 KB → `dist/game.6bc8e260.js` |
| 单文件 | 2354 KB → `web/game.html` |
| PWA | `sw.js` `na-b18-1485a5ea` |

## 已知限制

1. 待机幅度刻意压得很小；如果站在 960 全屏前盯着看，呼吸仍属于「细看才有」级别，不是明显的卡通弹跳。
2. 光池只给旧堡守堡人；竹隐 / 沙婆 / 守泽人 / 熔匠仍没有灯，夜间身份差靠立绘本身。
3. 光池是屏幕空间叠加的伪光，不参与碰撞、不照亮敌人，也不随墙体遮挡裁切；贴墙时会略微压到墙脚。
4. 商贩轻摆的 angle 只有 0.9°，主要靠缩放呼吸被感知；如果后续要更明显的「招揽」动作，需要 2 帧立绘或单独手臂件。
5. `maxScreenY = cam.height - 140` 会缩小引路人可选落点；极端小房间会回退到房间中心（仍是安全点）。

## 改动文件

- 修改：`src/scenes/play.js`（`idleNpc` / `ensureGuideGlow` / 引路人段 / 商店段 / `findHudSafeSpot`）
- 新增工具：`tools/probe_npc_idle.mjs`、`tools/make_idle_gif.mjs`
- 证据：`docs/audit/G559-NPC-IDLE.json`、`G559-NPC-IDLE-640.json`、`G559-NPC-IDLE-SINGLE.json`、`docs/audit/FULL-AUDIT.json`
- 截图：`docs/revamp/playtest{,/640,/single}/g559-*`；GIF `docs/revamp/playtest/g559-idle.gif`
- 构建产物：`dist/game.6bc8e260.js`、`dist/assets.8b6006e3.js`、`index.html`、`sw.js`、`web/game.html`

## 线上

- Pages：https://elijah-lin-dancer.github.io/game-dev/
- 版本：`game.6bc8e260.js` / `assets.8b6006e3.js` / SW `na-b18-1485a5ea`
- 部署后复核：五章引路人 + 五章商店 **10/10 PASS**（`docs/audit/PLAYTEST-NPC-IDLE-G5-59-PAGES.json`）；截图 `docs/revamp/playtest/pages/g559-*-guide-960.png`、`g559-*-shop-960.png`

![Pages 旧堡引路人](revamp/playtest/pages/g559-fort-guide-960.png)
