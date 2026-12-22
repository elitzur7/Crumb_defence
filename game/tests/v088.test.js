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
test('EC7: World 1 level 1 - first clear 100, stars 10 / 30 / 60 once; Kill Reward replaces Victory', () => {
  assert.deepEqual(M.starIncrements(0), [10, 30, 60]);
  assert.equal(M.battleCoins('win', { levelIndex: 0, firstClear: true }).parts.firstClear, 100);
  assert.equal(M.killRewardCoins(199), 1); assert.equal(M.killRewardCoins(2000), 20);
  const s = M.newSave(); const c0 = s.coins;
  const o = M.applyBattleResult(s, 0, 'win', 3, { kills: 30, killHp: 2000, foodLeft: 100 }, () => 0);
  assert.equal(o.parts.firstClear, 100); assert.equal(o.starCoins, 100); assert.equal(o.parts.kill, 20);
  assert.equal(o.coins, 220); assert.equal(s.coins - c0, 220);
  const again = M.applyBattleResult(s, 0, 'win', 3, { killHp: 2000 }, () => 0);
  assert.equal(again.coins, 20, 'a repeat pays the Kill Reward only');
});
test('EC7: Kill Reward is floor(sum of eliminated max HP / 100); damage to survivors does not count', () => {
  assert.equal(M.killRewardCoins(0), 0);
  assert.equal(M.killRewardCoins(99), 0);
  assert.equal(M.killRewardCoins(250), 2);
  assert.ok(M.battleCoins('win', { levelIndex: 5, killHp: 600 }).total > M.battleCoins('win', { levelIndex: 5, killHp: 10 }).total);
  assert.match(src('game.js'), /killHp: b\.stats\.killHp \|\| 0/);
});
test('EC7: a loss pays Kill Reward only (no progress fraction, no 15-coin cap)', () => {
  assert.equal(M.battleCoins('lose', { levelIndex: 40, killHp: 2500, progress: 1 }).total, 25);
  assert.equal(M.battleCoins('lose', { levelIndex: 40, killHp: 2500, progress: 0.5 }).total, 25);
  assert.equal(M.battleCoins('lose', { levelIndex: 79, killHp: 4000, progress: 1 }).total, 40);
});
test('EC7: gems are untouched (1 / 5 / 20 by star tier, +10 on a boss first clear)', () => {
  assert.equal(M.applyBattleResult(M.newSave(), 0, 'win', 1, {}, () => 0).gems, 1); assert.equal(M.applyBattleResult(M.newSave(), 0, 'win', 3, {}, () => 0).gems, 5); // next dev round: 3-star tier 20 -> 5
  const q = M.newSave(); assert.equal(M.applyBattleResult(q, 59, 'win', 3, {}, () => 0).gems, 15); // next dev round: 5 + boss 10
});
test('UX2: the results panel is taller and the buttons sit below it; the prize blocks and the table are recorded for layout checks', () => {
  const g = src('game.js');
  assert.match(g, /RESULT_PANEL_H = 636/); assert.match(g, /RESULT_BTN_Y = 654/);
  assert.match(g, /LR\('records'/); assert.match(g, /LR\('best'/); assert.match(g, /LR\('buttons'/);
  assert.match(g, /Star rewards/); assert.ok(!/'Star records'|Star records/.test(g.replace(/\/\/.*$/gm, '')), 'the old label is gone');
});
