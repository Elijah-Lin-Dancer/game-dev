# BATCH60 · G5-21 五章 Boss 场群系符印

## 结论

G5-21 完成：竹林、沙漠、沉水、熔岩四章 + 星火之巅终章，共 5 张 128×128 透明 Boss 场地面符印。符印只做视觉，不占碰撞格、不参与刷怪 / 门锁 / Boss 状态机；运行时统一落在当前 Boss 房中心 `(384,416)`，缩放 `1.6`，在 `0.52` 与 `0.72` 之间做 1700ms 呼吸。

本地 5 章 × 960 / 640 / 844，共 **15/15** 通过；Pages 线上 5 章 × 960，**5/5** 通过；`smoke`、`audit`、字体审计、Pages / PWA 字体审计均通过。

## 选题依据

G5-18 / 19 / 20 已覆盖竹林休息、竹林引路人、四章引路人。查 `web/data/chapters.json` 后，各章固定房型的专属件覆盖如下：

| 章节 | 固定房型 | 已做专属件 | 剩余最大空白 |
| --- | --- | --- | --- |
| 竹林 | `battle → battle → shop → rest → boss` | 商店、休息、引路人 | **Boss 房** |
| 沙漠 | `battle×3 → elite → shrine → shop → boss` | 石龛、商店、引路人 | **Boss 房** |
| 沉水 | `battle×3 → elite×2 → treasure → shrine → boss` | 宝箱、石龛、引路人 | **Boss 房** |
| 熔岩 | `battle×4 → elite×2 → treasure → shop → rest → boss` | 休息、宝箱、商店、引路人 | **Boss 房** |
| 星火之巅 | `boss` | 无 | **Boss 房** |

因此本轮不再加第二件休息 / 商店类小物，而是补五章共有的 **Boss 房中央地面标识**。它是地面贴花，不是传送阵、不是可交互机关，也不改任何战斗规则。

## 美术

### 共同结构

- 暗石外圈 + 石环 + 主题内环 + 16 道内圈刻痕 + 四向缺口 + 边缘碎屑。
- 不做完整封闭法阵：四向留缺口，避免被读成“可进入的传送门”。
- 五张 bbox 均为 `(11,11)-(118,118)`，128×128 透明 RGBA，留出 11px 安全边。
- 生成器：`art-src/g5/boss-seal.cjs`；渲染器：`art-src/g5/render-boss-seal.cjs`。

### 五章差异

| 章节 | 符印键 | seed | 主体 | 点缀 |
| --- | --- | --- | --- | --- |
| 竹林 | `bossSealBamboo` | 7301 | 三根竹节由中心向外，带竹节横箍 | 两片斜叶、中心浅色竹节钉 |
| 沙漠 | `bossSealDesert` | 7302 | 中央日盘、十二道光刺 | 四枚方形日钉、两条沙纹弧 |
| 沉水 | `bossSealSunken` | 7303 | 同心潮汐螺线 | 三片珊瑚、中央珍珠、两侧浪弧 |
| 熔岩 | `bossSealLava` | 7304 | 六边熔核、六道裂纹 | 断续外圈、八颗小炭点 |
| 星火之巅 | `bossSealSky` | 7305 | 八道长短星芒、中央白核 | 两层轨道弧 |

### 文件

| 源图（`docs/revamp/g5-3d/`） | 运行时副本（`assets/01-primary/world/`） | 字节 |
| --- | --- | --- |
| `boss-seal-bamboo.png` | `boss-seal-bamboo.png` | 3,429 |
| `boss-seal-desert.png` | `boss-seal-desert.png` | 3,552 |
| `boss-seal-sunken.png` | `boss-seal-sunken.png` | 3,538 |
| `boss-seal-lava.png` | `boss-seal-lava.png` | 3,439 |
| `boss-seal-sky.png` | `boss-seal-sky.png` | 3,561 |

`assets/CREDITS.md` 已补一行：ink-studio 3D 像素自绘，工具 MIT，成品自制。

## 运行时

`src/scenes/play.js`：

- 顶部新增 `BOSS_SEAL` 映射：`bamboo / desert / sunken / lava / final → bossSealBamboo / bossSealDesert / bossSealSunken / bossSealLava / bossSealSky`。
- `paintFloorAndWalls()` 每次重建房间先 `this.bossSeal = null`。
- 只在 `room.isBoss` 的深色 Boss 遮罩之后创建符印；不进入普通战斗房、精英房、商店、休息、石龛、宝箱房。
- 位置 `(RW/2, RH/2) = (384,416)`；`scale 1.6`；`alpha 0.52` tween 到 `0.72`，1700ms，`yoyo`，`repeat:-1`；`depth 0.45`。
- 加入 `roomWrap`，跟随房间容器销毁；不占 32px 碰撞格，不参与 `spawnRoomEnemies`、门锁、Boss 判定。
- 新增 `__dbg.seal()`，返回 `{ key, x, y, scale, alpha, visible, depth }`，供自动验收读取。

