// Moosie (Crumb Muncher) tower mechanics & unlock tests
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/config.js';
import * as M from '../src/meta.js';
import { Battle, towerStat, formatStat } from '../src/sim.js';

const DT = 1 / 30;
const mk = () => {
  const b = new Battle({ levelIndex: 0, deck: ['moosie'], seed: 7, cardLevels: { moosie: 1 } });
  b.nextWaveAt = 1e9;
  b.foodStored = 1e9;
  return b;
};
const placeOnPath = (b, lvl = 1) => {
  for (let r = 0; r < C.GRID_ROWS; r++) for (let c = 0; c < C.GRID_COLS; c++) {
    if (b.isPathTile(c, r) && !b.blocked.has(c + ',' + r)) {
      const tw = b.addTower('moosie', c, r);
      tw.lvl = lvl;
      tw.cd = 0;
      return tw;
    }
  }
  throw new Error('no path tile');
};

test('Moosie base stats, ground-only targeting, and 0.5 -> 0.625 tile range', () => {
  const T = C.TOWERS.moosie;
  assert.ok(T);
  assert.equal(T.targets, 'ground');
  assert.equal(towerStat('moosie', 'power', 1, 1), 22);
  assert.ok(Math.abs(1 / towerStat('moosie', 'rate', 1, 1) - 0.9) < 0.002);
  assert.equal(towerStat('moosie', 'range', 1, 1), 0.5 * C.TILE);
  assert.equal(towerStat('moosie', 'range', 3, 1), 0.625 * C.TILE);
  assert.equal(formatStat('moosie', 'range', 0.5 * C.TILE), '0.5 tiles');
  assert.equal(formatStat('moosie', 'range', 0.625 * C.TILE), '0.625 tiles');

  // Ground only: ignores flyers
  const b = mk();
  const tw = placeOnPath(b, 1);
  const fly = b.spawn('flyer', tw.pathD);
  fly.speed = 0; fly.hp = fly.maxHp = 100;
  for (let i = 0; i < 60; i++) b.update(DT);
  assert.equal(fly.hp, 100, 'Moosie does not hit flyers');
});

test('Hungry Bite: every 5th bite is 3x Swallow; instant swallow <15% HP on regular enemies, never bosses or elites', () => {
  // 1) Every 5th bite is 3x damage (66 dmg) on an enemy above 15% HP
  const b = mk();
  const tw = placeOnPath(b, 1);
  const a = b.spawn('worker', tw.pathD);
  a.speed = 0; a.armor = 0; a.hp = a.maxHp = 500;
  for (let k = 0; k < 5; k++) { tw.cd = 0; b.update(DT); }
  // 4 normal bites (4 * 22 = 88) + 1 swallow (66) = 154
  assert.equal(a.hp, 500 - (4 * 22 + 66));
  assert.equal(b.events.filter((e) => e.type === 'swallow' && !e.instant).length, 1);

  // 2) Instant swallow below 15% HP on regular enemy
  const b2 = mk();
  const tw2 = placeOnPath(b2, 1);
  tw2.bites = 4; // next bite is 5th (Swallow)
  const reg = b2.spawn('worker', tw2.pathD);
  reg.speed = 0; reg.armor = 0; reg.maxHp = 1000; reg.hp = 140; // 14% HP < 15%
  tw2.cd = 0; b2.update(DT);
  assert.ok(reg.dead, 'regular enemy below 15% HP is instantly swallowed');

  // 3) Boss below 15% HP is NOT instantly swallowed (only takes 3x = 66 damage)
  const b3 = mk();
  const tw3 = placeOnPath(b3, 1);
  tw3.bites = 4;
  const boss = b3.spawn('queen', tw3.pathD);
  boss.speed = 0; boss.armor = 0; boss.maxHp = 1000; boss.hp = 140;
  tw3.cd = 0; b3.update(DT);
  assert.ok(!boss.dead, 'boss is not instantly swallowed');
  assert.equal(boss.hp, 140 - 66);

  // 4) Elite (heavy) below 15% HP is NOT instantly swallowed
  const b4 = mk();
  const tw4 = placeOnPath(b4, 1);
  tw4.bites = 4;
  const elite = b4.spawn('heavy', tw4.pathD);
  elite.speed = 0; elite.armor = 0; elite.maxHp = 1000; elite.hp = 140;
  tw4.cd = 0; b4.update(DT);
  assert.ok(!elite.dead, 'elite enemy is not instantly swallowed');
  assert.equal(elite.hp, 140 - 66);
});

test('Satiety stacks on kills (+4% bite speed/stack, resets after 6s) and triggers Crumb Burp at 5 stacks', () => {
  const b = mk();
  const tw = placeOnPath(b, 1);


  // Kill 5 weak workers -> builds 5 Satiety stacks
  for (let i = 0; i < 5; i++) {
    const a = b.spawn('worker', tw.pathD);
    a.speed = 0; a.armor = 0; a.hp = a.maxHp = 10;
    tw.cd = 0; b.update(DT);
  }
  assert.equal(tw.satiety, 5);
  // Check bite speed increase at 5 stacks: rate * (1 + 5 * 0.04) = rate * 1.2
  const expectedCd = 1 / (towerStat('moosie', 'rate', 1, 1) * 1.2);
  assert.ok(Math.abs(tw.cd - expectedCd) < 0.05);

  // Next attack becomes Crumb Burp: 35 dmg within 1.2 tiles (48px), 30% slow for 1.5s, resets Satiety
  const near = b.spawn('worker', tw.pathD);
  near.speed = 0; near.armor = 0; near.hp = near.maxHp = 200;
  const mid = b.spawn('worker', Math.max(0, tw.pathD - 40)); // 1.0 tile away (< 1.2 tiles)
  mid.speed = 0; mid.armor = 0; mid.hp = mid.maxHp = 200;
  tw.cd = 0; b.update(DT);
  assert.equal(b.events.filter((e) => e.type === 'burp').length, 1);
  assert.equal(near.hp, 165);
  assert.equal(mid.hp, 165);
  assert.equal(near.moosieSlow, 0.3);
  assert.ok(Math.abs(near.moosieSlowT - 1.5) < 0.05);
  assert.equal(tw.satiety, 0, 'Satiety resets after burp');

  // Satiety decays to 0 after 6 seconds without a kill
  const b2 = mk();
  const tw2 = placeOnPath(b2, 1);
  const w = b2.spawn('worker', tw2.pathD);
  w.speed = 0; w.armor = 0; w.hp = w.maxHp = 10;
  tw2.cd = 0; b2.update(DT);
  assert.equal(tw2.satiety, 1);
  for (let i = 0; i < Math.ceil(6.2 / DT); i++) b2.update(DT);
  assert.equal(tw2.satiety, 0, 'Satiety resets after 6s without a kill');
});

