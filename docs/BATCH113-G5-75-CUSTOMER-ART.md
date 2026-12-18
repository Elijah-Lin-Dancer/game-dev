# BATCH113 / G5-75 · B26 六套摊前顾客专属 3D 立绘与四向行走

- 日期：2026-12-18
- 对应 BACKLOG：B26（`docs/BACKLOG.md`），顺带补 B25 棚顶清墙遗留
- 范围：五章 + 通用摊前顾客改用 ink-studio 3D 像素管线生成的专属 64×64 立绘（idle / walk 各 4 向）、运行时按章选用独立贴图与四向动画、探针断言更新；顺带补 `findRoomPropSpot` 棚顶清墙，放宽探针受低帧率单帧步长影响的停点容差。

## 1. 目标

BATCH107 / G5-69 给摊前顾客补了四向行走，BATCH109 / G5-71 补了绕摊路线，BATCH112 / G5-74 补了站定后的实体碰撞；但六套摊前顾客始终共用 `villager` 贴图，仅靠 `tint` 改色 + `flipX` 翻转，和专属摊主 / 摊位 / 吊牌不在同一美术层级。本批为每章做独立人物形象与 8 帧横条，不改站位、台词、路线与碰撞。

## 2. 实现

### 2.1 六套顾客素材（ink-studio 3D 像素）

新增 `art-src/g5/shop-customer.cjs`（24 槽调色板 + 共用人体骨架，按章切换头饰 / 背包 / 配色）与 `art-src/g5/render-shop-customers.cjs`（每套渲染 idle / walk 各 4 向，合成 8 帧 64×64 横条 512×64，写 `docs/revamp/g5-3d/{chapter}-customer.png` 并复制到 `assets/01-primary/world/`）。

| 章节 | 顾客名 | 贴图键 | 识认件 | 运行时缩放 | 文件大小 |
|---|---|---|---|---|---|
| 竹林 | 挑茶客 | `bambooCustomer` | 宽檐斗笠 + 茶篓（背） + 绿 / 米白长袍 | 0.84 | 3,678 B |
| 沙海 | 歇脚人 | `desertCustomer` | 缠布头巾 + 垂尾 + 面纱 + 沙色长袍 + 腰间水囊 | 0.84 | 3,485 B |
| 旧堡 | 拾荒客 | `fortCustomer` | 尖顶破布兜帽 + 围巾 + 眼罩 + 拾荒大布袋 + 腰间小灯 | 0.80 | 4,080 B |
| 熔岩 | 守炉人 | `lavaCustomer` | 烟灰软帽 + 发光黄铜护目镜 + 皮围裙 + 厚手套 + 手提铁桶（桶口火星） | 0.82 | 3,628 B |
| 沉水 | 水客 | `sunkenCustomer` | 宽贝檐帽 + 珍珠坠 + 蓝绿长袍 + 肩背渔网袋（珊瑚 / 贝壳） | 0.84 | 3,315 B |
| 通用 | 路人 | `genericCustomer` | 蓝灰布帽 + 围巾 + 行囊布卷 + 腰侧挂袋 | 0.84 | 3,942 B |

- 帧序固定：`0–3` 为 idle 前 / 左 / 后 / 右，`4–7` 为 walk 前 / 左 / 后 / 右；帧尺寸 `[64, 64]`，六张共 22,128 B。
- 首次渲染时眼 / 嘴 / 护目镜陷在头部球体内，已前移到 z≈0.245–0.292 并放大重渲；六张预览与游戏内实拍均可辨认。
- `tools/build.mjs` 在 `genericShop` 后新增六个 `*Customer` 源路径与 `[64, 64]` 帧尺寸；`src/scenes/boot.js` 为六套顾客各注册 `-walk-{down,left,up,right}` 动画（帧序列 `[col, 4+col]`，frameRate 6，repeat -1）。

### 2.2 运行时接入（`src/scenes/play.js`）

- `SHOP_CUSTOMER` 改为 `{ sheet, dx, dy, scale, name, line, sold }`，删除 `tint` / `flip`；站位 `dx` / `dy`、名字、台词与售罄台词沿用。
- 生成：`put('npc', 'shopCustomer', ..., customerProfile.sheet, true)`；`setOrigin(0.5, 0.84375)`（脚底在 64×64 帧的 y=54），`baseScale = customerProfile.scale`；不再设置 `tint` / `flipX`。
- 朝向与动画键：
  - `entryDownKey = sheet + '-walk-down'`（入场第一段向下）；
  - `entrySideKey = sheet + '-walk-' + (customerDir > 0 ? 'left' : 'right')`（入场第二段横向走向站位）；
  - `walkKey = sheet + '-walk-' + (customerDir > 0 ? 'right' : 'left')`（售罄离场朝出口）；
  - `idleFrame = customerDir > 0 ? 1 : 3`（站在摊位右侧朝左看摊，站在左侧朝右）；
  - 入场两段 tween 与 `queueCustomerEntry` 延后时机不变；站定停动画并播 `idleFrame` + 原 `idleNpc` 呼吸轻摆。
