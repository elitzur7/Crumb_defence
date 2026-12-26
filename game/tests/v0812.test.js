// v0.8.12: Kill Reward, locked-world Next, 0.25 s cookie bite, Moosie L6 Swallow 5x, World 2 gate 12, booster prices.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../src/config.js';
import * as M from '../src/meta.js';
import { Battle, towerStat, upgradeDiff, formatStat } from '../src/sim.js';
import { screenLayout } from '../src/layout.js';

const src = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
const rd = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const DT = 1 / 30;

test('version is 0.8.12 or later (versionCode 38+) and TEST_GRANTS stays on', () => {
  assert.ok(C.VERSION >= '0.8.12');
  assert.equal(C.TEST_GRANTS, true);
  assert.ok(JSON.parse(rd('package.json')).version >= '0.8.12');
  assert.ok(+/versionCode (\d+)/.exec(rd('android/app/build.gradle'))[1] >= 38);
  assert.match(rd('android/app/build.gradle'), /versionName "0\.(8\.\d+)"/);
});

test('Kill Reward: floor(sum of eliminated max HP / 100); survivors do not count', () => {
  assert.equal(M.killRewardCoins(0), 0);
  assert.equal(M.killRewardCoins(99), 0);
  assert.equal(M.killRewardCoins(100), 1);
  assert.equal(M.killRewardCoins(250), 2);
  const b = new Battle({ levelIndex: 0, deck: ['slingshot'], seed: 1 });
  b.nextWaveAt = 1e9;
  const dead = b.spawn('worker', 40); dead.armor = 0;
  const live = b.spawn('worker', 80); live.armor = 0; live.hp = live.maxHp;
  const hpDead = dead.maxHp, hpLive = live.maxHp;
  b.damage(dead, 9999, { ignoreArmor: true });
  b.damage(live, 1, { ignoreArmor: true });
  assert.equal(dead.dead, true);
  assert.equal(live.dead, false);
  assert.equal(b.stats.killHp, hpDead, 'only eliminated ants add max HP');
  assert.ok(live.hp < hpLive);
  const win = M.applyBattleResult(M.newSave(), 0, 'win', 1, { killHp: b.stats.killHp }, () => 0);
  assert.equal(win.parts.kill, Math.floor(hpDead / 100));
  assert.equal(win.parts.replay, win.parts.kill);
  const loseSave = M.newSave();
  const lose = M.applyBattleResult(loseSave, 0, 'lose', 0, { killHp: 350, progress: 1, killPower: 600 }, () => 0);
  assert.equal(lose.parts.kill, 3);
  assert.equal(lose.coins, 3);
  assert.equal(lose.parts.progress, undefined);
});

