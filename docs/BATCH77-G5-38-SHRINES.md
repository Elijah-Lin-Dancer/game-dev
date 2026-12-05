# BATCH 77 · G5-38 石龛补齐：竹林竹龛 + 熔岩熔芯龛

## 1. 结论

G5-38 收口「石龛只有沙漠 / 沉水两章有专属件」的缺口：

- ink-studio 复用同一石龛结构，新增 **竹林竹龛** 与 **熔岩熔芯龛** 两套 48×64 素材；
- 查明真正原因不是贴图没接，而是 **竹林 / 熔岩的固定房间计划里根本没有 shrine 房**（`bamboo` 5 房、`lava` 10 房都没有石龛），此前 `SHRINE_PROFILE` 里给 `snow / volcano / mire` 的映射是无效项（这三个不是地牢章节，只是世界群系）；
- 用 **等长替换**（battle → shrine）给竹林、熔岩各补 1 间石龛房，**总房数不变**（5 / 10），石龛覆盖从 2 章扩到 4 章；
- 960 全量 271 房、三视口切片、49 关逻辑审计、冒烟、字体、单文件全部通过。

## 2. 修复前的实测

| 项 | 修复前 |
| --- | --- |
| 章节清单 | `bamboo / fort / desert / sunken / lava / final` 六章 |
| 有 shrine 房的章节 | 只有 `desert`（第 5 房）与 `sunken`（第 7 房） |
| `bamboo` 计划 | `battle, battle, shop, rest, boss` |
| `lava` 计划 | `battle ×4, elite ×2, treasure, shop, rest, boss` |
| `SHRINE_PROFILE` 旧映射 | `desert / sunken` 有效；`snow / volcano / mire` 为无效项（章节不存在） |
| 通用回退 | `statue` 16×16（scale 2、tint `0x9fd8d0`），实际不会出现在任何固定章节 |

取证脚本 `node tools/shots_shrines.mjs` 逐章找第 1 个 shrine 房：修复前 `bamboo` / `fort` / `lava` / `final` 全是 `NO SHRINE ROOM`。

## 3. 实现

**素材**（`art-src/g5/shrine.cjs` + `render-shrine.cjs`）

- 同一结构、三套调色板，新增 `bamboo` / `lava` 两个 variant：
  - 竹龛：竹竿立柱（细圆柱 + 三道竹节环）替代石柱，横梁挑两片竹叶，顶上一盏纸灯（暖色球 + 上下木盖），台前一只茶盏；
  - 熔芯龛：黑曜石盆座 + 悬浮火团 + 四道上升余烬，台前熔渣池，台身两道熔缝；
  - 两者仍是 48×64、`cam.dist 4.6`、单帧，与沙漠 / 沉水同一相机和光位，四件可并排比较。
- 输出：`docs/revamp/g5-3d/bamboo-shrine.png`、`lava-shrine.png`（各 561 / 571 B）。

**图集**（`tools/build.mjs`）

- `SHEETS` 增加 `bambooShrine` / `lavaShrine`，尺寸表 `[48, 64]`；图集切片 226 → **228**，`web/atlas/core.png` 209,589 B。

**运行时**（`src/scenes/play.js`）

- `SHRINE_PROFILE` 改为 4 项：`bamboo / lava` 与 `desert / sunken` 同为 48×64、scale 1.35、屏幕盒 65×86；删除 `snow / volcano / mire` 三个无效映射。
- 石龛分支继续走 `findRoomPropSpot(room, fromDir, w, h, { needReach: true, padTop: 4 })`，与 G5-35 的落屏约束一致。

**房间计划**（`web/data/chapters.json`，等长替换）

| 章节 | 修复前 | 修复后 |
| --- | --- | --- |
| 竹林村 | `battle, battle, shop, rest, boss` | `battle, shrine, shop, rest, boss` |
| 熔岩地心 | `battle ×4, elite ×2, treasure, shop, rest, boss` | `battle ×3, shrine, elite ×2, treasure, shop, rest, boss` |

选择等长替换而不是插入新房：不改总房数、不改关卡时长、不动存档键；代价是这两章各少 1 间普通战斗房，换来 1 次三选一祝福。

## 4. 审计

