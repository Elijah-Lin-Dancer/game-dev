# BATCH94 · G5-56 旧堡拾荒摊

> 批次：BATCH94 / G5-56　日期：2026-12-07
> 飞书归档：https://my.feishu.cn/file/LFL6b5amZoJoufxsoZ0cjV6Lnae
> 对照图：https://my.feishu.cn/file/Zsi3b9eWeodSqcxIUdbcxMGFneb

## 结论

旧堡第 2/7 房由战斗房等长替换为商店房，新增「拾荒摊」64×64 单帧摊位与摊主人像；四章商店面板统一走专属标题 / 文案（沙海行商、竹棚茶摊、熔渣铺、拾荒摊）。房数、Boss 位置、49 关总数、108 屏结构与存档字段均未变。

- 旧堡经济闭环：2–6 关篝火免费，原先局内金币几乎无处可花；现在第 2 房可买武器 / 回血 / 钥匙。
- 商店覆盖：四章有商店房的主线章节（竹林 / 沙海 / 熔岩 / 旧堡）现在都有专属摊位与面板文案。
- 首屏 1982 → **1983 KB**（gzip 771 KB），图集 155 → **156 KB / 230 切片**，单文件 **2351 KB**。

## 为什么是旧堡

盘点后，「每个有商店房的主线章节都该有专属摊位」只缺旧堡：

| 章节 | 商店房位置 | 现状（BATCH93） | 本批处理 |
|---|---|---|---|
| 竹林 | 第 4/6 房 | 竹棚茶摊 + 专属面板 | 不动，回归验证 |
| 沙海 | 第 7/8 房 | 沙海行商 + 专属面板 | 不动，回归验证 |
| 熔岩 | 第 8/10 房 | 熔渣铺，面板仍叫「行商」 | 补「熔渣铺」标题 / 文案 |
| 旧堡 | 无商店 | 金币只能付第 1 关篝火 2 枚 | 第 2 房 `battle → shop`，新增拾荒摊 |
| 沉水 | 无商店 | 金币只能付休息点 | 本批不做，留 B10 |

旧堡 7 房模板改为 `battle, shop, rest, treasure, gate, rest, boss`，房数与 Boss 位置不变；第 1 关篝火仍收 2 金币，第 2 房即可把金币换成补给。

## 做了什么

1. **素材**：`art-src/g5/fort-shop.cjs`（ink-studio，seed 7002，64×64 单帧，908 字节）→ `assets/01-primary/world/fort-shop.png`。结构对齐沙海行商：铁皮地基 / 铆钉背板 / 旧木柜台 / 四立柱 / 补丁布棚 / 右前风灯 / 左柱铁牌，背板中央一枚钥匙徽记。
2. **摊主**：铁灰兜帽、双琥珀风镜、深木色旧皮衣、苔绿围脖；脸保留肤色块，640 下仍能认出「戴风镜的人」。
3. **数据**：`web/data/chapters.json` 旧堡模板第 2 房 `battle → shop`；`tools/build.mjs` 加 `fortShop` 纹理键与 `[64,64]` 尺寸。
4. **运行时**：`src/scenes/play.js` 商店分支接入 `fortRoom`：`vendorH 104`、`scale 1.6`、三件货 `shelfY -22`、图标 `1.15×`（钥匙 `1.4×`）、`shelfShop` 判定含旧堡。
5. **面板**：新增四章 `SHOP_NAME / SHOP_TEXT` 表；旧堡为「拾荒摊 · 旧堡的拾荒人把捡来的家伙摆在车板上，价钱刻在铁牌上，不还价。」，熔岩补「熔渣铺 · 柜台被炉火烤得发焦，三件货压在铁砣下，不还价。」
6. **验收工具**：新增 `tools/probe_main_shop.mjs`（四章商店房型 / 摊主贴图 / 缩放 / 三件货 / 面板标题与选项 / 落屏判定 + 截图）与 `tools/make_shop_sheet.mjs`（四章商店源图 6× + 960 实机对照）。

## 美术迭代

| 版本 | 观感问题 | 处理 |
|---|---|---|
| v1 | 整体偏暗，棚布与台面同色糊成一团 | 移掉顶盖铁板 / 木盖，棚布露出 |
| v2 | 棚顶压住头，认不出摊主 | 棚顶 1.16 → 1.325，立柱加到 1.00 高 |
| v3 | 单条横贯护目镜被读成嘴 | 改两只独立琥珀风镜 + 铁鼻梁 |
| v4 | 苔绿兜帽 + 大身体被读成「绿头人」 | 兜帽改铁灰，身体改深木色旧皮衣 |
| v5 | 轮廓像杂物堆 / 小车，柜台结构不清 | **按沙海行商结构重写**：背板 / 柜台 / 台面货 / 四柱 / 布棚 / 挂灯挂号全部归位 |

