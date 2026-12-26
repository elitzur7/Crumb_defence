// Pure, deterministic battle simulation. No DOM. Used by the game, tests and headless bot.
import * as C from './config.js';
import { parseMap } from './maps.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- damage / economy helpers (exported for tests) ----------
export function applyArmor(dmg, armor, ignoreArmor = false) {
  if (ignoreArmor) return dmg;
  return Math.max(1, dmg - armor);
}
export function cardCost(cardsPlayed, cfg = C.BATTLE) {
  return cfg.firstCardCost + cardsPlayed * cfg.cardCostStep;
}
export function starsFor(foodLeft, foodHP = C.BATTLE.foodHP, table = C.STARS) {
  const pct = (foodLeft / foodHP) * 100;
  for (const s of table) if (pct >= s.minPct - 1e-9) return s.stars;
  return 0;
}
const LOWEST_HP = new Set(['slingshot', 'laser', 'zapper', 'lizard']);
// v0.7.4 M1: the single-target towers (Slingshot, Laser, Zapper's first zap, Gecko) have a target mode, per tower, default 'weak' (= v0.7.3 behaviour exactly).
//   weak    fewest HP left (tie -> the ant nearest the cookie)
//   carrier ants walking home with food first (the one nearest the nest = highest threat); none in range -> weak
//   healer  (v0.8.1 M1) ants with a heal/aura rule first (highest threat); none in range -> weak. Offered only on levels whose waves contain such an ant
//   strong  (v0.8.1 M2, the 'Heavy' chip) the ant with the most hp left first (ties by threat). Offered only on boss levels
//   front   (v0.7.4, RETIRED in v0.8.1 M3 - a trap on L33-L38) not reachable from the UI; the pick branch below stays so the regression sims reproduce (test-only flag)
// Modes are battle-only state (never saved), so retiring one needs no save migration.
export const TARGET_MODES = ['weak', 'carrier', 'healer', 'strong'];
export const BASE_MODES = ['weak', 'carrier'];
let FRONT_FOR_TESTS = false; export function enableFrontForTests(v = true) { FRONT_FOR_TESTS = !!v; }
export function hasTargetModes(type) { return LOWEST_HP.has(type); }
export function isHealerType(type) { const A = C.ANTS[type]; return !!(A && (A.heal || A.aura)); }
// the modes the chips offer on a level: Weakest + Carrier always, Healer when a healer/aura ant is in the waves, Heavy on boss levels (max 4)
export function modesForLevel(levelIndex) {
  const out = BASE_MODES.slice();
  if (levelAntTypes(levelIndex).some(isHealerType)) out.push('healer');
  if (C.isBossLevel(levelIndex)) out.push('strong');
  return out;
}
export function nextTargetMode(mode, list = BASE_MODES) { const k = list.indexOf(mode); return list[(k + 1) % list.length]; }
export function onTile(a, c, r) { return Math.floor(a.x / C.TILE) === c && Math.floor(a.y / C.TILE) === r; }
// v0.6 item 6: a Tractor lifting `lift` size classes can lift this ant (never a queen, never a flyer in the air)
export function liftable(a, lift) {
  const A = C.ANTS[a.type];
  return !A.boss && !a.flying && (C.SIZE_RANK[A.sizeClass] || 9) <= lift;
}
export function canHit(targets, flying) {
  return targets === 'both' || (targets === 'air') === !!flying;
}
// v0.7 D-T6: total damage of a tower at in-battle level `lvl` vs. the same tower at level 1 (power x rate):
// x2 / x3 / x4 / x5 / x6 for the damage towers (Gate 6.05 at L6; Laser 1.7 / 2.4 / 3.1 / 4.5 / 6.3). 0 for towers without damage
// upgrades (Fan, Glue, Perfume, Tractor). Shown as "x2 dmg" on the tower panel and the upgrade pop-up.
export function worldCardLevelCap(levelIndex) { const L = C.LEVELS[levelIndex]; const w = L && C.WORLDS.find((x) => x.id === L.world); return (w && w.cardLevelCap) || null; }
export const DAMAGE_UPGRADE_TOWERS = ['slingshot', 'spray', 'sound', 'ball', 'lizard', 'laser', 'zapper', 'gate', 'lava'];
export function upgradeGain(type, lvl, cardLevel = 1) {
  if (!DAMAGE_UPGRADE_TOWERS.includes(type)) return 0;
  const dps = (L) => towerStat(type, 'power', L, cardLevel) * (towerStat(type, 'rate', L, cardLevel) || 1)
    * (type === 'laser' ? 1 + (towerStat(type, 'heatMax', L, cardLevel) || 0) : 1); // Laser: at full heat
  const base = dps(1); return base > 0 ? dps(lvl) / base : 0;
}
export function isDamageCard(id) {
  const T = C.TOWERS[id];
  return T.kind === 'tower' && id !== 'fan' && T.targets !== 'air' && !T.nearTrail;
}

// ---------- tower stats (all numbers come from C.TOWERS) ----------
export function towerStat(type, key, lvl = 1, cardLevel = 1) {
  if (type === 'ball' && key === 'ballRadius') return C.MARBLE_R;
  const T = C.TOWERS[type];
  let v = T.stats && key in T.stats ? T.stats[key] : T[key];
  if (v == null || typeof v !== 'number') return v == null ? null : v;
  v = applyCardSteps(T, key, v, cardLevel);
  if (key === coreStatKey(type)) v *= cardPowerQ(cardLevel); // v0.8.6 EX1: Q(L)=1.08^(L-1) on the useful core stat, before battle steps
  const ups = T.upgrades || [];
  // v0.6 item 6 (Tractor): an in-battle `liftSize` step ADDS a size class; if the card already lifts every size (card L8+),
  // that step raises the rate instead (`rateIfMaxLift`).
  const cardLift = type === 'tractor' ? applyCardSteps(T, 'liftSize', T.liftSize, cardLevel) : 0;
  for (let i = 0; i < lvl - 1 && i < ups.length; i++) {
    const u = ups[i];
    if (key === 'liftSize') { if (u.liftSize != null && cardLift < C.LIFT_MAX) v += u.liftSize; continue; }
    if (key === 'rate' && u.rateIfMaxLift != null && cardLift >= C.LIFT_MAX) v *= u.rateIfMaxLift;
    if (u[key] != null) v *= u[key];
  }
  if (key === 'liftSize') v = Math.min(C.LIFT_MAX, Math.round(v));
  if (type === 'moosie') {
    if (key === 'burpSlow') return lvl >= 4 ? 0.4 : v;
    if (key === 'burpSlowTime') return lvl >= 4 ? 2.0 : v;
    if (key === 'satietySpeed') return lvl >= 4 ? 0.06 : v;
    if (key === 'satietyMax') v = Math.round(v);
  }
  if (key === 'slow' || (key === 'power' && T.powerFmt === 'pct')) v = Math.min(C.SLOW_CAP, v);
  if (key === 'chain') v = Math.round(v);
  return v;
}
// v0.5 items 5/5b: card levels L2..L10 apply the tower's own step sequence (C.TOWERS[x].cardUpgrades, from tuning.json):
// step i (to level i+2) = { stat: amount }; range adds tiles, every other key adds a fraction (+0.10 = +10%).
export function applyCardSteps(T, key, v, cardLevel = 1) {
  const steps = T.cardUpgrades || [];
  for (let i = 0; i < cardLevel - 1 && i < steps.length; i++) {
    const a = steps[i][key]; if (a == null) continue;
    v = key === 'range' ? v + a * C.TILE : key === 'liftSize' ? Math.min(C.LIFT_MAX, v + a) : v * (1 + a);
  }
  return v;
}
// what the NEXT card level (fromLevel -> fromLevel + 1) changes, for the Cards / Shop info panel
export function cardUpgradeDiff(type, fromLevel) {
  const step = (C.TOWERS[type].cardUpgrades || [])[fromLevel - 1];
  if (!step || fromLevel >= C.MAX_CARD_LEVEL) return [];
  return Object.keys(step).map((key) => ({ key, label: statLabel(type, key), amount: step[key], from: towerStat(type, key, 1, fromLevel), to: towerStat(type, key, 1, fromLevel + 1) }));
}
// what the next in-battle upgrade (fromLvl -> fromLvl + 1) changes: only the keys listed in the config entry
export function upgradeDiff(type, fromLvl, cardLevel = 1) {
  const up = (C.TOWERS[type].upgrades || [])[fromLvl - 1];
  if (!up) return [];
  // v0.6: only what really changes (Tractor step 4 = lift size, or rate when the card already lifts every size)
  const keys = [...new Set(Object.keys(up).map((k) => (k === 'rateIfMaxLift' ? 'rate' : k)))];
  return keys.map((key) => ({ key, label: statLabel(type, key), from: towerStat(type, key, fromLvl, cardLevel), to: towerStat(type, key, fromLvl + 1, cardLevel) }))
    .filter((d) => d.from !== d.to);
}
export function statLabel(type, key) {
  const T = C.TOWERS[type];
  if (type === 'ball' && key === 'power') return 'Damage';
  if (type === 'ball' && key === 'rate') return 'Firing frequency';
  if (key === 'power') return T.powerLabel || 'Power';
  if (key === 'range') return T.rangeLabel || (T.place === 'path' ? 'Area' : 'Range');
  return C.STAT_LABELS[key] || key;
}
const CORE_KEY = { glue: 'stickTime', tractor: 'rate', fan: 'power' };
export function coreStatKey(type) { return CORE_KEY[type] || 'power'; }
export function cardPowerQ(cardLevel) { return Math.pow(1.08, Math.max(0, (cardLevel || 1) - 1)); }
// How much bigger a rolling marble is drawn as its damage rises. The base lives in stats.power, not on the tower object.
export function marbleDrawScale(power) {
  const base = (C.TOWERS.ball.stats && C.TOWERS.ball.stats.power) || 16;
  const p = Number.isFinite(power) ? power : base;
  return Math.max(1, Math.min(1.35, Math.pow(Math.max(p, 0) / base, 0.25)));
}
// v0.4.1: every range is shown as the radius of its on-screen circle in map cells (1 tile = C.TILE px), the same unit Yair measures in
export function rangeTiles(type, px) {
  return px / C.TILE;
}
const r1 = (v) => (Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1));
export function formatStat(type, key, v) {
  const T = C.TOWERS[type];
  if (v == null) return key === 'rate' ? 'always on' : '-';
  if (key === 'power') return T.powerFmt === 'pct' ? `${Math.round(v * 100)}%` : r1(v);
  if (key === 'rate') return v >= 1 ? `${v.toFixed(1)}/s` : `1 per ${(1 / v).toFixed(1)}s`;
  if (key === 'range') return T.place === 'path' && type !== 'moosie' ? 'its tile' : `${type === 'moosie' ? Number(rangeTiles(type, v).toFixed(3)) : rangeTiles(type, v).toFixed(1)} tiles`; // v0.6 item 3: on-path items cover their own tile
  if (key === 'burpRadius') return `${v.toFixed(1)} tiles`;
  if (key === 'swallowMul') return `${r1(v)}x`;
  if (key === 'satietyMax') return String(Math.round(v));
  if (key === 'liftSize') return C.LIFT_NAMES[v] || String(v);
  if (key === 'slow') return `${Math.round(v * 100)}%`;
  if (key === 'ballRadius') return `${((2 * v) / C.TILE).toFixed(2)} tiles`; // diameter, in trail tiles
  if (key === 'cloudRadius' || key === 'chainRange') return `${(v / C.TILE).toFixed(1)} tiles`;
  if (key === 'heatMax') return `+${Math.round(v * 100)}%`;
  if (key === 'chain') return `${v} jumps`;
  if (/Time$/.test(key) || key === 'stagger') {
    // One decimal hides a real step: boombox stagger 0.18s -> 0.23s both used to read "0.2s".
    const one = Number(v.toFixed(1));
    return `${(Math.abs(v - one) > 0.001 ? v.toFixed(2) : one.toFixed(1))}s`;
  }
  return r1(v);
}