- `customerLeave` 改为 `setFlipX(false).setAngle(0)`，按 `baseScale` 重置缩放后播 `walkKey`；两段离场 tween、淡出与 `gone` 标记沿用。
- `hitsCustomer` / `CUSTOMER_BOX` / `SHOP_STALL` / 寻路 / 交互距离 / 售罄压暗逻辑均未改。

### 2.3 顺带修复：棚顶清墙（B25 遗留）

640 复测 `probe_shop_block.mjs` 时，随机房间障碍布局两次命中 `geoOk=false`：一次 `sunken` 的 `wallHits=2`，一次 `fort` 的 `wallHits=12`（异常样本留存 `docs/audit/G575-SHOP-BLOCK-640-residual.json`）。原因是 `findRoomPropSpot` 的 `isWallArea` 只覆盖落点中心 ±half（48–52px）+ 采样半径 8px，而 B25 整棚盒顶高出落点 72.8–91.2px，棚顶上半部可能压到墙格（B25 报告已列为遗留）。

- `findRoomPropSpot` 新增可选 `clearTop`：在原 `isWallArea` 之外，从 `-halfClear-16` 到 `-halfClear-clearTop` 按 16px 网格补扫上方条带（每点 `isWall(x, y, 8)`）。
- 商店落点传 `clearTop: 48`，覆盖六套棚顶高度并留出余量；锚点不合格时照旧落到 16px 网格候选。
- 修复后 960 / 640 / 单文件 `probe_shop_block` 六套 `wallHits` 均为 0，640 连续两次 `ALL PASS 6/6`。

### 2.4 探针更新

- `tools/probe_main_shop.mjs`：每个 case 增 `custSheet`；`customerOk` 校验 `tex === custSheet`、`flipX === false`、`tint === null`；`walkOk` 校验入场动画为 `custSheet-walk-down`、离场动画为对应方向的 `walkKey`、`idleFrame === (exitDir > 0 ? 1 : 3)`。
- `tools/probe_generic_shop.mjs`：校验 `genericCustomer` 贴图与同套动画 / `idleFrame` 规则。
- `tools/probe_shop_block.mjs`（仅容差修正，不降低穿入判据）：
  - 头顶停点间隙由 9.6–13.6px 放宽到 9.6–18.0px（含 640 低帧率实测 ~4px 单帧步长；`inside=false`、`stepDownBlocked=true` 仍逐项断言）；
  - 贴底滑行 `slid` 由 `block.bottom + 10 ± 2.5` 改为 `block.bottom + 9.5..+20`（贴底滑开时停点间隙含单帧步长）；
  - 另含 2.3 的 `clearTop: 48` 落点修复后才稳定 `wallHits=0`。
- `probe_shop_sold.mjs` / `probe_shop_block.mjs` 无需改逻辑（动态读取 `walkKey` 或只测几何 / 碰撞）。

## 3. 构建与体积

- 新增 6 张 512×64 顾客图（共 22,128 B），图集切片 **249 → 255**（+6）。
- `web/atlas/core.png` 162,956 → **172,383 B**（+9,427）；`web/atlas/core.json` 18,588 → 19,058 B；字体 134,020 → 133,940 B；引擎 742,494 B 不变。
- `dist/assets.9d22c6c0.js` **137,611 B**（旧 `assets.2973b62c.js` 137,219 B）；`dist/game.242d4c59.js` **429,113 B**（旧 `game.db77e8a5.js` 428,594 B，+519 B；含 `clearTop` 与动画 / 贴图接线）。
- 首屏 **1580 KB（gzip 682 KB）**，此前 1569 KB（gzip 673 KB）；2.00 MB 目标余约 **468 KB**。
- 单文件 `web/game.html` **1,999,230 B**（1,952 KB）/ sha1 `a5327a09cdd947473dae2ce9b4ea44a69858ce2d`；此前 1,985,859 B。
- SW 缓存 `na-b18-ae8667a2` → **`na-b18-34c1701b`**。

## 4. 验收

### 4.1 本地 960 / 640 / 单文件

| 探针 | 960 | 640 | 单文件（`web/game.html`） |
|---|---|---|---|
| `probe_main_shop.mjs`（五章顾客贴图 / 动画 / 对话 / 售罄） | 5/5 PASS | 5/5 PASS | 5/5 PASS |
| `probe_shop_sold.mjs`（五章售罄 / 离场动画） | 5/5 PASS | 5/5 PASS | 5/5 PASS |
| `probe_generic_shop.mjs`（通用小摊） | 1/1 PASS | 1/1 PASS | 1/1 PASS |
| `probe_shop_block.mjs`（六套棚体 / 顾客碰撞 / 清墙） | 6/6 PASS | 6/6 PASS（连续两次） | 6/6 PASS |

