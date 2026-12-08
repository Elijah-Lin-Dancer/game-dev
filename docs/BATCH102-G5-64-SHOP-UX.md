# BATCH102 / G5-64 商店触屏与买不起收口：点价签开摊、售罄牌不可点、买不起置灰

飞书报告：https://my.feishu.cn/file/UZAhb7vFFoNycPxxuS6cJPGknZd
飞书五章实机对照：https://my.feishu.cn/file/RnsZb3aoMoNNmuxUZp8cAr1Dnp7
飞书 20 金币 / 0 金币面板对照：https://my.feishu.cn/file/YNqqbmD8go0008xTF2ycBl4tnPc
飞书 640 两态：https://my.feishu.cn/file/QgPvbUH2ToBklxxhymKcAAGSndf
飞书 960 竹林摊位：https://my.feishu.cn/file/PjAtbdZdyoRgLUx2zZUcm5E0nVc；0 金币面板：https://my.feishu.cn/file/JfJKb6S0BoT5WqxERSeczKx1nLS

## 结论

BATCH101 把五章吊牌做出了「茶摊 / 行商 / 炉铺 / 拾荒 / 货摊」，但价签仍只是读价贴图：触屏玩家点价签没有反应，只能点摊主或货架；面板里买不起的货看起来仍可点，点下去 `buy()` 静默返回 false，既没扣钱也没解释。BATCH100 的售罄牌虽然换了图，但热区没撤，旧逻辑仍可能被点到。

本批把商店交互收成一条完整链路：

| 操作 | 现在发生什么 |
|---|---|
| 点自己货架上的价签 | 直接打开对应摊位的价目面板；不再要求先点摊主 |
| 玩家离货架超过 96px 点价签 | 只飘「走近些再看货」，不隔空开面板 |
| 买走一件货 | 价签换「售罄」、货图隐藏，售罄牌 `disableInteractive()`，再点无效 |
| 金币不够点货 | 三个货项全部置灰并追加「· 不足」；点下去只飘「金币不足」+ UI 音，不扣钱、不消耗货 |
| 金币够 | 走原购买逻辑，扣钱、发货、`sellShelf` 换售罄牌 |

价签热区最终做成 **38×28 居中**（不是早先草稿的 42×28）。货架 x 间距是 44px，价签 `scale 1.15`；42×1.15≈48.3px 会跨到隔壁价签，38×1.15≈43.7px 才留出 0.3px 缝。触屏目标仍比 34×18 的视觉大一圈。

## 实现

| 位置 | 改动 |
|---|---|
| `src/scenes/play.js` 货架生成 | 非售罄价签 `setInteractive(new Rectangle(-19,-14,38,28), Contains)`；`tag.input.cursor='pointer'`；`pointerdown` 先 `stopPropagation()`，再判 `panelOpen / talking / paused`，最后按 96px 距离决定提示或 `openShop(shelf)` |
| `src/scenes/play.js` `sellShelf` | `killTweensOf` → `removeAllListeners('pointerdown')` → `disableInteractive()` → 换 `priceTagSold` 并 `setY(shelf.y)`，售罄牌不可再点 |
| `src/scenes/play.js` `openShop` | 每件货算 `poor = this.coins < o.price`；label 追加 ` · 不足`，选项 `dim: poor`；`act` 内先判金币，不足只反馈、不扣钱 |
| `tools/probe_main_shop.mjs` | 20 币正常轮 + 0 币置灰轮；真实 `page.mouse.click` 点价签中心；远距离 `emit` 验距离守卫；0 币点第一项验不扣钱；读取 `hit {enabled,x,w,h,cx}` |
| `tools/probe_shop_sold.mjs` | 售罄后三枚价签 `tagHit:false`，补上「售罄牌不可点」断言 |

## 验收

| 场景 | 结果 | 关键读数 | 证据 |
|---|---|---|---|
| 960 五章商店 | **5/5 PASS** | 三枚价签 `hit {enabled:true,x:-19,w:38,h:28,cx:0}`；`tap.opened:true` 且标题正确；`far.opened:false`；20 币三项 `dim:false`；0 币三项 `dim:true` + 含「不足」；0 币点第一项 `coins:0 / sold:false / panelOpen:false` | `docs/audit/G564-SHOP-UX-960.json`；`docs/revamp/playtest/g564-*-shop-960.png`、`-shop-panel-960.png`、`-shop-poor-960.png` |
| 640 五章商店 | **5/5 PASS** | 同 960；面板 640 宽下三项「不足」不溢出卡片，离开仍可点 | `docs/audit/G564-SHOP-UX-640.json`；`docs/revamp/playtest/640/g564-*-shop-640.png` 等 |
| 单文件五章 | **5/5 PASS** | 同 960；单文件包内价签热区与面板逻辑一致 | `docs/audit/G564-SHOP-UX-SINGLE.json`；`docs/revamp/playtest/single/g564-*-shop-960.png` 等 |
| 960 五章买空 | **5/5 PASS** | 三件 `sold:true`、`tag:'priceTagSold'`、`tagHit:false`；摊主 `0.72`、吊牌 `0.55`；面板只剩「离开」 | `docs/audit/G564-SHOP-SOLD-960.json`；`docs/revamp/playtest/g564-*-sold-960.png`、`-sold-panel-960.png` |
| 640 五章买空 | **5/5 PASS** | 同 960；售罄牌不压底部操作条 | `docs/audit/G564-SHOP-SOLD-640.json`；`docs/revamp/playtest/640/g564-*-sold-640.png` 等 |
| 单文件五章买空 | **5/5 PASS** | 同 960；售罄牌 `tagHit:false` 在单文件包内也成立 | `docs/audit/G564-SHOP-SOLD-SINGLE.json`；`docs/revamp/playtest/single/g564-*-sold-960.png` 等 |
| 全量结构审计 | **49/49 关、108/108 屏、6/6 Boss、35/35 过渡** | `SUMMARY {"stagesExpected":49,"stagesRun":49,"stagesPass":49,"screensExpected":108,"screensPass":108,"bossesPass":6,"transitionsPass":35}` | `docs/audit/FULL-AUDIT.json`；`AUDIT OK` |

