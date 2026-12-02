# BATCH69 · G5-30 旧堡重型残骸边缘与武器架修正

**状态**：功能、美术、本地验收、Pages 验收、全量回归与文档已完成；仓库工作树在文档提交后保持 clean。  
**范围**：只处理 G5-29 已上线的旧堡最深战斗房重型残骸，不新增房型、不新增交互、不改碰撞。

## 1. 本轮起点

G5-29 交付后留下两个明确的视觉边界：

1. 线上 `fort:4` 960 的重型件贴近右侧，部分轮廓可能被裁切；
2. `fortWreckRack` 的圆盾占比过大，远看更像“盾牌堆”，武器架语义不够强。

G5-30 不新开大体量内容，先把这两处收紧；同时修正 G5-29 对“旧堡没有 elite 房型”的窄判断。

## 2. 运行时修正

### 2.1 最深房触发覆盖 elite

`src/scenes/play.js` 的 `spawnRoomProps()` 现在为：

```js
if (fortTheme && (t === 'battle' || t === 'elite')) this.spawnFortDebris(room);
if (fortTheme && (t === 'battle' || t === 'elite') && room.idx === 3) this.spawnFortWreck(room);
```

G5-29 根据 `__dbg.plan()` 的 `3:battle` 推断旧堡没有精英房；G5-30 在 844 单次探针里实际遇到 `room.type === 'elite'` 的最深房，`plan()` 仍显示 `3:battle`。两者不是同一字段，不能互相替代。因此重型残骸触发同时接受 `battle` 和 `elite`，避免某个最深房随机成精英时没有 96px 大物。

### 2.2 右侧边缘上限

`spawnFortWreck()` 保留固定锚点，但将所有锚点的横向位置收到 `0.20–0.68 RW`，并新增：

```js
const maxX = RW * 0.68;
```

随机点不再覆盖整个房间宽度。这样即便取到最右候选，按房间 768 宽、960 视口估算，96px 贴图右缘也只在约 700px，不会贴屏幕右边。

### 2.3 候选点随机化与兜底

G5-29 的 240 次随机扫描有两个问题：容易全挤在左侧，也容易在极窄房型里连续扫不到。G5-30 改为：

- 16px 网格收集所有同时满足墙体、HUD、出生中心、已有 props / decor 间距的候选点；
- 有候选时随机选一个，避免每关固定落在同一个角落；
- 候选为空时，只保留墙 / HUD / 出生中心约束，按“离已有摆件最远”选一个兜底点，保证每关第 4 房至少有 1 件重型残骸。

保留的约束：

- `isWallArea(x, y, 48)`：按 96px 整块面积检查墙体；
- 屏幕 Y 顶部 `<145`、底部 `> cam.height - 132` 拒绝；
- 出生中心 `100×100` 拒绝；
- 距已有 props `<96`、距已有 decor `<100` 拒绝；
- `scale 1.0`、`alpha 0.94`、`depth 0.44 + y/10000`；
- 仍只进 `this.decor`，不进 `this.props`，不占格、不参与交互。

## 3. 武器架重绘

生成器：`art-src/g5/fort-wreck.cjs`  
渲染入口：`art-src/g5/render-fort-wreck.cjs`  
源图：`docs/revamp/g5-3d/fort-wreck-rack.png`  
运行时副本：`assets/01-primary/world/fort-wreck-rack.png`

修改点：

| 项 | BATCH68 旧版 | G5-30 修正版 |
| --- | --- | --- |
| 架体 | 两根矮断柱 + 单横梁 | 两根立柱 + 双横梁 |
| 武器 | 三根短矛，头是方块铁件 | 三根长矛，矛尖改为两条细铁脊收束成三角 |
| 盾牌 | 大圆盾立在中央，遮住架体 | 破盾压扁后平放在右下地面 |
| 读法 | 容易读成木箱 / 盾牌堆 | 架体轮廓在前，三根矛尖朝上，盾牌退为地面残片 |

素材仍为 ink-studio 3D 像素、96×96 透明 RGBA、固定 seed `5602`。三件套总览已更新为：

- `docs/revamp/g5-3d/fort-wreck-contact.png`（700×268，8,364 B）
- `docs/revamp/g5-3d/fort-wreck-rack-before-after.png`（828×454，11,473 B）

当前武器架透明包围盒为 `52×39`，仍是三件中最小的一件；这是 96px 画布下的可读性边界，已保留在“已知边界”。

## 4. 本地验收

审计：`docs/audit/PLAYTEST-FORT-WRECK-G5-30.json`

| 指标 | 值 |
| --- | ---: |
| `passed` | `true` |
| 旧堡运行 | 18（6 关 × 3 视口） |
| 旧堡房间 | 78 |
| 特殊关运行 | 2 |
| 特殊关房间 | 8 |
| decor 总数 | 106 |
| 有重型残骸的房间 | 18 / 18 |
| `roomErrors` | 0 |
| 页面 JS 异常 | 0 |

每个最深房的自动检查：

- 96×96 重型残骸恰好 1 件；
- `scale 1.0`、不压墙、可见、alpha ≥ 0.9、depth < 1；
- 不压出生中心；
- 不压已有点击摆件；
- 竹林 2 关保持 0 decor 回归。

