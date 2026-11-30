# BATCH52 · G5-13 熔核宝箱

日期：2026-11-30
范围：G5「美术 + 可玩性」主线，熔岩地心 `treasure` 房专属摆件
结论：**通过（定向验证）**；`playthrough:false`，不是完整熔岩关通关。

## 1. 为什么做

`lava` 的 `treasure` 房此前仍用通用木箱，放大到 `scale 2.6`。熔岩地心的地面是橙红色熔岩纹，木箱既不防风化，也没有“熔核”主题；宝箱又是这关唯一的钥匙消耗点，值得给一个能一眼认出的专属件。`G5-12` 之后，`lava` 的 `rest` 已经收口，`treasure` 是这一关剩下的通用大件。

## 2. 素材

- 生成器：`art-src/g5/lava-chest.cjs`，seed `6401`，24 色。
- 结构：黑曜石 / 火山岩箱体，四角金箍、正面横向金带、金环熔核锁、锁芯橙光；侧板熔岩裂纹和铆钉。
- 两帧：
  - 合盖：厚石盖 + 金边 + 顶面三道凝灰脊 + 盖缝一线橙光；
  - 开盖：盖板立在箱后，内面黑石底 + 熔岩裂纹，箱口熔岩池底，残留三枚金币 / 金屑，两侧铁铰链。
- 渲染：`art-src/g5/render-lava-chest.cjs`，输出 `2 × 48 × 48`；透明像素叠锁芯 / 内腔暖光。
- 源图：`docs/revamp/g5-3d/lava-chest.png`，`96×48`，955 B；合盖 bbox `(9,18)-(39,45)`，开盖 bbox `(9,12)-(39,39)`（bbox 含透明光晕）。
- 运行时副本：`assets/01-primary/world/lava-chest.png`，955 B。
- 素材台账：`assets/CREDITS.md` 新增 G5-13 行。

预览：`/tmp/lava-chest-preview2.png`（8× 放大，临时文件）。

## 3. 运行时

- `tools/build.mjs`：新增 `lavaChest`，`FRAME [48,48]`。
- `src/scenes/play.js`：
  - `treasure` 分支：`lava` 用 `lavaChest`，`scale 1.6`；其他章节仍 `chest`，`scale 2.6`。
  - `openChest()` 未改：仍然校验 1 把钥匙、`setFrame(1)` 切到开盖帧、掉武器 / 金币 / 升级。
  - 新增 `findChestSpot()`：宝箱 48×48，随机落点可能压到顶部 HUD；用摄像机 `worldView` 把屏幕 Y 坐标压到 `>=138` 再返回，避免顶栏挡住箱体。
  - `findFreeSpot()` 新增可选 `minY` 参数，默认 `0`，不改变其他调用。
- `src/scenes/boot.js` 未改，宝箱是静态双帧，不走动画。

## 4. 定向验证

测试脚本：`/tmp/test-lava-chest.mjs`（临时）；结果：`docs/audit/PLAYTEST-LAVA-CHEST-G5-13.json`。

方法：`lava:1` 直接启动，`__dbg.jump(6)` 进入 `6:treasure`；清层间天赋；真实键盘 `E`。先 `keys(0)` 验证无钥匙拒绝，再 `keys(1)` 验证开箱。截图时把玩家放到箱子侧边 54px，避免玩家挡住箱体，并等待房名横幅消失。

| 视口 | 房间 | 宝箱 | 0 钥匙 E | 1 钥匙 E |
|---|---|---|---|---|
| 960×540 | `6/10 treasure` | `x719 y693`，`lavaChest`，帧 0，`scale 1.6` | `keys 0`、`used:false`、`drops 0` | `keys 0`、`frame 1`、`used:true`、`prompt E 空箱子`、可见 `weapon` + `upg` |
| 640×360 | `6/10 treasure` | `x596 y505`，同上 | 同上 | `keys 0`、`frame 1`、`used:true`、可见 `weapon` + `upg` |
| 844×390 | `6/10 treasure` | `x98 y408`，同上 | 同上 | `keys 0`、`frame 1`、`used:true`、可见 `coin` + `upg` + `weapon` |

- 三个视口均 `errors:[]`。
- 960 / 640 开箱后金币被近距离自动拾取，只留下 2 个可见掉落；844 留下 3 个。`openChest()` 仍生成 3 份掉落，不是数量改动。
- 宝箱落点均避开顶部 HUD；`findChestSpot()` 因此加入。
- 截图：
  - `docs/revamp/playtest/g513-lava-chest-960-before.png`
  - `docs/revamp/playtest/g513-lava-chest-960-after.png`
  - `docs/revamp/playtest/g513-lava-chest-640-before.png`
  - `docs/revamp/playtest/g513-lava-chest-640-after.png`
  - `docs/revamp/playtest/g513-lava-chest-844-before.png`
  - `docs/revamp/playtest/g513-lava-chest-844-after.png`

## 5. 构建

- 首屏 1,955 KB / gzip 758 KB。
- `dist/assets.d17e62fb.js` 133,825 B。
- `dist/game.6700c95c.js` 394,523 B。
- 图集 `web/atlas/core.png` 197 张切片 / 155,440 B。
- 字体 `web/fonts/game.woff2` 133,776 B。
- 单文件 `web/game.html` 2,096,983 B（2,048 KB）。
- PWA `sw.js` cache `na-b18-90c43375`。
- `index.html` 入口：`./dist/assets.d17e62fb.js`、`./dist/game.6700c95c.js`。

## 6. 自动验收

- `npm run smoke`：`SMOKE OK`，触屏攻击 / 摇杆互斥通过。
- `npm run audit`：`SUMMARY {"stagesExpected":49,"stagesRun":49,"stagesPass":49,"screensExpected":108,"screensPass":108,"bossesPass":6,"transitionsPass":35}`，`AUDIT OK`。
- `npm run audit:font`：`CHARS 1429 / CMAP 3939 / MISSING 0`，`GLYPHS OK`。
- `npm run audit:font:single`：`passed:true`。
- `npm run audit:font:ui`：`passed:true`。
- `npm run audit:pages`：**线上 Pages 复核** `passed:true`、`errors:[]`；入口 `./dist/assets.d17e62fb.js` / `./dist/game.6700c95c.js`；`world mire-6` 36/36、`visible 1312`、`missing []`。
  - 首次执行时线上仍是 G5-12 旧入口；推送并等待部署后重跑，入口与 SW 均已切到 G5-13。
- `npm run audit:font:pages`：`passed:true`、`errors:[]`，线上字体复核入口同上。

## 7. 限制

- 只验证熔岩 `treasure` 单房间，没有完整跑 `lava:1` 的 10 房。
- 无钥匙时未抓取浮动提示文字截图，只确认 `used:false`、钥匙未扣、掉落为 0。
- 宝箱落点仍是随机，只是把屏幕 Y 压到 HUD 下方；没有做固定“房间中心”布点。
- 开盖帧由 `setFrame(1)` 静态切换，没有开盖补间 / 光效动画。
- 非熔岩章节的 `treasure` 房也共用 `findChestSpot()` 的 HUD 避让，但贴图仍是通用木箱。

## 8. 提交与线上

- 提交：`3915f09 feat(art): G5-13 lava chest and HUD-safe chest placement`。
- Pages：`https://elijah-lin-dancer.github.io/game-dev/`，线上复核 `passed:true`、`errors:[]`，入口 `assets.d17e62fb.js` / `game.6700c95c.js`，SW `na-b18-90c43375`。
- 飞书：`https://my.feishu.cn/file/CSLzbf0gAoY4n5x1yavcLW19nqd`。