export const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // right, down, left, up
// every trail tile of a route, in walking order (expands the compressed waypoints; off-board entry points are skipped)
export function routeTileSeq(wps) {
  const out = []; const push = (c, r) => { const l = out[out.length - 1]; if (!l || l[0] !== c || l[1] !== r) out.push([c, r]); };
  for (let i = 0; i < wps.length; i++) {
    const b = [Math.round(wps[i][0]), Math.round(wps[i][1])];
    if (!i) { push(b[0], b[1]); continue; }
    const a = out[out.length - 1]; const sx = Math.sign(b[0] - a[0]), sy = Math.sign(b[1] - a[1]);
    let c = a[0], r = a[1]; while (c !== b[0] || r !== b[1]) { c += sx; r += sy; push(c, r); }
  }
  return out.filter(([c, r]) => c >= 0 && r >= 0 && c < C.GRID_COLS && r < C.GRID_ROWS);
}
// unit vector from (x, y) toward the board centre (true angle unless aim.snap)
export function aimVector(x, y, aim = C.BATTLE.aim) {
  const cx = C.GRID_COLS * C.TILE / 2, cy = C.GRID_ROWS * C.TILE / 2;
  let vx = cx - x, vy = cy - y; if (!vx && !vy) vx = 1;
  if (aim && aim.snap) { const [sx, sy] = DIRS[dirFromVec(vx, vy)]; return { ax: sx, ay: sy }; }
  const l = Math.hypot(vx, vy); return { ax: vx / l, ay: vy / l };
}
export function dirFromVec(dx, dy) { return Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 0 : 2) : (dy >= 0 ? 1 : 3); }

// ---------- path ----------
export class Path {
  constructor(tilePts) {
    this.pts = tilePts.map(([c, r]) => ({ x: (c + 0.5) * C.TILE, y: (r + 0.5) * C.TILE }));
    this.cum = [0];
    for (let i = 1; i < this.pts.length; i++) {
      const a = this.pts[i - 1], b = this.pts[i];
      this.cum.push(this.cum[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
    }
    this.length = this.cum[this.cum.length - 1];
    this.tiles = new Set();
    for (let d = 0; d <= this.length; d += 4) {
      const p = this.at(d);
      const c = Math.floor(p.x / C.TILE), r = Math.floor(p.y / C.TILE);
      if (c >= 0 && r >= 0 && c < C.GRID_COLS && r < C.GRID_ROWS) this.tiles.add(c + ',' + r);
    }
  }
  at(d) {
    d = Math.max(0, Math.min(this.length, d));
    let i = 1;
    while (i < this.cum.length - 1 && this.cum[i] < d) i++;
    const a = this.pts[i - 1], b = this.pts[i];
    const seg = this.cum[i] - this.cum[i - 1] || 1;
    const t = (d - this.cum[i - 1]) / seg;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, dx: (b.x - a.x) / seg, dy: (b.y - a.y) / seg };
  }
  nearestD(x, y) {
    let best = 0, bd = Infinity;
    for (let d = 0; d <= this.length; d += 2) {
      const p = this.at(d); const q = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (q < bd) { bd = q; best = d; }
    }
    return { d: best, dist: Math.sqrt(bd) };
  }
  isPathTile(c, r) { return this.tiles.has(c + ',' + r); }
}

// v0.7.7 splitInto geometry / guard (see Battle.splitAnt)
export const SPLIT_BACK = 3, SPLIT_STEP = 7, MAX_SPLIT_DEPTH = 1;
// ---------- waves ----------
const SPACING = { small: 0.45, worker: 1, big: 1.6, gasmask: 1, armored: 1.5, flyer: 0.8, sprinter: 0.9, heavy: 1.7, queen: 1, queen2: 1,
  small_gasmask: 0.45, small_armed: 0.6, small_fly: 0.5, greasy: 1.1, mama: 1.6, queen3: 1, nurse: 1.5, queen4: 1, drone: 0.8, queen6: 1, shieldbearer: 1.2, queen7: 1, sugarcube: 1.25, queen8: 1,
  black_small: 0.4, black_worker: 0.85, black_flyer: 0.7 }; // v0.8.13 black variants; explicit waves carry their own interval
export function generateWaves(levelIndex, levels = C.LEVELS) {
  const L = levels[levelIndex];
  if (L.waves) return L.waves.map((groups) => expandGroups(groups, L.interval || 1));
  const rng = mulberry32(1000 + levelIndex * 7919);
  const waves = [];
  for (let i = 0; i < L.waveCount; i++) {
    const n = i + 1;
    const pool = L.mix.filter((m) => (m.from || 1) <= n);
    const total = pool.reduce((s, m) => s + m.w, 0);
    const count = Math.round(L.base + L.growth * i);
    const list = [];
    let t = 0;
    for (let k = 0; k < count; k++) {
      let r = rng() * total, type = pool[0].type;
      for (const m of pool) { r -= m.w; if (r <= 0) { type = m.type; break; } }
      const reps = type === 'small' || type === 'small_gasmask' || type === 'small_fly' || type === 'black_small' ? 2 : 1;
      for (let j = 0; j < reps; j++) { list.push({ t, type }); t += L.interval * SPACING[type] * (j < reps - 1 ? 0.5 : 1); }
    }
    if (L.special && L.special[n]) {
      let t2 = t;
      for (const g of L.special[n]) {
        t2 += g.delay || 0;
        for (let j = 0; j < g.count; j++) { list.push({ t: t2, type: g.type }); t2 += g.interval; }
      }
    }
    list.sort((a, b) => a.t - b.t);
    waves.push(list);
  }
  return waves;
}
function expandGroups(groups, interval) {
  const list = []; let t = 0;
  for (const g of groups) { t += g.delay || 0; for (let j = 0; j < g.count; j++) { list.push({ t, type: g.type }); t += g.interval || interval; } }
  return list;
}
export function levelAntTypes(levelIndex) {
  const s = new Set();
  for (const w of generateWaves(levelIndex)) for (const e of w) s.add(e.type);
  return [...s];
}

// food that comes back when a carrier dies on the way home
export function foodReturned(carrying, progress, R = C.BATTLE.foodReturn) {
  const f = R.mode === 'distance' ? R.distMin + (R.distMax - R.distMin) * Math.max(0, Math.min(1, progress)) : R.fixed;
  let v = carrying * f;
  if (R.rounding === 'floor') v = Math.floor(v + 1e-9); else if (R.rounding === 'round') v = Math.round(v);
  return Math.round(v * 1000) / 1000;
}

// ---------- battle ----------
let NEXT_ID = 1;
export class Battle {
  /**
   * opts: { levelIndex, deck: [cardIds], bonusTypes: [ids], bonusStock: {id:n}, cardLevels: {id:L}, seed, battleCfg, onBonusUsed }
   */
  constructor(opts) {
    this.cfg = { ...C.BATTLE, ...(opts.battleCfg || {}) };
    this.cfg.foodReturn = { ...C.BATTLE.foodReturn, ...((opts.battleCfg || {}).foodReturn || {}) };
    this.cfg.rescue = { ...C.BATTLE.rescue, ...((opts.battleCfg || {}).rescue || {}) }; // v0.7.4 M2 (flag: rescue.on, default off)
    this.levelIndex = opts.levelIndex;
    this.level = C.LEVELS[opts.levelIndex];
    this.specialsOn = opts.specials !== undefined ? !!opts.specials : C.TUNING.specials !== false; // v0.8.2 M7a: tuning.json "specials" (default true); opts.specials overrides (tests, A13b)
    this.mapId = opts.mapId || this.level.map;
    this.map = C.MAPS[this.mapId];
    const parsed0 = parseMap(this.map, C.GRID_COLS, 12); // source maps are the released 10x12
    const shift = (rt) => rt.map(([c, r]) => [c, r + 1]); // LY1: translate resolved routes, including the 0.6-tile walk-in
    const parsed = { routes: parsed0.routes.map(shift), props: (parsed0.props || []).map((p) => ({ ...p, r: p.r + 1 })) };
    this.routes = parsed.routes.map((r) => new Path(r));
    this.path = this.routes[0];
    this.props = parsed.props;
    this.pathTiles = new Set(); for (const rt of this.routes) for (const t of rt.tiles) this.pathTiles.add(t);
    // v0.5 item 2: trail connections between neighbouring tiles (both ways) - used to find straight stretches of trail
    this.trailEdges = new Set();
    for (const wps of parsed.routes) { const seq = routeTileSeq(wps); for (let i = 1; i < seq.length; i++) { const [a, b] = [seq[i - 1], seq[i]]; this.trailEdges.add(a + '>' + b); this.trailEdges.add(b + '>' + a); } }
    // tiles hidden under the ant nests, the cookie and kitchen props cannot be built on
    this.blocked = new Set();
    const ends = [];
    for (const rt of this.routes) { ends.push({ ...rt.pts[0], k: 0 }); ends.push({ ...rt.pts[rt.pts.length - 1], k: 1 }); }
    for (let c = 0; c < C.GRID_COLS; c++) for (let r = 0; r < C.GRID_ROWS; r++) {
      const x = (c + 0.5) * C.TILE, y = (r + 0.5) * C.TILE;
      if (ends.some((e) => Math.hypot(e.x - x, Math.max(e.y, 20) - y) < (e.k ? 36 : 30))) this.blocked.add(c + ',' + r);
    }
    for (const p of this.props) this.blocked.add(p.c + ',' + p.r);
    this.rng = mulberry32(opts.seed ?? 12345);
    this.deck = opts.deck.slice(0, this.cfg.deckSize);
    // v0.7 D-P4 (Should, S3 passed): per-world card-level cap - in battle a card acts as at most worlds[w].cardLevelCap (W1 4, W2 6)
    this.cardLevelCap = null; // v0.8.6 UC1: owned card level applies in every world. No world cap.
    this.cardLevels = { ...(opts.cardLevels || {}) };
    this.bonusTypes = (opts.bonusTypes || []).slice(0, this.cfg.bonusTypesToBring);
    this.bonusStock = { ...(opts.bonusStock || {}) };
    this.bonusUsesLeft = this.cfg.maxBonusUses;
    this.dia = { crumbs: 0, boosters: 0, per: {} }; // v0.3: diamond purchases made in THIS battle (escalating prices reset every battle)
    this.waves = generateWaves(opts.levelIndex);
    this.time = 0;
    this.crumbs = this.cfg.startCrumbs;     // battle-only currency
    this.crumbsEarned = 0;
    this.cardsPlayed = 0;
    this.rerolls = 0;                        // v0.5 item 17: redraws this battle (the price resets every battle)
    this.foodStored = this.cfg.foodHP;
    this.foodDelivered = 0;
    this.ants = []; this.towers = []; this.projectiles = []; this.clouds = []; this.balls = [];
    this.pending = [];
    this.nextWave = 0;
    this.nextWaveAt = this.cfg.firstWaveDelay;
    this.routeCounter = 0;
    this.freezeUntil = -1;
    this.decoy = null; this.planes = null;
    this.events = [];
    this.pieces = []; this.rescueScale = 1; this.pieceId = 1; // v0.7.4 M2: dropped crumbs; rescueScale = game speed, so a piece lives `window` seconds of WALL time at any speed
    this.stats = { kills: 0, spawned: 0, byType: {}, stolen: 0, returned: 0, lostOnWay: 0, killHp: 0 };
    const blank = () => ({ dmg: 0, kills: 0, overkill: 0 });
    this.bySource = { swatter: blank(), bomb: blank(), plane: blank(), other: blank() };
    this.rushT = 0; this.rushFrac = 0;
    this.result = null;            // 'win' | 'lose'
    this.paused = false;           // while paused, every player action and the clock are blocked
    this.onBonusUsed = opts.onBonusUsed || null;
    this.picks = [];
    this.dealHand();
  }

