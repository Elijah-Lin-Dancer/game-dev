# BATCH49 · G5-10 熔炉首通奖励「火焰附魔」实装

日期：2026-11-30  
仓库：`/home/user/Doubao/chats/38454996042111490/game-repo`  
分支：`main`  
本轮性质：可玩性补口，不改存档版本，不改熔炉关结构。

## 1. 结论

G5-9 解决的是「熔炉核心的火盆看起来是专属件」；G5-10 解决的是「熔炉核心首通奖励到底有没有用」。

此前 `forge` 首通只把 `fireEnchant` 写入 `save.flags`，奖励文案存在，但战斗里没有任何消费。本轮把它接成真实的武器火焰附魔：

- 有 `fireEnchant` 时，武器每次命中额外 +1 火焰伤害；
- 近战刀光、远程弹体、手持武器、HUD 武器名同步变橙；
- 额外伤害只作用于武器攻击，不改变职业技能；
- 数值放进 `balance.json`，后续可调，不需要改代码。

功能验证通过：同一只 `beast`（6 HP），无旗标一次 `Space` 打到 3 HP，有旗标打到 2 HP；HUD 从 `忍者刀` 变为 `忍者刀 · 火附魔`。960 / 640 / 844 三视口一致。

## 2. 为什么选这一项

`docs/BATCH14.md` 与 `docs/P1-SPECIAL.md` 都记录过同一个欠账：熔炉核心首通奖励「火焰附魔」只落 `save.flags.fireEnchant`，没有实际附魔消费。G5-9 把火盆做实后，这个奖励仍然停在文案层，玩家拿到旗标后战斗没有任何变化。

所以 G5-10 不新增关卡、不新增素材，只补「奖励 → 战斗反馈」这条链：

1. 旗标从哪里来：`forge` 首通 `win()` 已写 `flags.fireEnchant`（BATCH14 既有逻辑，本轮不动）。
2. 旗标怎么被消费：`Play.create()` 读 `meta.flags.fireEnchant`，得到 `this.fireEnchant`。
3. 旗标怎么影响战斗：`wdmg()` 追加 `CFG.fireEnchantDmg`；命中点加橙色火环；HUD 与武器外观同步。

## 3. 实装内容

| 文件 | 改动 | 作用 |
|---|---|---|
| `src/core/config.js` | `fireEnchantDmg: 1` | 火焰附魔的默认额外伤害 |
| `src/systems/data.js` | `['player.fireEnchantDmg', 'fireEnchantDmg']` | 让 `balance.json` 能覆盖该值 |
| `web/data/balance.json` | `player.fireEnchantDmg = 1` | 线上平衡配置可调 |
| `src/scenes/play.js` | `this.fireEnchant = !!(meta.flags && meta.flags.fireEnchant)` | 从存档旗标读取附魔状态 |
| `src/scenes/play.js` | `wdmg()` 末尾追加 `CFG.fireEnchantDmg` | 武器每次命中 +1 火伤 |
| `src/scenes/play.js` | 近战 `fx.setTint(0xffa451)`；远程 `spr.setTint(0xffad5a)` | 攻击特效橙色化 |
| `src/scenes/play.js` | `firePop(x,y)`：9px 橙色环 + 4 根短射线，190ms/130ms 淡出 | 命中点火焰反馈 |
| `src/scenes/play.js` | `damageFoe()` 扣血后调用 `firePop()` | 只有实际造成伤害才触发 |
| `src/scenes/play.js` | `weaponLabel()`、HUD 名 `忍者刀 · 火附魔`、名称颜色 `#ffb36b`、手持 tint `0xffb066` | 让玩家随时知道附魔生效 |
| `src/scenes/play.js` | `__dbg.stats()` 增加 `fire / fireBonus / firePops`；`__state` 增加 `fireEnchant / fireBonus` | 测试可判定，不靠肉眼猜 |

边界：

- 不改 `save` 版本，`fireEnchant` 仍是既有 `save.flags` 白名单键；
- 不影响职业技能，`useSkill*` 不走 `wdmg()`；
- 不影响敌人、Boss、门锁、刷怪、火盆计数；
- `player.fireEnchantDmg` 设为 0 时仍保留外观与 HUD，只是不加伤害，方便后续做纯视觉附魔。

