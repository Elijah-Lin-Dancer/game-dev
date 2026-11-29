# BATCH46 · G5-7 旧堡关键摆件：守门石像 + 石环篝火

日期：2026-11-29
状态：已实现，Pages 线上复核通过；飞书已上传
飞书：https://my.feishu.cn/file/PcLEbVDMYoLtXmxUGi8cJ6h3nFf （file_token `PcLEbVDMYoLtXmxUGi8cJ6h3nFf`，7,119 B）
范围：旧堡 gate 房 / rest 房的关键摆件视觉层；32px 格子、碰撞、门锁、刷怪、Boss 状态机不动

## 目标

旧堡 gate 房此前用通用 `statue` 染金色，rest 房用通用 `campfire` 放大 3 倍。两个通用件和旧堡的灰岩地形、金色机关语言都不一致，gate 石像会被读成“染黄的杂项摆件”，rest 篝火则像从别章借来的火堆。G5-7 把这两处换成 ink-studio 生成的专属 3D 像素件：守门石像与石环篝火，并保持原有 E 交互、门锁与篝火回血逻辑。

## 实现

### 1. 生成器：gate / rest

`art-src/g5/fort-props.cjs` 复用旧堡地形色板，追加金色与火焰色：

- `gate()`：两级石台、双腿 / 战裙 / 胸甲 / 肩甲、头盔双角、金色眼缝；右手长矛、左手盾牌与金色十字盾徽；台座铭文与风化缺口。48×64 单帧，seed 5207。
- `rest(frame)`：8 块粗石围成石环，留一个添柴缺口；灰烬底、交叉木柴、三层锥体火焰；4 帧通过 `lean` / `height` 数组改变火焰倾斜与高度。48×64 × 4，seed 5208。
- 火焰使用 `flame` / `flameHot` 自发光材质，金色火星与石面暖光作为点缀。

### 2. 渲染：透明 RGBA + 暖光

`art-src/g5/render-fort-props.cjs` 使用 `spriteAtlas` 输出：

- `docs/revamp/g5-3d/fort-gate-statue.png`：48×64，alpha bbox `(6,4)-(42,57)`；
- `docs/revamp/g5-3d/fort-rest-fire.png`：192×64，4×48×64；火焰本身只有约 20px 高，若直接上屏会读成一块灰石，因此在**透明像素**上叠一层半径 20px、最大 alpha 0.20 的暖橙光晕；石环与火苗本身不被覆盖；
- 两份运行源图已复制到 `assets/01-primary/world/fort-gate-statue.png`、`fort-rest-fire.png`。

暖光是 2D 后处理，不是运行时动态光源；目的是让篝火在灰岩地面上有存在感，不增加额外 draw call。

### 3. 构建与运行时

- `tools/build.mjs`：新增 `fortGate` / `fortRest` 图片键，`FRAME` 均为 `[48,64]`；
- `src/scenes/boot.js`：新增 `fort-rest-burn`，帧 0–3，8 fps，循环；
- `src/scenes/play.js` 的 `spawnRoomProps()`：
  - gate 分支改用 `fortGate`，`setScale(1.2)`，保留 alpha 0.72 呼吸闪烁；移除旧 `setTint(0xffd479)`；
  - rest 分支改用 `fortRest`，`setScale(1.6)`，播放 `fort-rest-burn`；
  - `put()` 仍按 `origin(0.5,1)` 放在格子地面；碰撞、交互半径 56、`findFreeSpot()` 未改；
- `brazier` 仍用通用 `campfire` + `campfire-burn`；`shrine` 仍用通用 `statue` 并 tint `0x9fd8d0`，本轮未替换；
- `assets/CREDITS.md` 追加 G5-7 ink-studio 生成件登记。

## 验收

### 视觉

- `docs/revamp/playtest/fort-g57-gate-960.png` / `-640.png` / `-844.png`：gate 房，石像在 960 下约 60px 高，长矛、盾徽、金眼可读；640/844 仍能认出守门姿态。
- `fort-g57-gate-prompt-960.png`：玩家贴近石像，提示 `E 拉机关`；
- `fort-g57-gate-open-960.png`：按 E 后石像整体压暗，提示 `机关已启`。
- `fort-g57-rest-960.png` / `-640.png` / `-844.png`：rest 房，石环与火焰在灰岩地面上可读，暖光与地面分离；
- `fort-g57-rest-panel-960.png` / `-640.png`：`E 烤火` 打开篝火面板，选项为 `旧堡 · 免费回满` / `离开`；
- `fort-g57-rest-used-960.png` / `-640.png`：选 `1` 后篝火压暗，提示 `火快灭了`，HP 回满。
- 源图：`docs/revamp/g5-3d/fort-gate-statue.png`（48×64）、`fort-rest-fire.png`（192×64）。

