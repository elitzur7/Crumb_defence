// v0.8.14: Low Graphics (DPR cap 2), sprite-cache budget, map viewport culling, version 0.8.14 / versionCode 40.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../src/config.js';
import * as M from '../src/meta.js';
import * as A from '../src/art.js';
import { MAPVIEW, canvasDpr, antPlayHue, mapNodeInView, lowGraphicsOn, SPRITE_CACHE_BUDGET, DPR_CAP, DPR_CAP_LOW } from '../src/gfx.js';

const rd = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const src = (f) => rd('src/' + f);
const mem = () => { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, _m: m }; };

test('version is 0.8.14 or later (versionCode 40+) and TEST_GRANTS stays on', () => {
  assert.ok(C.VERSION >= '0.8.14');
  assert.equal(C.TEST_GRANTS, true);
  assert.ok(JSON.parse(rd('package.json')).version >= '0.8.14');
  assert.ok(+/versionCode (\d+)/.exec(rd('android/app/build.gradle'))[1] >= 40);
  assert.match(rd('android/app/build.gradle'), /versionName "0\.(8\.\d+)"/);
});

test('Low Graphics defaults to false and persists across save/load', () => {
  assert.equal(M.defaultSettings().lowGraphics, false);
  assert.equal(M.newSave().settings.lowGraphics, false);
  const st = mem();
  const s = M.newSave();
  assert.equal(M.loadSave(st).settings.lowGraphics, false);
  s.settings.lowGraphics = true;
  M.writeSave(st, s);
  assert.equal(M.loadSave(st).settings.lowGraphics, true);
  const bad = M.newSave();
  bad.settings.lowGraphics = 'yes';
  M.writeSave(st, bad);
  assert.equal(M.loadSave(st).settings.lowGraphics, false);
  const old = M.newSave();
  delete old.settings.lowGraphics;
  M.writeSave(st, old);
  assert.equal(M.loadSave(st).settings.lowGraphics, false);
  assert.equal(lowGraphicsOn({ lowGraphics: true }), true);
  assert.equal(lowGraphicsOn({}), false);
});

test('Canvas DPR caps at 2 when Low Graphics is ON and keeps the normal cap of 3 when OFF', () => {
  assert.equal(DPR_CAP_LOW, 2);
  assert.equal(DPR_CAP, 3);
  assert.equal(canvasDpr(4, true), 2);
  assert.equal(canvasDpr(3, true), 2);
  assert.equal(canvasDpr(2, true), 2);
  assert.equal(canvasDpr(1.5, true), 1.5);
  assert.equal(canvasDpr(4, false), 3);
  assert.equal(canvasDpr(3, false), 3);
  assert.equal(canvasDpr(2, false), 2);
  assert.equal(canvasDpr(undefined, false), 1);
  const g = src('game.js');
  assert.match(g, /canvasDpr\(window\.devicePixelRatio, lowGraphics\(\)\)/);
  assert.match(g, /Low Graphics: /);
  assert.match(g, /setLowGfx/);
  assert.match(g, /setS\('lowGraphics'/);
});

test('Ant hue collapses to 0 when Low Graphics is ON', () => {
  assert.equal(antPlayHue('worker', 3, false), ((3 * 17) % 11) - 5);
  assert.notEqual(antPlayHue('worker', 3, false), 0);
  assert.equal(antPlayHue('worker', 3, true), 0);
  assert.equal(antPlayHue('small', 8, true), 0);
  assert.equal(antPlayHue('flyer', 1, true), 0);
  assert.equal(antPlayHue('black_worker', 3, false), 0);
  assert.equal(antPlayHue('queen', 3, false), 0);
  assert.match(src('game.js'), /antPlayHue\(a\.type, a\.id, lowGraphics\(\)\)/);
});

test('spriteCache enforces its cap and clears on clearTowerCache() / toggle change', () => {
  A.clearTowerCache();
  const chunk = 8 * 1024 * 1024; // 8 MB each -> 3 entries exceed the ~20 MB budget
  const fake = () => ({ cv: { width: 1024, height: 2048 }, w: 1024, h: 2048, ox: 0, oy: 0 }); // 1024*2048*4 = 8 MB
  assert.equal(chunk, 1024 * 2048 * 4);
  A.spriteCachePut('a', fake());
  A.spriteCachePut('b', fake());
  A.spriteCachePut('c', fake());
  const st = A.spriteCacheStats();
  assert.ok(st.spriteBudget === SPRITE_CACHE_BUDGET);
  assert.ok(st.spriteBytes <= SPRITE_CACHE_BUDGET, `spriteBytes ${st.spriteBytes} <= ${SPRITE_CACHE_BUDGET}`);
  assert.ok(st.ants < 3, 'oldest sprites are evicted once the byte budget is exceeded');
  assert.ok(st.ants >= 1);
  A.clearTowerCache();
  const cleared = A.spriteCacheStats();
  assert.equal(cleared.ants, 0);
  assert.equal(cleared.spriteBytes, 0);
  const g = src('game.js');
  assert.match(g, /function resize\(\) \{[\s\S]*A\.clearTowerCache\(\)/);
  assert.match(g, /setLowGfx[\s\S]*resize\(\)/);
  assert.match(src('art.js'), /export function clearTowerCache\(\) \{[^}]*clearSpriteCache\(\)/);
});

test('Off-screen map node culling skips nodes outside MAPVIEW', () => {
  assert.equal(MAPVIEW.top, 194);
  assert.equal(MAPVIEW.bottom, 654);
  assert.equal(mapNodeInView(MAPVIEW.top - 80), false);
  assert.equal(mapNodeInView(MAPVIEW.bottom + 80), false);
  assert.equal(mapNodeInView(MAPVIEW.top), true);
  assert.equal(mapNodeInView(MAPVIEW.bottom), true);
  assert.equal(mapNodeInView((MAPVIEW.top + MAPVIEW.bottom) / 2), true);
  const g = src('game.js');
  assert.match(g, /if \(!mapNodeInView\(sy\)\) continue/);
  assert.match(g, /drawMapNodeCached/);
});