## 实拍

五章 960 商店：价签都在货架下方，点任意一枚直接开对应摊位。

![五章商店 960](revamp/g5-3d/g564-shop-ux-sheet.png)

竹林 960 两态：20 币三项可买；0 币三项置灰、追加「· 不足」，离开保持高亮。

![20 金币 / 0 金币面板](revamp/g5-3d/g564-shop-ux-panel.png)

![竹林摊位 960](revamp/playtest/g564-bamboo-shop-960.png)

![竹林 0 金币面板 960](revamp/playtest/g564-bamboo-shop-poor-960.png)

640 竹林两态：面板变窄后「钥匙 ×1 · 5 金币（本局持有 0） · 不足」仍完整落在卡片内。

![640 竹林两态](revamp/g5-3d/g564-shop-ux-640.png)

## 构建

| 项 | 数值 |
|---|---|
| 首屏预算 | **1991 KB / 2.00 MB（gzip 776 KB）**，较 BATCH101 +1 KB |
| 图集 | 158 KB / **246 切片**（未新增素材） |
| 素材数据 | 134 KB → `dist/assets.fe0c6016.js` |
| 游戏逻辑 | 412 KB → `dist/game.17299f75.js` |
| 单文件 | 2360 KB → `web/game.html` |
| 字体 | 131 KB；`getBestCmap()` **3943 glyph**（BATCH101 3942，新增文案字形补齐） |
| PWA | `sw.js` `na-b18-7261c285` |

## 已知限制

1. 自动点击是 Playwright 指针事件（`page.mouse.click`），不是真机触屏；移动端 Phaser 会把 touch 转成 pointer，但手感、误触和长按仍需人工抽样。
2. 价签热区按 44px 货架间距留 0.3px 缝；极端缩放、非整数 DPR 或以后改货架间距时可能蹭到隔壁，需同步重算。
3. 买不起只置灰并提示「不足」，不显示「还差几枚金币」；要显示差额需在 label 里再算一次 `o.price - this.coins`。
4. 售罄牌不可点，但面板「离开」仍在；卖光后摊主只压暗，不换姿势，也没有「今日售罄」独立对话。
5. 远距离点击的自动验证用 `tag.emit` 而非真实鼠标（玩家远离后镜头会跟着走，价签可能已出屏）；真实设备上远点是否仍能命中取决于屏幕布局。
6. 本批没有新增美术素材；价签仍只覆盖 4/5/10 三档，改价要补纹理。

## 改动文件

- 修改：`src/scenes/play.js`（价签热区 / 距离守卫 / 售罄撤热区 / 买不起置灰）
- 修改：`tools/probe_main_shop.mjs`、`tools/probe_shop_sold.mjs`
- 修改：`docs/BACKLOG.md`（B14 回填、新增 B17、B5 预算）
- 新增：`docs/BATCH102-G5-64-SHOP-UX.md`
- 新增：`docs/revamp/g5-3d/g564-shop-ux-sheet.png`、`g564-shop-ux-panel.png`、`g564-shop-ux-640.png`
- 新增审计：`docs/audit/G564-SHOP-UX-{960,640,SINGLE}.json`、`G564-SHOP-SOLD-{960,640,SINGLE}.json`、`docs/audit/PLAYTEST-SHOP-UX-G5-64-PAGES.json`、`PLAYTEST-SHOP-SOLD-G5-64-PAGES.json`
- 新增截图：`docs/revamp/playtest/g564-*-shop-960.png`、`-shop-panel-960.png`、`-shop-poor-960.png`、`-sold-960.png`、`-sold-panel-960.png`；`640/`、`single/`、`pages/` 同名族
- 构建：`index.html`、`sw.js`、`dist/game.17299f75.js`、`web/game.html`、`web/fonts/game.woff2`

## 线上

- Pages：`https://elijah-lin-dancer.github.io/game-dev/`
- 线上版本：`game.17299f75.js` / `assets.fe0c6016.js` / SW `na-b18-7261c285`
- 线上复核：常规商店 **5/5 PASS**（五章价签 `hit {enabled:true,x:-19,w:38,h:28,cx:0}`，真实点击开对应面板，远点不开，0 币三项 dim）；买空 **5/5 PASS**（三枚售罄牌 `tagHit:false`、摊主 0.72、吊牌 0.55、面板只剩「离开」）
- 证据：`docs/audit/PLAYTEST-SHOP-UX-G5-64-PAGES.json`、`docs/audit/PLAYTEST-SHOP-SOLD-G5-64-PAGES.json`；`docs/revamp/playtest/pages/g564-*-shop-960.png`、`g564-*-sold-960.png` 等
- 部署后轮询：`index.html` 与 `sw.js` 均已切到上述版本
