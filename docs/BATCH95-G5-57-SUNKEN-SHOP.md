# BATCH95 · G5-57 沉水货摊

> 批次：BATCH95 / G5-57　日期：2026-12-07
> 飞书归档：https://my.feishu.cn/file/JolpbcXJ5o4U7fxYBCrcAxKgn9D
> 对照图：https://my.feishu.cn/file/PdMMbDmiRofW4NxtbztcKOXzndh

## 结论

沉水神殿第 5/8 房由第二个精英房等长替换为商店房，新增「沉水货摊」64×64 单帧摊位与铜面潜水面罩商人；五章有商店房的主线章节（竹林 / 沙海 / 熔岩 / 旧堡 / 沉水）全部有专属摊位与面板文案。沉水仍 8 房，Boss 仍在第 8 房，49 关 / 108 屏结构不变。

- 沉水经济闭环：此前金币只能付休息点；现在第 5 房可买武器 / 回血 / 钥匙，位于第二个精英之后、宝藏与石龛之前。
- 商店覆盖收口：`B10` 从「部分完成」转为「已完成」；终章为单 Boss 房，按设计不设商店。
- 首屏 1983 → **1984 KB**（gzip 772 KB），图集 230 → **231 切片**，单文件 **2352 KB**。

## 房型取舍

沉水原模板 `battle, battle, battle, elite, elite, treasure, shrine, boss`（`restAt: 2`）：

| 方案 | 结果 | 判断 |
|---|---|---|
| 换第 2 个 `battle` | 商店出现在第 2 房，手里只有 1 房金币 | 太早，买不起 |
| 换第 1 个 `elite`（第 4 房） | 战斗 2 / 商店 / 精英 1 | 商店在精英前，补给太顺 |
| **换第 2 个 `elite`（第 5 房）** | **战斗 2 / 休息 / 精英 1 / 商店 / 宝藏 / 石龛 / Boss** | 本批采用：精英后、宝藏前，金币有积累 |

代价是沉水从 2 个精英降为 1 个精英；商店提供武器升级与回血，是否抵消压力需要人工抽样，结构审计不测战斗平衡。

## 做了什么

1. **素材**：`art-src/g5/sunken-shop.cjs`（ink-studio，seed 7301，64×64 单帧，879 字节）→ `assets/01-primary/world/sunken-shop.png`。湿石地基、铜箍木柜台、湿石板背板、贝壳 / 珍珠铺号、青绿与泡沫白补丁布棚、右前两枚青玻璃浮球灯、左柱贝壳挂号。
2. **摊主**：深青潜水兜帽 + 深色潜水面罩 + 两只青玻璃圆镜 + 铜鼻梁 + 铜耳件，右侧呼吸管连到背后气罐；和旧堡的琥珀双镜拾荒人区分。
3. **数据**：`web/data/chapters.json` 沉水模板第 5 房 `elite → shop`；`roomTemplate` 重排为 `battle, battle, battle, elite, shop, treasure, shrine, boss`（`restAt: 2` 仍在模板层替换第 3 房为 rest）。
4. **构建**：`tools/build.mjs` 加 `sunkenShop` 纹理键与 `[64,64]` 尺寸。
5. **运行时**：`src/scenes/play.js` 商店分支接入 `sunkenRoom`：`vendorH 100`、`scale 1.5`、三件货 `shelfY -18`、图标 `1.2×`（钥匙 `1.4×`）、`shelfShopSize / shelfShop` 判定含沉水。
6. **面板**：`SHOP_NAME / SHOP_TEXT` 补「沉水货摊 · 湿石板上的货用铜牌标价，水汽把字泡得发亮，不还价。」
7. **验收工具**：`tools/probe_main_shop.mjs` 扩到 5 章（新增 `sunken` case，`shopAt: 4`）；`tools/make_shop_sheet.mjs` 改为五列、`TAG` 命名，输出五章对照图。

## 美术迭代

| 版本 | 观感问题 | 处理 |
|---|---|---|
| v1 | 黄铜球盔太大，正面观察窗的白色反光被读成「十字脸」 | 放弃整颗铜球头盔 |
| v2 | 改成潜水兜帽 + 两只青玻璃圆镜，铜鼻梁 / 铜耳件；气罐与呼吸管保留 | 身份从「铜球」转为「潜水面罩人」 |
| v3 | 背板珍珠徽记正在头盔后面，形成白色光环 | 徽记移到背板右上 |
| v4 | 青绿棚布与沉水地板同色，棚子消失 | 棚布改深青 / 泡沫白强对比 |
| v5 | 台面暖白玻璃罐像另一张脸 | 改成铁皮小罐 + 铜盖，缩小旧网 |

