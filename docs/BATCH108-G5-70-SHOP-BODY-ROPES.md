# BATCH108 / G5-70：通用杂货摊棚体与五章吊牌绳索

## 飞书归档

- 报告：https://my.feishu.cn/file/RHH7bT1Ypogo75xGvUIcxDN7nCg
- 五章吊牌对照：https://my.feishu.cn/file/LcwvbUXysonNm9xf1d6cq5y8n2d
- 通用摊前后对照：https://my.feishu.cn/file/H3vdbvKKComFd3xbcGFczJ5MnRe
- 64×64 素材：https://my.feishu.cn/file/TTE2bh51PoH5sVxi5cYc7vtPnIf
- 竹林绳索近景：https://my.feishu.cn/file/Ld7Mb8bBNo1sXzxkzB3ciq4rn3b

## 结论

B22 收口。通用小摊不再是一张 `villager2` 蓝染 NPC 加三件悬浮货，改成一套 64×64 的 ink-studio 杂货摊：蓝白布棚、旧木柜台、蓝袍草帽摊主、台面陶罐竹篮，三件货回到柜台面上。五章与通用摊的吊牌都补了短木臂 + 双绳，吊牌不再是一块悬空的牌。

无经济 / 库存 / 碰撞改动；商店交互、售罄、顾客离场沿用 BATCH107 行为。

## 为什么做

- B21 只给通用小摊补了吊牌、店名和补货口吻，但摊主仍是 `villager2`，没有棚体；远看还是“一个 NPC 站在三件货旁边”。
- B13 / B16 的五章吊牌虽然能读，但牌顶直接悬空，没有绳索吊挂；B22 把这两个遗留一次收掉。
- 统一五章和通用摊的摊位包围盒（176×96）与货架高度，避免通用摊的价签落在地面。

## 改动

### 通用杂货摊棚体

- 新增 `art-src/g5/generic-shop.cjs` 与 `art-src/g5/render-generic-shop.cjs`，用 ink-studio 823981c 烘一张 64×64 单帧。
- 结构：石脚 / 旧木柜台 / 竖向木板与铁箍 / 木横板后墙 / 蓝白七条布棚 / 四根木柱 / 台面陶罐、竹篮、干果 / 蓝袍草帽摊主。
- 运行时 `genericShop` 以 1.5× 落位，摊主高 96px，与其他五章摊位一致；移除 `villager2` 与 `0xd8e7ff` tint。
- 通用摊的三件货从 `spot.y + 26` 地面抬到 `spot.y - 6` 柜台面，间距 44px，价签仍贴货下沿。
- 通用摊的吊牌上提量从 34px 改为 0；不再需要按 `villager2` 矮身高单独补偿。

### 五章 / 通用吊牌绳索

- 吊牌容器内先画一条 46px 短木臂（牌顶上方 10px），两端有短木节；两根绳从横臂垂到牌顶。
- 木臂与绳用 `Phaser.Graphics` 画在吊牌后面，随容器一起 ±1.1° 轻摆；售罄时随 `signAlpha 0.55` 一起压暗。
- 不画高立柱：首版试过“木臂 + 长立柱”，在 960 下像一副球门框，已收敛为短横臂方案。
- 记录 `shopSignRig` 到容器与 Graphics，探针可检查绳索确实存在。

### 不改的部分

- `room.shopStock`、价格、售罄、补货对话、顾客入场 / 离场全部沿用 BATCH107。
- 商店摊位不参与碰撞；顾客仍不绕摊。

## 验收

| 套件 | 960 | 640 | 单文件 |
| --- | --- | --- | --- |
| 五章商店 | 5/5 | 5/5 | 5/5 |
| 五章售罄 | 5/5 | 5/5 | 5/5 |
| 通用小摊 | 1/1 | 1/1 | 1/1 |