  // v0.7 D-R1/D-R2: a full hand (start of battle and every redraw). Distinct cards when the deck allows it; while no card has been
  // played yet, the hand holds >= openingDamageCards damage cards (when the deck has that many): draw those first, then the rest.
  dealHand() {
    const n = this.cfg.visiblePicks, hand = [];
    if (this.cfg.distinctHand) {
      const ids = [...new Set(this.deck)];
      const take = (pool) => { const id = pool[Math.floor(this.rng() * pool.length) % pool.length]; hand.push(id); ids.splice(ids.indexOf(id), 1); };
      if (this.cardsPlayed === 0 && this.cfg.openingDamageCards) {
        for (let k = 0; k < this.cfg.openingDamageCards && hand.length < n; k++) { const dmg = ids.filter(isDamageCard); if (!dmg.length) break; take(dmg); }
      }
      while (hand.length < n && ids.length) take(ids);
      while (hand.length < n) hand.push(this.draw()); // deck smaller than the hand: repeats are unavoidable
      for (let i = hand.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [hand[i], hand[j]] = [hand[j], hand[i]]; }
    } else {
      for (let i = 0; i < n; i++) hand.push(this.draw());
    }
    if (this.cfg.guaranteeDamageOpening && this.cardsPlayed === 0) {
      const dmg = this.deck.filter(isDamageCard);
      if (dmg.length && !hand.some(isDamageCard)) hand[0] = dmg[Math.floor(this.rng() * dmg.length)];
    }
    this.picks = hand;
  }
  // v0.7 D-R1: the card that replaces a played one differs from the two still in the hand (when the deck allows it)
  drawReplacement(pickIndex) {
    if (!this.cfg.distinctHand) return this.draw();
    const others = this.picks.filter((_, i) => i !== pickIndex);
    const pool = [...new Set(this.deck)].filter((id) => !others.includes(id));
    return pool.length ? pool[Math.floor(this.rng() * pool.length) % pool.length] : this.draw();
  }

  draw() { return this.deck[Math.floor(this.rng() * this.deck.length)]; }
  get nextCardCost() { return cardCost(this.cardsPlayed, this.cfg); }
  get totalWaves() { return this.waves.length; }
  get foodLeft() { return this.foodStored; }
  get perfect() { return this.result === 'win' && this.stats.stolen === 0 && this.foodStored >= this.cfg.foodHP; }
  route(a) { return this.routes[a.ri || 0]; }
  isPathTile(c, r) { return this.pathTiles.has(c + ',' + r); }
  nearestOnTrail(x, y) {
    let best = null;
    this.routes.forEach((rt, ri) => { const n = rt.nearestD(x, y); if (!best || n.dist < best.dist) best = { ...n, ri }; });
    return best;
  }
  emit(e) { this.events.push(e); if (this.events.length > 400) this.events.splice(0, 200); }

  // ----- waves -----
  startWave() {
    if (this.nextWave >= this.waves.length) return false;
    const w = this.waves[this.nextWave];
    let last = 0;
    for (const e of w) { this.pending.push({ t: this.time + e.t, type: e.type }); last = Math.max(last, e.t); }
    this.nextWave++;
    this.nextWaveAt = this.time + last + this.cfg.waveGap;
    this.emit({ type: 'wave', n: this.nextWave });
    return true;
  }
  callWaveEarly() {
    if (this.result || this.paused || this.nextWave >= this.waves.length) return 0;
    const skipped = Math.max(0, this.nextWaveAt - this.time);
    const bonus = Math.floor(skipped * this.cfg.earlyCallBonusPerSec);
    this.addCrumbs(bonus);
    this.startWave();
    return bonus;
  }
  addCrumbs(n) { this.crumbs += n; this.crumbsEarned += n; }

  spawn(type, d = 0, ri = null, opt = {}) {
    if (type === 'dropcarrier') {
      if (this.ants.some((q) => q.dropper && !q.dead) || this.time - (this.lastDrop ?? -99) < 12) return null;
      this.lastDrop = this.time;
    }
    const a = C.ANTS[type];
    if (!a) return null;
    const hp = Math.round(a.hp * (this.level.hpMul || 1));
    if (ri == null) ri = this.routeCounter++ % this.routes.length;
    const ant = { id: NEXT_ID++, type, ri, hp, maxHp: hp, armor: a.armor, d, speed: a.speed, flying: !!a.flying,
      gasImmune: !!a.gasImmune, weight: a.weight, size: a.size, state: 'go', carrying: 0, trips: 0, waitT: 0, slow: 0, stunT: 0, charmT: 0, charmD: 0,
      plantSlow: 0, plantSlowT: 0, spawnT: a.spawn ? a.spawn.every : 0, healCd: 0, healFx: 0, shield: 0, shieldMax: 0, shieldT: 99, dead: false, x: 0, y: 0, born: this.time, hitFlash: 0, dir: 1 };
    const p = this.routes[ri].at(Math.max(0, Math.min(d, this.routes[ri].length - 0.01))); ant.x = p.x; ant.y = p.y;
    if (a.shield && a.shield.pts > 0) { ant.shieldMax = ant.shield = Math.round(a.shield.pts * (this.level.hpMul || 1)); }
    if (opt.budget) { ant.budgeted = true; ant.hp0 = ant.hp + (ant.shield || 0); this.budgetHp = (this.budgetHp || 0) + ant.hp0; }
    if (type === 'dropcarrier') this.armDropper(ant);
    this.ants.push(ant);
    this.stats.spawned++;
    return ant;
  }
  armDropper(ant) {
    const rt = this.routes[ant.ri];
    const d = rt.length * (0.2 + this.rng() * 0.6);
    const p = rt.at(d);
    ant.dropper = true; ant.dropD = d; ant.dropX = p.x; ant.dropY = p.y;
    ant.fx = p.x - 120; ant.fy = p.y - 30; ant.tx = p.x + 140; ant.ty = p.y - 30; ant.flight = 0; ant.dropped = false;
    ant.x = ant.fx; ant.y = ant.fy;
  }
  spawnCrate(src) {
    const hp = Math.round(C.ANTS.worker.hp * 2 * (this.level.hpMul || 1));
    const c = { id: NEXT_ID++, type: 'crate', crate: true, flying: false, hp, maxHp: hp, armor: 0, dead: false, x: src.dropX, y: src.dropY, d: src.dropD, ri: src.ri, unpack: 0.8, speed: 0, state: 'go', size: 1, born: this.time, hitFlash: 0, stunT: 0, budgeted: true, hp0: hp, shield: 0 };
    this.budgetHp = (this.budgetHp || 0) + hp;
    this.ants.push(c);
  }
  progress() { return this.budgetHp ? Math.max(0, Math.min(1, (this.resolvedHp || 0) / this.budgetHp)) : 0; }

  // v0.8.2 M7a: the ONLY way sim.js reads a tower's special: the params when it is active (world >= 6, card level >= 5, flag on), else null
  spec(tw) { return this.specialsOn && tw && tw.stat && C.specialActive(tw, this.level) ? C.TOWERS[tw.type].special.params : null; }