test('Upgrades L2 Big Appetite, L3 Sticky Tongue, L4 Sugar Rush, L5 Cookie Black Hole, L6 repeat', () => {
  // L2 Big Appetite
  assert.ok(Math.abs(towerStat('moosie', 'power', 2, 1) - 30) < 0.01);
  assert.ok(Math.abs(1 / towerStat('moosie', 'rate', 2, 1) - 0.85) < 0.002);
  assert.equal(towerStat('moosie', 'satietyMax', 2, 1), 6);

  // L3 Sticky Tongue: range 0.625 tiles, bites slow 20% for 0.8s, small enemies pulled toward Moosie
  const b3 = mk();
  const tw3 = placeOnPath(b3, 3);
  const sm = b3.spawn('small', Math.max(0, tw3.pathD - 18));
  sm.speed = 0; sm.armor = 0; sm.hp = sm.maxHp = 200;
  const dBefore = sm.d;
  tw3.cd = 0; b3.update(DT);
  assert.equal(sm.moosieSlow, 0.2);
  assert.ok(Math.abs(sm.moosieSlowT - 0.8) < 0.05);
  assert.ok(Math.abs(tw3.pathD - sm.d) < Math.abs(tw3.pathD - dBefore), 'small ant pulled toward Moosie');

  // L4 Sugar Rush: burp 70 dmg, 1.5 tiles, 40% slow for 2s, +6% satiety speed
  assert.equal(towerStat('moosie', 'burpDamage', 4, 1), 70);
  assert.equal(towerStat('moosie', 'burpRadius', 4, 1), 1.5);
  assert.equal(towerStat('moosie', 'burpSlow', 4, 1), 0.4);
  assert.equal(towerStat('moosie', 'burpSlowTime', 4, 1), 2.0);
  assert.equal(towerStat('moosie', 'satietySpeed', 4, 1), 0.06);

  // L5 Cookie Black Hole: Swallow 4x, vortex 2.5s every 20s in 2.2 tiles (25 DPS, pulls non-boss, not boss)
  assert.ok(Math.abs(towerStat('moosie', 'swallowMul', 5, 1) - 4) < 0.01);
  const b5 = mk();
  const tw5 = placeOnPath(b5, 5);
  tw5.cd = 999; // isolate vortex from bites
  const reg = b5.spawn('worker', Math.max(0, tw5.pathD - 60)); // 1.5 tiles away (< 2.2 tiles)
  reg.speed = 0; reg.armor = 0; reg.hp = reg.maxHp = 500;
  const boss = b5.spawn('queen', Math.max(0, tw5.pathD - 60));
  boss.speed = 0; boss.armor = 0; boss.hp = boss.maxHp = 500;
  const regD0 = reg.d, bossD0 = boss.d;
  for (let i = 0; i < Math.round(2.5 / DT); i++) b5.update(DT);
  assert.ok(reg.hp < 500 - 55, 'vortex deals ~25 DPS over 2.5s to regular enemy');
  assert.ok(boss.hp < 500 - 55, 'vortex deals ~25 DPS over 2.5s to boss');
  assert.ok(Math.abs(tw5.pathD - reg.d) < Math.abs(tw5.pathD - regD0), 'vortex pulls regular enemy toward center');
  assert.equal(boss.d, bossD0, 'vortex does NOT pull boss');
  assert.ok(tw5.vortexCd > 15, 'vortex cooldown set to 20s');

  // L6 keeps the L5 Swallow and does not invent a 6th ability
  assert.equal(towerStat('moosie', 'swallowMul', 6, 1), towerStat('moosie', 'swallowMul', 5, 1));
});

test('Moosie is obtainable via packs/prizes, not coin shop unlock', () => {
  const s = M.newSave();
  assert.equal(s.cards.moosie.unlocked, false);
  s.coins = 10000;
  assert.equal(M.buyCardUnlock(s, 'moosie'), false);
  assert.equal(s.cards.moosie.unlocked, false);
  // Unlock tier-100 towers first so tier-200 (including moosie) is the cheapest locked tier
  for (const id of ['sound', 'pheromone', 'lava']) M.unlockCard(s, id);
  const tier = M.cheapestLockedTier(s);
  assert.ok(tier.includes('moosie'));
  // Open packs until moosie unlocks (rng = 0 always hits special; pick moosie's index)
  const idx = tier.indexOf('moosie');
  let call = 0;
  const rng = () => (call++ === 0 ? 0 : (idx + 0.1) / tier.length);
  const got = M.buyPack(s, rng);
  assert.equal(got.newTower, 'moosie');
  assert.equal(s.cards.moosie.unlocked, true);
});