| 审计 | 范围 | 结果 |
| --- | --- | --- |
| `audit:room-props` 960 全量 | 6 章 36 关 271 房 / 99 功能房 / 162 件 | 0 错误 |
| 同上，960 切片 `bamboo,lava` | 115 房 / 51 功能房 / 93 件 / 14 石龛 | PASS，JSON 落盘 |
| 同上，640 切片 `bamboo,lava` | 同上 | PASS |
| 同上，844 切片 `bamboo,lava` | 同上 | PASS，JSON 落盘 |
| `npm run audit` | 49 关 / 108 屏 / Boss 6 / transitions 35 | 全通过 |
| `npm run smoke` | 存档 v11、触屏攻击等 | SMOKE OK |
| `npm run audit:font` | CHARS 1452 / CMAP 3939 / MISSING 0 | GLYPHS OK |
| `npm run build:single` | 单文件自测 | 2135 KB 通过 |

| Pages 线上复核（`tools/probe_pages_shrines.mjs`） | 线上入口 bamboo / lava 第 1 关石龛 | PASS：`bambooShrine`（屏内 70,161）/ `lavaShrine`（198,163），均 65×86 |

> 说明：本轮只改了竹林 / 熔岩的房型与石龛贴图，其余章节的房间、贴图、落点均未动，因此 640 / 844 采用「改动章节全跑 + 其余沿用 G5-35 基线」的切片策略，脚本新增 `VP` / `CH` 切片参数，切片结果写独立 JSON，不覆盖 G5-35 全量基线。

## 5. 实拍

| 图 | 内容 |
| --- | --- |
| `docs/revamp/g5-3d/shrine-set-4.png` | 四款石龛 5× 对照（竹 / 熔芯 / 沙 / 水） |
| `docs/revamp/playtest/g538-shrine-bamboo.png` | 竹林第 1 关石龛本体（65×86，屏内 198,164） |
| `docs/revamp/playtest/g538-shrine-bamboo-choice.png` | 竹林石龛三选一面板 |
| `docs/revamp/playtest/g538-shrine-lava.png` | 熔岩第 1 关石龛本体（屏内 70,164） |
| `docs/revamp/playtest/g538-shrine-desert.png` / `-sunken.png` | 既有两章回归（贴图未变） |
| `docs/revamp/playtest/g538-pages-shrine-{bamboo,lava}.png` | Pages 线上入口实拍 |

石龛房进入即弹三选一；`Digit1` 选择后血量 / 词条即时生效（截图 HP 20/20 → 17/17，对应「狂战 +2 攻 / -3 血上限」）。

## 6. 构建值

- `dist/game.7382324a.js` 409,799 B；`dist/assets.379ba830.js` 135,867 B
- `web/atlas/core.png` 209,589 B（228 切片）
- `web/fonts/game.woff2` 133,896 B；`sw.js` `na-b18-0c309092`
- 单文件 `web/game.html` 2,135 KB

## 7. 边界与风险

- **难度变化**：竹林 / 熔岩各少 1 间战斗房，多 1 次祝福；整体偏易，但两章仍各有 1 / 3 间战斗房与精英、Boss 房，主线强度不受影响。
- **支线继承**：`specialSpec()` 会继承基础章节 `roomTemplate` 前 N 间，竹林 / 熔岩相关支线会因此出现石龛房（无怪、可直接穿过），限时类支线会多消耗几秒，未单独调参。
- **旧堡 / 终章**：`fort` 是机关房为主、`final` 只有 1 间 Boss 房，不设石龛属设计选择，不补。
- 通用 `statue` 回退分支保留，供未来自定义 / 特殊关卡兜底。

## 8. 交付物

- 素材：`docs/revamp/g5-3d/bamboo-shrine.png`、`lava-shrine.png`、`shrine-set-4.png`
- 模型：`art-src/g5/shrine.cjs`、`art-src/g5/render-shrine.cjs`
- 图集 / 运行时：`tools/build.mjs`、`src/scenes/play.js`、`web/data/chapters.json`
- 取证：`tools/shots_shrines.mjs`、`tools/probe_pages_shrines.mjs`、`docs/revamp/playtest/g538-*.png`
- 审计：`docs/audit/PLAYTEST-ROOM-PROPS-G5-35-vp960-chbamboo-lava.json`、`...-vp844-chbamboo-lava.json`、`...-vp640-chbamboo-lava.json`、`docs/audit/PLAYTEST-SHRINES-G5-38-PAGES.json`
- 审计脚本改动：`tools/audit_room_props.mjs`（`VP` / `CH` 切片 + 独立落盘）
- 报告：本文件