  damage(ant, dmg, opt = {}) {
    if (ant.dead || dmg <= 0) return 0;
    if (opt.gas && ant.gasImmune) { if (opt.fx !== false && this.rng() < 0.05) this.emit({ type: 'immune', x: ant.x, y: ant.y }); return 0; }
    const armorNow = ant.armor || 0;
    const hp0 = ant.hp, sh0 = ant.shield || 0;
    const real = applyArmor(dmg, ant.armor, opt.ignoreArmor);
    const armorBlocked = opt.ignoreArmor ? 0 : Math.max(0, dmg - real);
    let toHp = real;
    if (ant.shieldMax > 0) { // v0.8.1 M4: armor first (above), then the shield absorbs, the rest hits hp. ANY damage call (even after the shield broke) restarts the regen timer
      ant.shieldT = 0;
      if (ant.shield > 0) {
        const ab = Math.min(ant.shield, real); ant.shield -= ab; toHp -= ab; this.stats.shieldAbsorbed = (this.stats.shieldAbsorbed || 0) + ab;
        if (ant.shield <= 1e-9) { ant.shield = 0; this.stats.shieldBreaks = (this.stats.shieldBreaks || 0) + 1; this.emit({ type: 'shieldBreak', x: ant.x, y: ant.y, id: ant.id, ant: ant.type }); }
      }
    }
    ant.hitFlash = 0.12;
    if (toHp > 1e-12) { ant.hp -= toHp; if (ant.hp < 0) ant.hp = 0; if (ant.hp <= 0 && !ant.dead) this.kill(ant, opt.src); }
    const removed = Math.max(0, hp0 - ant.hp) + Math.max(0, sh0 - (ant.shield || 0));
    this.noteHit(opt.src, removed, ant, ant.dead ? Math.max(0, toHp - hp0) : 0);
    if (!opt.fx && armorNow > 0 && !opt.ignoreArmor) this.emit({ type: 'clang', x: ant.x, y: ant.y, armor: armorNow, armorBlocked, src: opt.src && opt.src.type });
    return real;
  }
  kill(ant, src) {
    ant.dead = true;
    // v0.7.7: a child dropped by a splitting ant (Brood Ant) pays 0 crumbs and is not an 'ant beaten' (no kills coin, no byType): anti-farming
    const crumbs = ant.child || ant.crate ? 0 : C.crumbsFor(ant.type);
    this.addCrumbs(crumbs);
    if (this.rushT > 0 && crumbs > 0) { this.rushFrac = (this.rushFrac || 0) + crumbs * (C.BONUSES.rush.mul || 0.2); const extra = Math.floor(this.rushFrac); this.rushFrac -= extra; if (extra) this.addCrumbs(extra); }
    if (ant.child) this.stats.childKills = (this.stats.childKills || 0) + 1;
    else { this.stats.kills++; this.stats.byType[ant.type] = (this.stats.byType[ant.type] || 0) + 1; }
    if (!ant.crate) this.stats.killHp = (this.stats.killHp || 0) + (ant.maxHp || 0); // v0.8.12 Kill Reward: max HP of eliminated ants
    if (ant.carrying > 0 && this.cfg.rescue && this.cfg.rescue.on) { // v0.7.4 M2: `auto` of the piece comes back at once, the rest (`tap - auto`) stays on the trail as a piece to tap
      const R = this.cfg.rescue, auto = Math.round(ant.carrying * R.auto * 1000) / 1000, bonus = Math.round(ant.carrying * (R.tap - R.auto) * 1000) / 1000;
      this.stats.lostOnWay += ant.carrying - auto;
      if (auto > 0) { this.foodStored = Math.min(this.cfg.foodHP, this.foodStored + auto); this.stats.returned += auto; this.emit({ type: 'foodReturn', x: ant.x, y: ant.y, n: auto, of: ant.carrying }); }
      if (bonus > 0) this.dropPiece(ant.x, ant.y, bonus);
      ant.carrying = 0;
    } else if (ant.carrying > 0) {
      const rt = this.route(ant);
      const back = foodReturned(ant.carrying, ant.d / rt.length, this.cfg.foodReturn);
      this.stats.lostOnWay += ant.carrying - back;
      if (back > 0) { this.foodStored = Math.min(this.cfg.foodHP, this.foodStored + back); this.stats.returned += back; this.emit({ type: 'foodReturn', x: ant.x, y: ant.y, n: back, of: ant.carrying }); }
      ant.carrying = 0;
    }
    this.emit({ type: 'kill', x: ant.x, y: ant.y, ant: ant.type, crumbs, src: src && src.type, ...(src && src.type === 'swatter' ? { ref: ant } : {}) }); // ref: the view keeps the swatted ant visible until the slap frame (v0.7.3)
    if (src && src.type === 'lizard') src.chew = src.stat('chewTime');
    if (src && src.type === 'moosie' && !src._burping) {
      src.satiety = Math.min(src.stat('satietyMax'), (src.satiety || 0) + 1);
      src.satietyT = src.stat('satietyReset');
    }
    this.splitAnt(ant);
  }
  noteHit(src, removed, ant, over) {
    if (!src || removed <= 0) return;
    const bucket = src.rec || (src.type === 'swatter' ? this.bySource.swatter : src.type === 'bomb' ? this.bySource.bomb : src.type === 'plane' ? this.bySource.plane : this.bySource.other);
    bucket.dmg += removed;
    if (ant.dead && !ant.child && !ant.crate && !ant._credited) { ant._credited = true; bucket.kills++; bucket.overkill += over || 0; }
    if (ant.budgeted) { const room = Math.max(0, (ant.hp0 || 0) - (ant.creditedHp || 0)); const add = Math.min(room, removed); ant.creditedHp = (ant.creditedHp || 0) + add; this.resolvedHp = (this.resolvedHp || 0) + add; }
  }
  // v0.7.7 splitInto (tuning.json ants[].splitInto = { type, count }): a dying ant drops `count` children of `type` on its own route, behind it
  // (d - 3 - 7k, k = 0..count-1; where that would fall off the nest end the child goes the same distance AHEAD instead, so no two children stack).
  // Children pay 0 crumbs (kill()), do not count as kills, start at full hp x hpMul, walk the normal 'go' state, and NEVER split (child flag + MAX_SPLIT_DEPTH).
  splitAnt(ant) {
    const SP = C.ANTS[ant.type].splitInto;
    if (!SP || ant.child || (ant.gen || 0) >= MAX_SPLIT_DEPTH || !(SP.count > 0) || !C.ANTS[SP.type] || ant.splitDone) return [];
    ant.splitDone = true; // at most once per ant, even if kill() ran twice
    const len = this.routes[ant.ri].length, kids = [];
    for (let k = 0; k < SP.count; k++) {
      const off = SPLIT_BACK + k * SPLIT_STEP;
      let d = ant.d - off; if (d < 0) d = Math.min(len - 0.01, ant.d + off);
      const c = this.spawn(SP.type, Math.max(0, d), ant.ri);
      c.child = true; c.gen = (ant.gen || 0) + 1; c.parentId = ant.id; kids.push(c);
    }
    this.stats.splitSpawned = (this.stats.splitSpawned || 0) + kids.length;
    this.emit({ type: 'split', x: ant.x, y: ant.y, ant: ant.type, kids: kids.map((c) => ({ id: c.id, x: c.x, y: c.y })) });
    return kids;
  }
  // ----- v0.7.4 M2: rescue the crumb (flag cfg.rescue.on; default off = v0.7.3's automatic 40%) -----
  dropPiece(x, y, bonus) {
    const R = this.cfg.rescue;
    const near = this.pieces.find((q) => Math.hypot(q.x - x, q.y - y) <= R.mergeRadius);
    if (near) { // piles merge: bonuses add, the timer restarts (= the later of the two), the pile sits between them (weighted)
      const w = near.bonus + bonus; near.x = (near.x * near.bonus + x * bonus) / w; near.y = (near.y * near.bonus + y * bonus) / w;
      near.bonus = Math.round(w * 1000) / 1000; near.left = R.window; near.total = R.window; near.n++;
      this.emit({ type: 'pieceDrop', id: near.id, x: near.x, y: near.y, bonus: near.bonus, merged: true });
      return near;
    }
    const q = { id: this.pieceId++, x, y, bonus, left: R.window, total: R.window, n: 1, born: this.time };
    this.pieces.push(q); this.emit({ type: 'pieceDrop', id: q.id, x, y, bonus, merged: false });
    return q;
  }
  pieceAt(x, y, radius = this.cfg.rescue.radius) {
    let best = null, bd = radius;
    for (const q of this.pieces) { const d = Math.hypot(q.x - x, q.y - y); if (d <= bd) { bd = d; best = q; } }
    return best;
  }
  // tap / sweep: adds the piece's bonus to the cookie (never above foodHP) and removes it. Returns false when there is no such piece (double-collect), or paused / over.
  collectPiece(id, auto = false) {
    if (this.result && !auto) return false;
    if (this.paused && !auto) return false;
    const i = this.pieces.findIndex((q) => q.id === id); if (i < 0) return false;
    const q = this.pieces[i]; this.pieces.splice(i, 1);
    const gain = Math.min(q.bonus, Math.max(0, this.cfg.foodHP - this.foodStored));
    this.foodStored += gain; this.stats.returned += gain; this.stats.lostOnWay -= gain; this.stats.rescued = (this.stats.rescued || 0) + gain;
    this.emit({ type: 'pieceCollect', id: q.id, x: q.x, y: q.y, n: q.bonus, gain, auto });
    return true;
  }
  threat(a) { return a.state === 'go' ? a.d : this.route(a).length * 2 - a.d; }

