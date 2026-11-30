# BATCH 53 · G5-14 熔渣铺

## 1. 目标

把熔岩地心 `lava` 商店房里仍在用的通用 16×16 蓝染 `villager2`，换成**黑石柜台 + 炉渣掌柜**的专属商店件。G5-12 火塘、G5-13 宝箱完成后，商店是这关最后一个还在用通用大件的房间。

## 2. 美术

| 项 | 结果 |
|---|---|
| 源文件 | `docs/revamp/g5-3d/lava-shop.png` |
| 运行时副本 | `assets/01-primary/world/lava-shop.png` |
| 尺寸 / 字节 | `64×64` / `840 B` |
| 内容 bbox | `(9,8)-(55,51)` |
| 生成器 | `art-src/g5/lava-shop.cjs`，seed `6501`，31 色 |
| 渲染 | `art-src/g5/render-lava-shop.cjs`，单帧，`view.dist 3.35` |
| 造型 | 黑石柜台、暗红雨棚 + 金边、炉渣掌柜（护目镜 / 金线围裙）、铜灯、左侧铺号牌 |

迭代记录：初版 `dist 4.55` 只占 34×31，太小；放大后吊牌压住掌柜头部；最终把背景炉体压低，改成**雨棚 + 柜台**，让它在 64px 下读成“铺子”，不是“炉台”。

## 3. 运行时接线

- `tools/build.mjs`：新增 `img.lavaShop` 与 `FRAME.lavaShop = [64,64]`；图集切片由 197 增至 198。
- `src/scenes/play.js` 的 `shop` 分支：
  - `lava` 房间使用 `lavaShop`，`scale 1.3`；
  - 其他章节仍 `villager2` + `setTint(0xd8e7ff)`。
- 落点：`findFreeSpot` 泛化为 `findHudSafeSpot(minDist, minScreenY)`；商店调用 `findHudSafeSpot(150, 170)`，保证雨棚不被顶部 HUD 切掉；宝箱仍 `findHudSafeSpot(120)`。
- 货件：熔渣铺 `spread 44`、`shelfY = spot.y - 6`、普通货 `scale 1.5`、钥匙 `1.8`；通用商店保持 `spread 36`、`y+26`、`scale 2 / 2.6`。
- 额外修复：`dlgLine` 的 timer 回调增加 `this.dlg !== d` 守卫，并给 `d.timer.remove()` 加空值判断，避免关闭对话后 timer 回调抛 `null.remove`。
- `assets/CREDITS.md` 增加 G5-14 行。

## 4. 实机验证

测试脚本 `/tmp/test-lava-shop.mjs`，结果 `docs/audit/PLAYTEST-LAVA-SHOP-G5-14.json`。`lava:1` 直接 `__dbg.jump(7)` 到 `7:shop`。

| 视口 | 落点 / 提示 | 对话 | 价目面板 | 购买回血 | errors |
|---|---|---|---|---|---|
| 960×540 | `x99 y643`，`E 交谈` | 两行“行脚商” | 武器 / 回血 / 钥匙 / 离开 | 金币 15→11，HP 10→16 | `[]` |
| 640×360 | `x421 y751`，`E 交谈` | 两行“行脚商” | 同上 | 同上 | `[]` |
| 844×390 | `x544 y575`，`E 交谈` | 两行；截屏时仍在逐字 | 同上 | 同上 | `[]` |

- 三档均真实按 `E`，面板 `type='vendor'`；购买第 2 项后面板关闭。
- 货件均来自 `rollShopStock()`：武器 10、回血 4、钥匙 5；本次测试武器随机为魔杖 / 巨剑 / 苦无。
- 截图：`docs/revamp/playtest/g514-lava-shop-{960,640,844}-{before,dialog,panel,after}.png`；8× 放大 `g514-lava-shop-art-8x.png`。
- 线上商品件：`https://elijah-lin-dancer.github.io/game-dev/` 直接 `lava:1 → 7:shop`，`lavaShop`、`wBigSword`、`heart`、`key` 纹理存在，`missing:[]`，`errors:[]`；截图 `g514-lava-shop-pages-960.png`。

## 5. 构建与审计

| 项 | 结果 |
|---|---|
| `npm run build` | 首屏 1,955 KB / gzip 758 KB；`dist/assets.a36ac694.js` 133,885 B；`dist/game.8c58a46a.js` 394,676 B |
| 图集 / 字体 | `web/atlas/core.png` 155,858 B（198 切片）；`web/fonts/game.woff2` 133,912 B |
| `npm run build:single` | 单文件自测 2,049 KB；`web/game.html` 2,097,936 B |
| SW | `na-b18-c66bd78b`；`index.html` 1,328 B |
| `npm run smoke` | `SMOKE OK` |
| `npm run audit` | 49/49 关、108/108 屏；`AUDIT OK` |
| `npm run audit:font` | `CHARS 1431 / CMAP 3939 / MISSING 0` |
| `audit:font:single` / `audit:font:ui` | 均 `passed:true`，`errors:[]` |
| `audit:pages` | `passed:true`，`errors:[]`；入口 `assets.a36ac694.js` / `game.8c58a46a.js`；world `mire-6` 36/36、visible 1312、missing `[]` |
| `audit:font:pages` | `passed:true`，线上字体 133,912 B；960/640/844 map 无溢出 |

## 6. 已知限制

- 只验证 `lava:1` 商店单房，未完整跑完整关；`playthrough:false`。
- 商店面板标题 / 文案仍是通用的“行商”“摆在地上”；本批只换摆件，未改 `story` 文案。
- 商店货件仍随机，图标落点是固定像素偏移；只保证不被 HUD 切，不保证每次都不与地形块轻微重叠。
- 美术为单帧静态件，掌柜没有待机动画；雨棚、铜灯、铺号牌均为静态。
- 未做非熔岩商店逐章截图；代码路径保留 `villager2` 回退与通用货架参数。

## 7. 文件

新增：
`art-src/g5/lava-shop.cjs`、`art-src/g5/render-lava-shop.cjs`、`docs/revamp/g5-3d/lava-shop.png`、`assets/01-primary/world/lava-shop.png`、`docs/audit/PLAYTEST-LAVA-SHOP-G5-14.json`、12 张 `g514-lava-shop-*` 截图、`g514-lava-shop-art-8x.png`、`g514-lava-shop-pages-960.png`。

修改：
`tools/build.mjs`、`src/scenes/play.js`、`assets/CREDITS.md`、`index.html`、`sw.js`、`dist/*`、`web/game.html`、`web/atlas/*`、`web/fonts/game.woff2`。

提交：`959a78f feat(art): G5-14 lava shop counter and HUD-safe placement`。
