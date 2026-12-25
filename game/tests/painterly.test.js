// Phase A: painterly sprite manifest / fallback, World 1 path-vs-ground contrast, async icon cache.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import * as A from '../src/art.js';
import {
  PAINTERLY_MANIFEST, ATLAS_STD, ATLAS_MAX, PATH_GROUND_MIN,
  hasPainterlyAnt, hasPainterlyTower, resolveArt, poseCount, pickPoseIndex, towerPoseIndex, hasPainterlyCarry,
  validateAtlasSize, walkMotion, flyMotion, towerMotion, shouldBakeTowerIcon, createAsyncIconCache,
  world1PathGroundReport, pathGroundContrast, painterlyIconFit, painterlyIconFits, PAINTERLY_ICON_BOX, painterlyFxOrigin, spriteDrawSize,
} from '../src/sprites.js';

const rd = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('painterly manifest lists the approved World 1 ants and towers', () => {
  assert.equal(PAINTERLY_MANIFEST.version, 1);
  assert.equal(hasPainterlyAnt('worker'), true);
  assert.equal(hasPainterlyAnt('small'), true);
  assert.equal(hasPainterlyAnt('flyer'), true);
  assert.equal(hasPainterlyAnt('queen'), true);
  assert.equal(hasPainterlyTower('slingshot'), true);
  assert.equal(hasPainterlyTower('spray'), true);
  assert.equal(hasPainterlyTower('laser'), true);
  assert.equal(hasPainterlyTower('sound'), true);
  assert.equal(PAINTERLY_MANIFEST.ants.worker.src, './img/w1-worker-ant.webp');
  assert.equal(PAINTERLY_MANIFEST.ants.small.src, './img/w1-scout-ant.webp');
  assert.equal(PAINTERLY_MANIFEST.ants.flyer.src, './img/w1-flyer-ant.webp');
  assert.equal(PAINTERLY_MANIFEST.ants.queen.src, './img/w1-queen-ant.webp');
  assert.equal(PAINTERLY_MANIFEST.towers.slingshot.src, './img/w1-slingshot.webp');
  assert.equal(PAINTERLY_MANIFEST.towers.spray.src, './img/w1-spray.webp');
  assert.equal(PAINTERLY_MANIFEST.towers.laser.src, './img/w1-laser.webp');
  assert.equal(PAINTERLY_MANIFEST.towers.sound.src, './img/w1-sound.webp');
  assert.equal(PAINTERLY_MANIFEST.ants.small.motion, 'walk');
  assert.equal(PAINTERLY_MANIFEST.ants.flyer.motion, 'fly');
  assert.equal(PAINTERLY_MANIFEST.ants.queen.motion, 'walk');
  assert.equal(PAINTERLY_MANIFEST.towers.spray.motion, 'tower');
  assert.equal(PAINTERLY_MANIFEST.towers.laser.motion, 'tower');
  assert.ok(PAINTERLY_MANIFEST.ants.small.playH < PAINTERLY_MANIFEST.ants.worker.playH);
  assert.ok(PAINTERLY_MANIFEST.ants.queen.playH > PAINTERLY_MANIFEST.ants.worker.playH);
  assert.ok(PAINTERLY_MANIFEST.towers.laser.playH > PAINTERLY_MANIFEST.towers.spray.playH);
  assert.ok(PAINTERLY_MANIFEST.ants.worker.anchor.y > 0.9);
  assert.ok(PAINTERLY_MANIFEST.towers.slingshot.anchor.y > 0.9);
  assert.ok(PAINTERLY_MANIFEST.towers.spray.anchor.y > 0.9);
  assert.ok(PAINTERLY_MANIFEST.towers.laser.anchor.y > 0.9);
  assert.equal(PAINTERLY_MANIFEST.towers.slingshot.ownBase, true);
  assert.equal(PAINTERLY_MANIFEST.towers.spray.ownBase, true);
  assert.equal(PAINTERLY_MANIFEST.towers.laser.ownBase, true);
  assert.equal(PAINTERLY_MANIFEST.towers.sound.ownBase, true);
  assert.ok(PAINTERLY_MANIFEST.towers.sound.anchor.y > 0.9);
  for (const f of ['w1-worker-ant.webp', 'w1-worker-walk-b.webp', 'w1-worker-carry.webp', 'w1-scout-ant.webp', 'w1-flyer-ant.webp', 'w1-queen-ant.webp', 'w1-slingshot.webp', 'w1-slingshot-pulled.webp', 'w1-slingshot-fired.webp', 'w1-spray.webp', 'w1-laser.webp', 'w1-sound.webp']) {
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
  for (const id of ['moosie', 'fan']) {
    assert.equal(hasPainterlyTower(id), false, id);
    assert.equal(resolveArt('tower', id, true).mode, 'fallback');
  }
  assert.equal(resolveArt('tower', 'sound', true).mode, 'painterly');
  assert.equal(resolveArt('ant', 'worker', false).mode, 'fallback');
  assert.equal(resolveArt('ant', 'worker', false).reason, 'loading');
  assert.equal(resolveArt('ant', 'worker', true).mode, 'painterly');
  assert.equal(resolveArt('tower', 'slingshot', true).mode, 'painterly');
  assert.equal(resolveArt('tower', 'spray', true).mode, 'painterly');
  assert.equal(resolveArt('tower', 'laser', true).mode, 'painterly');
});

test('pose arrays and atlas size limits are ready for later World 1 drops', () => {
  assert.equal(poseCount(PAINTERLY_MANIFEST.ants.worker), 2);
  assert.equal(pickPoseIndex(PAINTERLY_MANIFEST.ants.worker, 0.2), 0);
  assert.equal(pickPoseIndex(PAINTERLY_MANIFEST.ants.worker, 0.7), 1);
  assert.equal(pickPoseIndex(PAINTERLY_MANIFEST.ants.worker, 0.7, { lowGraphics: true }), 0);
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
  assert.equal(shouldBakeTowerIcon('sound', false), false);
  assert.equal(shouldBakeTowerIcon('sound', true), true);
  assert.equal(shouldBakeTowerIcon('moosie', false), false);
  assert.equal(shouldBakeTowerIcon('moosie', true), true);
  assert.equal(shouldBakeTowerIcon('slingshot', false), false);
  assert.equal(shouldBakeTowerIcon('slingshot', true), true);
  assert.equal(shouldBakeTowerIcon('spray', false), false);
  assert.equal(shouldBakeTowerIcon('spray', true), true);
  assert.equal(shouldBakeTowerIcon('laser', false), false);
  assert.equal(shouldBakeTowerIcon('laser', true), true);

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
  const spray = { ...PAINTERLY_MANIFEST.towers.spray, natW: 686, natH: 880 };
  const laser = { ...PAINTERLY_MANIFEST.towers.laser, natW: 1088, natH: 1647 };
  const sound = { ...PAINTERLY_MANIFEST.towers.sound, natW: 1400, natH: 1300 };
  for (const entry of [sling, spray, laser, sound]) {
    const fit = painterlyIconFit(entry);
    assert.equal(painterlyIconFits(fit), true, entry.id);
    assert.ok(fit.top >= -PAINTERLY_ICON_BOX.h / 2 + PAINTERLY_ICON_BOX.padTop, entry.id + ' top');
    assert.ok(fit.bottom <= PAINTERLY_ICON_BOX.h / 2 - PAINTERLY_ICON_BOX.padBot, entry.id + ' bottom');
  }
  const tall = { ownBase: true, natW: 400, natH: 900, anchor: { x: 0.5, y: 0.99 }, bookH: 60, shadow: { rx: 16, ry: 5, a: 0.22 } };
  assert.equal(painterlyIconFits(painterlyIconFit(tall)), true);
  assert.match(rd('src/art.js'), /ti:fit:/);
  assert.match(rd('src/art.js'), /drawPainterlyTowerIcon/);
});

test('painterly spray and laser FX originate from the nozzle and crystal tip', () => {
  const spray = PAINTERLY_MANIFEST.towers.spray;
  const laser = PAINTERLY_MANIFEST.towers.laser;
  spray.natW = 686; spray.natH = 880;
  laser.natW = 1088; laser.natH = 1647;
  const spraySize = spriteDrawSize(spray, true);
  const laserSize = spriteDrawSize(laser, true);
  const sprayRight = painterlyFxOrigin('spray', 100, 80, 0.2, true);
  const sprayLeft = painterlyFxOrigin('spray', 100, 80, Math.PI - 0.2, true);
  const laserRight = painterlyFxOrigin('laser', 100, 80, 0.2, true);
  const laserLeft = painterlyFxOrigin('laser', 100, 80, Math.PI - 0.2, true);
  assert.ok(sprayRight.y < 80 - spraySize.h * 0.7, 'spray mist starts near the nozzle');
  assert.ok(laserRight.y < 80 - laserSize.h * 0.85, 'laser beam starts near the crystal tip');
  assert.ok(sprayRight.x < 100, 'spray nozzle sits left of the cookie centre');
  assert.ok(Math.abs((sprayRight.x - 100) + (sprayLeft.x - 100)) < 1e-6, 'spray muzzle flips with facing');
  assert.ok(laserRight.x > 100, 'laser crystal tip sits right of the cookie centre');
  assert.ok(Math.abs((laserRight.x - 100) + (laserLeft.x - 100)) < 1e-6, 'laser muzzle flips with facing');
  assert.match(rd('src/game.js'), /painterlyFxOrigin\('laser'/);
  assert.match(rd('src/game.js'), /painterlyFxOrigin\('spray'/);
});

test('Worker walk, carry, and Slingshot firing poses follow battle state', () => {
  const worker = PAINTERLY_MANIFEST.ants.worker;
  assert.equal(worker.poses[0].src, './img/w1-worker-ant.webp');
  assert.equal(worker.poses[1].src, './img/w1-worker-walk-b.webp');
  assert.equal(hasPainterlyCarry('worker'), true);
  assert.equal(worker.carrySrc, './img/w1-worker-carry.webp');
  assert.equal(hasPainterlyCarry('small'), false);
  assert.match(rd('src/art.js'), /painterlyCarryReady/);
  assert.match(rd('src/art.js'), /opt\.carrying && !painterlyCarryReady/);

  const sling = PAINTERLY_MANIFEST.towers.slingshot;
  assert.equal(poseCount(sling), 3);
  assert.equal(sling.poses[0].src, './img/w1-slingshot.webp');
  assert.equal(sling.poses[1].src, './img/w1-slingshot-pulled.webp');
  assert.equal(sling.poses[2].src, './img/w1-slingshot-fired.webp');
  assert.equal(towerPoseIndex(sling, null), 0);
  assert.equal(towerPoseIndex(sling, { cd: 0.4, fireFx: 0 }), 1);
  assert.equal(towerPoseIndex(sling, { cd: 0.2, fireFx: 0.12 }), 2);
  assert.equal(towerPoseIndex(sling, { cd: 0, fireFx: 0 }), 0);
  assert.equal(towerPoseIndex(sling, { cd: 0.4, fireFx: 0.1 }, { lowGraphics: true }), 0);
  assert.equal(towerPoseIndex(sling, { cd: 0.4, fireFx: 0 }, { icon: true }), 0);
  assert.match(rd('src/sprites.js'), /w1-slingshot-pulled\.webp/);
  assert.match(rd('src/sprites.js'), /w1-worker-walk-b\.webp/);
  assert.match(rd('src/sprites.js'), /w1-sound\.webp/);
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