- 五章商店：吊牌 `inView`、`aboveVendor`、名称牌偏移、价签热区、面板、买不起、远距提示、顾客交谈、四帧入场全部通过。
- 通用小摊：`vendor.tex === genericShop`、scale 1.5±0.05、`shopSignRig === true`、面板标题「杂货摊」、补货对话、售罄压暗全部通过。
- 单文件：五章 5/5、售罄 5/5、通用 1/1。
- 全量审计：**49/49 关、108/108 屏、6/6 Boss、35/35 过渡，`AUDIT OK`**。
- 审计 JSON：`docs/audit/G570-MAIN-SHOP-{960,640,SINGLE}.json`、`G570-SOLD-{960,640,SINGLE}.json`、`G570-GENERIC-SHOP-{960,640,SINGLE}.json`、`FULL-AUDIT.json`。

## 构建 / 线上

- 首屏 **1997 KB / gzip 778**（BATCH107 1996 / 777，+1 KB）。
- 图集 **159 KB / 249 切片**（BATCH107 248，+1 `genericShop`）。
- 逻辑 **417 KB** `dist/game.ceea8b41.js`（427,110 bytes）。
- assets **134 KB** `dist/assets.2973b62c.js`（137,219 bytes）。
- 单文件 `web/game.html` **2,423,582 bytes / 2367 KB**。
- 字体 `web/fonts/game.woff2` 133,832 bytes。
- 首屏图集 `web/atlas/core.png` 162,956 bytes；SW `na-b18-fe62cd8b`。
- Pages 已部署：`game.ceea8b41.js` / `assets.2973b62c.js` / SW `na-b18-fe62cd8b`，资源 200。
- Pages 复核：五章商店 5/5、五章售罄 5/5、通用小摊 1/1、单文件通用 1/1。
- Pages JSON：`docs/audit/PLAYTEST-G570-MAIN-SHOP-PAGES.json`、`PLAYTEST-G570-SOLD-PAGES.json`、`PLAYTEST-G570-GENERIC-PAGES.json`、`PLAYTEST-G570-GENERIC-SINGLE-PAGES.json`。

## 实拍

- `docs/revamp/g5-3d/g570-shop-rig-compare-5ch.png`：五章旧悬空牌 / 新木臂双绳对照。
- `docs/revamp/g5-3d/g570-generic-body-compare.png`：通用小摊 BATCH106 / BATCH108 对照。
- `docs/revamp/g5-3d/g570-generic-shop-asset.png`：64×64 杂货摊素材 7× 放大。
- `docs/revamp/g5-3d/g570-sign-rope-closeup.png`：竹林吊牌绳索近景。
- 960 / 640 / 单文件截图：`docs/revamp/playtest/g570-*`、`docs/revamp/playtest/640/g570-*`、`docs/revamp/playtest/single/g570-*`。

## 遗留

- 吊牌横臂是“棚檐横杆”的视觉暗示，没有真实的绳索物理；整组随吊牌一起旋转，绳长不单独变化。
- 通用摊只有一套蓝白棚，不按隐藏关 / 终章环境换色；极端场景可能偏亮。
- 牌面仍占摊位上半部，摊主脸只在牌下露出一截；B16 的两字店名限制未变。
- 顾客仍只走左右、不绕摊、不参与碰撞；B20 的遗留继续保留。
- 960 是 640×360 画布 1.5× 非整数放大，绳线 / 牌框仍有半像素偏粗。
- 自动验收是 Playwright 指针，不是真机触屏。

## 复现

```bash
cd /home/user/Doubao/chats/38454996042111490/game-repo
INK_STUDIO=/home/user/Doubao/chats/38454996042111490/toolchains/ink-studio \
  node art-src/g5/render-generic-shop.cjs
npm run build
TAG=g570 VP=960 OUT_JSON=docs/audit/G570-MAIN-SHOP-960.json node tools/probe_main_shop.mjs
TAG=g570 VP=960 OUT_JSON=docs/audit/G570-GENERIC-SHOP-960.json node tools/probe_generic_shop.mjs
TAG=g570 VP=960 OUT_JSON=docs/audit/G570-SOLD-960.json node tools/probe_shop_sold.mjs
node tools/audit_full.mjs
```

640 加 `VP=640 SHOT_DIR=docs/revamp/playtest/640`；单文件先 `npm run build:single`，探针加 `SINGLE=1 PAGE_PATH=/web/game.html`，跑完 `npm run build` 恢复。
