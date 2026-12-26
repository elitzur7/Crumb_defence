// v0.8.13: black scout / worker / flyer variants, World 3 preview pacing, version 0.8.13 / versionCode 39.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../src/config.js';
import * as M from '../src/meta.js';
import { Battle, generateWaves, levelAntTypes } from '../src/sim.js';
import * as A from '../src/art.js';

const rd = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const BLACK = ['black_small', 'black_worker', 'black_flyer'];
const BASE = { black_small: 'small', black_worker: 'worker', black_flyer: 'flyer' };
const isBlack = (t) => BLACK.includes(t);

function blackCount(levelIndex) {
  return generateWaves(levelIndex).flat().filter((e) => isBlack(e.type)).length;
}
function worldBlack(world) {
  let stages = 0, ants = 0;
  C.LEVELS.forEach((L, i) => {
    if (L.world !== world) return;
    const n = blackCount(i);
    if (n) stages++;
    ants += n;
  });
  return { stages, ants };
}

test('version is 0.8.13 or later (versionCode 39+) and TEST_GRANTS stays on', () => {
  assert.ok(C.VERSION >= '0.8.13');
  assert.equal(C.TEST_GRANTS, true);
  assert.ok(JSON.parse(rd('package.json')).version >= '0.8.13');
  assert.ok(+/versionCode (\d+)/.exec(rd('android/app/build.gradle'))[1] >= 39);
  assert.match(rd('android/app/build.gradle'), /versionName "0\.(8\.\d+)"/);
});

test('black ants are 1.5x HP and 1.5x speed of small / worker / flyer, with matching fly/ground class', () => {
  for (const t of BLACK) {
    const base = C.ANTS[BASE[t]], a = C.ANTS[t];
    assert.ok(a && base, t);
    assert.equal(a.hp, base.hp * 1.5, `${t} hp`);
    assert.equal(a.speed, base.speed * 1.5, `${t} speed`);
    assert.equal(!!a.flying, !!base.flying, `${t} flying`);
    assert.equal(a.sizeClass, base.sizeClass, `${t} size`);
    assert.equal(a.armor || 0, base.armor || 0, `${t} armor`);
    assert.equal(a.steal, base.steal, `${t} steal`);
    assert.equal(a.weight, base.weight, `${t} weight`);
    assert.ok(a.name && a.desc && a.intro && a.intro.length <= 60, `${t} text`);
    assert.ok(A.ANT_COL[t], `${t} colour`);
  }
  assert.equal(C.ANTS.black_small.flying, undefined);
  assert.equal(!!C.ANTS.black_worker.flying, false);
  assert.equal(C.ANTS.black_flyer.flying, true);
});

test('Worlds 1-2 have zero black ants', () => {
  C.LEVELS.forEach((L, i) => {
    if (L.world > 2) return;
    assert.equal(blackCount(i), 0, `level ${i + 1}`);
    assert.ok(!levelAntTypes(i).some(isBlack), `level ${i + 1} types`);
  });
});

test('World 3 introduces black ants in a minority of stages and only in very small counts', () => {
  const w3 = C.LEVELS.map((L, i) => ({ i, L, n: blackCount(i) })).filter((x) => x.L.world === 3);
  assert.equal(w3.length, 10);
  const withBlack = w3.filter((x) => x.n > 0);
  assert.ok(withBlack.length >= 2 && withBlack.length <= 3, `World 3 stages with black ants: ${withBlack.length}`);
  assert.ok(withBlack.length < w3.length / 2, 'not every World 3 stage');
  for (const x of withBlack) {
    assert.ok(x.n >= 1 && x.n <= 3, `level ${x.i + 1} has ${x.n} black ants`);
    assert.ok(x.i + 1 >= 23, `World 3 black ants start mid/late, not on L${x.i + 1}`);
  }
  assert.equal(blackCount(20), 0, 'L21 Pantry Door stays clear');
  assert.equal(blackCount(21), 0, 'L22 Butter Fingers stays clear');
});

test('Worlds 4-8 include black ants with progressive scaling', () => {
  const totals = [4, 5, 6, 7, 8].map((w) => worldBlack(w));
  for (const [k, w] of [4, 5, 6, 7, 8].entries()) {
    assert.ok(totals[k].ants > 0, `world ${w} has black ants`);
    assert.ok(totals[k].stages >= 2, `world ${w} uses black ants on more than one stage`);
  }
  for (let k = 1; k < totals.length; k++) {
    assert.ok(totals[k].ants > totals[k - 1].ants, `world ${k + 4} black ants ${totals[k].ants} > world ${k + 3} ${totals[k - 1].ants}`);
  }
  assert.ok(worldBlack(3).ants < totals[0].ants, 'World 3 stays below World 4');
});

test('Kill Reward uses each black ant actual max HP', () => {
  for (const t of BLACK) {
    const b = new Battle({ levelIndex: 22, deck: ['slingshot', 'laser'], seed: 1 });
    b.nextWaveAt = 1e9;
    const ant = b.spawn(t, 40);
    ant.armor = 0;
    const hp = ant.maxHp;
    assert.equal(hp, Math.round(C.ANTS[t].hp * (b.level.hpMul || 1)));
    assert.ok(hp > Math.round(C.ANTS[BASE[t]].hp * (b.level.hpMul || 1)), `${t} max HP above base`);
    b.damage(ant, 99999, { ignoreArmor: true });
    assert.equal(ant.dead, true);
    assert.equal(b.stats.killHp, hp, `${t} killHp`);
    assert.equal(M.killRewardCoins(b.stats.killHp), Math.floor(hp / 100));
  }
});

test('black flyers are treated as flyers for air targeting; black ground ants are not', () => {
  const b = new Battle({ levelIndex: 22, deck: ['laser', 'slingshot'], seed: 1 });
  b.nextWaveAt = 1e9;
  const fly = b.spawn('black_flyer', 20);
  const scout = b.spawn('black_small', 30);
  const worker = b.spawn('black_worker', 40);
  assert.equal(fly.flying, true);
  assert.equal(scout.flying, false);
  assert.equal(worker.flying, false);
  assert.equal(C.ANTS.black_flyer.flying, true);
});
