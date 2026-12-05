# BATCH 76 · G5-37 触屏可用性收口 + 旧堡 autotile 后 2/3/5/6 重跑

## 1. 结论

- **触屏五个按键在三视口全部真实可点**：960 / 640 / 844 各 5 次点按，`attack / skill / skill2 / interact / pause` 派发 15/15 命中，坐标与半径均由 `TouchControls` 自身给出。
- **修掉一个真实遮挡**：触屏下对话框正文（中文长句）原本会一路顶到 `Q / 攻` 键下面，右下角「E / 空格 继续」也被 `E / 攻` 键压住。改成：触屏逐字折行（`useAdvancedWrap`）+ 面板加高到 86px + 提示改为居中的「点按任意处继续」。
- **旧堡 `fort:2 / 5 / 6` 各 1/1 真实键盘通关**，`fort:3` 单跑一次死在第 3 房、随后 `--attempts=3` 首轮通关（131.8s / minHp 18），判定为机器人单次样本波动，非代码回归。
- 新增 `npm run audit:touch-hud`（`tools/audit_touch_hud.mjs`）：三视口 × 五按键派发 + 边距 + 按键间距 + 空白不误触 + 暂停恢复 + 最长句排版，`PASS`，0 失败。

## 2. 修复前实测

### 2.1 画布不等于窗口

| 视口 | 逻辑画布 | 说明 |
| --- | --- | --- |
| 960×540 | 640×360 | 按高度贴合，左右留边 |
| 640×360 | 640×360 | 1:1 |
| 844×390 | 779×360 | 按高度贴合，左右留边 |

**坐标换算陷阱**：`page.touchscreen.tap(x, y)` 吃的是页面 CSS 像素，而 `TouchControls` 的 `fx/fy` 是逻辑画布坐标。844 下我用逻辑坐标直接点，只命中 `skill / skill2` 两个居中的键；改成 `canvasRect.x + x * (rect.w / game.w)` 后 5/5 命中。这一条也写进了审计脚本，避免以后再用错坐标系。

### 2.2 按键几何（三视口一致，锚定右/下边缘）

| 按键 | 逻辑坐标 | 半径 | 距最近边 |
| --- | --- | --- | --- |
| attack | 602,318（844 下 741,318） | 22 | 16px |
| skill(Q) | 544,284（683,284） | 18 | 58px |
| skill2(X) | 500,322（639,322） | 18 | 20px |
| interact(E) | 562,332（701,332） | 15 | 13px |
| pause(II) | 606,248（745,248） | 13 | 21px |

两两最小净间距 5px（attack↔interact），全部 > 4px 判据。

### 2.3 遮挡现场

- 640：引路人第 3 句 48 字「路上有些房间不打架：宝箱要一把钥匙才开……商店明码标价。」单行铺到 x≈600，从 `Q` 键下方穿过，末尾被 `攻` 键压住；
- 640 / 844：右下角 `E / 空格 继续` 与 `E`、`攻` 键重叠，触屏玩家看不到「怎么继续」；
- 根因两层：① 提示文本钉死在 `(W-20, H-26)`，正是键簇区；② Phaser `Text` 默认只在空格折行，中文整句没有空格，所以把 `wordWrap.width` 收窄也不会换行——必须开 `useAdvancedWrap`。

## 3. 实现

`src/scenes/play.js` · `talk()`：

- 触屏分支：`panel` 由 `y=H-84/h=64` 改为 `y=H-106/h=86`（键盘分支不变）；
- `body` 换行：触屏 `{ width: W-190, useAdvancedWrap: true }`，键盘仍 `{ width: W-40 }`；
- `hint`：触屏 `(W/2, H-44)` 居中、文案「点按任意处继续」；键盘仍 `(W-20, H-26)`「E / 空格 继续」。

`tools/audit_touch_hud.mjs`（新增）+ `package.json` 增加 `audit:touch-hud`：

- 三视口 `hasTouch + isMobile`，从 `TouchControls.items` 取坐标，按 `canvasRect` 换算后逐个 `tap`；
- 判定：每个键恰好派发 1 次且 id 对得上、圆到四边 ≥ r+10、两两净距 ≥ 4px、空白点按不派发任何键；
- 暂停恢复：点 `pause` 进暂停（此时按键被 `setEnabled(false)`，属设计），再点面板「继续游戏」卡片应恢复；
- 对话框：把玩家移到引路人旁按一次交互，跳到最长一句等打字结束，量 `body` / `hint` 的 `getBounds()` 是否与任一按键圆相交，并验证点按能把对话推完。

## 4. 审计结果

`npm run audit:touch-hud` → `TOUCH HUD PASS`（`docs/audit/PLAYTEST-TOUCH-HUD-G5-37.json`）