最终五章对照见 `docs/revamp/g5-3d/g557-shop-compare.png`：上排五章源图 5×，下排五章 960 实机。

![五章商店对照](../revamp/g5-3d/g557-shop-compare.png)

## 验收

| 项目 | 结果 | 证据 |
|---|---|---|
| 全量结构审计 | 49/49 关、108/108 屏、6/6 Boss、35/35 过渡 | `docs/audit/FULL-AUDIT.json`（`sunken:1` = `battle, battle, rest, elite, shop, treasure, shrine, boss`，8 房） |
| 960 五章商店 | 5/5 PASS | `docs/audit/G557-MAIN-SHOP.json`；`docs/revamp/playtest/g557-*-shop-960.png` |
| 640 五章商店 | 5/5 PASS | `docs/audit/G557-MAIN-SHOP-640.json`；`docs/revamp/playtest/640/g557-*-shop-640.png` |
| 单文件版 | 5/5 PASS（`web/game.html` 2352 KB） | `docs/audit/G557-MAIN-SHOP-SINGLE.json`；`docs/revamp/playtest/single/g557-*-shop-960.png` |
| Pages 线上 | 5/5 PASS | `docs/audit/PLAYTEST-SHOP-G5-57-PAGES.json`；`docs/revamp/playtest/pages/g557-*-shop-960.png` |

探针断言：`plan` 房数与商店位置；`room.type === 'shop'`；摊主贴图键（`bambooShop / desertShop / lavaShop / fortShop / sunkenShop`）与缩放（1.5 / 1.3 / 1.3 / 1.6 / 1.5）；货架 3 件且库存 `weapon, heal, key`；面板标题与 4 个选项；摊主在相机视野内；无 pageerror。

## 构建与预算

| 项 | BATCH94 | BATCH95 | 变化 |
|---|---|---|---|
| 首屏 | 1983 KB / gzip 771 | **1984 KB / gzip 772** | +1 KB |
| 共享图集 | 156 KB / 230 切片 | **156 KB / 231 切片** | +1 切片 |
| 单文件 | 2351 KB | **2352 KB** | +1 KB |
| 游戏逻辑 | 407 KB（`game.ce7aee47`） | **408 KB（`game.10c46297`）** | +1 KB |
| 沉水货摊源图 | — | **879 字节（64×64）** | 新 |

首屏距 2.00 MB 目标线余约 64 KB。

## 已知限制

- 摊位在 960 下仍更像「带棚小车」，摊主铜面罩在 64px 下会读成「双青眼面具」；结构已齐，但若继续美术线，可把面罩改成单个圆形观察窗或加宽柜台。
- 沉水第二个精英被商店替换，战斗压力下降；商店能否补回难度曲线需人工抽样，审计不测战斗平衡。
- 五章摊位的美术语言仍有差异（竹棚 / 沙海布棚 / 熔渣铁棚 / 旧堡车板 / 沉水湿石），统一性靠「背板 + 柜台 + 三件悬浮货」的结构维持。
- 终章 `final` 为单 Boss 房，不设商店；旧堡首房引路人仍回退通用 `villager`。

## 改动文件

- 新增：`art-src/g5/sunken-shop.cjs`、`art-src/g5/render-sunken-shop.cjs`、`assets/01-primary/world/sunken-shop.png`、`docs/revamp/g5-3d/sunken-shop.png`、`docs/revamp/g5-3d/g557-shop-compare.png`
- 修改：`src/scenes/play.js`、`web/data/chapters.json`、`tools/build.mjs`、`tools/probe_main_shop.mjs`、`tools/make_shop_sheet.mjs`、`docs/BACKLOG.md`
- 产物：`dist/game.10c46297.js`、`dist/assets.56666afc.js`、`web/atlas/core.{png,json}`、`web/game.html`、`sw.js`、`index.html`

## 线上

- Pages：`https://elijah-lin-dancer.github.io/game-dev/`
- 版本：`game.10c46297.js` / `assets.56666afc.js` / SW `na-b18-8b858cd6`
- 提交：`654a02b feat(g5-57): 沉水货摊与五章商店对照`
