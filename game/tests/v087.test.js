// v0.8.7: results-screen transform, tab bar fit, upgrade notes, shop does not sell new towers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../src/config.js';
import { Battle, upgradeDiff, formatStat } from '../src/sim.js';
import * as M from '../src/meta.js';
import { screenLayout } from '../src/layout.js';

const src = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');

test('results: the 2-star chip restores its transform before the coin rows are drawn', () => {
  const g = src('game.js');
  const body = g.slice(g.indexOf('function renderResult('), g.indexOf('// ---------------- CARDS'));
  const chip = body.slice(body.indexOf('if (R.chip2'), body.indexOf('const bodyA'));
  assert.match(chip, /ctx\.restore\(\)/);
  assert.doesNotMatch(chip, /\/\/[^\n]*ctx\.restore\(\)/);
  const saves = (body.match(/ctx\.save\(\)/g) || []).length;
  const restores = (body.match(/ctx\.restore\(\)/g) || []).length;
  assert.equal(saves, restores, `renderResult save ${saves} restore ${restores}`);
  // translate(322, 270) then scale, with no restore, maps the coin line (200, 330) off the 400-wide screen
  const s = 1, cx = 322, cy = 270, x = 200, y = 330;
  assert.ok(cx + x * s > 400);
});

test('tab bar stays fully on screen at 360x640 and 412x915', () => {
  for (const [w, h] of [[360, 640], [412, 915]]) {
    const L = screenLayout({ cw: w, ch: h, meta: true });
    assert.ok(L.barTop >= 0 && L.barTop + 56 <= h + 0.01, `${w}x${h} bar ${L.barTop}`);
    assert.ok(L.contentBottom <= L.barTop + 0.6, `${w}x${h} content ${L.contentBottom} vs bar ${L.barTop}`);
    const labelBottom = L.barTop + 6 + 31 + 8; // pill inset + label baseline + descender
    assert.ok(labelBottom <= h - 4, `${w}x${h} label ends at ${labelBottom}`);
  }
  const g = src('game.js');
  assert.match(g, /visualViewport\.addEventListener\('scroll', resize\)/);
  assert.match(g, /renderTabBar\(0, true\)/);
});

test('boombox stagger step is not shown as no change, and a no-op upgrade spends nothing', () => {
  const d = upgradeDiff('sound', 3, 1).find((x) => x.key === 'stagger');
  assert.ok(d && d.from !== d.to);
  assert.notEqual(formatStat('sound', 'stagger', d.from), formatStat('sound', 'stagger', d.to));
  const ups = C.TOWERS.fan.upgrades;
  C.TOWERS.fan.upgrades = [{ power: 1 }];
  try {
    const b = new Battle({ levelIndex: 0, deck: ['fan'], seed: 1 });
    b.crumbs = 50; b.picks[0] = 'fan';
    let spot = null;
    for (let r = 0; r < C.GRID_ROWS && !spot; r++) for (let c = 0; c < C.GRID_COLS && !spot; c++) {
      if (b.canPlay(0, c, r).ok) spot = [c, r];
    }
    assert.ok(spot, 'a fan has a legal tile');
    assert.equal(b.playCard(0, spot[0], spot[1]).ok, true);
    b.picks[0] = 'fan';
    const before = b.crumbs;
    const again = b.canPlay(0, spot[0], spot[1]);
    assert.equal(again.ok, false);
    assert.equal(again.why, 'noeffect');
    assert.equal(b.playCard(0, spot[0], spot[1]).why, 'noeffect');
    assert.equal(b.crumbs, before);
    assert.equal(b.towers[0].lvl, 1);
  } finally { C.TOWERS.fan.upgrades = ups; }
});

test('every locked tower is still obtainable without a shop unlock', () => {
  const fresh = M.newSave();
  const locked = M.lockedCards(fresh);
  assert.deepEqual(locked.sort(), ['gate', 'laser', 'lava', 'lizard', 'moosie', 'pheromone', 'sound', 'tractor', 'zapper'].sort());
  const z = M.newSave(); z.onboard.zapperGift = 'pending';
  const gift = M.claimZapperGift(z, () => 0);
  assert.ok(gift.got.includes('zapper') && z.cards.zapper.fresh && z.cards.zapper.unlocked);
  const prize = M.grantPerfectPrize(M.newSave(), () => 0);
  assert.equal(prize.kind, 'cards'); assert.ok(prize.newCard); assert.ok(locked.includes(prize.id));
  const boss = M.grantBossGift(M.newSave(), 9);
  assert.equal(M.unlockPrice(boss.id), 100); assert.ok(boss.newCard);
  const pack = M.newSave(); pack.coins = 800;
  const got = M.buyPack(pack, () => 0);
  assert.ok(['sound', 'pheromone', 'lava'].includes(got.newTower));
  assert.ok(pack.cards[got.newTower].fresh);
  // calendar uses the same card prize, which prefers a locked tower
  const cal = M.grantCardPrize(M.newSave(), 1, () => 0);
  assert.ok(cal.newCard && locked.includes(cal.id));
});