test('Kill Reward rows replace Victory on a win and Progress on a loss; star / first-clear rows stay', () => {
  const g = src('game.js');
  assert.match(g, /rows\.push\(\['Kill Reward'/);
  assert.doesNotMatch(g, /rows\.push\(\['Victory'/);
  assert.doesNotMatch(g, /rows\.push\(\['Progress'/);
  assert.match(g, /Star rewards/);
  assert.match(g, /First clear/);
  const s = M.newSave();
  const win = M.applyBattleResult(s, 0, 'win', 3, { killHp: 1800 }, () => 0);
  assert.equal(win.parts.kill, 18);
  assert.equal(win.parts.firstClear, 100);
  assert.equal(win.starCoins, 100);
  assert.equal(win.coins, 18 + 100 + 100);
});

test('results Next is disabled with the star caption when the next world is locked', () => {
  const g = src('game.js');
  assert.match(g, /for next level get more stars/);
  assert.match(g, /disabled: !nextOpen/);
  assert.match(g, /starLocked/);
  const s = M.newSave();
  for (let i = 0; i < 10; i++) s.levels[i] = { stars: 1, cleared: true };
  s.levels[0].stars = 2;
  assert.equal(M.worldStars(s, 1), 11);
  assert.equal(M.levelUnlocked(s, 10), false);
  s.levels[1].stars = 2;
  assert.equal(M.worldStars(s, 1), 12);
  assert.equal(M.levelUnlocked(s, 10), true);
  const panel = { x: 36, y: 120, w: 328, h: 636 };
  const cap = { x: 242, y: 654 + 50, w: 120, h: 32 };
  assert.ok(cap.x >= panel.x && cap.x + cap.w <= panel.x + panel.w);
  assert.ok(cap.y >= panel.y && cap.y + cap.h <= panel.y + panel.h);
  for (const [cw, ch] of [[360, 640], [412, 915]]) {
    const L = screenLayout({ cw, ch, meta: false });
    const top = L.offY + cap.y * L.scale, bot = L.offY + (cap.y + cap.h) * L.scale;
    const left = L.offX + cap.x * L.scale, right = L.offX + (cap.x + cap.w) * L.scale;
    assert.ok(left >= -0.5 && right <= cw + 0.5, `${cw}x${ch} caption x ${left}-${right}`);
    assert.ok(top >= -0.5 && bot <= ch + 0.5, `${cw}x${ch} caption y ${top}-${bot}`);
    assert.ok(L.contentBottom <= ch + 0.6, `${cw}x${ch} content ${L.contentBottom}`);
  }
});

test('cookie bite pause is 0.25 s and the ant leaves afterwards', () => {
  assert.equal(C.BATTLE.forage.cookiePause, 0.25);
  const b = new Battle({ levelIndex: 0, deck: ['slingshot'], seed: 1 });
  b.nextWaveAt = 1e9; b.pending = []; b.ants.length = 0;
  const a = b.spawn('worker', 0, 0);
  let t = 0, pick = null;
  while (t < 120 && !pick) { b.update(1 / 60); t += 1 / 60; pick = b.events.find((e) => e.type === 'pickup'); }
  assert.ok(pick, 'pickup fires on arrival');
  assert.equal(pick.t, 0.25);
  assert.ok(Number.isFinite(a.x) && Number.isFinite(a.y) && Number.isFinite(a.waitT));
  const x0 = a.x, y0 = a.y;
  for (let i = 0; i < 10; i++) b.update(1 / 60);
  assert.ok(Math.hypot(a.x - x0, a.y - y0) < 0.5, 'still biting');
  for (let i = 0; i < 20; i++) b.update(1 / 60);
  assert.ok(Math.hypot(a.x - x0, a.y - y0) > 0.5, 'leaves after the bite');
  assert.equal(a.state, 'back');
  assert.ok(!b.result || b.result === 'lose' || b.result === 'win');
});

test('Moosie L6 Swallow is 5x; L5 stays 4x; the upgrade panel shows 4x -> 5x; 5th bite is 150 at power 30', () => {
  assert.ok(Math.abs(towerStat('moosie', 'swallowMul', 5, 1) - 4) < 0.01);
  assert.ok(Math.abs(towerStat('moosie', 'swallowMul', 6, 1) - 5) < 0.01);
  const diff = upgradeDiff('moosie', 5, 1);
  const sw = diff.find((d) => d.key === 'swallowMul');
  assert.ok(sw, 'L5 -> L6 lists Swallow');
  assert.equal(formatStat('moosie', 'swallowMul', sw.from), '4x');
  assert.equal(formatStat('moosie', 'swallowMul', sw.to), '5x');
  const b = new Battle({ levelIndex: 0, deck: ['moosie'], seed: 7, cardLevels: { moosie: 1 } });
  b.nextWaveAt = 1e9; b.foodStored = 1e9;
  let tw = null;
  for (let r = 0; r < C.GRID_ROWS && !tw; r++) for (let c = 0; c < C.GRID_COLS && !tw; c++) {
    if (b.isPathTile(c, r) && !b.blocked.has(c + ',' + r)) { tw = b.addTower('moosie', c, r); tw.lvl = 6; tw.cd = 0; }
  }
  assert.ok(tw);
  assert.ok(Math.abs(tw.stat('power') - 30) < 0.05, 'L6 power is 30 at card L1');
  tw.bites = 4;
  const a = b.spawn('worker', tw.pathD); a.speed = 0; a.armor = 0; a.hp = a.maxHp = 500;
  tw.cd = 0; b.update(DT);
  assert.ok(Math.abs(a.hp - 350) < 0.01, `5th bite at L6 deals 150, hp ${a.hp}`);
});

test('World 2 unlocks at 12 World 1 stars and stays locked at 11; World 3 stays 18', () => {
  assert.equal(C.WORLDS[1].unlock.minStarsInWorld, 12);
  assert.equal(C.WORLDS[2].unlock.minStarsInWorld, 18);
  const mk = (stars) => {
    const s = M.newSave();
    for (let i = 0; i < 10; i++) s.levels[i] = { stars: 1, cleared: true };
    let left = stars - 10;
    for (let i = 0; i < 10 && left > 0; i++) { const add = Math.min(2, left); s.levels[i].stars += add; left -= add; }
    return s;
  };
  assert.equal(M.worldStars(mk(12), 1), 12);
  assert.equal(M.worldUnlocked(mk(12), 2), true);
  assert.equal(M.worldUnlocked(mk(11), 2), false);
});

test('boosters cost 20 diamonds in the Shop and 30 in battle; stock, affordability and persistence hold', () => {
  assert.equal(M.diamondQuote('shop', 1), 20);
  assert.equal(M.diamondQuote('battle', 1), 30);
  const s = M.newSave(); s.diamonds = 20;
  assert.equal(M.buyBonus(s, 'bomb'), true);
  assert.equal(s.diamonds, 0); assert.equal(s.bonusStock.bomb, 1);
  assert.equal(M.buyBonus(s, 'bomb'), false, 'cannot buy without diamonds');
  s.diamonds = 19; assert.equal(M.buyBonus(s, 'freeze'), false); assert.equal(s.diamonds, 19);
  const store = new Map(); const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  s.diamonds = 40; assert.equal(M.buyBonus(s, 'plane'), true);
  M.writeSave(storage, s);
  const loaded = M.loadSave(storage);
  assert.equal(loaded.diamonds, 20); assert.equal(loaded.bonusStock.plane, 1); assert.equal(loaded.bonusStock.bomb, 1);
  const save = M.newSave(); save.diamonds = 30;
  const b = new Battle({ levelIndex: 0, deck: ['slingshot'], seed: 1, bonusTypes: ['bomb', 'freeze'], bonusStock: { bomb: 0, freeze: 0 } });
  assert.equal(M.nextBoosterPrice(b, 'bomb'), 30);
  const poor = M.newSave(); poor.diamonds = 29;
  assert.equal(M.buyBoosterWithDiamonds(poor, b, 'bomb').why, 'diamonds');
  const buy = M.buyBoosterWithDiamonds(save, b, 'bomb');
  assert.equal(buy.ok, true); assert.equal(buy.price, 30);
  assert.equal(save.diamonds, 0); assert.equal(save.bonusStock.bomb, 1); assert.equal(b.bonusStock.bomb, 1);
  const g = src('game.js');
  assert.match(g, /Boosters - \$\{shopDia\} diamonds each/);
  assert.match(g, /diamondQuote\('shop'/);
  assert.match(g, /nextBoosterPrice/);
});