| 视口 | 派发 | 边距最小值 | 最小键间距 | 空白误触 | 暂停→恢复 | 最长句 48 字 | 正文/提示压键 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 960 | 5/5 | 13px | 5px | 无 | 成功 | 折 2 行（444×28） | 无 |
| 640 | 5/5 | 13px | 5px | 无 | 成功 | 折 2 行（444×28） | 无 |
| 844 | 5/5 | 13px | 5px | 无 | 成功 | 单行 576 宽（不越界） | 无 |

## 5. 旧堡 autotile 后重跑（B2 缺口）

真实键盘机器人 `tools/playtest_ch1.mjs`，不调 `__dbg.next/win`：

| 关 | 结果 | 用时 | 房间 | 击杀 | 最低 HP | 天赋 |
| --- | --- | --- | --- | --- | --- | --- |
| fort:2 | win | 142.8s | 7 | 21 | 7 | 狂战 / 厚皮 / 铁胃 |
| fort:5 | win | 145.8s | 7 | 22 | 17 | 厚皮 / 稳手 / 狂战 |
| fort:6 | win | 144.2s | 7 | 23 | 26 | — |
| fort:3（单跑） | dead | 89.7s | 4 | 15 | 0 | — |
| fort:3（重试首轮） | win | 131.8s | 7 | 17 | 18 | — |

`docs/audit/PLAYTEST-FORT-RERUN-G5-37.json` 汇总 2/5/6 三关；fort:3 失败截图 `docs/revamp/playtest/fort3-3-a1-dead.png` 与重跑结果一并留档。

## 6. 截图与对照

- 修复前：`docs/revamp/playtest/g537-dialog-before-640.png`、`...-844.png`
- 修复后：`docs/revamp/playtest/g537-dialog-after-640.png`、`...-844.png`（同一条 48 字长句）
- 审计实拍：`g537-dialog-{960,640,844}.png`、`g537-hud-{960,640,844}.png`
- 对照图：`docs/revamp/g5-3d/touch-dialog-before-after.png`（1519×1148，两组 1.8× 放大，上=640 下=844）

## 6.5 Pages 线上复核

`BASE_URL=https://elijah-lin-dancer.github.io/game-dev node tools/audit_touch_hud.mjs` → `PAGES PASS`，与本地逐项一致：

- 三视口画布仍是 640×360 / 640×360 / 779×360，五键派发 15/15；
- 最长句排版：960/640 折 2 行（444×28），844 单行 576 宽；正文、提示均不压键；
- 暂停 → 「继续游戏」卡片恢复成功。

排障记录：第一次跑 Pages 审计整屏黑、boot 停在 11/12。原因是审计脚本给 Chromium 传了 `--no-proxy-server`，本机直连 GitHub Pages 时 `game.woff2` 与 `core.png` 两个二进制资源会挂住（HEAD 正常、下载不结束）。改成「线上走系统代理、本地显式绕开代理」后一次通过；这不是线上构建的问题，线上入口已是 `game.616dd225.js`。

## 7. 构建

- `dist/game.616dd225.js` 409,662 B（旧 `cc56572e` 409,512 B）
- `dist/assets.111a2f71.js` 135,742 B（未变）
- `web/fonts/game.woff2` 133,896 B；`audit:font` `CHARS 1451 / CMAP 3939 / MISSING 0`
- `sw.js` 缓存名 `na-b18-b391cd5d`
- 单文件 `web/game.html` 2,185,683 B（2,134 KB）

## 8. 回归

| 项 | 结果 |
| --- | --- |
| `npm run smoke` | SMOKE OK（含「触屏攻击 / 摇杆互斥」） |
| `npm run audit` | 49/49 关、108/108 屏、Boss 6、transitions 35，AUDIT OK |
| `npm run audit:touch-hud` | PASS（3 视口 0 失败） |
| `BASE_URL=… npm run audit:touch-hud`（Pages） | PASS，`docs/audit/PLAYTEST-TOUCH-HUD-G5-37-PAGES.json` |
| `npm run audit:font` | MISSING 0 |
| `npm run audit:font:single` | passed:true |
| `npm run audit:special-guides` | 未重跑（本批未动 guide 落点逻辑） |

## 9. 边界与后续

- 触屏审计只覆盖「按键命中 + 对话排版 + 暂停恢复」，不含整关触屏通关机器人；真机手感仍需人工抽样（建议 640×360 与 844×390 各打 1 关）。
- `fort:3` 单次死亡未能复现，暂按机器人波动记录；若后续 `--attempts=3` 再次出现连续失败，再按路径/摆件阻挡方向排查。
- B2 剩余缺口：shrine / brazier 通用件替换，以及 640/844 人工触屏手感确认。

## 10. 交付物

- 报告飞书：https://my.feishu.cn/file/Ju6Fbqq1uomTDHxaztXcxOI4nDb
- 提交：`ad07169`（功能 + 审计 + 重跑）、`cf54ef3`（报告与证据回填）