  // ----- cards -----
  tileInfo(c, r) {
    if (c < 0 || r < 0 || c >= C.GRID_COLS || r >= C.GRID_ROWS) return { valid: false };
    const onPath = this.isPathTile(c, r);
    if (this.blocked.has(c + ',' + r)) return { valid: false };
    const tower = this.towers.find((t) => t.c === c && t.r === r) || null;
    return { valid: true, onPath, tower };
  }
  touchesTrail(c, r) {
    for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) if ((dc || dr) && this.isPathTile(c + dc, r + dr)) return true;
    return false;
  }
  canPlay(pickIndex, c, r) {
    const card = this.picks[pickIndex];
    if (!card || this.result) return { ok: false, why: 'none' };
    if (this.paused) return { ok: false, why: 'paused' };
    if (this.crumbs < this.nextCardCost) return { ok: false, why: 'crumbs' };
    const ti = this.tileInfo(c, r);
    if (!ti.valid) return { ok: false, why: 'tile' };
    if (ti.tower) {
      if (ti.tower.type === card && ti.tower.lvl < this.cfg.maxInBattleLevel) {
        // Spend nothing when the step cannot change a stat (a cap ate the whole upgrade).
        if (!upgradeDiff(card, ti.tower.lvl, ti.tower.cardLevel).length) return { ok: false, why: 'noeffect' };
        return { ok: true, upgrade: true, tower: ti.tower };
      }
      return { ok: false, why: ti.tower.type === card ? 'max' : 'occupied' };
    }
    const T = C.TOWERS[card];
    if (T.place === 'path' && !ti.onPath) return { ok: false, why: 'needPath' };
    if (T.place === 'side' && ti.onPath) return { ok: false, why: 'needSide' };
    if (T.nearTrail && !this.touchesTrail(c, r)) return { ok: false, why: 'needNearTrail' };
    return { ok: true, upgrade: false };
  }
  // v0.8.1 M8: how far the in-battle upgrades reach this battle (towers on the board now by level, highest level per tower type, crumbs spent placing vs upgrading)
  upgradeReach() {
    const byType = {}; let l1 = 0, l2 = 0, l3 = 0;
    for (const t of this.towers) { byType[t.type] = Math.max(byType[t.type] || 0, t.lvl); if (t.lvl <= 1) l1++; else if (t.lvl === 2) l2++; else l3++; }
    return { towers: this.towers.length, l1, l2, l3p: l3, byType, placed: this.stats.placed || 0, upgrades: this.stats.upgrades || 0, crumbsPlace: this.stats.crumbsPlace || 0, crumbsUpgrade: this.stats.crumbsUpgrade || 0 };
  }
  playCard(pickIndex, c, r) {
    const chk = this.canPlay(pickIndex, c, r);
    if (!chk.ok) return chk;
    const card = this.picks[pickIndex];
    const cost = this.nextCardCost;
    this.crumbs -= cost;
    this.cardsPlayed++;
    let tower, diff = null;
    if (chk.upgrade) {
      tower = chk.tower; diff = upgradeDiff(tower.type, tower.lvl, tower.cardLevel);
      tower.lvl++; if (C.TOWERS[tower.type].directional) this.computeRun(tower);
      this.stats.upgrades = (this.stats.upgrades || 0) + 1; this.stats.crumbsUpgrade = (this.stats.crumbsUpgrade || 0) + cost; // v0.8.1 M8: measurement only (no RNG)
      this.emit({ type: 'upgrade', x: tower.x, y: tower.y, lvl: tower.lvl, card, pick: pickIndex, cost, id: tower.id, diff });
    } else { tower = this.addTower(card, c, r); this.stats.placed = (this.stats.placed || 0) + 1; this.stats.crumbsPlace = (this.stats.crumbsPlace || 0) + cost; this.emit({ type: 'place', x: tower.x, y: tower.y, card, pick: pickIndex, cost, id: tower.id }); }
    this.picks[pickIndex] = this.drawReplacement(pickIndex);
    return { ok: true, upgrade: chk.upgrade, tower, cost, diff };
  }
  // v0.5 item 17: 3, 6, 9, 12 ... crumbs (rerollCost + rerolls * rerollStep), reset at the start of every battle.
  // v0.7 D-R3: the first `freeRedraws` redraws of a battle are free, then 3, 6, 9 ...
  get rerollPrice() { const f = this.cfg.freeRedraws || 0; return this.rerolls < f ? 0 : this.cfg.rerollCost + (this.rerolls - f) * (this.cfg.rerollStep || 0); }
  reroll() {
    const price = this.rerollPrice;
    if (this.crumbs < price || this.result || this.paused) return false;
    this.crumbs -= price; this.rerolls++;
    this.dealHand();
    return true;
  }
  // ----- v0.5 items 11/12: move a placed tower (1 diamond, charged by the game) / swap two placed towers (free) -----
  // placement rule of a tower type on a cell, ignoring which towers stand where
  placeRuleOk(type, c, r) {
    if (c < 0 || r < 0 || c >= C.GRID_COLS || r >= C.GRID_ROWS || this.blocked.has(c + ',' + r)) return false;
    const T = C.TOWERS[type], onPath = this.isPathTile(c, r);
    if (T.place === 'path' && !onPath) return false;
    if (T.place === 'side' && onPath) return false;
    if (T.nearTrail && !this.touchesTrail(c, r)) return false;
    return true;
  }
  canMoveTower(tw, c, r) {
    if (!tw || this.result || this.paused || !this.towers.includes(tw)) return false;
    if (tw.c === c && tw.r === r) return false;
    if (this.towers.some((o) => o.c === c && o.r === r)) return false;
    return this.placeRuleOk(tw.type, c, r);
  }
  // v0.7.4 M1: set / cycle a single-target tower's target mode (instant, free; per tower; not saved)
  get modeList() { return this._modeList || (this._modeList = modesForLevel(this.levelIndex)); }
  setTargetMode(tw, mode) { if (!hasTargetModes(tw.type) || !(this.modeList.includes(mode) || (mode === 'front' && FRONT_FOR_TESTS))) return false; tw.mode = mode; this.emit({ type: 'mode', id: tw.id, x: tw.x, y: tw.y, mode }); return true; }
  cycleTargetMode(tw) { return hasTargetModes(tw.type) && this.setTargetMode(tw, nextTargetMode(tw.mode, this.modeList)) ? tw.mode : null; }
  moveTower(tw, c, r) {
    if (!this.canMoveTower(tw, c, r)) return false;
    const from = { x: tw.x, y: tw.y };
    this.relocate(tw, c, r);
    this.emit({ type: 'move', id: tw.id, fx: from.x, fy: from.y, x: tw.x, y: tw.y });
    return true;
  }
  canSwapTowers(a, b) {
    if (!a || !b || a === b || this.result || this.paused) return false;
    return this.placeRuleOk(a.type, b.c, b.r) && this.placeRuleOk(b.type, a.c, a.r);
  }
  swapTowers(a, b) {
    if (!this.canSwapTowers(a, b)) return false;
    const ac = a.c, ar = a.r;
    this.relocate(a, b.c, b.r); this.relocate(b, ac, ar);
    this.emit({ type: 'swap', a: a.id, b: b.id, ax: a.x, ay: a.y, bx: b.x, by: b.y });
    return true;
  }
  relocate(tw, c, r) {
    tw.c = c; tw.r = r; tw.x = (c + 0.5) * C.TILE; tw.y = (r + 0.5) * C.TILE;
    this.setupTower(tw);
  }
  addTower(type, c, r) {
    const T = C.TOWERS[type];
    const x = (c + 0.5) * C.TILE, y = (r + 0.5) * C.TILE;
    const cl = this.cardLevels[type] || 1;
    const tower = { id: NEXT_ID++, type, c, r, x, y, lvl: 1, cardLevel: cl, cd: 0.3, chew: 0, anim: 0, aim: -Math.PI / 2, fireFx: 0, target: null, tick: 0,
      heat: 0, heatTarget: null, mode: 'weak', dir: 0, stuckSet: new Set(), charmSet: new Set(), roastSet: new Set(), balls: 0, bites: 0, satiety: 0, satietyT: 0, vortexT: 0, vortexCd: 0, rec: { dmg: 0, kills: 0, overkill: 0 },
      stat(key) { return towerStat(this.type, key, this.lvl, this.cardLevel); } };
    this.setupTower(tower);
    this.towers.push(tower);
    return tower;
  }
  // everything that depends on WHERE a tower stands (also after Move / Swap)
  setupTower(tower) {
    const T = C.TOWERS[tower.type];
    if (T.place === 'path') {
      const nd = this.nearestOnTrail(tower.x, tower.y); const p = this.routes[nd.ri].at(nd.d);
      tower.pathD = nd.d; tower.px = p.x; tower.py = p.y; tower.dirx = p.dx; tower.diry = p.dy;
      tower.routeD = this.routes.map((rt) => { const n = rt.nearestD(p.x, p.y); return n.dist < 24 ? n.d : null; });
    }
    if (T.directional) { this.aimTower(tower); this.computeRun(tower); }
  }
  // v0.5 items 2 + 10a (FEEDBACK-v0.3.0 item 4, final): a directional tower acts on the trail cell right next to it
  // (up / down / left / right), in the direction AWAY from the tower: tower -> that cell -> onward in a straight line while the
  // trail keeps going straight. It stops at a wall / turn. Two or more such cells: the LONGER straight run wins; tie -> the
  // one higher on the screen; still tied -> the left one. No trail cell next to it -> no direction (the marble does not roll,
  // the fan does not blow). v0.5 item 10b: the Fan uses exactly this direction.
  trailDirection(c, r) {
    let best = null;
    for (const [dx, dy] of DIRS) {
      const nc = c + dx, nr = r + dy;
      if (!this.isPathTile(nc, nr)) continue;
      let run = 1, cc = nc, cr = nr;
      while (run < 40 && this.trailEdges.has(cc + ',' + cr + '>' + (cc + dx) + ',' + (cr + dy))) { cc += dx; cr += dy; run++; }
      const cand = { dx, dy, run, nc, nr, ec: cc, er: cr };
      if (!best || run > best.run || (run === best.run && (nr < best.nr || (nr === best.nr && nc < best.nc)))) best = cand;
    }
    return best;
  }
  aimTower(tw) {
    const d = this.trailDirection(tw.c, tw.r);
    tw.trailDir = d; tw.hasLaunch = !!d;
    if (d) { tw.ax = d.dx; tw.ay = d.dy; tw.dir = dirFromVec(d.dx, d.dy); }
    else { tw.ax = 0; tw.ay = 0; tw.dir = 1; }
    // marble launch point = the edge between the tower cell and the trail cell
    tw.lx = tw.x + tw.ax * C.TILE / 2; tw.ly = tw.y + tw.ay * C.TILE / 2; tw.lc = d ? d.nc : tw.c; tw.lr = d ? d.nr : tw.r;
  }
  onTrailPx(px, py) { return this.isPathTile(Math.floor(px / C.TILE), Math.floor(py / C.TILE)); }
  computeRun(tw) {
    if (tw.type !== 'ball') return;
    const r = this.rollFor(tw); tw.runLen = r.len; tw.runStuck = false; tw.runTiles = r.tiles;
  }
  // roll of a marble at its spot: from the tower edge to the far wall of the last straight trail cell (minus the marble radius)
  rollFor(tw, lvl = tw.lvl) {
    const d = tw.trailDir;
    if (!d) return { len: 0, tiles: 0, stuck: true };
    const rad = C.MARBLE_R; // MB1: width is not a stat; every level uses the base radius
    return { len: Math.max(0, d.run * C.TILE - Math.min(rad, C.TILE / 2)), tiles: d.run, stuck: false };
  }
  // wind effect of a fan blowing along (wx, wy) on ants near (x, y): >0 = pushes ants back (good), <0 = speeds them up (bad)
  windScore(x, y, wx, wy, range) {
    let s = 0;
    for (const rt of this.routes) for (let d = 0; d <= rt.length; d += 10) { const p = rt.at(d); if (Math.hypot(p.x - x, p.y - y) <= range) s -= wx * p.dx + wy * p.dy; }
    return s;
  }

  // ----- bonuses -----
  canUseBonus(type) {
    return !this.result && !this.paused && this.bonusTypes.includes(type) && this.bonusUsesLeft > 0 && (this.bonusStock[type] || 0) > 0;
  }
  useBonus(type, x, y) {
    if (!this.canUseBonus(type)) return false;
    const B = C.BONUSES[type];
    this.bonusUsesLeft--; this.bonusStock[type]--;
    if (this.onBonusUsed) this.onBonusUsed(type);
    if (type === 'bomb') {
      for (const a of this.ants) if (!a.dead && !a.flying && Math.hypot(a.x - x, a.y - y) <= B.radius) this.damage(a, B.damage, { ignoreArmor: true, src: { type: 'bomb' } });
      this.emit({ type: 'bomb', x, y, r: B.radius });
    } else if (type === 'plane') {
      this.planes = this.routes.map((rt, ri) => ({ ri, d: rt.length + 60, x: 0, y: 0, dx: 0 }));
      this.planeHit = new Set();
      this.emit({ type: 'plane' });
    } else if (type === 'freeze') {
      this.freezeUntil = this.time + B.time;
      this.emit({ type: 'freeze' });
    } else if (type === 'rush') {
      this.rushT = B.time; this.rushFrac = this.rushFrac || 0;
      this.emit({ type: 'rush' });
    } else if (type === 'decoy') {
      const nd = this.nearestOnTrail(x, y); const p = this.routes[nd.ri].at(nd.d);
      this.decoy = { x: p.x, y: p.y, until: this.time + B.time, ds: this.routes.map((rt) => { const n = rt.nearestD(p.x, p.y); return n.dist < 50 ? n.d : null; }) };
      this.emit({ type: 'decoy', x: p.x, y: p.y });
    }
    return true;
  }
  get plane() { return this.planes && this.planes[0]; } // compatibility for older callers

