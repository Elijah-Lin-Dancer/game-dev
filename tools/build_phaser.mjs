#!/usr/bin/env node
/* 构建精简版 Phaser 引擎包（B5 引擎分包 / G5-73）。
 *
 * 背景：官方 phaser.min.js 3.80.1 有 1154 KB，其中物理（Arcade / Matter）、Tilemap、
 * 位图字体、Video、BitmapText、Mesh/Shader、DOM、Blitter、Rope、RenderTexture、Layer、
 * Zone、Group 等本作都没用；它们占掉首屏预算三分之一以上。
 *
 * 做法：从 phaser@3.80.1 源码（devDependencies，node_modules/phaser）复制一份 src 到临时目录，
 *  - 把 webpack DefinePlugin 注入的构建标志替换成字面量（与原官方构建一致）；
 *  - 用 tools 内的自定义入口（只导出本作用到的模块）交给 esbuild 打成 IIFE + globalName=Phaser；
 *  - 产出 web/vendor/phaser.min.js（仓库内提交，npm run build 直接使用，不需要每次重建引擎）。
 *
 * 用法：
 *   node tools/build_phaser.mjs                 # 默认读 node_modules/phaser
 *   PHASER_SRC=/path/to/phaser node tools/build_phaser.mjs
 *
 * 本作用到的 Phaser 特性（改源码新增用法时请先核对；缺失的 API 会在运行时才报错）：
 *   - 场景 / 资源：Scene, Game, Scale, Textures, Loader(image/audio), Animations, Tweens, Time, Cameras, Sound
 *   - 输入：Input（键盘 + 指针 + 触屏）
 *   - 对象：Image, Sprite, Text, TileSprite, NineSlice, Container, Graphics, Particles(ParticleEmitter),
 *           Shape + Rectangle / Ellipse / Arc(circle) / Triangle
 *   - 命名空间：Math, Geom.Rectangle, Geom.Intersects.RectangleToRectangle, Display.Color.HexStringToColor, BlendModes
 * 未包含（确实没用到）：Physics(Arcade/Matter/Impact)、Tilemaps、BitmapText、Video、DOMElement、Blitter、
 *   Rope、RenderTexture、Layer、Zone、Group、Mesh、Shader、PointLight、Plane、Extern、PathFollower、
 *   Actions、Curves、DOM；Loader 只保留 image / audio 两种 FileType。
 */
import { build } from 'esbuild';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'web/vendor/phaser.min.js');
const SRC = process.env.PHASER_SRC || join(ROOT, 'node_modules/phaser');

if (!existsSync(join(SRC, 'src/phaser.js'))) {
  console.error(`找不到 Phaser 源码：${SRC}（先 npm install，或设 PHASER_SRC 指向 phaser@3.80.1 包目录）`);
  process.exit(1);
}
const version = JSON.parse(readFileSync(join(SRC, 'package.json'), 'utf8')).version;
if (version !== '3.80.1') {
  console.error(`只验证过 Phaser 3.80.1，当前源码是 ${version}；请先核对入口导出再改版本号`);
  process.exit(1);
}

/* 原官方 webpack DefinePlugin 注入的构建标志（见 phaser/config/webpack.config.js）。 */
const FLAGS = {
  'typeof CANVAS_RENDERER': 'true',
  'typeof WEBGL_RENDERER': 'true',
  'typeof WEBGL_DEBUG': 'false',
  'typeof EXPERIMENTAL': 'true',
  'typeof FEATURE_SOUND': 'true',
  'typeof PLUGIN_3D': 'false',
  'typeof PLUGIN_CAMERA3D': 'false',
  'typeof PLUGIN_FBINSTANT': 'false',
};

