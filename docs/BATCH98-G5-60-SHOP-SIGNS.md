# BATCH98 / G5-60 五章摊位吊牌：摊主头顶的章色招牌

飞书报告：https://my.feishu.cn/file/KDXQbOIGJooSYZxt5nQcDlAJn4b
飞书对照图：https://my.feishu.cn/file/CThRbtXvEoG9VSxBZEpcidIdnJe
飞书实拍：960 https://my.feishu.cn/file/EZUbb6f7yoR816xM8YkcqMuEnUf；640 https://my.feishu.cn/file/Ojzrbvyy2ovknHxQBgjcvahOnng

## 结论

BATCH95 补完五章商店摊位后，五个摊位仍只有「摊主 + 三件货」：竹林茶摊左柱有茶牌、旧堡拾荒摊左柱有钥匙铁牌，但**摊主头顶没有一块统一的店招**，远看和普通 NPC 差不多。本批补五块 48×48 章色吊牌，挂在摊主头顶、棚檐下方，不改房型、不改面板、不改价格：

1. **竹林茶摊**：墨绿牌面 + 粗陶茶碗（茶托、茶汤、把手、两道热气）。
2. **沙海行商**：米白牌面 + 砂岩红框 + 八芒沙日。
3. **熔渣铺**：铁灰牌面 + 熔渣橙框 + 金焰。
4. **旧堡拾荒摊**：深木牌面 + 铁框 + 旧铜钥匙（环、直杆、双齿）。
5. **沉水货摊**：沉水青牌面 + 青框 + 两道分离水波。

吊牌用容器把转轴放在上沿，做 ±1.1°、2.3–2.74 秒的轻摆；只做装饰，不进交互、不进碰撞，按 `kind:'sign'` 跳过 `nearestProp` / `tapPropAt`，换房随 `props` 一起销毁。

## 美术

源文件 `art-src/g5/shop-sign.cjs`，渲染 `art-src/g5/render-shop-sign.cjs`；五章共用一套网格，只换牌面 / 边框 / 图标材质。相机 `target [0,1.12,0.06], dist 3.4, pitch 0.05, yaw 0`，48×48 单帧，透明底。

| 项 | 做法 |
|---|---|
| 牌体 | 外木框 `0.90×0.66×0.12`，牌面 / 描边 / 内衬分三层向前推（z 0.135 / 0.160 / 0.175），避免 48px 下 z-fighting 把牌面吞成木框色 |
| 檐帽 | 顶部深木横帽 + 浅木上沿，读成「挂在棚檐下」而不是凭空浮着 |
| 铁钩 | 左右各一枚铁钩 + 铆头，位置 `x ±0.26`，在牌顶上方 |
| 图标 | 全部落在 `z 0.19`，高于牌面，不会再被内衬遮挡 |
| 流苏 | 下沿两条短流苏 + 米白坠，给吊牌一点下坠重量 |

### 图标迭代

第一版五个图标都挤在牌面中央，48px 下糊成一团；逐轮放大检查后改成「一个大轮廓 + 一条底座线」：

- 茶碗从「三片叶子 + 米白横条」改为**茶托 + 碗身 + 茶汤 + 把手 + 热气**；茶汤 / 把手 / 热气单独前移到 z 0.225–0.245，否则会被碗身挡住。
- 铜钥匙最初竖杆 + 横齿 + 底横条，读成十字；去掉底横条、把双齿移到右侧后，才读成钥匙。
- 沉水最初「三叠浪 + 贝」挤成白团；改成两道分离水波（y 1.02 / 1.20），至少能读出「水」。

![五章吊牌对照](revamp/g5-3d/g560-shop-sign-compare.png)

## 实现

| 位置 | 改动 |
|---|---|
| `tools/build.mjs` | 新增 `shopSignBamboo/Desert/Lava/Fort/Sunken` 五个纹理键，尺寸均 `[48,48]` |
| `src/scenes/play.js` 商店段 | 摊主 `spot` 确定后，按章节选吊牌纹理；`container` 放在 `vSpr.y - vSpr.displayHeight + 26 - board.displayHeight`，`scale 1.22`，`depth = vendor.depth + 0.03` |
| 吊牌容器 | 子图 `origin(0.5,0)`，容器转轴在上沿；tween `angle: 1.1`，`duration 2300 + (|x|%5)*110`，`yoyo/repeat -1`，`Sine.easeInOut` |
| 交互隔离 | 吊牌 push 进 `props`（`kind:'sign'`，`used:true`）保证换房销毁；`nearestProp` / `tapPropAt` 显式跳过 `sign`，不会出现「E 查看」 |
| 回归 | `tools/probe_main_shop.mjs` 增加 `sign` 断言：纹理键、`scale 1.22`、四边在安全区内、底边高于摊主 40px；同时把摊主缩放容差从 `1e-6` 放宽到 `0.04`，适配 BATCH97 的待机呼吸 tween |

## 验收

