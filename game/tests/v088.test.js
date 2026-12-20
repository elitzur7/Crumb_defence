// v0.8.8 (UX2 round on v0.8.7): coin economy rework (EC7) and the taller results screen (UX2).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../src/config.js';
import * as M from '../src/meta.js';

const src = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');

test('EC7: level factor grows at most 3.5% inside a world and 10% at a world change (cumulative)', () => {
  assert.equal(M.levelFactor(0), 1);
  for (let i = 1; i < C.LEVELS.length; i++) {
    const r = M.levelFactor(i) / M.levelFactor(i - 1);
    if (C.worldOf(i) !== C.worldOf(i - 1)) assert.ok(Math.abs(r - 1.10) < 1e-9, `L${i + 1} world step ${r}`);
    else assert.ok(Math.abs(r - 1.035) < 1e-9 && r <= 1.04, `L${i + 1} in-world step ${r}`);
  }
});
test('EC7: World 1 level 1 - first clear 100, stars 10 / 30 / 60 once, victory 10..20; a first 3-star clear pays 210..220 coins', () => {
  assert.deepEqual(M.starIncrements(0), [10, 30, 60]);
  assert.equal(M.battleCoins('win', { levelIndex: 0, firstClear: true }).parts.firstClear, 100);
  assert.equal(M.winBase(0), 10); assert.equal(M.winBase(600), 20); assert.equal(M.winBase(9999), 20);
  assert.ok(M.winBase(300) > 10 && M.winBase(300) < 20);
  const s = M.newSave(); const c0 = s.coins;
  const o = M.applyBattleResult(s, 0, 'win', 3, { kills: 30, killPower: 600, foodLeft: 100 }, () => 0);
  assert.equal(o.parts.firstClear, 100); assert.equal(o.starCoins, 100); assert.equal(o.parts.replay, 20);
  assert.equal(o.coins, 220); assert.equal(s.coins - c0, 220);
  assert.ok(o.coins >= 210 && o.coins <= 260);
  const again = M.applyBattleResult(s, 0, 'win', 3, { killPower: 600 }, () => 0);
  assert.equal(again.coins, 20, 'a repeat pays the victory only');
});
test('EC7: victory rises with the strength of the ants killed; killPowerOf sums crumbsFor', () => {
  assert.equal(M.killPowerOf({ worker: 10 }), 10 * C.crumbsFor('worker'));
  assert.equal(M.killPowerOf({ nonsense: 5 }), 0);
  assert.ok(M.battleCoins('win', { levelIndex: 5, killPower: 600 }).total > M.battleCoins('win', { levelIndex: 5, killPower: 10 }).total);
  assert.match(src('game.js'), /killPower: M\.killPowerOf\(b\.stats\.byType\)/);
});
test('EC7: a loss pays a quarter to a third of the victory, by progress, with no cap', () => {
  const win = M.battleCoins('win', { levelIndex: 40, killPower: 600 }).total;
  const full = M.battleCoins('lose', { levelIndex: 40, killPower: 600, progress: 1 }).total;
  assert.ok(full >= win / 4 - 1 && full <= win / 3 + 1, `${full} vs ${win}`);
  assert.ok(M.battleCoins('lose', { levelIndex: 40, killPower: 600, progress: 0.5 }).total < full);
  assert.ok(M.battleCoins('lose', { levelIndex: 79, killPower: 600, progress: 1 }).total > 15, 'the old 15-coin cap is gone');
});
test('EC7: gems are untouched (1 / 5 / 20 by star tier, +10 on a boss first clear)', () => {
  assert.equal(M.applyBattleResult(M.newSave(), 0, 'win', 1, {}, () => 0).gems, 1); assert.equal(M.applyBattleResult(M.newSave(), 0, 'win', 3, {}, () => 0).gems, 5); // next dev round: 3-star tier 20 -> 5
  const q = M.newSave(); assert.equal(M.applyBattleResult(q, 59, 'win', 3, {}, () => 0).gems, 15); // next dev round: 5 + boss 10
});
test('UX2: the results panel is taller and the buttons sit below it; the prize blocks and the table are recorded for layout checks', () => {
  const g = src('game.js');
  assert.match(g, /RESULT_PANEL_H = 608/); assert.match(g, /RESULT_BTN_Y = 654/);
  assert.match(g, /LR\('records'/); assert.match(g, /LR\('best'/); assert.match(g, /LR\('buttons'/);
  assert.match(g, /Star rewards/); assert.ok(!/'Star records'|Star records/.test(g.replace(/\/\/.*$/gm, '')), 'the old label is gone');
});