- 12 份 JSON：`docs/audit/G575-{MAIN-SHOP,SOLD,GENERIC-SHOP,SHOP-BLOCK}-{960,640,SINGLE}.json`；截图 84 张 / 视口：`docs/revamp/playtest/g575-*`（960）、`640/g575-*`、`single/g575s-*`。
- 960 实测：五章 + 通用顾客 `tex` 为各自 `*Customer`、`flipX=false`、`tint=null`、缩放 0.80–0.85（呼吸峰值属 `idleNpc` tween）；入场 `*-walk-down` → 横步侧向动画，站定 `idleFrame` 朝摊位，售罄离场播对应 `walkKey`。
- 分帧证据：`probe_customer_walk_strip.mjs` 输出到 `docs/revamp/g5-3d/g575-walk/`（竹林：`entry-00..03` 为 down → walk-right，`leave-00..02` 为 walk-left → 淡出）；`OUT_DIR` 指向本批目录，未覆写历史 G5-69 证据。
- 目视抽查：竹林入场 / 对话游戏内放大图（`/tmp` 临时，未入库）确认与旧蓝袍 villager 明显不同、比例与玩家相当；六章实拍拼图 `docs/revamp/g5-3d/g575-six-shops-960.png`、素材 3× 预览板 `docs/revamp/g5-3d/g575-customer-sheets.png` 用于目检其余五套。

### 4.2 冒烟与全量审计

- `node tools/smoke.mjs` → 全部通过，`SMOKE OK`。
- `npm run audit` → 49/49 关、108/108 屏、6/6 Boss、35/35 过渡，`AUDIT OK`（`docs/audit/FULL-AUDIT.json`）。

### 4.3 真实键盘整关机器人回归（bamboo:1）

- `node tools/playtest_ch1.mjs --stages=1`：`passed=true`，但第 1 次尝试在 `treasure` 房 `ended=dead`（`minHp=0`、`kills=4`、`coins=2`），第 2 次尝试 `ended=win`，耗时 **95,885 ms**。
- 通关路径：`battle → treasure → shrine → shop → rest → boss` 6 间房（进入 shop 到下一房约 7.3s）；`minHp=4`、`endHp=12`、`hitsApprox=7`、`kills=6`、`coins=1`、`gems=3`、天赋 `vampire` / `ironstomach`、Boss `frog`。
- 结果另存 `docs/audit/PLAYTEST-G575-BAMBOO-S1.json` 与 `docs/revamp/playtest/g575-bamboo-s1-bot-win.png`；历史 `PLAYTEST-CH1.json` / `ch1-1-a1-win.png` 已 `git checkout` 还原；本次新增的 `ch1-1-a2-win.png` 已移走清理。
- 机器人 BFS 仍只读 `s.walls`，不读 `shopBlock` / 顾客；本批只重跑 `bamboo:1`，不能据此宣称全 49 关机器人回归通过。

### 4.4 Pages 线上复核

- 线上版本（推送后约 3 分钟切换完成）：`sw.js` = `na-b18-34c1701b`；`index.html` 引用 `assets.9d22c6c0.js` + `game.242d4c59.js`。
- 直接拉取字节逐一比对本地 sha1，四份关键文件全部一致：
  - `dist/game.242d4c59.js` 429,113 B / sha1 `9711853520…`；
  - `dist/assets.9d22c6c0.js` 137,611 B / sha1 `e79a083097…`；
  - `web/vendor/phaser.min.js` 742,494 B / sha1 `fbbac38289…`；
  - `web/game.html` 1,999,230 B / sha1 `a5327a09cd…`。
- 本批部署前 Pages 直连仍偶发 503；部署完成后 `sw.js` / `index.html` 直连可取得新版本。为稳定跑完 8 套浏览器探针，沿用只读重试代理（`127.0.0.1:8124`，重启清空旧缓存后取新字节，不修改内容）；因此 8 份 Pages JSON 的 `base` 字段记录为 `http://127.0.0.1:8124/game-dev`。`tools/audit_pages.mjs` 用同一代理运行（仅临时替换 `SITE` 常量，临时文件已删除、未提交）。
- Pages 960（标准入口）与 Pages 单文件（`/web/game.html`）各四套：

| 探针 | Pages 960 | Pages 单文件 960 |
|---|---|---|
| `probe_main_shop.mjs` | 5/5 PASS | 5/5 PASS |
| `probe_shop_sold.mjs` | 5/5 PASS | 5/5 PASS |
| `probe_generic_shop.mjs` | 1/1 PASS | 1/1 PASS |
| `probe_shop_block.mjs` | 6/6 PASS | 6/6 PASS |