  // ----- main update -----
  update(dt) {
    if (this.result || this.paused) return;
    this.time += dt;
    if (this.rushT > 0) { this.rushT -= dt; if (this.rushT <= 0) { this.rushT = 0; if ((this.rushFrac || 0) >= 0.5) this.addCrumbs(1); this.rushFrac = 0; } }
    const t = this.time;
    if (this.nextWave < this.waves.length && t >= this.nextWaveAt) this.startWave();
    if (this.pending.length) {
      const due = this.pending.filter((p) => p.t <= t);
      if (due.length) { this.pending = this.pending.filter((p) => p.t > t); for (const p of due) this.spawn(p.type, 0, null, { budget: true }); }
    }
    const frozen = t < this.freezeUntil;

    for (const a of this.ants) a.slow = 0;
    // v0.8.4 W7a: Shield Bearer aura. No bearers leaves armor at base minus shred, so W1-W6 results stay put.
    {
      const au = C.ANTS.shieldbearer && C.ANTS.shieldbearer.aura;
      const bearers = au ? this.ants.filter((x) => !x.dead && x.type === 'shieldbearer') : [];
      if (au && (bearers.length || this.ants.some((a) => a.auraArmor))) {
        for (const a of this.ants) {
          if (a.dead || !C.ANTS[a.type]) continue;
          const base = (C.ANTS[a.type].armor || 0) - (a.shred || 0);
          let bonus = 0;
          if (!C.ANTS[a.type].boss && bearers.length) {
            for (const b of bearers) {
              const dx = a.x - b.x, dy = a.y - b.y;
              if (dx * dx + dy * dy <= au.radius * au.radius) { bonus = au.armor; break; }
            }
          }
          let arm = base + bonus;
          if (C.ANTS[a.type].flying) arm = Math.min(arm, au.maxArmor || 2);
          a.armor = Math.max(0, arm);
          a.auraArmor = bonus;
        }
      }
    }
    // v0.7.8 nurse (tuning.json ants[].heal = { radius (tiles), pct (of the TARGET's max hp per pulse), every (s, cooldown after a pulse), bossMul (queen multiplier) }):
    // a nurse that is ready and has at least one hurt ant in range pulses once: every hurt ant within `radius` tiles regains pct x its max hp (a queen: x bossMul).
    // She never heals herself or another nurse (no stacking). A frozen nurse (Freeze booster) neither pulses nor recharges. No hurt ant in range: she stays ready.
    for (const h of this.ants) {
      if (!C.ANTS[h.type]) continue;
      const H = C.ANTS[h.type].heal; if (!H || h.dead) continue;
      h.healFx = Math.max(0, h.healFx - dt);
      if (frozen) continue;
      if (h.healCd > 0) { h.healCd = Math.max(0, h.healCd - dt); if (h.healCd > 0) continue; }
      const r2 = (H.radius * C.TILE) ** 2; const hit = [];
      for (const o of this.ants) { if (o === h || o.dead || !C.ANTS[o.type] || o.hp >= o.maxHp - 1e-6 || C.ANTS[o.type].heal) continue; const dx = o.x - h.x, dy = o.y - h.y; if (dx * dx + dy * dy <= r2) hit.push(o); }
      if (!hit.length) continue;
      let sum = 0; for (const o of hit) { const g = Math.min(o.maxHp - o.hp, o.maxHp * H.pct * (C.ANTS[o.type].boss ? (H.bossMul ?? 1) : 1)); o.hp += g; sum += g; }
      h.healCd = H.every; h.healFx = 0.5; this.stats.heals = (this.stats.heals || 0) + 1; this.stats.healed = (this.stats.healed || 0) + sum;
      this.emit({ type: 'heal', id: h.id, x: h.x, y: h.y, r: H.radius * C.TILE, n: hit.length, ids: hit.map((o) => o.id) });
    }
    // on-trail objects (auras)
    for (const tw of this.towers) {
      const T = C.TOWERS[tw.type];
      tw.anim += dt;
      if (T.place !== 'path' || tw.type === 'moosie') continue;
      if (tw.type === 'gate') tw.tick -= dt;
      let zapped = false;
      for (const a of this.ants) {
        if (a.dead || a.flying) continue;
        if (!onTile(a, tw.c, tw.r)) continue; // v0.6 item 3: an on-path item covers exactly its own square tile
        const boss = C.ANTS[a.type].boss;
        if (tw.type === 'glue') {
          a.slow = Math.max(a.slow, tw.stat('power'));
          if (!tw.stuckSet.has(a.id)) { tw.stuckSet.add(a.id); a.stunT = Math.max(a.stunT, tw.stat('stickTime') * (boss ? 0.3 : a.size >= C.ANT_SIZES.large ? 0.6 : 1)); this.emit({ type: 'stick', x: a.x, y: a.y }); } // large ants stick less
        } else if (tw.type === 'pheromone') {
          a.slow = Math.max(a.slow, tw.stat('slow'));
          this.damage(a, tw.stat('power') * dt, { ignoreArmor: true, src: tw });
          const rd = tw.routeD[a.ri];
          if (!boss && rd != null && !tw.charmSet.has(a.id) && a.state === 'go') { tw.charmSet.add(a.id); a.charmT = tw.stat('charmTime'); a.charmD = rd; this.emit({ type: 'charm', x: a.x, y: a.y, tx: tw.x, ty: tw.y }); }
        } else if (tw.type === 'lava') {
          // v0.4 item 7: Roasted Lava - slight slow + continuous damage for as long as the ant is on it
          a.slow = Math.max(a.slow, tw.stat('slow'));
          this.damage(a, tw.stat('power') * dt, { ignoreArmor: true, src: tw });
          if (!tw.roastSet.has(a.id)) { tw.roastSet.add(a.id); this.emit({ type: 'roast', x: a.x, y: a.y }); }
        } else if (tw.type === 'gate' && tw.tick <= 0) { this.damage(a, tw.stat('power'), { ignoreArmor: true, src: tw }); zapped = true; }
      }
      if (tw.type === 'gate' && tw.tick <= 0) { tw.tick = 1 / tw.stat('rate'); if (zapped) { tw.fireFx = 0.2; this.emit({ type: 'gateZap', x: tw.px, y: tw.py }); } }
    }
    // move ants
    for (const a of this.ants) {
      if (a.dead) continue;
      if (a.dropper) {
        if (!frozen && a.stunT <= 0) a.flight += dt / 4;
        const u = Math.max(0, Math.min(1, a.flight));
        a.x = a.fx + (a.tx - a.fx) * u; a.y = a.fy + (a.ty - a.fy) * u;
        if (!a.dropped && a.flight >= 0.42 && this.time - a.born >= 2) { a.dropped = true; this.spawnCrate(a); }
        if (a.flight >= 1) { a.dead = true; a.exited = true; }
        continue;
      }
      if (a.crate) {
        if (!frozen) a.unpack -= dt;
        if (a.hp <= 0) { a.dead = true; continue; }
        if (a.unpack <= 0 && !a.opened) {
          a.opened = true;
          const living = this.ants.filter((q) => !q.dead && q.type === 'worker').length;
          const n = Math.max(0, Math.min(4, 12 - living));
          for (let k = 0; k < n; k++) this.spawn('worker', Math.max(0, a.d - 6 + k * 4), a.ri, { budget: true });
          a.dead = true;
        }
        continue;
      }
      const rt = this.route(a); const L = rt.length;
      a.hitFlash = Math.max(0, a.hitFlash - dt);
      if (a.shieldMax > 0) { a.shieldT += dt; const SH = C.ANTS[a.type].shield; if (a.shieldT >= SH.regenDelay && a.shield < a.shieldMax) { const was = a.shield; a.shield = Math.min(a.shieldMax, a.shield + a.shieldMax * SH.regenRate * dt); if (a.shield >= a.shieldMax) this.emit({ type: 'shieldFull', x: a.x, y: a.y, id: a.id }); if (was <= 0) this.emit({ type: 'shieldBack', x: a.x, y: a.y, id: a.id }); } } // v0.8.1 M4 regen
      if (a.plantSlowT > 0) { a.plantSlowT -= dt; a.slow = Math.max(a.slow, a.plantSlow); }
      if (a.moosieSlowT > 0) { a.moosieSlowT -= dt; a.slow = Math.max(a.slow, a.moosieSlow); }
      const A = C.ANTS[a.type];
      const slow = a.slow * (1 - (A.slowResist || 0));
      let v = a.speed * (1 - slow);
      if (frozen) v = 0;
      if (a.stunT > 0) { a.stunT -= dt; v = 0; }
      if (a.waitT > 0) { a.waitT -= dt; v = 0; }
      if (a.state === 'back') v *= this.cfg.carrierSpeedMul;
      if (A.spawn && !frozen) { a.spawnT -= dt; if (a.spawnT <= 0) { a.spawnT = A.spawn.every; let call = A.spawn.type; if (A.spawn.alt) { a.spawnFlip = !a.spawnFlip; call = a.spawnFlip ? A.spawn.alt : A.spawn.type; } for (let k = 0; k < A.spawn.count; k++) this.spawn(call, Math.max(0, a.d - 6 - k * 10), a.ri); this.emit({ type: 'queenCall', x: a.x, y: a.y, calls: call }); } }
      const dd = this.decoy && t < this.decoy.until ? this.decoy.ds[a.ri] : null;
      if (dd != null) {
        const diff = dd - a.d;
        if (Math.abs(diff) > 3) { a.d += Math.sign(diff) * Math.min(Math.abs(diff), v * 1.3 * dt); a.dir = Math.sign(diff); }
      } else if (a.charmT > 0) {
        a.charmT -= dt; const diff = a.charmD - a.d;
        if (Math.abs(diff) > 2) { a.d += Math.sign(diff) * Math.min(Math.abs(diff), v * dt); a.dir = Math.sign(diff); }
      } else if (a.state === 'go') {
        a.d += v * dt; a.dir = 1;
        if (a.d >= L) this.reachFood(a);
      } else {
        a.d -= v * dt; a.dir = -1;
        if (a.d <= 0) {
          this.foodDelivered += a.carrying; this.emit({ type: 'delivered', n: a.carrying, first: a.trips === 0 }); a.carrying = 0; a.trips++;
          const F = this.cfg.forage; // v0.7.2 (C14): shuttle until death - the ant drops the piece at the nest (lost for good), waits a moment and walks back for more
          if (F && F.on && !(A.boss && F.queenLoop === false)) { a.state = 'go'; a.d = 0; a.dir = 1; a.waitT = F.pause || 0; this.stats.loops = (this.stats.loops || 0) + 1; }
          else { a.dead = true; a.escaped = true; }
        }
      }
      const p = rt.at(a.d); a.x = p.x; a.y = p.y;
    }
    if (this.decoy && t >= this.decoy.until) this.decoy = null;

    // v0.7.2 (C13): the cookie guard (fly swatter) - one automatic swat every `interval` s at the best ant within `range` px of the cookie.
    // Carrier nearest the cookie first (a kill gives food back), else the nearest ant. The timer waits at 0 while nothing is in range.
    const SW = this.cfg.swatter;
    if (SW && SW.on) {
      const ck = this.path.pts[this.path.pts.length - 1];
      this.swatCd = (this.swatCd == null ? (SW.first ?? SW.interval) : this.swatCd) - dt;
      this.swatFx = Math.max(0, (this.swatFx || 0) - dt);
      if (this.swatCd <= 0) {
        const cand = this.ants.filter((a) => !a.dead && (SW.air !== false || !a.flying) && Math.hypot(a.x - ck.x, a.y - ck.y) <= SW.range);
        if (cand.length) {
          const car = cand.filter((a) => a.carrying > 0);
          const pool = car.length ? car : cand;
          const tg = pool.reduce((b, a) => (Math.hypot(a.x - ck.x, a.y - ck.y) < Math.hypot(b.x - ck.x, b.y - ck.y) ? a : b));
          this.damage(tg, SW.damage, { src: { type: 'swatter' } });
          this.stats.swats = (this.stats.swats || 0) + 1; this.swatFx = 0.5; this.swatTarget = { x: tg.x, y: tg.y };
          this.emit({ type: 'swat', x: tg.x, y: tg.y });
          this.swatCd = SW.interval;
        } else this.swatCd = 0; // ready: waits for an ant
      }
    }
    // towers
    for (const tw of this.towers) {
      const T = C.TOWERS[tw.type];
      if (T.place === 'path' && tw.type !== 'moosie') continue;
      tw.fireFx = Math.max(0, tw.fireFx - dt);
      if (tw.type === 'moosie') {
        if (tw.satiety > 0) { tw.satietyT -= dt; if (tw.satietyT <= 0) { tw.satiety = 0; tw.satietyT = 0; } }
        if (tw.lvl >= 5) this.updateMoosieVortex(tw, dt);
      }
      if (tw.chew > 0) { tw.chew -= dt; continue; }
      tw.cd -= dt;
      if (tw.cd > 0) continue;
      const range = tw.stat('range');
      if (tw.type === 'ball') { this.fireMarble(tw, T); continue; }
      if (tw.type === 'tractor') { this.fireTractor(tw); continue; }
      const inRange = this.ants.filter((a) => !a.dead && canHit(T.targets, a.flying) && Math.hypot(a.x - tw.x, a.y - tw.y) <= range);
      if (!inRange.length) continue;
      if (tw.type === 'sound') {
        const st = tw.stat('stagger');
        const spC = this.spec(tw); let cm = 1; if (spC) { tw.pulses = (tw.pulses || 0) + 1; if (tw.pulses % spC.every === 0) { cm = spC.mul; this.emit({ type: 'special', sp: 'crescendo', x: tw.x, y: tw.y }); } }
        for (const a of inRange) { this.damage(a, tw.stat('power') * cm, { ignoreArmor: true, src: tw }); if (!a.dead) a.stunT = Math.max(a.stunT, st * (C.ANTS[a.type].boss ? 0.3 : 1)); }
        tw.cd = 1 / tw.stat('rate'); tw.fireFx = 0.4; this.emit({ type: 'pulse', x: tw.x, y: tw.y, r: range });
        continue;
      }
      if (tw.type === 'moosie') { this.fireMoosie(tw, inRange); continue; }
      if (tw.type === 'fan') {
        if (!tw.trailDir) { tw.cd = 0.5; continue; } // v0.5 item 10b: no trail next to the fan -> no wind
        const push = tw.stat('power'); const wx = tw.ax, wy = tw.ay; // wind along the trail, away from the fan
        for (const a of inRange) {
          const w = a.weight; if (!w) continue;
          const rt = this.route(a); const p = rt.at(a.d);
          const dot = wx * p.dx + wy * p.dy; // +1 = wind blows the way the trail goes (towards the cookie)
          a.d = Math.max(0, Math.min(rt.length - 0.5, a.d + push * w * dot));
          const q = rt.at(a.d); a.x = q.x; a.y = q.y;
        }
        tw.cd = 1 / tw.stat('rate'); tw.fireFx = 0.6; tw.aim = Math.atan2(wy, wx);
        this.emit({ type: 'gust', x: tw.x, y: tw.y, ang: tw.aim });
        continue;
      }
      let target;
      if (LOWEST_HP.has(tw.type)) target = this.weakestTarget(tw, inRange);
      else target = inRange.reduce((b, a) => (this.threat(a) > this.threat(b) ? a : b));
      tw.aim = Math.atan2(target.y - tw.y, target.x - tw.x); tw.target = target.id;
      tw.cd = 1 / tw.stat('rate'); tw.fireFx = 0.18;
      if (tw.type === 'slingshot') this.projectiles.push({ x: tw.x, y: tw.y - 6, target, dmg: tw.stat('power'), speed: T.projSpeed, src: tw });
      else if (tw.type === 'laser') {
        if (tw.heatTarget === target.id) tw.heat++; else { tw.heatTarget = target.id; tw.heat = 0; }
        const heat = Math.min(tw.stat('heatMax'), tw.heat * T.heatPerHit);
        this.damage(target, tw.stat('power') * (1 + heat), { src: tw });
        const spL = this.spec(tw); // v0.8.2 M7c Burn-through: every `every`-th beam hit on an ant strips `strip` armor (max `max` per ant, bosses immune); the loss is real armor, so every tower benefits
        if (spL && !target.dead && !C.ANTS[target.type].boss) { target.burnHits = (target.burnHits || 0) + 1; if (target.burnHits % spL.every === 0 && (target.shred || 0) < spL.max) { target.shred = (target.shred || 0) + spL.strip; target.armor = Math.max(0, target.armor - spL.strip); this.emit({ type: 'special', sp: 'burnthrough', x: target.x, y: target.y, id: target.id, armor: target.armor }); } }
        this.emit({ type: 'beam', x: tw.x, y: tw.y - 10, tx: target.x, ty: target.y, heat: heat / (tw.stat('heatMax') || 1) });
      } else if (tw.type === 'zapper') {
        const hit = new Set([target.id]); let cur = target, dmg = tw.stat('power');
        this.damage(target, dmg, { src: tw }); this.emit({ type: 'zap', x: tw.x, y: tw.y - 14, tx: target.x, ty: target.y });
        const spZ = this.spec(tw);
        const baseChain = tw.stat('chain');
        for (let k = 0; k < baseChain + (spZ ? spZ.plus : 0); k++) {
          let nx = null, nd = T.chainRange;
          for (const a of this.ants) { if (a.dead || !a.flying || hit.has(a.id)) continue; const q = Math.hypot(a.x - cur.x, a.y - cur.y); if (q <= nd) { nd = q; nx = a; } }
          if (!nx) break;
          dmg *= T.chainFalloff; hit.add(nx.id);
          const isStatic = !!(spZ && k >= baseChain);
          this.emit({ type: 'zap', x: cur.x, y: cur.y, tx: nx.x, ty: nx.y, chain: true, static: isStatic });
          if (isStatic) this.emit({ type: 'special', sp: 'static', x: cur.x, y: cur.y, tx: nx.x, ty: nx.y });
          this.damage(nx, dmg, { src: tw }); cur = nx;
        }
      } else if (tw.type === 'lizard') { const spP = this.spec(tw), pounce = spP && target.hp >= target.maxHp - 1e-6 && !(target.shield > 0); if (pounce) this.emit({ type: 'special', sp: 'pounce', x: target.x, y: target.y }); this.damage(target, tw.stat('power') * (pounce ? spP.mul : 1), { src: tw }); this.emit({ type: 'tongue', x: tw.x, y: tw.y, tx: target.x, ty: target.y }); tw.fireFx = 0.25; }
      else if (tw.type === 'spray') {
        this.clouds.push({ x: target.x, y: target.y, r: tw.stat('cloudRadius'), dps: tw.stat('power'), left: T.cloudTime, total: T.cloudTime, src: tw });
        this.emit({ type: 'spray', x: tw.x, y: tw.y, tx: target.x, ty: target.y });
      }
    }
    // projectiles
    for (const p of this.projectiles) {
      const tg = p.target;
      const dx = tg.x - p.x, dy = tg.y - p.y, dist = Math.hypot(dx, dy);
      const step = p.speed * dt;
      if (dist <= step || tg.dead) { if (!tg.dead) { const armor = tg.armor || 0, blocked = Math.max(0, p.dmg - applyArmor(p.dmg, armor, false)); this.damage(tg, p.dmg, { src: p.src }); const spR = p.src && p.src.type === 'slingshot' ? this.spec(p.src) : null; if (spR) { let nx = null, nd = spR.radius; for (const o of this.ants) { if (o.dead || o === tg || o.flying) continue; const q = Math.hypot(o.x - tg.x, o.y - tg.y); if (q <= nd) { nd = q; nx = o; } } if (nx) { this.damage(nx, p.dmg * spR.mul, { src: p.src }); this.emit({ type: 'special', sp: 'ricochet', x: tg.x, y: tg.y, tx: nx.x, ty: nx.y }); } } p.done = true; this.emit({ type: 'hit', x: tg.x, y: tg.y, src: p.src && p.src.type, armor, armorBlocked: blocked }); } else { p.done = true; this.emit({ type: 'hit', x: tg.x, y: tg.y, src: p.src && p.src.type, armor: tg.armor || 0, armorBlocked: 0 }); } } // v0.8.1 J1 + v0.8.4 armor fields
      else { p.x += (dx / dist) * step; p.y += (dy / dist) * step; }
    }
    this.projectiles = this.projectiles.filter((p) => !p.done);
    for (const c of this.clouds) {
      c.left -= dt;
      for (const a of this.ants) if (!a.dead && !a.flying && Math.hypot(a.x - c.x, a.y - c.y) <= c.r) this.damage(a, c.dps * dt, { gas: true, ignoreArmor: true, src: c.src, fx: true });
    }
    this.clouds = this.clouds.filter((c) => c.left > 0);
    // rolling marbles: straight line along the launcher's arrow; trail walls make them stuck
    for (const b of this.balls) {
      if (b.stuck > 0) { b.stuck -= dt; b.rot += dt * 18; if (b.stuck <= 0) b.done = true; continue; }
      const step = Math.min(b.speed * dt, b.left); b.x += b.dx * step; b.y += b.dy * step; b.left -= step; b.rot += step / b.r; b.travel += step;
      for (const a of this.ants) {
        if (a.dead || a.flying || b.hit.has(a.id)) continue;
        if (Math.hypot(a.x - b.x, a.y - b.y) <= b.r + 8 * a.size) { b.hit.add(a.id); this.damage(a, b.dmg, { src: b.src }); a.hitFlash = 0.2; this.emit({ type: 'squash', x: a.x, y: a.y }); }
      }
      // v0.5 item 2: at the wall / turn the marble simply breaks - no extra damage
      if (b.left <= 0) { b.done = true; this.emit({ type: 'marbleBreak', x: b.x, y: b.y, travel: b.travel }); }
    }
    for (const b of this.balls) if (b.done && b.src) b.src.balls = Math.max(0, b.src.balls - 1);
    this.balls = this.balls.filter((b) => !b.done);
    // crop duster planes (cookie -> nest along every route, hit everything incl. flyers)
    if (this.planes) {
      const B = C.BONUSES.plane; let alive = 0;
      for (const pl of this.planes) {
        const rt = this.routes[pl.ri];
        pl.d -= B.speed * dt;
        if (pl.d < -60) continue; alive++;
        for (const a of this.ants) {
          if (a.dead || this.planeHit.has(a.id) || a.ri !== pl.ri) continue;
          if (Math.abs(a.d - pl.d) < 30) { this.planeHit.add(a.id); this.damage(a, B.damage, { ignoreArmor: true, src: { type: 'plane' } }); a.plantSlow = B.slow; a.plantSlowT = B.slowTime; }
        }
        const p = rt.at(pl.d); pl.x = p.x; pl.y = p.y; pl.dx = p.dx;
      }
      if (!alive) this.planes = null;
    }
    this.ants = this.ants.filter((a) => !a.dead);
    if (this.pieces.length) { // v0.7.4 M2: a piece lives `window` s of wall time (dt / speed); it does not age while paused (update returns early)
      const k = dt / (this.rescueScale || 1);
      for (const q of this.pieces) q.left -= k;
      for (const q of this.pieces.filter((q) => q.left <= 0)) this.emit({ type: 'pieceExpire', id: q.id, x: q.x, y: q.y, bonus: q.bonus });
      this.pieces = this.pieces.filter((q) => q.left > 0);
    }

    // end conditions: the cookie is gone -> lose (with a rescue piece still alive the loss waits until it expires or is tapped)
    if (this.foodStored <= 1e-6 && !this.pieces.length) { this.foodStored = Math.max(0, this.foodStored); this.result = 'lose'; this.emit({ type: 'lose' }); }
    else if (this.nextWave >= this.waves.length && this.pending.length === 0 && this.ants.length === 0) {
      for (const q of this.pieces.slice()) this.collectPiece(q.id, true); // win: pieces left are collected automatically, the stars use the final food
      this.result = 'win'; this.emit({ type: 'win', perfect: this.perfect });
    }
  }
  // v0.6 item 2: single-target towers (Slingshot, Laser, Zapper's first zap, Gecko) aim at the ant with the FEWEST HP left.
  // The Slingshot skips ants its pebbles already in flight will finish (unless nothing else is in range). Tie -> the leader.
  weakestTarget(tw, inRange) {
    let pool = inRange;
    if (tw.type === 'slingshot' && this.projectiles.length) { // applies in every mode
      const pend = new Map();
      for (const p of this.projectiles) if (!p.target.dead) pend.set(p.target.id, (pend.get(p.target.id) || 0) + applyArmor(p.dmg, p.target.armor, false));
      const alive = inRange.filter((a) => a.hp - (pend.get(a.id) || 0) > 1e-6);
      if (alive.length) pool = alive;
    }
    const mode = tw.mode || 'weak';
    if (mode === 'carrier' || mode === 'front') { // v0.7.4 M1
      const maxThreat = (list) => list.reduce((b, a) => (this.threat(a) > this.threat(b) ? a : b));
      if (mode === 'carrier') { const cs = pool.filter((a) => a.state !== 'go'); if (cs.length) return maxThreat(cs); } // none carrying: falls through to Weakest
      else { const ws = pool.filter((a) => a.state === 'go'); return maxThreat(ws.length ? ws : pool); }
    }
    if (mode === 'healer') { const hs = pool.filter((a) => isHealerType(a.type)); if (hs.length) return hs.reduce((b, a) => (this.threat(a) > this.threat(b) ? a : b)); } // v0.8.1 M1; none in range -> Weakest for this shot
    if (mode === 'strong') return pool.reduce((b, a) => (a.hp > b.hp + 1e-9 || (Math.abs(a.hp - b.hp) <= 1e-9 && this.threat(a) > this.threat(b)) ? a : b)); // v0.8.1 M2 (Heavy)
    return pool.reduce((b, a) => (a.hp < b.hp - 1e-9 || (Math.abs(a.hp - b.hp) <= 1e-9 && this.threat(a) > this.threat(b)) ? a : b));
  }
  // v0.6 item 6: the Tractor lowers its bucket onto the trail tile next to it (trailDirection, like the marble / fan) and lifts
  // EVERY liftable ant on that tile off the trail (instant kill; carried food returns as for any kill). It only acts when at
  // least one liftable ant is on the tile. No trail next to it -> it does nothing.
  applyMoosieSlow(a, amount, dur) {
    if (!a || a.dead || amount <= 0 || dur <= 0) return;
    if ((a.moosieSlowT || 0) <= 0 || amount >= (a.moosieSlow || 0)) {
      a.moosieSlow = amount;
      a.moosieSlowT = Math.max(a.moosieSlowT || 0, dur);
    }
  }
  pullTowardTower(a, tw, distPx) {
    if (!a || a.dead || distPx <= 0) return;
    const rt = this.route(a);
    const targetD = tw.routeD && tw.routeD[a.ri] != null ? tw.routeD[a.ri] : rt.nearestD(tw.x, tw.y).d;
    const diff = targetD - a.d;
    if (Math.abs(diff) <= 1) return;
    const step = Math.sign(diff) * Math.min(Math.abs(diff), distPx);
    a.d = Math.max(0, Math.min(rt.length - 0.5, a.d + step));
    const p = rt.at(a.d); a.x = p.x; a.y = p.y;
  }
  updateMoosieVortex(tw, dt) {
    const vr = tw.stat('vortexRadius') * C.TILE;
    if (tw.vortexT > 0) {
      tw.vortexT -= dt;
      const dps = tw.stat('vortexDps'), pull = tw.stat('vortexPull');
      for (const a of this.ants) {
        if (a.dead || a.flying) continue;
        if (Math.hypot(a.x - tw.x, a.y - tw.y) <= vr) {
          this.damage(a, dps * dt, { src: tw, fx: true });
          if (!a.dead && !C.ANTS[a.type].boss) this.pullTowardTower(a, tw, pull * dt);
        }
      }
    } else {
      if (tw.vortexCd > 0) tw.vortexCd -= dt;
      if (tw.vortexCd <= 0) {
        const any = this.ants.some((a) => !a.dead && !a.flying && Math.hypot(a.x - tw.x, a.y - tw.y) <= vr);
        if (any) {
          tw.vortexT = tw.stat('vortexDuration');
          tw.vortexCd = tw.stat('vortexEvery');
          this.emit({ type: 'vortex', x: tw.x, y: tw.y, r: vr, duration: tw.vortexT });
        }
      }
    }
  }
  fireMoosie(tw, inRange) {
    const smax = tw.stat('satietyMax');
    if ((tw.satiety || 0) >= smax) {
      const br = tw.stat('burpRadius') * C.TILE;
      const bdmg = tw.stat('burpDamage');
      const bslow = tw.stat('burpSlow');
      const btime = tw.stat('burpSlowTime');
      tw._burping = true;
      for (const a of this.ants) {
        if (a.dead || a.flying) continue;
        if (Math.hypot(a.x - tw.x, a.y - tw.y) <= br) {
          this.damage(a, bdmg, { src: tw });
          if (!a.dead) this.applyMoosieSlow(a, bslow, btime);
        }
      }
      tw._burping = false;
      tw.satiety = 0; tw.satietyT = 0;
      tw.cd = 1 / tw.stat('rate'); tw.fireFx = 0.45;
      this.emit({ type: 'burp', x: tw.x, y: tw.y, r: br });
      return;
    }
    const target = inRange.reduce((b, a) => (this.threat(a) > this.threat(b) ? a : b));
    tw.aim = Math.atan2(target.y - tw.y, target.x - tw.x); tw.target = target.id;
    tw.bites = (tw.bites || 0) + 1;
    const isSwallow = tw.bites % tw.stat('swallowEvery') === 0;
    const A = C.ANTS[target.type];
    if (isSwallow) {
      const canInstant = !A.boss && C.rarityOf(target.type) !== 'elite' && target.hp / target.maxHp < tw.stat('swallowThreshold');
      if (canInstant) {
        const rem = target.hp;
        target.hp = 0;
        this.kill(target, tw);
        this.noteHit(tw, rem, target, 0);
        this.emit({ type: 'swallow', x: tw.x, y: tw.y, tx: target.x, ty: target.y, instant: true });
      } else {
        this.damage(target, tw.stat('power') * tw.stat('swallowMul'), { src: tw });
        this.emit({ type: 'swallow', x: tw.x, y: tw.y, tx: target.x, ty: target.y, instant: false });
      }
      tw.fireFx = 0.3;
    } else {
      this.damage(target, tw.stat('power'), { src: tw });
      this.emit({ type: 'bite', x: tw.x, y: tw.y, tx: target.x, ty: target.y });
      tw.fireFx = 0.18;
    }
    if (!target.dead && tw.lvl >= 3) {
      this.applyMoosieSlow(target, tw.stat('biteSlow'), tw.stat('biteSlowTime'));
      if (A.sizeClass === 'small') this.pullTowardTower(target, tw, tw.stat('bitePull'));
    }
    const effRate = tw.stat('rate') * (1 + (tw.satiety || 0) * tw.stat('satietySpeed'));
    tw.cd = 1 / effRate;
  }
  fireTractor(tw) {
    const d = tw.trailDir;
    if (!d) { tw.cd = 0.5; return; }
    const lift = tw.stat('liftSize');
    const on = this.ants.filter((a) => !a.dead && onTile(a, d.nc, d.nr) && liftable(a, lift));
    if (!on.length) { tw.cd = 0.05; return; } // ready: waits for an ant
    tw.cd = 1 / tw.stat('rate'); tw.fireFx = 0.9; tw.lifts = (tw.lifts || 0) + 1;
    this.emit({ type: 'scoop', tower: tw.id, x: tw.x, y: tw.y, tx: (d.nc + 0.5) * C.TILE, ty: (d.nr + 0.5) * C.TILE, dx: d.dx, dy: d.dy,
      ants: on.map((a) => ({ type: a.type, x: a.x, y: a.y, size: a.size, dir: a.dir })) });
    for (const a of on) this.kill(a, tw);
  }
  fireMarble(tw, T) {
    if (tw.balls >= T.maxBalls || !tw.trailDir || tw.runLen <= 0) return; // no trail next to it -> it does not roll
    const dx = tw.ax, dy = tw.ay; // away from the tower, along the straight trail
    const ex = tw.lx + dx * tw.runLen, ey = tw.ly + dy * tw.runLen;
    const any = this.ants.some((a) => !a.dead && !a.flying && segDist(a.x, a.y, tw.lx, tw.ly, ex, ey) <= 24);
    if (!any) return;
    this.balls.push({ x: tw.lx, y: tw.ly, dx, dy, left: tw.runLen, stuck: 0, travel: 0,
      r: C.MARBLE_R, drawR: C.MARBLE_R * marbleDrawScale(tw.stat('power')), dmg: tw.stat('power'), speed: T.rollSpeed, hit: new Set(), src: tw, rot: 0 });
    tw.balls++;
    tw.cd = 1 / tw.stat('rate'); tw.fireFx = 0.3; this.emit({ type: 'roll', x: tw.x, y: tw.y });
  }
  reachFood(a) {
    const steal = Math.min(C.ANTS[a.type].steal, this.foodStored);
    this.foodStored -= steal;               // the cookie loses the piece immediately
    this.stats.stolen += steal;
    { const lb = this.stats.leakBy || (this.stats.leakBy = {}); lb[a.type] = (lb[a.type] || 0) + steal; } // v0.8.2 PP13: QA-only counter (leak share by ant type; never read by the sim)
    if (a.flying) { this.stats.flyLeak = (this.stats.flyLeak || 0) + steal; if (a.type === 'drone') this.stats.droneLeak = (this.stats.droneLeak || 0) + steal; } // v0.8.1 U7: visual-only counter (feeds the defeat hint; never read by the sim)
    this.emit({ type: 'steal', x: a.x, y: a.y, n: steal, ant: a.type });
    if (this.cfg.carryBack && steal > 0) {
      a.state = 'back'; a.carrying = steal; a.d = this.route(a).length - 0.01;
      // v0.7.10 (Crumb Design): the cookie pick-up beat. The piece is taken on arrival (unchanged), then the ant stands at the cookie for `cookiePause` s
      // (queens: `cookiePauseBoss`, default the same) before it turns home. Same timer as the nest wait (waitT): it ticks while slowed, glued or frozen and never
      // stacks with a stun; the carrier is already a priority target, so every tower in range gets that extra window. Every arrival, every trip.
      const F = this.cfg.forage, cp = F && F.on ? ((C.ANTS[a.type].boss && F.cookiePauseBoss != null) ? F.cookiePauseBoss : (F.cookiePause || 0)) : 0;
      if (cp > 0) { a.waitT = Math.max(a.waitT, cp); this.stats.pickups = (this.stats.pickups || 0) + 1; this.emit({ type: 'pickup', x: a.x, y: a.y, n: steal, ant: a.type, t: cp }); }
    }
    else { if (!this.cfg.carryBack) this.foodDelivered += steal; a.dead = true; a.escaped = true; }
  }
  get stars() { return this.result === 'win' ? starsFor(this.foodStored, this.cfg.foodHP) : 0; }
}
function segDist(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l2));
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