正式探针 `tools/probe_main_shop.mjs`（已扩为「商店 + 吊牌」双断言），每章跳商店房、截图、开面板，再读 `props.find(kind==='sign')` 的 `getBounds()`：

| 场景 | 结果 | 关键读数 | 证据 |
|---|---|---|---|
| 960 五章商店 + 吊牌 | **5/5 PASS** | 五章 `sign.tex` 全对；`scale 1.22`；`inView true`；`aboveVendor true`；三件货 / 面板 / 无 pageerror 全过 | `docs/audit/G560-SHOP-SIGN-960.json`；`docs/revamp/playtest/g560-*-shop-960.png` |
| 640 五章商店 + 吊牌 | **5/5 PASS** | 吊牌四边均在 HUD 安全区内，未压顶部状态栏 / 底部操作条 | `docs/audit/G560-SHOP-SIGN-640.json`；`docs/revamp/playtest/640/g560-640-*-shop-640.png` |
| 单文件五章 | **5/5 PASS** | 同 960 断言 | `docs/audit/G560-SHOP-SIGN-SINGLE.json`；`docs/revamp/playtest/single/g560-single-*-shop-960.png` |
| 全量结构审计 | **49/49 关、108/108 屏、6/6 Boss、35/35 过渡** | `SUMMARY {"stagesExpected":49,"stagesRun":49,"stagesPass":49,"screensExpected":108,"screensPass":108,"bossesPass":6,"transitionsPass":35}` | `docs/audit/FULL-AUDIT.json`；`AUDIT OK` |

960 竹林：吊牌压在棚檐上，摊主与三件货不改位置。

![竹林茶摊 960](revamp/playtest/g560-bamboo-shop-960.png)

960 旧堡：铁框 + 铜钥匙，和拾荒摊的铁板 / 钥匙徽记同一套语言。

![旧堡拾荒摊 960](revamp/playtest/g560-fort-shop-960.png)

640 竹林：吊牌完整落在状态栏与底部操作条之间。

![竹林茶摊 640](revamp/playtest/640/g560-640-bamboo-shop-640.png)

## 构建

| 项 | 数值 |
|---|---|
| 首屏预算 | **1987 KB / 2.00 MB（gzip 774 KB）**，较 BATCH97 +1 KB |
| 图集 | 157 KB / **237 切片**（232 → 237，+5） |
| 素材数据 | 133 KB → `dist/assets.f9711558.js` |
| 游戏逻辑 | 410 KB → `dist/game.eb6c0609.js` |
| 单文件 | 2356 KB → `web/game.html` |
| PWA | `sw.js` `na-b18-de924293` |

## 已知限制

1. 吊牌是**挂在棚檐上的牌匾**，不是真的绳索吊挂；它直接压在摊位立绘顶部，靠顶部檐帽与铁钩读「挂」，没有独立绳线。
2. 只有五章有专属摊位的商店才挂；无商店章节的通用 `villager2` 小摊不挂。
3. 图标是符号不是中文店名；48px 下茶碗 / 水波仍偏抽象，远看主要靠牌面颜色与边框区分章节。
4. 轻摆 ±1.1°，单帧截图看不出来；动起来是「牌在风里晃」，不是明显招揽。
5. 吊牌只做视觉，不挡路、不参与碰撞；玩家可以站到摊位上方，截图里偶尔会遮住吊牌一角。
6. 图集 +5 切片，首屏 +1 KB；若继续加招牌 / 立牌，仍要先看 B5 余量（约 61 KB）。

## 改动文件

- 新增：`art-src/g5/shop-sign.cjs`、`art-src/g5/render-shop-sign.cjs`
- 新增：`assets/01-primary/world/shop-sign-{bamboo,desert,lava,fort,sunken}.png`
- 新增：`docs/revamp/g5-3d/shop-sign-{...}.png`、`docs/revamp/g5-3d/g560-shop-sign-compare.png`
- 修改：`tools/build.mjs`、`src/scenes/play.js`、`tools/probe_main_shop.mjs`
- 新增：`docs/audit/G560-SHOP-SIGN-{960,640,SINGLE}.json`
- 截图：`docs/revamp/playtest/g560-*-shop-960.png`、`docs/revamp/playtest/640/g560-640-*-shop-640.png`、`docs/revamp/playtest/single/g560-single-*-shop-960.png`

## 线上

- Pages：`https://elijah-lin-dancer.github.io/game-dev/`
- 线上版本：`game.eb6c0609.js` / `assets.f9711558.js` / SW `na-b18-de924293`
- 线上复核：**5/5 PASS**（五章商店 + 吊牌 `scale 1.22` / 四边在安全区 / 底边高于摊主）；证据 `docs/audit/PLAYTEST-SHOP-SIGN-G5-60-PAGES.json`、`docs/revamp/playtest/pages/g560-pages-*-shop-960.png`
- 部署后轮询：`index.html` 与 `sw.js` 均已切到上述版本