960 下最深房重型件实测落点：

| 关 | 资源 | 世界坐标 | 房型 |
| --- | --- | --- | --- |
| fort:1 | `fortWreckCart` | 240, 384 | battle |
| fort:2 | `fortWreckMill` | 170, 408 | battle |
| fort:3 | `fortWreckRack` | 496, 384 | battle |
| fort:4 | `fortWreckRack` | 154, 467 | battle |
| fort:5 | `fortWreckMill` | 186, 421 | battle |
| fort:6 | `fortWreckMill` | 128, 400 | battle |

本批 960 最大世界 X 为 `512`，对应 96px 贴图右缘约 700px；`fort:3` 的 496 已是本批最靠右的样本，截图无裁切。

## 5. Pages 验收

审计：`docs/audit/PLAYTEST-FORT-WRECK-PAGES-G5-30.json`

| 指标 | 值 |
| --- | ---: |
| `passed` | `true` |
| 旧堡运行 | 6 |
| 旧堡房间 | 42 |
| decor 总数 | 35 |
| 有重型残骸的房间 | 6 / 6 |
| 特殊关运行 | 2 |
| 特殊关房间 | 8 |
| `roomErrors` | 0 |

Pages 入口已切换到：

- `./dist/assets.018b0549.js`
- `./dist/game.3937f716.js`

线上照片：`docs/revamp/playtest/g530-pages-fort-{1..6}-960.png`、`g530-pages-special-fists-wreck-960.png`、`g530-pages-bamboo-clean-960.png`。

## 6. 全量回归

| 命令 | 结果 |
| --- | --- |
| `npm run smoke` | 9 项 PASS |
| `npm run audit` | 49/49 关、108/108 屏、6 Boss、35 过渡 |
| `npm run audit:font` | `CHARS 1443 / CMAP 3939 / MISSING 0` |
| `npm run audit:font:single` | `passed:true` |
| `npm run audit:font:ui` | 640 / 844 / 960 全通过 |
| `npm run audit:pages` | 6 章 / 36 关 / 36 屏，`passed:true` |
| `npm run audit:font:pages` | `passed:true` |
| `npm run audit:font:pwa` | `passed:true` |

`npm run audit` 有一条 `WARN dist entry not the G4-9 hash`；这是审计脚本里写死的旧构建标签，当前 entry 已指向本轮 `game.3937f716.js`，49 关结果不受影响。

## 7. 构建

| 文件 | 值 |
| --- | --- |
| `dist/assets.018b0549.js` | 135,556 B |
| `dist/game.3937f716.js` | 402,610 B |
| `web/atlas/core.png` | 208,420 B / 223 切片 |
| `web/game.html` | 2,177,597 B |
| `web/fonts/game.woff2` | 133,892 B |
| `sw.js` | `na-b18-78bb4d0d` |
| `index.html` entry | `./dist/assets.018b0549.js` / `./dist/game.3937f716.js` |

## 8. 证据清单

### 本地

- `docs/revamp/playtest/g530-fort-{1..6}-wreck-{960,640,844}.png`（18 张）
- `docs/revamp/playtest/g530-special-fists-wreck-960.png`
- `docs/revamp/playtest/g530-bamboo-clean-960.png`
- `docs/revamp/g5-3d/fort-wreck-contact.png`
- `docs/revamp/g5-3d/fort-wreck-rack-before-after.png`

### Pages

- `docs/revamp/playtest/g530-pages-fort-{1..6}-960.png`
- `docs/revamp/playtest/g530-pages-special-fists-wreck-960.png`
- `docs/revamp/playtest/g530-pages-bamboo-clean-960.png`

## 9. 已知边界

1. 武器架透明包围盒仍只有 52×38；在 640 视口与深色地砖上，三根矛的细尖仍不算特别醒目。架子语义比 BATCH68 清楚，但没有到“一眼武器架”的程度。
2. 自动验收验证了“不压墙、不压 HUD、不压出生中心、不压已有摆件、恰好 1 件”；没有做逐像素屏幕边缘检测。右侧安全由 `maxX = RW * 0.68` 和 960 实拍共同保证。
3. 本批 18 个自动样本的 `room.type` 都是 battle，没有在自动样本里复现 elite 分支；elite 覆盖来自 844 单次探针的实遇，已写入代码，但尚未形成独立 elite 专项样本。
4. G5-29 报告 §3 的“随机横向限制”描述以旧版试验为准；G5-30 已用本报告的 `maxX` 与候选点逻辑替代，后续复现请以 `a546776` 之后的 `play.js` 为准。

## 10. 提交

- 功能 / 素材 / 本地证据：`a546776 feat(g5): G5-30 fort wreck edge and rack cleanup`
- 文档 / Pages 证据：本轮文档提交（见文末飞书归档回填）
- 前序：`ca2d199 docs(g5): BATCH68 G5-29 fort wreck evidence`

## 11. 飞书归档

- 报告：https://my.feishu.cn/file/JtRkbSkT6oREk2xR6ZScQcsNnvb
- `file_token`：`JtRkbSkT6oREk2xR6ZScQcsNnvb`
- 首次上传版本：`7714709050298027014`
