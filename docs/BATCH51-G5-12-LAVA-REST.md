# BATCH51 · G5-12 熔岩地心休息篝火

日期：2026-11-30
范围：G5「美术 + 可玩性」主线，熔岩地心 `rest` 房专属摆件
结论：**通过（定向验证）**；`playthrough:false`，不是完整熔岩关通关。

## 1. 为什么做

`lava` 的 `rest` 房此前仍借用通用 `campfire`，而且放大到 `scale 3`。熔岩地心的地面本身就是橙色熔岩纹，通用篝火放大后既不像火山环境里的火塘，也会和背景抢色。`fort` 已有 `fortRest`，`forge` 特殊关已有黑铁火盆；把 `lava` 的休息点换成低矮火山岩火塘，能补齐“熔岩休息”这一格，同时不改休息房任何结算逻辑。

## 2. 素材

- 生成器：`art-src/g5/lava-rest.cjs`，seed `6301`，24 色。
- 结构：8 块粗石围成低矮火塘，中心灰烬床，交叉黑柴，石缝熔岩裂纹，三层橙火，顶部火星；4 帧只改变火焰高度与倾斜。
- 渲染：`art-src/g5/render-lava-rest.cjs`，输出 `4 × 48 × 64`；透明像素叠暖橙光 `glow {cx:24, cy:34, r:20, a:0.19, rgb:[255,104,32]}`。
- 源图：`docs/revamp/g5-3d/lava-rest-fire.png`，`192×64`，1,456 B；整图 bbox `(5,17)-(187,52)`，单帧 bbox 均为 `(5,17)-(43,52)`。
- 运行时副本：`assets/01-primary/world/lava-rest-fire.png`，1,456 B。
- 素材台账：`assets/CREDITS.md` 新增 G5-12 行，沿用 ink-studio MIT 口径。

预览：`/tmp/lava-rest-preview.png`、`/tmp/lava-rest-0.png`、`/tmp/lava-rest-2.png`（临时文件，不入库）。

## 3. 运行时

- `tools/build.mjs`：新增 `lavaRest`，`FRAME [48,64]`。
- `src/scenes/boot.js`：新增 `lava-rest-burn`，帧 0–3，8 fps，循环。
- `src/scenes/play.js` 的 `rest` 分支：
  - `fort` 仍用 `fortRest`，`scale 1.6`，`fort-rest-burn`；
  - `spec.chapterId === 'lava'` 时用 `lavaRest`，`scale 1.5`，`lava-rest-burn`；
  - 其他章节仍回退 `campfire`，`scale 3`。
- `openRest()`、回血 / 扣金币、`used` 压暗、`findFreeSpot(120)` 均未改。

## 4. 定向验证

测试脚本：`/tmp/test-lava-rest.mjs`（临时）；结果：`docs/audit/PLAYTEST-LAVA-REST-G5-12.json`。

方法：`lava:1` 直接启动，`__dbg.jump(8)` 进入 `8:rest`；清掉层间天赋面板；把金币设 3、HP 设 10 作为夹具，真实键盘 `E` 开面板、`1` 选「付 2 金币 · 回 6 血」。

| 视口 | 房间 | 贴图 / 缩放 / 动画 | 面板 | HP | 金币 | 使用后 |
|---|---|---|---|---|---|---|
| 960×540 | `8/10 rest` | `lavaRest` / `1.5` / `lava-rest-burn` | 付 2 金币 · 回 6 血 / 离开 | 10 → 16 | 3 → 1 | `used:true`，tint `9407106`（`0x8f8a82`），动画继续 |
| 640×360 | `8/10 rest` | 同上 | 同上 | 10 → 16 | 3 → 1 | 同上 |
| 844×390 | `8/10 rest` | 同上 | 同上 | 10 → 16 | 3 → 1 | 同上 |

- 三个视口均 `errors:[]`。
- 截图：
  - `docs/revamp/playtest/g512-lava-rest-960-before.png`
  - `docs/revamp/playtest/g512-lava-rest-960-panel.png`
  - `docs/revamp/playtest/g512-lava-rest-960-after.png`
  - `docs/revamp/playtest/g512-lava-rest-640-before.png`
  - `docs/revamp/playtest/g512-lava-rest-640-panel.png`
  - `docs/revamp/playtest/g512-lava-rest-640-after.png`
  - `docs/revamp/playtest/g512-lava-rest-844-before.png`
  - `docs/revamp/playtest/g512-lava-rest-844-panel.png`
  - `docs/revamp/playtest/g512-lava-rest-844-after.png`

**观感备注**：低矮黑石火塘在橙色熔岩地面上比通用篝火更像“环境里的火”，640 中央位置最清楚；960 / 844 的随机落点在左上，靠 HUD，仍可辨认。火焰是橙黄色，和地面同色系，不靠高亮取胜，靠黑石圈和灰烬床拉开层次。

## 5. 构建

- 首屏 1,953 KB / gzip 752 KB。
- `dist/assets.22fccf81.js` 133,765 B。
- `dist/game.f768a5eb.js` 394,279 B。
- 图集 `web/atlas/core.png` 196 张切片 / 154,963 B。
- 字体 `web/fonts/game.woff2` 133,892 B。
- 单文件 `web/game.html` 2,096,199 B（2,047 KB）。
- PWA `sw.js` cache `na-b18-e5289be6`。
- `index.html` 入口：`./dist/assets.22fccf81.js`、`./dist/game.f768a5eb.js`。

## 6. 自动验收

- `npm run smoke`：`SMOKE OK`，触屏攻击 / 摇杆互斥通过。
- `npm run audit`：`SUMMARY {"stagesExpected":49,"stagesRun":49,"stagesPass":49,"screensExpected":108,"screensPass":108,"bossesPass":6,"transitionsPass":35}`，`AUDIT OK`。
- `npm run audit:font`：`CHARS 1427 / CMAP 3939 / MISSING 0`，`GLYPHS OK`。
- `npm run audit:font:single`：`passed:true`。
- `npm run audit:font:ui`：`passed:true`。
- `npm run audit:pages`：**线上 Pages 复核** `passed:true`、`errors:[]`；入口 `./dist/assets.22fccf81.js` / `./dist/game.f768a5eb.js`；`world mire-6` 36/36、`visible 1312`、`missing []`。
  - 首次执行时线上仍指向 G5-11 旧入口；推送并等待部署后重跑，入口与 SW 均已切到 G5-12。
- `npm run audit:font:pages`：`passed:true`、`errors:[]`，线上字体复核入口同上。

## 7. 限制

- 只验证熔岩 `rest` 单房间，没有完整跑 `lava:1` 的 10 房。
- 金币 3 / HP 10 是测试夹具，不是自然流程；回血 +6 是 `rest` 既有公式，不是 G5-12 新增。
- `used` 后仍保留 `lava-rest-burn` 动画，仅压暗 tint；与 `fortRest` 行为一致，未额外做熄火帧。
- 随机落点在 960 / 844 时靠近 HUD，截图里视觉重心偏左上；不影响交互。
- 没有新增玩法差异，`lava` 休息仍按「付 2 金币回 6 血」结算。

## 8. 提交与线上

- 提交：`b8c4148 feat(art): G5-12 lava rest fire pit and runtime`。
- Pages：`https://elijah-lin-dancer.github.io/game-dev/`，线上复核 `passed:true`、`errors:[]`，入口 `assets.22fccf81.js` / `game.f768a5eb.js`，SW `na-b18-e5289be6`。
- 飞书：`https://my.feishu.cn/file/B313bVXERoFIvwxM2accUtoWngh`。
