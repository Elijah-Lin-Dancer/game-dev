# BATCH45 · G5-6 旧堡墙体 16 向 autotile

日期：2026-11-29
状态：已完成，Pages 线上复核通过
飞书：https://my.feishu.cn/file/IY2wbWNy0oOEkhxe1VHc2NqgnDe （file_token `IY2wbWNy0oOEkhxe1VHc2NqgnDe`，5,188 B）
范围：旧堡 `theme==='fort'` 墙体视觉层；32px 碰撞、门锁、刷怪、Boss 状态机不动

## 目标

G5-3 的旧堡墙体只有 4 个按坐标哈希轮换的 32px 块，墙段、拐角、门洞与 2×2 障碍会出现“每格一块”的棋盘接缝。G5-6 把墙体换成按 N/E/S/W 四邻接选帧的 16 帧图集，让连续墙顶拼平、只在真正朝南的墙脚收立面；同时不改变任何碰撞与玩法逻辑。

## 实现

### 1. 生成器：16 个 mask

`art-src/g5/fort-terrain.cjs` 的 `wall(mask)` 改为 `N=1 / E=2 / S=4 / W=8` 四位 mask：

- 顶板按邻居方向外扩到 `0.5`，没有邻居的一侧停在 `0.4`；
- 只保留厚顶板、顶面边线、4 套裂缝/缺口图案；
- 3D 里不再画南侧 body：正交俯视下顶板会把 body 完全遮住，之前多轮 body 试验都只得到暗带，已在 G5-6 中移除；
- 南侧立面改到 32px 图集上做 2D 修面，避免 3D 投影遮挡。

### 2. 渲染：512×32 图集 + 11px 立面

`art-src/g5/render-fort-terrain.cjs`：

- 16 个 mask 各渲染 512→32，横排为 `512×32`；
- `S` 有邻居的帧：顶面延伸到格底，填满整格；并清掉接边 2px 的渲染暗边；
- `S` 空的帧：第 20 行留顶面亮边，第 21–31 行画 11px 石砌立面（顶沿高光、砖面、水平灰缝、错缝竖缝、墙脚压暗）；
- 同一帧的立面图案按 `v%4` 做 4 档裂纹，16 格不会完全同纹；
- 地面、阴影仍沿用 G5-3 的 256×256 / 32×32 输出。

### 3. 运行时：按邻居选帧

`src/scenes/play.js` 的 `paintFortWalls()`：

```js
const n = this.walls.has(x + ',' + (y - 1)) ? 1 : 0;
const e = this.walls.has((x + 1) + ',' + y) ? 2 : 0;
const s = this.walls.has(x + ',' + (y + 1)) ? 4 : 0;
const w = this.walls.has((x - 1) + ',' + y) ? 8 : 0;
frame = n | e | s | w;
```

`this.walls`、`isWall()`、`reachableTiles()`、门位、刷怪、Boss 房全部复用原路径。阴影仍只在南侧无墙时铺。

## 验收

### 视觉

- `docs/revamp/playtest/fort-g56-wall-960.png`：960 战斗房，两个 2×2 障碍各读成一块，顶面连续、底部只有一道立面，无逐格棋盘缝；
- `fort-g56-wall-844.png` / `fort-g56-wall-640.png`：844 / 640 战斗房，墙块与门洞边缘可读；
- `fort-g56-boss-960.png` / `fort-g56-boss-640.png`：Boss 房，2×2 顶墙与侧墙不切断 Boss 场；
- `fort-g56-gate-960.png`：gate 房，连续墙段与门洞边缘无单格接缝；
- `docs/revamp/g5-3d/fort-wall.png`（512×32）与 `assets/01-primary/world/fort-wall.png` 已统一为同一版。

### 静态 / 构建

| 项 | 结果 |
|---|---|
| `npm run build` | `dist/assets.d3df1fcc.js` 133,306 B；`dist/game.333c0c9d.js` 391,844 B；首屏 1948 KB / gzip 754 KB |
| 图集 | `web/atlas/core.png` 152,037 B / 189 切片；`fortWall` 32×32，16 帧 |
| `npm run build:single` | `web/game.html` 2,089,357 B（2,040 KB）；`sw.js` `na-b18-608b9fb4` |
| `npm run smoke` | `SMOKE OK` |
| `npm run audit` | 49/49 关、108/108 屏、6 Boss、35 过渡 |
| `npm run audit:font` | CHARS 1425 / CMAP 3939 / MISSING 0 |
| `npm run audit:font:single` | `passed:true` |
| `npm run audit:pages` | `passed:true`；`errors:[]`；entry scripts `assets.d3df1fcc.js` / `game.333c0c9d.js`；world `mire-6` 36/36、visible 1312、missing `[]` |

### 实机

`fort:4` 一次独立真实键盘启动：

| 关 | 次数 | 用时 | 结束 HP | 击杀 | 结果 |
|---|---|---|---|---|---|
| `fort:4` | 1 | 129.1s | 26/26 | 22 | win |

记录：`docs/audit/PLAYTEST-FORT-G5-6.json`；截图 `docs/revamp/playtest/g56-4-a1-win.png`。Pages：https://elijah-lin-dancer.github.io/game-dev/ ，`docs/audit/PAGES-AUDIT.json` 已回填。

本轮是纯视觉批次，没有重跑 `fort:2/3/5/6` 的 9 次全量回归；G5-5 的 9/9 结果仍是玩法基线，G5-6 只验证 `fort:4` 不因选帧改动崩溃/卡门。

## 已知限制

- 立面是 32px 图集上的 2D 修面（11px），不是真正的 3D 东/西/南三面；在 960 俯视下读作“厚墙 + 南立面”，但不适合斜 45° 或低角度镜头。
- 顶面仍是单一 slate 色板，远看偏暗；后续可加顶面石板分块与高光，但不建议再回到逐格 body。
- 640/844 只有截图，没有真机触屏；gate 石像、休息房篝火仍是通用摆件。
- 旧堡 2/3/5/6 未在 G5-6 构建重跑；如需发布级结论，应补 9 次全量。

## 回滚

恢复 G5-5 的 4 帧墙体即可：

- `art-src/g5/fort-terrain.cjs` 的 `wall(variant)`；
- `art-src/g5/render-fort-terrain.cjs` 的 4 帧循环与 128×32 输出；
- `src/scenes/play.js` 的 `paintFortWalls()` 坐标哈希；
- `assets/01-primary/world/fort-wall.png` 与 `docs/revamp/g5-3d/fort-wall.png` 的 128×32 图集。

碰撞、门锁、刷怪、Boss 逻辑不需要回滚。

## 复现

```bash
cd /home/user/Doubao/chats/38454996042111490/game-repo
INK_STUDIO=/home/user/Doubao/chats/38454996042111490/toolchains/ink-studio node art-src/g5/render-fort-terrain.cjs
cp docs/revamp/g5-3d/fort-wall.png assets/01-primary/world/fort-wall.png
npm run build
```
