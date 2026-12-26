// v0.8.15: linear merge coins, flat booster diamonds, Worlds 1-6 path variety, version 0.8.15 / versionCode 41.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../src/config.js';
import * as M from '../src/meta.js';
import { Battle } from '../src/sim.js';
import { parseMap, validateMap } from '../src/maps.js';

const rd = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('version is 0.8.15 (versionCode 41) and TEST_GRANTS stays on', () => {
  assert.equal(C.VERSION, '0.8.15');
  assert.equal(C.TEST_GRANTS, true);
  assert.equal(JSON.parse(rd('package.json')).version, '0.8.15');
  assert.match(rd('android/app/build.gradle'), /versionCode 41/);
  assert.match(rd('android/app/build.gradle'), /versionName "0.8.15"/);
});

test('card merge coin costs are linear: 20..100 for L1→L2 through L9→L10', () => {
  assert.deepEqual(C.MERGE.coinCost, [0, 0, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
  for (let to = 2; to <= 10; to++) assert.equal(C.MERGE.coinCost[to], 10 * to);
  const s = M.newSave();
  s.coins = 20;
  M.addCards(s, 'slingshot', 1, 3);
  const got = M.mergeAt(s, 'slingshot', 1);
  assert.ok(got);
  assert.equal(got.coins, 20);
  assert.equal(s.coins, 0);
});

test('booster diamond prices stay 20 in the Shop and 30 in battle in every world', () => {
  for (let w = 1; w <= 8; w++) {
    assert.equal(M.diamondQuote('shop', w), 20, `shop W${w}`);
    assert.equal(M.diamondQuote('battle', w), 30, `battle W${w}`);
    assert.equal(M.boosterPrice(0, w), 30, `boosterPrice W${w}`);
  }
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8].map((w) => M.diamondQuote('crumbs', w)), [15, 20, 20, 20, 20, 20, 20, 20]);
  const s = M.newSave();
  s.levels[9] = { stars: 3, cleared: true };
  for (let i = 0; i < 9; i++) s.levels[i] = { stars: 3, cleared: true };
  s.diamonds = 20;
  assert.equal(M.highestWorld(s) >= 2, true);
  assert.equal(M.buyBonus(s, 'bomb'), true);
  assert.equal(s.diamonds, 0);
  const save = M.newSave();
  save.diamonds = 30;
  const b = new Battle({ levelIndex: 0, deck: ['slingshot'], seed: 1, bonusTypes: ['bomb', 'freeze'], bonusStock: { bomb: 0, freeze: 0 } });
  b.priceWorld = 8;
  assert.equal(M.nextBoosterPrice(b, 'bomb', save), 30);
  assert.equal(M.buyBoosterWithDiamonds(save, b, 'bomb').price, 30);
});

function nestCount(map) {
  if (!map.grid) return 1;
  return map.grid.join('').split('').filter((ch) => ch === 'N').length;
}

test('Worlds 1-6 redesigned trails stay valid, >=16 tiles, LY1-placeable, and distinct inside each world', () => {
  const w78 = C.LEVELS.filter((L) => L.world >= 7).map((L) => L.map);
  assert.ok(w78.includes('w7_jelly_shelf') && w78.includes('w8_whisk_rail') && w78.includes('w8_oven_lip'));
  assert.equal(C.LEVELS[0].map, 'zigzag');
  const nestsByWorld = {};
  for (let w = 1; w <= 6; w++) {
    const levels = C.LEVELS.map((L, i) => ({ L, i })).filter(({ L }) => L.world === w);
    const sigs = new Set();
    nestsByWorld[w] = [];
    for (const { L, i } of levels) {
      const m = C.MAPS[L.map];
      assert.deepEqual(validateMap(L.map, m), [], L.map);
      const parsed = parseMap(m, 10, 12);
      const b = new Battle({ levelIndex: i, deck: ['slingshot'], seed: 1 });
      assert.ok(b.path.tiles.size >= 16, `L${i + 1} ${L.map} has ${b.path.tiles.size} tiles`);
      const side = [];
      for (let r = 0; r < 14; r++) for (let c = 0; c < 10; c++) if (!b.isPathTile(c, r)) side.push([c, r]);
      assert.ok(side.some(([c, r]) => r === 0 || r === 13), `L${i + 1} off-path new row`);
      assert.ok(side.some(([c, r]) => (r === 0 || r === 13) && b.placeRuleOk('slingshot', c, r)), `L${i + 1} new row placeable`);
      const sig = JSON.stringify(parsed.routes);
      assert.equal(sigs.has(sig), false, `W${w} L${i + 1} repeats a trail`);
      sigs.add(sig);
      nestsByWorld[w].push(nestCount(m));
    }
  }
  assert.deepEqual(nestsByWorld[1].slice(0, 3), [1, 1, 1], 'early World 1 stays one nest');
  assert.ok(nestsByWorld[1].includes(2), 'World 1 introduces a second nest');
  const later = [2, 3, 4, 5, 6].flatMap((w) => nestsByWorld[w]);
  assert.ok(later.includes(1) && later.includes(2) && later.includes(3), `Worlds 2-6 nest variety ${later}`);
});

test('Plan v3 Phase A: Worker-only painterly finish keeps the frozen rig and bans shadowBlur', () => {
  const a = rd('src/art.js');
  const bare = a.replace(/\/\/.*$/gm, '');
  assert.equal(C.VERSION, '0.8.15');
  assert.equal(JSON.parse(rd('package.json')).version, '0.8.15');
  assert.match(a, /_wp = orig === 'worker'/);
  assert.match(a, /const sq = 1 \+ \(0\.5 - hop\) \* 0\.09/);
  assert.match(a, /PLAY_ANT_SCALE = 0\.72/);
  assert.match(a, /function bakeWorkerGrain/);
  assert.match(a, /_workerGrainTried/);
  assert.match(a, /if \(_wp\) \{ workerPaintBlob/);
  assert.match(a, /MOTION\.lowGraphics/);
  assert.match(a, /ctx.globalAlpha = 0\.24/);
  assert.match(a, /workerPlayEdge/);
  assert.match(a, /workerGrainPattern/);
  assert.match(a, /ctx.strokeStyle = _wp && !_play \? mixHex\(INK, '#7a4030', 0\.42\) : INK/);
  assert.doesNotMatch(bare, /shadowBlur\s*=/);
  assert.doesNotMatch(bare, /\.filter\s*=/);
  assert.match(a, /abRx = queen \? 13 : big \? 12 : 11/);
  assert.match(a, /const hr = 12\.5/);
});

test('Worlds 7-8 keep the v0.8.6 redesigned map ids', () => {
  assert.equal(C.LEVELS[64].map, 'w7_jelly_shelf');
  assert.equal(C.LEVELS[73].map, 'w8_whisk_rail');
  assert.equal(C.LEVELS[75].map, 'w8_oven_lip');
  assert.deepEqual(C.MAPS.w7_jam_jar.grid, ['.......N##', '.........#', '...#######', '...#......', '...#######', '.........#', '......C###', '..........', '..........', '..........', '..........', '..........']);
  assert.deepEqual(C.MAPS.w8_cupcake_falls.grid, ['N..N......', '#..#......', '####......', '...#......', '...#####..', '.......#..', '.......#..', '..######..', '..#.......', '..#.......', '..####....', '....C.....']);
});
