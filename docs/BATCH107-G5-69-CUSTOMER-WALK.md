# BATCH107 / G5-69：商店顾客四帧行走与两段离场

## 飞书归档

- 报告：https://my.feishu.cn/file/H3kobkY0totHEsxRvDEck0Kvnze
- 五章入场合集：https://my.feishu.cn/file/RheEbAciFo3xGpxKnKLc9gNJnMe
- 五章离场合集：https://my.feishu.cn/file/PNpYbAgEJoeYwpxm3docOmqSnKd
- 通用小摊：https://my.feishu.cn/file/ArbGbT4K1oCwVPxvbkAcxrEhn7g
- 竹林分帧：https://my.feishu.cn/file/FkQfbLOWDoX4WkxzYr0ciinXnQg

## 结论

商店摊前路人从“滑步淡入 / 直线淡出”升级为**四帧行走**：从摊外侧 40px 起步，走路 680ms 落位；售罄后先侧身 20px、再走远 86px，两段共 680ms。进房遇到天赋三选一时，顾客会**等弹窗关掉再起步**，不再把整段走路藏在面板后面。

- 五章商店：960 / 640 / 单文件 **各 5/5**
- 五章售罄：960 / 640 / 单文件 **各 5/5**
- 通用小摊：960 / 640 / 单文件 **各 1/1**
- 全量审计：**49/49 关、108/108 屏、6/6 Boss、35/35 过渡**，`AUDIT OK`
- Pages：960 五章商店 5/5、960 五章售罄 5/5、960 通用 1/1、单文件通用 1/1
- 线上：`game.093d55f5.js` / `assets.5892c7f2.js` / SW `na-b18-9a68f8d5`

## 问题

BATCH105 / G5-67 的顾客只有一帧站立立绘：入场是 `x/y` 位移动画，售罄离场是一条直线。远看仍像“一张贴纸平移”；而且进房 240ms 后弹出的天赋面板会盖住入场全过程，玩家选完天赋只看到一个已经站好的路人。

## 实现

### 四帧走路

- `src/scenes/boot.js`：为既有 `villager` 4×4 图集注册 `villager-walk-down/up/left/right`，帧序 `[0,4,8,12] + 朝向列`，9fps 循环；不复用玩家 `walk` 键。
- `src/scenes/play.js`：按顾客站位方向选择 `villager-walk-right` / `villager-walk-left`，记录 `idleFrame`（右 3 / 左 2）。
- 入场起点从 26px 拉到 **40px**，时长 560→**680ms**；落位后 `anims.stop()` 回到站立帧，再启动原有呼吸 / 轻摆。

### 天赋弹窗排队

- `enterRoom` 在 `spawnRoomProps` 前计算 `talentPending`：本房若会在 240ms 后弹天赋，顾客入场先挂起。
- `queueCustomerEntry()` 每 60ms 检查 `talentPending / panelOpen / talentOpen`；面板关闭后才开始走路。
- 这样普通房没有额外等待；天赋房则把“走路”留给玩家真正能看到的时刻。

### 两段离场

- 先向摊外 20px、2px 下沉，240ms `Sine.easeOut`；再走 86px、4px 下沉并淡出，440ms `Sine.easeIn`。
- 全程播放同一行走键；离场朝向改为与入场一致，避免背对行走方向。

### 审计崩溃修复

首轮全量审计在 `fort:2` 之后出现 `PAGEERR Cannot read properties of undefined (reading 'stop')`，随后 43 关 `waitForFunction` 超时，`AUDIT FAIL 87`。原因是审计逐关 `scene.stop('play')` 后，上一关顾客的 tween `onComplete` 仍在已销毁的 Sprite 上调用 `anims.stop()`。已在 `queueCustomerEntry` / `customerLeave` 加 `prop.spr.scene` 与 `this.scene.isActive()` 守卫；复跑 49/49、108/108、6、35，`AUDIT OK`。

## 验收

