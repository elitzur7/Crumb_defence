// Phase A: painterly sprite manifest / fallback, World 1 path-vs-ground contrast, async icon cache.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import * as A from '../src/art.js';
import {
  PAINTERLY_MANIFEST, ATLAS_STD, ATLAS_MAX, PATH_GROUND_MIN,
  hasPainterlyAnt, hasPainterlyTower, resolveArt, poseCount, pickPoseIndex,
  validateAtlasSize, walkMotion, flyMotion, towerMotion, shouldBakeTowerIcon, createAsyncIconCache,
  world1PathGroundReport, pathGroundContrast, painterlyIconFit, painterlyIconFits, PAINTERLY_ICON_BOX,
} from '../src/sprites.js';

const rd = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('painterly manifest lists the approved World 1 ants and the Slingshot sample', () => {
  assert.equal(PAINTERLY_MANIFEST.version, 1);
  assert.equal(hasPainterlyAnt('worker'), true);
  assert.equal(hasPainterlyAnt('small'), true);
  assert.equal(hasPainterlyAnt('flyer'), true);
  assert.equal(hasPainterlyAnt('queen'), true);
  assert.equal(hasPainterlyTower('slingshot'), true);
  assert.equal(PAINTERLY_MANIFEST.ants.worker.src, './img/w1-worker-ant.webp');
  assert.equal(PAINTERLY_MANIFEST.ants.small.src, './img/w1-scout-ant.webp');
  assert.equal(PAINTERLY_MANIFEST.ants.flyer.src, './img/w1-flyer-ant.webp');
  assert.equal(PAINTERLY_MANIFEST.ants.queen.src, './img/w1-queen-ant.webp');
  assert.equal(PAINTERLY_MANIFEST.towers.slingshot.src, './img/w1-slingshot.webp');
  assert.equal(PAINTERLY_MANIFEST.ants.small.motion, 'walk');
  assert.equal(PAINTERLY_MANIFEST.ants.flyer.motion, 'fly');
  assert.equal(PAINTERLY_MANIFEST.ants.queen.motion, 'walk');
  assert.ok(PAINTERLY_MANIFEST.ants.small.playH < PAINTERLY_MANIFEST.ants.worker.playH);
  assert.ok(PAINTERLY_MANIFEST.ants.queen.playH > PAINTERLY_MANIFEST.ants.worker.playH);
  assert.ok(PAINTERLY_MANIFEST.ants.worker.anchor.y > 0.9);
  assert.ok(PAINTERLY_MANIFEST.towers.slingshot.anchor.y > 0.9);
  assert.equal(PAINTERLY_MANIFEST.towers.slingshot.ownBase, true);
  for (const f of ['w1-worker-ant.webp', 'w1-scout-ant.webp', 'w1-flyer-ant.webp', 'w1-queen-ant.webp', 'w1-slingshot.webp']) {
    assert.ok(existsSync(new URL('../img/' + f, import.meta.url)), f);
  }
});

test('ants and towers without a painterly asset stay on the procedural fallback', () => {
  for (const id of ['big', 'armored', 'black_small', 'black_flyer']) {
    assert.equal(hasPainterlyAnt(id), false, id);
    assert.deepEqual(resolveArt('ant', id, true), { mode: 'fallback', reason: 'missing', entry: null });
  }
  assert.equal(resolveArt('ant', 'small', true).mode, 'painterly');
  assert.equal(resolveArt('ant', 'flyer', true).mode, 'painterly');
  assert.equal(resolveArt('ant', 'queen', true).mode, 'painterly');
  for (const id of ['spray', 'sound', 'moosie', 'fan']) {
    assert.equal(hasPainterlyTower(id), false, id);
    assert.equal(resolveArt('tower', id, true).mode, 'fallback');
  }
  assert.equal(resolveArt('ant', 'worker', false).mode, 'fallback');
  assert.equal(resolveArt('ant', 'worker', false).reason, 'loading');
  assert.equal(resolveArt('ant', 'worker', true).mode, 'painterly');
  assert.equal(resolveArt('tower', 'slingshot', true).mode, 'painterly');
});

test('pose arrays and atlas size limits are ready for later World 1 drops', () => {
  assert.equal(poseCount(PAINTERLY_MANIFEST.ants.worker), 1);
  assert.equal(pickPoseIndex(PAINTERLY_MANIFEST.ants.worker, 0.7), 0);
  const queen = { poses: [{ src: 'a' }, { src: 'b' }, { src: 'c' }, { src: 'd' }] };
  assert.equal(poseCount(queen), 4);
  assert.equal(pickPoseIndex(queen, 0), 0);
  assert.equal(pickPoseIndex(queen, 0.26), 1);
  assert.equal(pickPoseIndex(queen, 0.99), 3);
  assert.equal(ATLAS_STD, 1024);
  assert.equal(ATLAS_MAX, 2048);
  assert.equal(validateAtlasSize(1024, 1024).ok, true);
  assert.equal(validateAtlasSize(2048, 1024).ok, true);
  assert.equal(validateAtlasSize(2049, 512).ok, false);
  assert.equal(validateAtlasSize(0, 10).ok, false);
});