### 交互定向回归

本轮是视觉批次，没有重跑整关；在最终构建上对 gate / rest 两处交互点做了定向验证：

| 场景 | 视口 | 操作 | 结果 |
|---|---|---|---|
| gate 房 | 960 | 玩家贴近石像按 E | `gateOpen:true`、`used:true`、tint `0x8f8a82`；提示 `机关已启` |
| rest 房 | 960 | 贴近篝火按 E，再按 `1` | 面板行 `旧堡 · 免费回满` / `离开`；选后 `used:true`、HP `26/26`、tint `0x8f8a82` |
| rest 房 | 640 | 同上 | 面板与回满逻辑一致；`used:true` |
| rest 房 | 844 | 同上 | 面板与回满逻辑一致；`used:true` |

记录：`docs/audit/PLAYTEST-FORT-G5-7.json`。这是 debug 传送 + 真实 E 键的交互点验证，不是整关通关记录；不把未整关跑写成通关。

### 静态 / 构建

| 项 | 结果 |
|---|---|
| `npm run build` | `dist/assets.8aa8b108.js` 133,426 B；`dist/game.68fb81ea.js` 391,962 B；首屏 1950 KB / 2.00 MB，gzip 755 KB |
| 图集 | `web/atlas/core.png` 153,455 B / 191 切片；`fortGate` 48×64 单帧、`fortRest` 48×64×4 |
| 字体 | `web/fonts/game.woff2` 133,852 B |
| `npm run build:single` | `web/game.html` 2,091,479 B（2,043 KB）；`sw.js` `na-b18-c036797e` |
| `npm run smoke` | `SMOKE OK` |
| `npm run audit` | 49/49 关、108/108 屏、6 Boss、35 过渡 |
| `npm run audit:font` | CHARS 1425 / CMAP 3939 / MISSING 0 |
| `npm run audit:font:single` | `passed:true` |
| `npm run audit:font:ui` | `passed:true`，6 张标题/地图截图 |
| `npm run audit:pages` | `passed:true`；`errors:[]`；entry scripts `assets.8aa8b108.js` / `game.68fb81ea.js`；`sw:true`；world `mire-6` 36/36、visible 1312、missing `[]` |

Pages：https://elijah-lin-dancer.github.io/game-dev/ ，`docs/audit/PAGES-AUDIT.json` 已回填。

## 已知限制

- `fort:2–6` 未在 G5-7 构建重跑整关。G5-6 的 `fort:4` 真实键盘 1/1 仍是最近一次整关基线；G5-7 对游戏逻辑的改动只有 gate/rest 分支的贴图键与 scale，未碰碰撞、门锁、刷怪、Boss 状态机。
- `shrine` 仍用通用 `statue` 青 tint，`brazier` 仍用通用 `campfire`；旧堡关键摆件只完成了 gate / rest 两处。
- 篝火暖光是 PNG 内的 2D 后处理，不是动态光源；篝火“用过”后 `setTint(0x8f8a82)` 会把暖光一并压灰，所以 `rest-used` 截图里火堆偏暗，这是预期的“火快灭了”状态。
- 640/844 只有截图，没有真机触屏；在 640 下 gate 石像和篝火可读，但提示文本仍沿用现有 `promptT` 屏幕坐标逻辑，个别取景会贴屏幕右缘，不影响 E 键交互。
- rest 房摆位是随机 `findFreeSpot(120)`，640/844 截图取到的是可读摆位；不代表每一局都能落在画面正中。

## 回滚

恢复 G5-6 的通用摆件即可：

- `src/scenes/play.js` gate 分支回 `statue` + `setScale(2.6)` + tint `0xffd479`；
- rest 分支回 `campfire` + `setScale(3)` + `campfire-burn`；
- 删除 `fortGate` / `fortRest` 图片键、`fort-rest-burn` 动画与两份源图；
- 碰撞、门锁、刷怪、Boss 逻辑不需要回滚。

## 复现

```bash
cd /home/user/Doubao/chats/38454996042111490/game-repo
INK_STUDIO=/home/user/Doubao/chats/38454996042111490/toolchains/ink-studio node art-src/g5/render-fort-props.cjs
cp docs/revamp/g5-3d/fort-gate-statue.png assets/01-primary/world/fort-gate-statue.png
cp docs/revamp/g5-3d/fort-rest-fire.png assets/01-primary/world/fort-rest-fire.png
npm run build
npm run build:single
```