// v0.8.1 U7: the one-line "why did I lose?" hint (<= 60 chars). First matching rule; reads only (no RNG, no state change). null = no hint.
//  (v0.8.2 R4 adds the level evidence list and the 2-loss rule; order is unchanged, the Drone-queen rule sits before the generic flyer rule)
//  1. most of the stolen food left the cookie with escaping carriers and a single-target tower is not on Carrier mode -> "Try Carrier mode on a tower"
//  2. a healer-type ant is still alive at the end -> pop it first
//  3. a flyer reached the cookie and the deck has no Laser / Zapper
export const LOSS_HINTS = { carrier: 'Try Carrier mode on a tower', healer: 'Switch a tower to Healer mode - the nurses keep the rest alive', flyer: 'Bring a Laser or Zapper for flyers', drone: 'Syrup Queen sends Drones. Bring a Zapper or a Laser.' };
// v0.8.2 R4: evidence-gated. A hint shows only after the 2nd consecutive loss on the level (lossRun >= 2) AND, for the mode hints, only on levels in C.HINT_OK (bot sims measured a gain there).
export function lossHint(b, lossRun = 0) {
  if (!b || b.result !== 'lose' || lossRun < 2) return null;
  const st = b.stats, stolen = st.stolen || 0, L = b.levelIndex + 1, ok = C.HINT_OK;
  if (ok.carrier.includes(L) && stolen > 0 && (st.lostOnWay || 0) >= 0.5 * stolen && b.towers.some((t) => hasTargetModes(t.type) && t.mode !== 'carrier')) return LOSS_HINTS.carrier;
  if (ok.healer.includes(L) && b.ants.some((a) => !a.dead && isHealerType(a.type))) return LOSS_HINTS.healer;
  if (ok.drone.includes(L) && (st.droneLeak || 0) > 0 && b.deck.filter((id) => id === 'laser' || id === 'zapper' || id === 'fan').length < 2) return LOSS_HINTS.drone;
  if ((st.flyLeak || 0) > 0 && !b.deck.some((id) => id === 'laser' || id === 'zapper')) return LOSS_HINTS.flyer;
  return null;
}