- 8 份 JSON：`docs/audit/PLAYTEST-G575-{MAIN-SHOP,SOLD,GENERIC-SHOP,SHOP-BLOCK}-{PAGES,SINGLE-PAGES}.json`；截图 84 张 / 组：`docs/revamp/playtest/pages/g575p-*`、`g575sp-*`。
- `docs/audit/PAGES-AUDIT.json`：`passed=true`、`errors=[]`；入口 6 章 36 关 / 支线 6 / 隐藏 3 / 条件 4 / 36 屏 / 6 Boss；`scripts=[phaser.min.js, assets.9d22c6c0.js, game.242d4c59.js]`、`sw=true`；代表关 `lava:9` 10 房 `save.star=3`；第 36 屏 `mire-6` 加载 `lampTex=true`、`missing=[]`、`visible=1312`。
- 复跑中曾遇到一次 Pages 探针输出仅 `Node.js v22.23.4`（疑似首次取字节 / 启动阶段失败），单独重跑 `probe_main_shop` / `probe_shop_sold` 后均 5/5 PASS；上方最终 8 份 JSON 均为重跑后的完整结果。

### 4.5 视觉验收

- 六套顾客在 960 实拍拼图中均可与同章摊主 / 摊位区分：竹林斗笠茶篓、沙海缠布面纱、旧堡兜帽拾荒袋、熔岩护目镜 + 铁桶、沉水贝帽渔网袋、通用布帽行囊卷。
- 目视结论：竹林 / 旧堡 / 熔岩 / 沉水 / 通用辨识度可用；**沙海浅色头巾略像金色头发**，不影响可读性，若继续打磨可加深色缠布带（列入建议，不在本批范围）。

## 5. 已知限制与未确认

- 行走动画为 2 帧（idle ↔ 迈步）6 fps，不是四帧步态；640 小屏上步频可见但摆幅较克制。
- 沙海浅色头巾略像金发（见 4.5），可选后续打磨。
- 顾客立绘是共用骨架 + 24 槽调色板换装，不是六套完全独立建模；近看头身比例与手套 / 背包形状有共用轮廓。
- 站位、L 形路线、交互距离、`CUSTOMER_BOX`（24×26）与 `SHOP_STALL` 均沿用 B25；入场 / 离场途中不挡玩家，已重叠时放行，售罄离场后移除。
- 吊牌 / 店名 / 绳索仍无碰撞（纯装饰）；棚体 / 顾客只挡玩家，敌人 / 弹道 / 其它 NPC 不读取；机器人 BFS 仍不读取 `shopBlock` / `hitsCustomer`；只重跑 `bamboo:1`（第 2 次尝试通关）。
- 640 复测曾触发探针容差边界（`generic slid=false` 一次、`topOk` 间隙 13.7px 越界一次），已按单帧步长放宽并保留 `inside=false` / 步进阻挡断言；异常样本 `docs/audit/G575-SHOP-BLOCK-640-residual.json` 留存（其中 `sunken wallHits=2` 与随后 `fort wallHits=12` 由 `clearTop: 48` 修复后不再出现）。
- 机器人 `bamboo:1` 第 1 次尝试失败已如实记录，未调参重刷；`passed=true` 来自第 2 次尝试。

## 6. 提交、发布与飞书归档

- 实现提交：`3f234b4` `feat(g5-75): 六套摊前顾客专属立绘与棚顶清墙`，已 push 到 `origin/main`。
- Pages 证据与报告回填：`ad3bded` `docs(g5-75): Pages 复核与报告回填`，已 push 到 `origin/main`。
- Pages：推送后约 3 分钟切换完成，`na-b18-34c1701b` / `game.242d4c59.js` / `assets.9d22c6c0.js` 已上线。
- 飞书归档（Drive 根目录）：
  - 报告：https://my.feishu.cn/file/D3BAbKjC9o9rfkx0xd9citvG6kh
  - 六套顾客素材预览板：https://my.feishu.cn/file/T9O2bdhHbo2a6CxF3LscA4dz61g
  - 六章游戏内实拍拼图：https://my.feishu.cn/file/OOPNbVqnJoj442xerLhcvVhJ6vc

## 7. 建议下一步

- 可选小打磨：沙海顾客头巾加一条深色缠布带；或给顾客补四帧步态（需重渲 12 帧 / 套并扩图集）。
- 若要继续可玩性：让机器人 BFS 读取 `shopBlock` / `hitsCustomer` 并重跑 49 关真实键盘回归；或回 B5 余量（当前约 468 KB，下一档可拆 base64 音效约 74 KB）。