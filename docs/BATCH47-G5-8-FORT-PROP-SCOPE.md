# BATCH 47 · G5-8 旧堡摆件作用域修正与 2–6 回归

日期：2026-11-30
分支：`main`
起始 HEAD：`58d1592 docs: link G5-7 Lark report`

## 1. 这轮为什么改方向

G5-7 把旧堡 gate / rest 的通用件换成了 `fortGate` / `fortRest`，但 `spawnRoomProps()` 里的分支没有章节判断，导致**所有章节的 rest 房**都用了旧堡石环篝火；竹林、火山等章节的休息房因此与本地素材风格不一致。

同时核对 `web/data/chapters.json` 后确认：

- `fort` 的 `roomTemplate` 是 `battle / battle / rest / battle / gate / rest / boss`，**没有 shrine 房**；
- `brazier` 只出现在熔炉特殊关 `forge`（`chapter:'lava'`，`braziers:3`），不属于旧堡。

因此原先计划的“旧堡石龛 / 火盆专属件”不成立：石龛在旧堡没有落点，火盆也不在旧堡。未提交的 `fort-rites.cjs`、`render-fort-rites.cjs` 与 3 张 PNG 已回退，没有进入构建或提交。

这一轮改为两件事：

1. 修正 G5-7 的跨章节作用域，旧堡专属件只在 `fort` 使用；
2. 用真实键盘把 `fort:2–6` 整关重跑一遍，确认修正没有碰坏门锁、刷怪、Boss、篝火交互。

## 2. 代码改动

文件：`src/scenes/play.js`

在 `spawnRoomProps()` 的房型分派前加：

```js
const fortRoom = this.spec && this.spec.chapterId === 'fort';
```

gate / rest 改成按章节二选一：

| 房型 | `fort` | 其他章节 |
|---|---|---|
| gate | `fortGate`，scale 1.2，alpha 0.72 呼吸 | 通用 `statue`，scale 2.6，tint `0xffd479` |
| rest | `fortRest`，scale 1.6，`fort-rest-burn` 8 fps 循环 | 通用 `campfire`，scale 3，`campfire-burn` 循环 |

未改：`put()` origin、`nearestProp(56)`、门锁 `refreshDoorLocks()`、`openRest()`、`pickKind()`、`CFG.spider`、刷怪、Boss。shrine 仍走原来的通用 `statue` + `0x9fd8d0` tint。

## 3. 作用域实拍

同一份构建、960×540，直接进休息房对比：

| 章节 | 纹理 | 帧 | scale | 动画 | 截图 |
|---|---|---|---|---|---|
| 竹林 1 | `campfire` | 3 | 3 | `campfire-burn` | `docs/revamp/playtest/fort-g58-rest-generic-960.png` |
| 旧堡 2 | `fortRest` | 3 | 1.6 | `fort-rest-burn` | `docs/revamp/playtest/fort-g58-rest-fort-960.png` |

竹林截图里是原有橙色通用篝火，旧堡截图里是石环 + 小火苗。说明 `fortRest` 不再泄漏到其他章节。

## 4. `fort:2–6` 真实键盘回归

命令：

```bash
node tools/playtest_ch1.mjs --chapter=fort --start=2 --end=6 --attempts=1 --stageTime=175000 --tag=g58
```

真实 WASD / 空格 / 过门 / 天赋面板；不调用 `__dbg.next()` 或 `__dbg.win()`。每关 1 次尝试。

| 关卡 | 用时 | 结算 HP / 开局上限 | 击杀 | 结果 |
|---|---:|---:|---:|---|
| `fort:2` | 114.6s | 24 / 22 | 21 | 通关 |
| `fort:3` | 140.6s | 25 / 24 | 18 | 通关 |
| `fort:4` | 119.3s | 23 / 26 | 24 | 通关 |
| `fort:5` | 147.9s | 23 / 28 | 20 | 通关 |
| `fort:6` | 126.4s | 29 / 30 | 22 | 通关 |

5/5 通关，`errors: []`。`endHp` 高于 `maxHp` 的关卡是因为中途拿了加生命上限的天赋；记录里的 `maxHp` 是开局值。机读记录：`docs/audit/PLAYTEST-FORT-G5-8.json`。

截图：

- `docs/revamp/playtest/g58-2-a1-win.png`
- `docs/revamp/playtest/g58-3-a1-win.png`
- `docs/revamp/playtest/g58-4-a1-win.png`
- `docs/revamp/playtest/g58-5-a1-win.png`
- `docs/revamp/playtest/g58-6-a1-win.png`

这 5 关都经过 gate 房并开门，`fort:6` 的 Boss 也正常结束；作用域修正没有改变旧堡内的 gate / rest 视觉与交互。

## 5. 构建与验收

- `dist/assets.8aa8b108.js`：133,426 B（与 G5-7 同哈希，因为素材未变）
- `dist/game.cb18875e.js`：392,253 B
- 首屏：1950 KB / gzip 755 KB
- 图集：191 切片 / 153,455 B
- 单文件：`web/game.html` 2,091,666 B（2,043 KB）
- `sw.js`：`na-b18-6b1f8d1f`

自动验收：

- `npm run smoke`：`SMOKE OK`
- `npm run audit`：49/49 关、108/108 屏、6 Boss、35 过渡，`AUDIT OK`
- `npm run audit:font`：1425 / 3939 / 0，`GLYPHS OK`
- `npm run audit:font:single`：`passed: true`
- `npm run audit:font:ui`：`passed: true`、`errors: []`
- `npm run audit:pages`：`passed: true`、`errors: []`；entry `./web/vendor/phaser.min.js`、`./dist/assets.8aa8b108.js`、`./dist/game.cb18875e.js`，`sw:true`；world `mire-6` 36/36、visible 1312、missing `[]`

提交：`13c5191 fix(fort): scope G5-7 props to fort and rerun 2-6`，已推送 `main`。

## 6. 已知限制

- G5-8 只做了 960 作用域实拍与 5 关整关回归；844 / 640 没有在本轮重跑，沿用 G5-7 的三视口证据。
- G5-7 的 `promptT` 仍是 HUD 屏幕坐标，640 个别取景会贴右缘；本轮未改。
- `gate` 的其他章节回退分支在当前内容里没有自然入口（gate 房只在旧堡模板出现），代码已写但未实拍。
- 熔炉特殊关的 `brazier` 仍是通用 `campfire`；如果继续做，需要单独按 `forge` 的熔岩主题做火盆，不应挂在旧堡名下。
- 旧堡没有 shrine 房，石龛素材不进入本轮提交。

## 7. 改动文件

- `src/scenes/play.js`：`fortRoom` 分支 + 通用回退
- `docs/audit/PLAYTEST-FORT-G5-8.json`：5 关回归记录
- `docs/revamp/playtest/fort-g58-rest-generic-960.png`
- `docs/revamp/playtest/fort-g58-rest-fort-960.png`
- `docs/revamp/playtest/g58-2-a1-win.png` ~ `g58-6-a1-win.png`
- `docs/audit/FULL-AUDIT.json`：本轮 49 关审计回填
- `docs/audit/FONT-AUDIT*.json`：字体审计回填（由脚本生成）
- `docs/audit/PAGES-AUDIT.json`：Pages 线上验收回填
- 构建产物：`dist/assets.8aa8b108.js`、`dist/game.cb18875e.js`、`index.html`、`sw.js`、`web/game.html`、`web/atlas/*`、`web/fonts/game.woff2`

飞书副本：https://my.feishu.cn/file/GKFUbz8UmoOAPxxTplgcK3rbngf
