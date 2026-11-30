# BATCH50 · G5-11 沙海 / 沉水石龛专属件

日期：2026-11-30  
分支：`main`  
起始 HEAD：`4c6aa18 docs(audit): record G5-10 Pages pass and font checks`

## 1. 结论

G5-7 把旧堡的 gate / rest 换成了专属石像与石环篝火，但 `shrine` 仍是通用 16×16 `statue` 染青。G5-9 把熔炉 `brazier` 收口后，`shrine` 是最后一个还在跨章节借用的关键摆件。

本轮没有做“一个通用石龛硬套所有章节”，而是查了实际房间模板：

- `desert` 沙海遗迹：`battle / battle / battle / elite / shrine / shop / boss`
- `sunken` 沉水神殿：`battle / battle / battle / elite / elite / treasure / shrine / boss`
- `fort` 旧堡没有 `shrine` 房，`lava` 也没有

所以 G5-11 只做两套：`desertShrine` 与 `sunkenShrine`。旧堡不新增一个永远不会出现的石龛；其他章节 / 特殊关仍保留通用 `statue` 作为兜底。

## 2. 美术

源文件：

- `art-src/g5/shrine.cjs`（同一石龛结构，两套 24 色主题材质）
- `art-src/g5/render-shrine.cjs`

两套共用轮廓：三级石台、两侧短柱、横梁、中央祭台、三颗祈愿石。主题差异放在顶部和材质上：

| 版本 | 材质 | 顶部主题 | 三颗祈愿石 | 地面细节 |
|---|---|---|---|---|
| `desertShrine` | 暖砂岩，浅金边 | 金色日盘 + 八道短光刺 | 红 / 青 / 金 | 两侧沙堆 |
| `sunkenShrine` | 湿青石，蓝绿高光 | 珍珠 + 两侧珊瑚 | 珊瑚 / 蓝 / 珍珠 | 台前浅水洼 |

输出：

| 文件 | 尺寸 | alpha bbox | bytes |
|---|---|---|---|
| `docs/revamp/g5-3d/desert-shrine.png` | 48×64 | `(2,14)-(46,55)` | 583 |
| `docs/revamp/g5-3d/sunken-shrine.png` | 48×64 | `(2,17)-(46,55)` | 565 |

运行时副本：

- `assets/01-primary/world/desert-shrine.png`
- `assets/01-primary/world/sunken-shrine.png`

美术判断：

- 顶部日盘 / 珍珠把两套石龛的第一眼区分拉开；远看是同一套“石龛”语言，近看材质不同。
- 三颗祈愿石故意做成三个亮点，对应面板里的「攻击 / 移速 / 攻速」三选一，不靠文字解释。
- 48×64 内保留石材刻槽、风蚀缺口和裂纹；透明底，不铺大面积光晕，避免在沙漠 / 水面上糊成一团。

## 3. 运行时

- `tools/build.mjs`：新增 `desertShrine`、`sunkenShrine`，`FRAME [48,64]`；图集 195 张切片。
- `src/scenes/play.js` 的 `shrine` 分支：
  - `chapterId === 'desert'` → `desertShrine`；
  - `chapterId === 'sunken'` → `sunkenShrine`；
  - 其他章节 / 特殊关 → 继续 `statue` + `0x9fd8d0` 青色 tint；
  - 专属件 `scale 1.35`，不再额外染青。
- 未改：`openEvent()` 的四个选项、`nearestProp(56)` 交互距离、`used` 状态、`setTint(0x777777)` 使用后压暗、`findFreeSpot(150)`、碰撞 / 门锁 / 刷怪 / Boss / 存档。

## 4. 验收

测试方式：直接启动 `desert:1` / `sunken:1`，用 `__dbg.jump()` 跳到石龛房；进入房间时若有层间天赋面板，先用 `__dbg.chooseIdx(0)` 关掉，再用真实键盘 `E` 打开石龛、真实键盘 `1` 选「攻击 +1」。

| 章节 | 视口 | 房间 | 纹理 | 石龛面板 | 选择后 | 结果 |
|---|---|---|---:|---|---|---|
| 沙海遗迹 | 960×540 | 5/7 | `desertShrine` | 4 项，含「攻击 +1」 | `power 1`；`used:true`；tint `0x777777` | 通过 |
| 沙海遗迹 | 640×360 | 5/7 | `desertShrine` | 同上 | 同上 | 通过 |
| 沙海遗迹 | 844×390 | 5/7 | `desertShrine` | 同上 | 同上 | 通过 |
| 沉水神殿 | 960×540 | 7/8 | `sunkenShrine` | 同上 | 同上 | 通过 |