最终 64×64 源图与四章对照见 `docs/revamp/g5-3d/g556-shop-compare.png`：上排四章源图 6×，下排四章 960 实机。

![四章商店对照](../revamp/g5-3d/g556-shop-compare.png)

## 验收

| 项目 | 结果 | 证据 |
|---|---|---|
| 全量结构审计 | 49/49 关、108/108 屏、6/6 Boss、35/35 过渡 | `docs/audit/FULL-AUDIT.json`（`fort:1` = `battle, shop, rest, treasure, gate, rest, boss`，7 房） |
| 960 四章商店 | 4/4 PASS | `docs/audit/G556-MAIN-SHOP.json`；`docs/revamp/playtest/g556-*-shop-960.png` |
| 640 四章商店 | 4/4 PASS | `docs/audit/G556-MAIN-SHOP-640.json`；`docs/revamp/playtest/640/g556-*-shop-640.png` |
| 单文件版 | 4/4 PASS（`web/game.html` 2351 KB） | `docs/audit/G556-MAIN-SHOP-SINGLE.json`；`docs/revamp/playtest/single/g556-*-shop-960.png` |
| Pages 线上 | 4/4 PASS | `docs/audit/PLAYTEST-SHOP-G5-56-PAGES.json`；`docs/revamp/playtest/pages/g556-*-shop-960.png` |

探针断言内容：进章后 `plan` 房数与商店位置；`room.type === 'shop'`；摊主贴图键（`fortShop / bambooShop / desertShop / lavaShop`）与缩放（1.6 / 1.5 / 1.3 / 1.3）；货架 3 件且库存为 `weapon, heal, key`；面板标题与 4 个选项；摊主在相机视野内；无 pageerror。

## 构建与预算

| 项 | BATCH93 | BATCH94 | 变化 |
|---|---|---|---|
| 首屏 | 1982 KB / gzip 771 | **1983 KB / gzip 771** | +1 KB |
| 共享图集 | 155 KB / 229 切片 | **156 KB / 230 切片** | +1 KB / +1 切片 |
| 单文件 | 2350 KB | **2351 KB** | +1 KB |
| 游戏逻辑 | 407 KB（`game.5bbfdc18`） | **407 KB（`game.ce7aee47`）** | 同量级 |
| 拾荒摊源图 | — | **908 字节（64×64）** | 新 |

首屏距 2.00 MB 目标线余约 65 KB。

## 已知限制

- 摊位在 960 下仍偏「手推车」而不是「固定铺面」，但柜台 / 布棚 / 摊主 / 风灯 / 三件货的结构已经齐；若继续美术线，可再加一块悬挂铁招牌或把柜台加宽。
- 三件货图标放在柜台前沿，钥匙图标比武器 / 回血略大（1.4 vs 1.15），像素风下可接受，但不是严格等距。
- 沉水神殿仍无商店（B10）；旧堡首房引路人仍回退通用 `villager`。
- 审计只验证结构（房型 / 贴图 / Boss / 结算），不测战斗平衡；新增商店对旧堡 2–6 关的经济与难度曲线仍需人工抽样。

## 改动文件

- 新增：`art-src/g5/fort-shop.cjs`、`art-src/g5/render-fort-shop.cjs`、`assets/01-primary/world/fort-shop.png`、`docs/revamp/g5-3d/fort-shop.png`、`docs/revamp/g5-3d/g556-shop-compare.png`、`tools/probe_main_shop.mjs`、`tools/make_shop_sheet.mjs`
- 修改：`src/scenes/play.js`、`web/data/chapters.json`、`tools/build.mjs`、`docs/BACKLOG.md`
- 产物：`dist/game.ce7aee47.js`、`dist/assets.bbce6bd0.js`、`web/atlas/core.{png,json}`、`web/game.html`、`sw.js`、`index.html`

## 线上

- Pages：`https://elijah-lin-dancer.github.io/game-dev/`
- 版本：`game.ce7aee47.js` / `assets.bbce6bd0.js` / SW `na-b18-c48da265`
- 提交：`7c8f0ad feat(g5-56): 旧堡拾荒摊与四章商店面板`