test('Low Graphics simplifies walk and tower motion', () => {
  const full = walkMotion(0.25, { play: true });
  const low = walkMotion(0.25, { play: true, lowGraphics: true });
  assert.ok(Math.abs(full.bob) > 0);
  assert.deepEqual(low, { bob: 0, tilt: 0, sx: 1, sy: 1 });
  const hover = flyMotion(0.25, { play: true });
  const hoverLow = flyMotion(0.25, { play: true, lowGraphics: true });
  assert.ok(Math.abs(hover.bob) > 0);
  assert.deepEqual(hoverLow, { bob: 0, tilt: 0, sx: 1, sy: 1 });
  const idle = towerMotion(0.4, { id: 2, aim: 0.2, fireFx: 0 }, {});
  const frozen = towerMotion(0.4, { id: 2, aim: 0.2, fireFx: 0 }, { lowGraphics: true });
  assert.ok(Math.abs(idle.bob) > 0 || Math.abs(idle.tilt) > 0);
  assert.equal(frozen.bob, 0);
  const recoil = towerMotion(0.4, { id: 2, aim: 0.2, fireFx: 0.08 }, { lowGraphics: true });
  assert.ok(recoil.recoil > 0);
});

test('World 1 path-vs-ground luminance contrast is at least 1.6:1', () => {
  const report = world1PathGroundReport(A.THEMES);
  assert.equal(report.length, 4);
  for (const row of report) {
    assert.ok(row.ratio >= PATH_GROUND_MIN, `${row.name} contrast ${row.ratio} < ${PATH_GROUND_MIN}`);
    assert.equal(row.ok, true);
  }
  assert.ok(pathGroundContrast(A.THEMES[0]) >= 1.6);
});

test('async icon cache does not store a bake until the image is ready, and invalidates on load', () => {
  assert.equal(shouldBakeTowerIcon('spray', false), true);
  assert.equal(shouldBakeTowerIcon('moosie', false), false);
  assert.equal(shouldBakeTowerIcon('moosie', true), true);
  assert.equal(shouldBakeTowerIcon('slingshot', false), false);
  assert.equal(shouldBakeTowerIcon('slingshot', true), true);

  const cache = createAsyncIconCache();
  let bakes = 0;
  const bake = () => ({ n: ++bakes });
  const first = cache.get('ti:moosie', false, bake);
  assert.equal(first.cached, false);
  assert.equal(cache.size(), 0);
  const second = cache.get('ti:moosie', false, bake);
  assert.equal(second.cached, false);
  assert.equal(cache.size(), 0);
  const ready = cache.get('ti:moosie', true, bake);
  assert.equal(ready.cached, true);
  assert.equal(cache.size(), 1);
  const hit = cache.get('ti:moosie', true, bake);
  assert.equal(hit.value.n, ready.value.n);
  cache.invalidate();
  assert.equal(cache.size(), 0);
  const sling = cache.get('ti:slingshot', true, bake);
  assert.equal(sling.cached, true);
  cache.invalidate('ti:slingshot');
  assert.equal(cache.size(), 0);
});

test('painterly tower card icons fit tall / own-base sprites with padding', () => {
  const sling = { ...PAINTERLY_MANIFEST.towers.slingshot, natW: 566, natH: 750 };
  const fit = painterlyIconFit(sling);
  assert.equal(painterlyIconFits(fit), true);
  assert.ok(fit.top >= -PAINTERLY_ICON_BOX.h / 2 + PAINTERLY_ICON_BOX.padTop);
  assert.ok(fit.bottom <= PAINTERLY_ICON_BOX.h / 2 - PAINTERLY_ICON_BOX.padBot);
  const tall = { ownBase: true, natW: 400, natH: 900, anchor: { x: 0.5, y: 0.99 }, bookH: 60, shadow: { rx: 16, ry: 5, a: 0.22 } };
  assert.equal(painterlyIconFits(painterlyIconFit(tall)), true);
  assert.match(rd('src/art.js'), /ti:fit:/);
  assert.match(rd('src/art.js'), /drawPainterlyTowerIcon/);
});

test('Moosie and painterly loaders invalidate bake / sprite caches, and Low Graphics clears them', () => {
  const art = rd('src/art.js');
  assert.match(art, /invalidateAsyncArtCaches\(\)/);
  assert.match(art, /moosieImg\.onload/);
  assert.match(art, /shouldBakeTowerIcon\(type, towerIconReady\(type\)\)/);
  assert.match(art, /onPainterlyReady\(\(\) => invalidateAsyncArtCaches\(\)\)/);
  const game = rd('src/game.js');
  assert.match(game, /setLowGfx[\s\S]*A\.clearTowerCache\(\)/);
  assert.match(game, /preloadPainterly/);
});