| 套件 | 960 | 640 | 单文件 |
| --- | --- | --- | --- |
| 五章商店 | 5/5 | 5/5 | 5/5 |
| 五章售罄 | 5/5 | 5/5 | 5/5 |
| 通用小摊 | 1/1 | 1/1 | 1/1 |

探针新增断言：
- `enter.anim === walkKey && enter.playing === true`，且 180ms 时离终点 ≥6px；
- 落位后 `playing === false`，帧为 `idleFrame`；
- 售罄离场 250ms 时 `gone === true`、仍在播放行走、离原位 ≥12px、alpha > 0.3。

证据：
- `docs/audit/G569-MAIN-SHOP-{960,640,SINGLE}.json`
- `docs/audit/G569-SOLD-{960,640,SINGLE}.json`
- `docs/audit/G569-GENERIC-{960,640,SINGLE}.json`
- `docs/audit/FULL-AUDIT.json`
- Pages：`docs/audit/PLAYTEST-G569-MAIN-SHOP-PAGES.json`、`...-SOLD-PAGES.json`、`...-GENERIC-PAGES.json`、`...-GENERIC-SINGLE-PAGES.json`

## 实拍

- 总览：`docs/revamp/g5-3d/g569-customer-walk-960.png`（五章 180ms / 落位）
- 售罄离场：`docs/revamp/g5-3d/g569-customer-leave-960.png`（台词 / 半程 / 完成）
- 通用小摊：`docs/revamp/g5-3d/g569-generic-walk.png`（960 / 单文件）
- 竹林分帧：`docs/revamp/g5-3d/g569-walk-strip-960.png`（入场 80/180/300ms + 离场 0/220ms）
- 单帧：`docs/revamp/playtest/g569-<ch>-customer-enter-960.png`、`g569-<ch>-leave-mid-960.png`、`640/g569-*`、`single/g569-*`

## 构建

- 首屏 **1996 KB / gzip 777 KB**（BATCH106 1995 KB，+1 KB）
- 图集 **159 KB / 248 切片**（不变）
- 逻辑 **417 KB** `dist/game.093d55f5.js`（426,602 bytes）
- assets 134 KB `dist/assets.5892c7f2.js`（137,155 bytes）
- 单文件 `web/game.html` **2,422,522 bytes / 2366 KB**
- 字体 `web/fonts/game.woff2` 133,856 bytes（构建重写，+20 bytes）
- 首屏图集 `web/atlas/core.png` 162,604 bytes
- SW `na-b18-9a68f8d5`

## 限制

- 顾客只走左右两个朝向；没有上下行走，也没有真正的寻路 / 碰撞，离场两段仍可能穿过摆件。
- 入场只有 680ms、40px，视觉上是“走两步”而不是完整从街外走进来；960 的 1.5× 非整数放大仍让脚缘偏粗。
- 天赋排队只处理天赋 / 通用面板；若玩家在入场途中打开对话，入场不会被暂停。
- 自动验收仍是 Playwright 指针，不是真机触屏；触屏下顾客站位和走位手感未人工抽样。
- B13 的五章吊牌仍直接压棚檐，不是绳索吊挂；通用小摊棚体仍未做。

## 文件

- `src/scenes/boot.js`、`src/scenes/play.js`
- `tools/probe_main_shop.mjs`、`tools/probe_shop_sold.mjs`、`tools/probe_generic_shop.mjs`、`tools/probe_customer_walk_strip.mjs`
- `index.html`、`sw.js`、`dist/game.093d55f5.js`、`dist/assets.5892c7f2.js`、`web/game.html`、`web/fonts/game.woff2`
- 证据与实拍见上；构建、审计、报告均已提交。

## 线上

- Pages：`https://elijah-lin-dancer.github.io/game-dev/`
- `index.html` 指向 `game.093d55f5.js`；`sw.js` 为 `na-b18-9a68f8d5`
- 线上复核：960 五章商店、960 五章售罄、960 通用、单文件通用均通过