`tools/build.mjs`：

- 新增 5 个资源键；`FRAME` 均为 `[128,128]`；图集切片由 `202` 增至 `207`。

## 本地验收

脚本：`/tmp/test-boss-seal.mjs`；记录：`docs/audit/PLAYTEST-BOSS-SEAL-G5-21.json`。

每章启动第 1 关，`__dbg.jump('boss')` 进入 Boss 房，等待 1900ms 后读取 `__dbg.seal()` / `__state` 并截图。

| 章节 | Boss | 960 | 640 | 844 | 符印键 |
| --- | --- | --- | --- | --- | --- |
| 竹林 | `frog` | PASS | PASS | PASS | `bossSealBamboo` |
| 沙漠 | `tenguBlue` | PASS | PASS | PASS | `bossSealDesert` |
| 沉水 | `spirit` | PASS | PASS | PASS | `bossSealSunken` |
| 熔岩 | `flam` | PASS | PASS | PASS | `bossSealLava` |
| 星火之巅 | `weaver` | PASS | PASS | PASS | `bossSealSky` |

- 15/15 `passed:true`，`errors:[]`。
- 符印坐标均为 `x384 y416`；`scale 1.6`；`depth 0.45`；`alpha 0.71–0.72`；`visible:true`。
- Boss 房 `roomType:'boss'`，五章 Boss 均正常生成，Boss 血量分别为 28 / 55 / 67 / 93 / 194。
- 截图：`docs/revamp/playtest/g521-boss-seal-{bamboo,desert,sunken,lava,final}-{960,640,844}.png`。

## Pages 线上验收

- 地址：`https://elijah-lin-dancer.github.io/game-dev/`
- entry：`./dist/assets.e3f4f132.js` / `./dist/game.4318f71f.js`
- `sw.js`：`na-b18-545c5fb5`
- 线上 5 章 × 960×540，`serviceWorkers:'block'`，每章进 Boss 房一次。
- 5/5 `passed:true`，`errors:[]`；符印键、坐标、缩放、可见性均匹配；Boss 均正常生成。
- 记录：`docs/audit/PLAYTEST-BOSS-SEAL-PAGES-G5-21.json`；截图 `g521-boss-seal-pages-{bamboo,desert,sunken,lava,final}-960.png`。
- `audit:pages`：entry 已切到新构建，`lava:9` 10 房、`mire-6` 世界屏、`bosses:6`，`passed:true`。
- `audit:font:pages`：6 章 / 36 关 / `fontReady:true`，960 / 640 / 844 均通过。
- `audit:font:pwa`：断网后 Title / Map 字体可用，`passed:true`。

## 构建与回归

- `npm run build`：首屏 1971 KB / 2.00 MB（gzip 771 KB）。
- `dist/assets.e3f4f132.js` 134,469 B；`dist/game.4318f71f.js` 397,554 B。
- `web/game.html` 2,118,310 B（单文件 2069 KB）。
- `web/atlas/core.png` 168,644 B / 207 切片；`web/fonts/game.woff2` 133,812 B。
- `npm run smoke`：9 项 PASS，`SMOKE OK`。
- `npm run audit`：49/49 关、108/108 屏、6 Boss、35 过渡，`AUDIT OK`。
- 字体：`CHARS 1439 / CMAP 3939 / MISSING 0`；`audit:font:single`、`audit:font:ui` 均 `passed:true`。

## 已知限制

- 本轮只验证“单 Boss 房进入 + 符印存在”，`playthrough:false`，没有完整跑任何一章。
- 符印是平面贴花，Boss 立绘和 Boss 名条会盖住中心；2×2 障碍也可能压到符印边缘。当前靠外圈和呼吸透明度保持可读，不调整 Boss / 障碍布局。
- 竹林、熔岩的符印颜色与地面较接近，主要靠暗石外圈区分；如果后续用户觉得对比度不足，可在下一轮提高外圈暗度或降低底色饱和度。
- `fort` 旧堡没有加入本轮符印；它的 Boss 房已有旧堡地形与火盆 / 门锁的独立视觉语言，暂不混入五章符印体系。
- 特殊关卡（`sp_*`）不读取 `BOSS_SEAL`，本轮不改它们的 Boss 房。

## 交付

- 功能提交：`bb38069 feat(g5): G5-21 biome boss seals and runtime`
- 报告：本文件
- 线上：`https://elijah-lin-dancer.github.io/game-dev/`
- 本地记录：`docs/audit/PLAYTEST-BOSS-SEAL-G5-21.json`
- 线上记录：`docs/audit/PLAYTEST-BOSS-SEAL-PAGES-G5-21.json`