/* 自定义入口：与官方 src/phaser.js 同结构，按本作实际用法裁剪导出与 GameObjects。 */
const ENTRY = `/* custom slim entry for 《归途：星火之章》 (G5-73 / B5) */
require('./polyfills/requestVideoFrame');

var CONST = require('./const');
var Extend = require('./utils/object/Extend');

var GameObjects = {
  Events: require('./gameobjects/events'),
  DisplayList: require('./gameobjects/DisplayList'),
  GameObjectCreator: require('./gameobjects/GameObjectCreator'),
  GameObjectFactory: require('./gameobjects/GameObjectFactory'),
  UpdateList: require('./gameobjects/UpdateList'),
  Components: require('./gameobjects/components'),
  GetCalcMatrix: require('./gameobjects/GetCalcMatrix'),
  BuildGameObject: require('./gameobjects/BuildGameObject'),
  BuildGameObjectAnimation: require('./gameobjects/BuildGameObjectAnimation'),
  GameObject: require('./gameobjects/GameObject'),
  Container: require('./gameobjects/container/Container'),
  Graphics: require('./gameobjects/graphics/Graphics'),
  Image: require('./gameobjects/image/Image'),
  Particles: require('./gameobjects/particles'),
  Sprite: require('./gameobjects/sprite/Sprite'),
  Text: require('./gameobjects/text/Text'),
  TileSprite: require('./gameobjects/tilesprite/TileSprite'),
  NineSlice: require('./gameobjects/nineslice/NineSlice'),
  Shape: require('./gameobjects/shape/Shape'),
  Ellipse: require('./gameobjects/shape/ellipse/Ellipse'),
  Rectangle: require('./gameobjects/shape/rectangle/Rectangle'),
  Arc: require('./gameobjects/shape/arc/Arc'),
  Triangle: require('./gameobjects/shape/triangle/Triangle'),
  Factories: {
    Container: require('./gameobjects/container/ContainerFactory'),
    Graphics: require('./gameobjects/graphics/GraphicsFactory'),
    Image: require('./gameobjects/image/ImageFactory'),
    Particles: require('./gameobjects/particles/ParticleEmitterFactory'),
    Sprite: require('./gameobjects/sprite/SpriteFactory'),
    Text: require('./gameobjects/text/TextFactory'),
    TileSprite: require('./gameobjects/tilesprite/TileSpriteFactory'),
    NineSlice: require('./gameobjects/nineslice/NineSliceFactory'),
    Ellipse: require('./gameobjects/shape/ellipse/EllipseFactory'),
    Rectangle: require('./gameobjects/shape/rectangle/RectangleFactory'),
    Arc: require('./gameobjects/shape/arc/ArcFactory'),
    Triangle: require('./gameobjects/shape/triangle/TriangleFactory')
  }
};

var Phaser = {
  Animations: require('./animations'),
  BlendModes: require('./renderer/BlendModes'),
  Cache: require('./cache'),
  Cameras: require('./cameras'),
  Core: require('./core'),
  Class: require('./utils/Class'),
  Data: require('./data'),
  Display: { Color: { HexStringToColor: require('./display/color/HexStringToColor') } },
  Events: require('./events'),
  FX: require('./fx'),
  Game: require('./core/Game'),
  GameObjects: GameObjects,
  Geom: {
    Intersects: { RectangleToRectangle: require('./geom/intersects/RectangleToRectangle') },
    Rectangle: require('./geom/rectangle')
  },
  Input: require('./input'),
  Loader: {
    FileTypes: {
      ImageFile: require('./loader/filetypes/ImageFile'),
      AudioFile: require('./loader/filetypes/AudioFile')
    },
    File: require('./loader/File'),
    FileTypesManager: require('./loader/FileTypesManager'),
    GetURL: require('./loader/GetURL'),
    LoaderPlugin: require('./loader/LoaderPlugin'),
    MergeXHRSettings: require('./loader/MergeXHRSettings'),
    MultiFile: require('./loader/MultiFile'),
    XHRLoader: require('./loader/XHRLoader'),
    XHRSettings: require('./loader/XHRSettings')
  },
  Math: require('./math/'),
  Plugins: require('./plugins'),
  Renderer: require('./renderer'),
  Scale: require('./scale'),
  ScaleModes: require('./renderer/ScaleModes'),
  Scene: require('./scene/Scene'),
  Scenes: require('./scene'),
  Structs: require('./structs'),
  Textures: require('./textures'),
  Time: require('./time'),
  Tweens: require('./tweens'),
  Sound: require('./sound')
};

Phaser = Extend(false, Phaser, CONST);

module.exports = Phaser;
`;

const tmp = mkdtempSync(join(tmpdir(), 'phaser-slim-'));
try {
  cpSync(join(SRC, 'src'), join(tmp, 'src'), { recursive: true });
  let patched = 0;
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) { walk(p); continue; }
      if (!name.endsWith('.js')) continue;
      const src = readFileSync(p, 'utf8');
      let out = src;
      for (const [k, v] of Object.entries(FLAGS)) out = out.split(k).join(v);
      if (out !== src) { writeFileSync(p, out); patched += 1; }
    }
  };
  walk(join(tmp, 'src'));
  writeFileSync(join(tmp, 'src/phaser-custom.js'), ENTRY);

  const res = await build({
    entryPoints: [join(tmp, 'src/phaser-custom.js')],
    bundle: true,
    minify: true,
    format: 'iife',
    globalName: 'Phaser',
    target: 'es2020',
    write: false,
    logLevel: 'error', // Phaser 自家 RTree.js 有 3 处重复键告警（官方源码既有），不刷屏
    nodePaths: [join(ROOT, 'node_modules'), join(SRC, 'node_modules')],
    banner: {
      js: `/*! Phaser v${version} — custom slim build for 《归途：星火之章》 (G5-73 / B5).`
        + ` Copyright 2013-2024 Phaser Studio Inc. MIT License (https://phaser.io).`
        + ` Included modules are listed in tools/build_phaser.mjs. */`,
    },
  });

  const code = res.outputFiles[0].text;
  const before = existsSync(OUT) ? statSync(OUT).size : 0;
  writeFileSync(OUT, code);
  const size = Buffer.byteLength(code);
  const sha = createHash('sha1').update(code).digest('hex').slice(0, 10);
  console.log(`Phaser 精简引擎：${version}，源码替换构建标志 ${patched} 个文件`);
  console.log(`  ${OUT.replace(ROOT + '/', '')}  ${(size / 1024).toFixed(1)} KB（gzip ${(gzipSync(code).length / 1024).toFixed(1)} KB）  ${before ? `${(before / 1024).toFixed(0)} → ` : ''}${(size / 1024).toFixed(0)} KB  sha1 ${sha}`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}