补充：

- 石龛 `scale` 均为 `1.35`。
- 使用后 HUD 右上出现 `攻+1 速+0 频+0`，石龛整体压暗为 `0x777777`。
- `errors: []`。
- 机读记录：`docs/audit/PLAYTEST-SHRINE-G5-11.json`（`passed:true`、`playthrough:false`）。

截图：

- `docs/revamp/playtest/g511-shrine-desert-960-before.png`
- `docs/revamp/playtest/g511-shrine-desert-960-panel.png`
- `docs/revamp/playtest/g511-shrine-desert-960-after.png`
- `docs/revamp/playtest/g511-shrine-desert-640-before.png`
- `docs/revamp/playtest/g511-shrine-desert-640-panel.png`
- `docs/revamp/playtest/g511-shrine-desert-640-after.png`
- `docs/revamp/playtest/g511-shrine-desert-844-before.png`
- `docs/revamp/playtest/g511-shrine-desert-844-panel.png`
- `docs/revamp/playtest/g511-shrine-desert-844-after.png`
- `docs/revamp/playtest/g511-shrine-sunken-960-before.png`
- `docs/revamp/playtest/g511-shrine-sunken-960-panel.png`
- `docs/revamp/playtest/g511-shrine-sunken-960-after.png`

## 5. 构建与回归

| 项目 | 结果 |
|---|---|
| `npm run smoke` | `SMOKE OK` |
| `npm run audit` | 49/49 关、108/108 屏、6/6 Boss、35/35 转场 |
| `npm run audit:font` | 1426 字 / CMAP 3939 / 缺字 0 |
| `npm run build:single` | 单文件 2,095,299 B（2046 KB） |
| `npm run audit:font:single` | `passed: true` |
| `npm run audit:font:ui` | `errors: []`、`passed: true` |
| 首屏 | 1953 KB / gzip 757 KB |
| 素材数据 | 133,704 B（131 KB） |
| 游戏逻辑 | 394,024 B（385 KB） |
| 图集 | 195 切片 / 154,644 B |
| 字体 | 133,776 B（131 KB） |
| SW 缓存 | `na-b18-4b5453a9` |

## 6. Pages 线上复核

提交 `9efb1f3 feat(art): G5-11 desert and sunken shrine props` 推送后，Pages 复核通过：

| 项目 | 结果 |
|---|---|
| 入口 | `./dist/assets.f5e09597.js`、`./dist/game.39bcf886.js` |
| `sw` | `true` |
| 数据规模 | 6 章 / 36 关 / 6 特殊关 / 4 条件关 / 36 屏 / 6 Boss |
| 代表世界屏 | `mire-6`，36/36，visible 1312，missing `[]` |
| pageerror / console error | `[]` |
| `passed` | `true` |
| Pages 字体复核 | `passed: true`；online font 200 / 133,776 B |

## 7. 已知限制

- 只验证了石龛单个房间，没有跑完整 `desert:1` / `sunken:1`；因此记录是 `playthrough:false`。
- 进入石龛房时的层间天赋面板是用 `__dbg.chooseIdx(0)` 关掉的，不是完整正常流程；石龛本身的打开与选择用真实键盘 `E` / `1`。
- 960 沙海截图中石龛随机落在左上，靠近 HUD；640 / 844 的构图更干净。这是 `findFreeSpot` 的随机落点，不是遮挡 bug。
- 沉水版只做了 960 截图；与沙海共用同一几何，640 / 844 的适配由沙海版覆盖。
- 本轮只换视觉，不改石龛的数值、选项数量或使用后状态。

## 8. 下一步

`shrine` 通用件已收口到沙海 / 沉水两套；剩下可继续的 G5 线：

- 熔岩地心的 `rest` 仍是通用 `campfire` 放大 3 倍，可做熔岩专属休息篝火；
- 沙海 / 沉水的 `shop` 仍用通用 `villager2`，可做商队 / 水族商人；
- `forge` 完整关与首通旗标链路仍未跑通，仍是 `playthrough:false`。

本轮不把上述任一项写成已完成。
