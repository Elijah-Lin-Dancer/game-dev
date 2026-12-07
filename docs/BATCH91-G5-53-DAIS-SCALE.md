# BATCH 91 · G5-53 Boss 石台与符印缩小：占屏从近半屏降到三分之一

## 结论

飞书归档：https://my.feishu.cn/file/IIf5bAIr7ofOLYxbtDlccIN4nnc

对照图：https://my.feishu.cn/file/AYxSbhcJyo3bXLxD3Fqcsu9kn4c

Boss 石台原来 `1.2×`，256 源图在 640×360 逻辑画布上是 **307px（占宽 48%）**，960 视口下铺开约 460px，接近半屏。Boss 的起手预警、弹幕和脚下花纹全压在一起。这批收到 `0.85×`（**218px / 34%**，960 视口约 327px），符印同步从 `1.6×` 收到 `1.0×`（128px / 192px）。碰撞、刷怪、Boss 数值一律没动——这两层本来就不占格子。

| 项 | 改前 | 改后 |
|---|---|---|
| 石台缩放 | 1.2× | **0.85×** |
| 石台逻辑直径 | 307px（占宽 48%） | **218px（34%）** |
| 石台 960 视口尺寸 | ≈460px | **≈327px** |
| 符印缩放 | 1.6× | **1.0×** |
| 符印 960 视口尺寸 | ≈307px | **≈192px** |

顺带修了一处连带的构图问题：`G5-23` 给 2×2 内部障碍写的避让框是按 `1.2×` 石台的可见范围硬编码的（x 6–16 / y 7–17 格）。石台缩小后这个死框比石台大出一圈，加上中线避让，四个障碍全被挤到左侧，读起来像「半边墙堆」。改成按石台实际包围盒判定后，左右两侧都能放。

## 实现要点

- `src/scenes/play.js`：石台 `setScale(1.2)` → `0.85`，符印 `setScale(1.6)` → `1.0`；透明度、呼吸补间、深度层级（0.36 / 0.45）全部保持。
- 障碍避让：`bx/by` 死框 → `Phaser.Geom.Intersects.RectangleToRectangle(障碍 2×2 包围盒, 石台包围盒 + 6px 余量)`。只挪位置，不改数量（仍是 4 组）与碰撞规则；中线留空规则照旧。
- 两处都加了注释说明「为什么是 0.85/1.0」，避免以后被当成随手改的数字调回去。

## 验收

| 项 | 结果 |
|---|---|
| `npm run audit` | 49 关 / 108 屏 / 6 Boss / 35 转场 全 PASS |
| `audit:terrain-scope` | 17 项 PASS |
| `audit:touch-flows` | 960 / 640 / 844 三视口 PASS |
| `npm run smoke` | SMOKE OK |
| Boss 探针（本地六章 + 试炼 + 断网） | **6/6 + trial + fallback PASS**，并新增缩放断言：石台必须 0.85、符印必须 1.0，防止以后误改回去 |
| 支线回归（六条 + 隐藏关） | **6/6 + hidden PASS**（地窖/灰烬之后的 Boss 房也吃到新尺寸） |
| 单文件版 2345 KB | 构建正常（无网络依赖） |
| PWA 断网进 Boss 房 | PASS，石台/符印/地板都在 |

证据：`docs/audit/G553-DAIS-SCALE.json`、`docs/audit/G553-SIDE-ART.json`、`docs/audit/G553-BOSS-PWA.json`；对照图 `docs/revamp/g5-3d/g553-dais-scale-compare.png`（左改前 / 右改后，六章）。

## 已知限制

- 石台只是地面装饰，不限制 Boss 走位；缩到 218px 后 Boss 更容易「走出祭台」，但读法本来就是「中央祭台」而不是封闭擂台，没有加边界。
- 符印缩到 1.0× 后在 0.85 石台上留白更多，图形本身没重绘，观感偏「印章」而不是「大法阵」；如果要更密，需要重画 128 源图而不是继续放大。
- 2×2 障碍现在可能在石台包围盒外侧贴着外环光晕（矩形框 vs 圆形边缘），属可接受的碎石感，没有继续加余量。

## 改动文件

- `src/scenes/play.js`
- `tools/probe_boss_lazy.mjs`（加缩放断言 + `SHOT_PREFIX`）
- `tools/make_dais_compare.mjs`（新增，对照图）
- `dist/game.75a4dc82.js`、`sw.js`、`index.html`、`web/game.html` 重建
- `docs/BACKLOG.md`

## 线上

- 部署：`game.75a4dc82.js` / SW `na-b18-de010b58`（Pages 已换新）。
- 复核：`BASE_URL=https://elijah-lin-dancer.github.io/game-dev SKIP_FALLBACK=1 node tools/probe_boss_lazy.mjs` → **6/6 + 试炼 PASS**，线上每章石台 `daisScale=0.85`、符印 `sealScale=1`，贴图存在且已绘制；截图 `docs/revamp/playtest/pages/g553-out-*-boss-960.png`。