## 4. 验收

测试方式：在 `localStorage` 的 `na.save.flags` 预置 / 移除 `fireEnchant`，启动 `bamboo:1`，用 `__dbg.spawn('beast')` 在玩家脚下放一只 6 HP 测试怪，再用真实键盘 `s` + `Space` 出招。测试怪是夹具，出招不是 `__dbg.atkHold`。

| 视口 | 旗标 | `wdmg` | 测试怪 HP | 火环计数 | HUD | 截图 |
|---|---:|---:|---:|---:|---|---|
| 960 | 有 | 4 | 6 → 2 | 1 | 忍者刀 · 火附魔 | `g510-fire-960-enabled.png` |
| 960 | 无 | 3 | 6 → 3 | 0 | 忍者刀 | `g510-fire-960-base.png` |
| 640 | 有 | 4 | 6 → 2 | 1 | 忍者刀 · 火附魔 | `g510-fire-640-enabled.png` |
| 844 | 有 | 4 | 6 → 2 | 1 | 忍者刀 · 火附魔 | `g510-fire-844-enabled.png` |

补充观测：每个用例的 `fxCount` 为 25 / 25 / 26 / 26，确认攻击特效对象正常创建；`errors` 为空。完整记录见 `docs/audit/PLAYTEST-FIRE-G5-10.json`。

限制说明：

- 本轮没有完整打通 `forge` 关，旗标是预置的；`forge` 首通写旗标沿用 BATCH14 既有逻辑，不在本轮重复验证。
- 960 截图中橙色命中环仍不够醒目，主要能看到敌人受击变色与 HUD；`firePops` 计数确认 `firePop()` 被调用，但不要把这批截图表述为「火焰命中特效已视觉确认」。

## 5. 构建与回归

| 项目 | 结果 |
|---|---|
| `npm run smoke` | `SMOKE OK`；存档 v11 / 触屏攻击通过 |
| `npm run audit` | 49/49 关、108/108 屏、6/6 Boss、35/35 转场 |
| `npm run audit:font` | 1425 字 / CMAP 3939 / 缺字 0 |
| `npm run build:single` | 单文件 2,094,240 B（2045 KB） |
| `npm run audit:font:single` | `passed: true` |
| `npm run audit:font:ui` | `errors: []`、`passed: true` |
| 首屏 | 1952 KB / gzip 756 KB |
| 引擎 | 1154 KB |
| 素材数据 | 133,576 B（130 KB） |
| 游戏逻辑 | 393,873 B（385 KB） |
| 图集 | 193 切片 / 154,064 B |
| 字体 | 133,768 B（131 KB） |
| SW 缓存 | `na-b18-7b07f901` |

## 6. Pages 线上复核

提交 `e44043a feat(forge): G5-10 fireEnchant weapon damage and HUD` 推送后，Pages 复核通过：

| 项目 | 结果 |
|---|---|
| 入口 | `./dist/assets.4b8a1c4f.js`、`./dist/game.3c36775a.js` |
| `sw` | `true` |
| 数据规模 | 6 章 / 36 关 / 6 特殊关 / 4 条件关 / 36 屏 / 6 Boss |
| 代表世界屏 | `mire-6`，36/36，visible 1312，missing `[]` |
| pageerror / console error | `[]` |
| `passed` | `true` |
| Pages 字体复核 | `passed: true`；online font 200 / 133,768 B |

`tools/audit_font_pages.mjs` 原先写死了旧入口哈希与字体字节，本次改为从 `index.html` 与 `web/fonts/game.woff2` 读取当前值，避免每批手工改常量。

## 7. 交付边界

- 本轮把奖励做成可感知的战斗增益，但没有改奖励文案、没有新增成就、没有改 `forge` 的房间结构。
- 火焰附魔强度是 +1 平伤，属于自主选取的低风险方案；如果后续觉得过强，改 `web/data/balance.json` 的 `player.fireEnchantDmg` 即可。
- 是否要把火焰附魔扩展到职业技能、是否要做更明显的火焰命中特效，留待用户验收后决定。
