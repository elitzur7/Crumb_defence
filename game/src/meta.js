// Out-of-battle progression: coins + diamonds (persistent), cards by level, merge, shop, boosters, save/load.
import * as C from './config.js';
import { levelAntTypes } from './sim.js';

export const SAVE_KEY = 'crumbdefense.save.v1';

export function newSave() {
  const cards = {};
  for (const id of C.ALL_CARDS) cards[id] = newCard();
  for (const id of C.STARTER_CARDS) unlockCard({ cards }, id);
  const bonusStock = {};
  for (const b of C.BONUS_TYPES) bonusStock[b] = C.ECONOMY.startBonusStock;
  return { version: SAVE_VERSION, coins: C.ECONOMY.startCoins, diamonds: C.ECONOMY.diamonds.start, cards, bonusStock, levels: C.LEVELS.map(() => ({ stars: 0, cleared: false })),
    lastDeck: C.STARTER_CARDS.slice(), lastBonuses: C.BONUS_TYPES.slice(0, 2), calendar: newCalendarState(), cardBlink: newCardBlinkState(), onboard: newOnboardState(), packsSinceNew: 0, settings: defaultSettings(), debug: { reach: [] }, seenAnts: [] };
}
// v0.8.1 J12: reduceMotion 'auto' (follows the OS) | 'on' | 'off'; haptics on/off (J10). muted is added by the Sound switch.
// v0.8.14: lowGraphics defaults OFF; when ON the canvas DPR is capped at 2 and battle art is lighter.
export function defaultSettings() { return { reduceMotion: 'auto', haptics: true, lowGraphics: false }; }
export const SAVE_VERSION = 6; // v0.7: paid-pack pity counter + one-time free pack for saves past stage 2 (D-P0); v0.7.7: world 3 levels (loadSave pads `levels`; boss gifts are never granted retroactively)
// v0.6 item 5: the one-time Zapper onboarding. zapperGift: 'none' -> 'pending' (first win of stage 2) -> 'done' (free gift taken).
// grantedOnLoad: an existing player past stage 2 without a Zapper got one when this version loaded (the game shows the reveal once).
// v0.8.1 U1: firstBattle 'pending' -> 'done' (the 3-step first-battle guide). Every save that already exists when v0.8.1 loads is set to 'done' by loadSave.
export function newOnboardState() { return { zapperGift: 'none', grantedOnLoad: false, firstBattle: 'pending' }; }
export const ZAPPER_STAGE = 1; // level index of stage 2
// v0.4 item 17: the Cards button blinks for 5 s exactly twice in the player's life (each trigger fires once, ever).
export function newCardBlinkState() { return { affordShown: false, afterLossShown: false, lossPending: false }; }
export function newCalendarState() { return { lastClaimDay: null, lastClaimTs: null, lastSeenTs: null, broken: false, streak: 0, coinStep: 0, pos: null, cycleStartDay: null, lastVisitDay: null, weekClaimed: [false, false, false, false, false, false, false], weekGot: [], log: [] };
}

// ----- cards BY LEVEL (v0.5 items 6/7; v0.6 item 4: no copies - every card has a level) -----
// Each card type holds an inventory `inv[L]` = how many cards of level L you own (cards are obtained at L1..L4).
// Merging is MANUAL (Cards > a card's own screen, or "Merge all"): 3 cards of a level -> 1 card of the next level, at every
// level (+ C.MERGE.coinCost[next] coins). The battle uses the HIGHEST level you own (`level` = max L with inv[L] > 0).
// `seen` = levels of this type the player has ever had (a prize shows the big NEW CARD reveal only for a new type or a new level).
// `fresh` = a won card waiting to be looked at (small "+1" tag on the Cards screen until its card screen is opened).
export const MERGE_RULE = { sameToNext: C.MERGE.cardsPerMerge }; // 3 x Ln = 1 x L(n+1)
export function newCard() { return { unlocked: false, level: 0, inv: {}, seen: [], fresh: false }; }
export function normCard(c) {
  if (!c.inv || typeof c.inv !== 'object') c.inv = {};
  if (!Array.isArray(c.seen)) c.seen = [];
  return c;
}
export function syncCard(c) {
  normCard(c);
  let top = 0; for (let L = 1; L <= C.MAX_CARD_LEVEL; L++) if ((c.inv[L] || 0) > 0) top = L;
  c.level = top; c.unlocked = top > 0;
  return c;
}
export function countAt(c, L) { return (c.inv && c.inv[L]) || 0; }
export function totalCards(c) { let n = 0; for (let L = 1; L <= C.MAX_CARD_LEVEL; L++) n += (c.inv && c.inv[L]) || 0; return n; }
// add n cards of level L to a type. Returns { newType, newLevel } (both drive the NEW CARD reveal)
export function addCards(save, id, level = 1, n = 1) {
  const c = normCard(save.cards[id]);
  const newType = !c.unlocked; const newLevel = !c.seen.includes(level);
  c.inv[level] = (c.inv[level] || 0) + n;
  if (newLevel) { c.seen.push(level); c.seen.sort((a, b) => a - b); }
  syncCard(c);
  return { newType, newLevel };
}
// Unlocking a type = one card of level 1
export function unlockCard(save, id) {
  const c = normCard(save.cards[id]);
  if (c.unlocked) return false;
  addCards(save, id, 1, 1);
  return true;
}
// one merge row of a card's screen: level L -> L + 1 (L >= 1)
export function mergeRow(c, L) {
  const need = MERGE_RULE.sameToNext;
  const to = L + 1;
  if (to > C.MAX_CARD_LEVEL) return { L, to, need, have: countAt(c, L), coins: 0, maxed: true, ready: false };
  const coins = C.MERGE.coinCost[to] || 0;
  const have = countAt(c, L);
  return { L, to, need, have, coins, maxed: false, ready: have >= need };
}
export function canMergeAt(save, id, L) { const r = mergeRow(normCard(save.cards[id]), L); return !r.maxed && r.ready && save.coins >= r.coins; }
export function mergeAt(save, id, L) {
  if (!(L >= 1) || !canMergeAt(save, id, L)) return null;
  const c = save.cards[id]; const r = mergeRow(c, L);
  c.inv[L] -= r.need; if (c.inv[L] <= 0) delete c.inv[L];
  save.coins -= r.coins;
  const got = addCards(save, id, r.to, 1);
  return { id, from: L, to: r.to, coins: r.coins, ...got };
}
// rows to show on a card's own screen: every level from 1 up to the highest owned
export function mergeRows(save, id) {
  const c = normCard(save.cards[id]); const rows = [];
  for (let L = 1; L <= c.level; L++) rows.push(mergeRow(c, L));
  return rows;
}
// any merge ready on this card (the main Cards screen shows a "!" badge)
export function mergeReady(save, id) {
  const c = normCard(save.cards[id]);
  for (let L = 1; L <= c.level; L++) if (canMergeAt(save, id, L)) return true;
  return false;
}
export function anyMergeReady(save) { return C.ALL_CARDS.some((id) => mergeReady(save, id)); }
// v0.6 item 8: "Merge all" - every merge that is ready and affordable, lowest levels first (so new cards can merge on upward).
// Stops a type/level when the coins run out. Returns the list of merges done (same objects as mergeAt).
export function mergeAll(save) {
  const done = [];
  for (let L = 1; L < C.MAX_CARD_LEVEL; L++) for (const id of C.ALL_CARDS) { let r; while ((r = mergeAt(save, id, L))) done.push(r); }
  return done;
}
export function mergeAllOf(save, id) {
  const done = [];
  for (let L = 1; L < C.MAX_CARD_LEVEL; L++) { let r; while ((r = mergeAt(save, id, L))) done.push(r); }
  return done;
}

// ----- obtaining tower cards (v0.3 item 10: no auto-unlock by level) -----
export function lockedCards(save) { return C.ALL_CARDS.filter((id) => !save.cards[id].unlocked); }
// Tier order for packs and boss gifts (tuning.json shop.unlockPrice): 100, then 200, then 400.
// v0.8.7: the Shop no longer sells a locked tower. buyCardUnlock always refuses and spends nothing.
export function unlockPrice(id, E = C.ECONOMY.shop) { return (E.unlockPrice && E.unlockPrice[id]) ?? E.unlockPriceDefault; }
export function buyCardUnlock() { return false; }
// A card prize of level L (v0.5 item 7): goes STRAIGHT into the inventory as one card of level L. Prefers a type you don't own.
// reveal = true when it is a new type or a level of that type the player never had (-> the big NEW CARD reveal); otherwise the
// game only says "you won a card" and tags it on the Cards screen.
export function grantCardPrize(save, level = 1, rng = Math.random) {
  const locked = lockedCards(save);
  const pool = locked.length ? locked : C.ALL_CARDS;
  const id = pool[Math.floor(rng() * pool.length) % pool.length];
  const got = addCards(save, id, level, 1);
  save.cards[id].fresh = true;
  return { kind: 'card', id, level, newCard: got.newType, newLevel: got.newLevel, reveal: got.newType || got.newLevel };
}
// ONE booster (never more than C.ECONOMY.maxBoostersPerAward at a time)
export function grantBooster(save, id, count = 1) {
  const n = Math.min(count, C.ECONOMY.maxBoostersPerAward);
  save.bonusStock[id] = (save.bonusStock[id] || 0) + n;
  return { kind: 'bonus', id, count: n };
}

// ----- diamonds in battle (v0.3 items 8/12): escalating prices, counters live on the Battle so they reset every battle -----
const q5 = (x) => 5 * Math.ceil(x / 5 - 1e-9);
export function diamondQuote(kind, world = 1) {
  const f = Math.pow(1.04, Math.max(1, world) - 1);
  if (kind === 'battle') return 30; // v0.8.15: flat booster price in battle, every world
  if (kind === 'shop') return 20; // v0.8.15: flat booster price in the Shop, every world
  if (kind === 'crumbs') return q5(15 * f);
  return Math.ceil(2 * f - 1e-9);
}
function quoteWorld(battle, save) { return save ? highestWorld(save) : (battle && battle.priceWorld) || 1; }
export function crumbPrice(n, world = 1) { return diamondQuote('crumbs', world) * Math.pow(2, n); }
export function boosterPrice(_n, world = 1) { return diamondQuote('battle', world); }
export function nextCrumbPrice(battle, save) { battle.dia = battle.dia || { crumbs: 0, boosters: 0, per: {} }; return crumbPrice(battle.dia.crumbs, quoteWorld(battle, save)); }
export function nextBoosterPrice(battle, _type, save) { return diamondQuote('battle', quoteWorld(battle, save)); }
export function buyCrumbsWithDiamonds(save, battle) {
  const price = nextCrumbPrice(battle);
  if (battle.result) return { ok: false, why: 'over', price };
  if ((save.diamonds || 0) < price) return { ok: false, why: 'diamonds', price };
  save.diamonds -= price; battle.dia.crumbs++;
  battle.addCrumbs(C.ECONOMY.diamonds.crumbPack);
  return { ok: true, price, crumbs: C.ECONOMY.diamonds.crumbPack };
}
export function buyBoosterWithDiamonds(save, battle, type) {
  const price = nextBoosterPrice(battle, type);
  if (battle.result) return { ok: false, why: 'over', price };
  if (!battle.bonusTypes.includes(type)) return { ok: false, why: 'notBrought', price };
  if (battle.bonusUsesLeft <= 0) return { ok: false, why: 'uses', price };
  if ((save.diamonds || 0) < price) return { ok: false, why: 'diamonds', price };
  save.diamonds -= price;
  if (C.ECONOMY.diamonds.perBooster) battle.dia.per[type] = (battle.dia.per[type] || 0) + 1; else battle.dia.boosters++;
  save.bonusStock[type] = (save.bonusStock[type] || 0) + 1; battle.bonusStock[type] = (battle.bonusStock[type] || 0) + 1;
  return { ok: true, price };
}

// v0.5 item 11: move a placed tower to another free cell during battle for 1 diamond (C.ECONOMY.diamonds.moveTower).
// Swapping two placed towers is free (Battle.swapTowers) and needs nothing from the save.
export function moveTowerWithDiamond(save, battle, tw, c, r) {
  const price = diamondQuote('move', highestWorld(save));
  if ((save.diamonds || 0) < price) return { ok: false, why: 'diamonds', price };
  if (!battle.canMoveTower(tw, c, r)) return { ok: false, why: 'spot', price };
  battle.moveTower(tw, c, r); save.diamonds -= price;
  return { ok: true, price };
}

// ----- shop (cards: coins; boosters: diamonds since v0.4) -----
// v0.6 item 4: buying a card of a tower you own = one level-1 card of it
export function buyCard(save, id) {
  const price = C.ECONOMY.shop.cardL1;
  if (!save.cards[id].unlocked || save.coins < price) return false;
  save.coins -= price; addCards(save, id, 1, 1);
  return true;
}
// v0.6.2 item 13 / v0.7 D-P2 + D-P3: with chance E.packNewTowerChance (while a tower is still locked) ONE of the pack's cards is a
// new tower (L1, unlocks it, marked fresh), taken from the CHEAPEST locked price tier (100c -> 200c -> 400c, uniform within the
// tier). Pity: if the previous packPity-1 paid packs held no new tower, this one does (save.packsSinceNew counts them).
// The other cards are level-1 cards of towers you own. The new tower is always the LAST card (the pack reveal deals it last).
// Returns the ids; got.newTower = the new id or null.
export function cheapestLockedTier(save, E = C.ECONOMY.shop) {
  const locked = lockedCards(save); if (!locked.length) return [];
  const min = Math.min(...locked.map((id) => unlockPrice(id, E)));
  return locked.filter((id) => unlockPrice(id, E) === min);
}
export function buyPack(save, rng = Math.random, E = C.ECONOMY.shop) {
  const price = E.cardPack;
  if (save.coins < price) return null;
  const pool = C.ALL_CARDS.filter((id) => save.cards[id].unlocked);
  const tier = cheapestLockedTier(save, E);
  save.coins -= price;
  const got = [];
  let newTower = null;
  const special = rng() < (E.packNewTowerChance || 0); // SH1: exactly this chance. Pity does not force it.
  save.packsSinceNew = (save.packsSinceNew || 0) + 1; // historical only
  if (tier.length && special) newTower = tier[Math.floor(rng() * tier.length) % tier.length];
  if (!tier.length && special && pool.length) {
    const id = pool[Math.floor(rng() * pool.length) % pool.length];
    const level = rng() < 0.75 ? 3 : 4;
    const n = E.cardPackSize - 1;
    for (let i = 0; i < n; i++) { const oid = pool[Math.floor(rng() * pool.length) % pool.length]; addCards(save, oid, 1, 1); got.push(oid); }
    addCards(save, id, level, 1); got.push(id); got.newTower = null; got.high = { id, level };
    return got;
  }
  const n = E.cardPackSize - (newTower ? 1 : 0);
  for (let i = 0; i < n; i++) { const id = pool[Math.floor(rng() * pool.length) % pool.length]; addCards(save, id, 1, 1); got.push(id); }
  if (newTower) { addCards(save, newTower, 1, 1); save.cards[newTower].fresh = true; got.push(newTower); }
  got.newTower = newTower;
  return got;
}
// v0.6 item 5 / v0.7 D-P0: the free one-time pack after the first win of stage 2 = 5 level-1 cards:
// 4 random cards of towers you own (Zapper excluded from the draw), AT LEAST ONE a damage card (sim isDamageCard rule), + 1 Zapper
// card ALWAYS, dealt last. If the Zapper is locked it is the new unlock; if owned it is a normal card (it takes one random card's place).
// Outside the paid-pack rules: no 10% roll, no tier rule, does not touch the pity counter.
// Returns { got: [ids], zapper: {newType, newLevel}, zapperOwned } or null if no gift is waiting.
export function zapperGiftPending(save) { return !!(save.onboard && save.onboard.zapperGift === 'pending'); }
export function isDamageId(id) { const T = C.TOWERS[id]; return !!T && T.kind === 'tower' && id !== 'fan' && T.targets !== 'air' && !T.nearTrail; }
export function claimZapperGift(save, rng = Math.random) {
  if (!zapperGiftPending(save)) return null;
  const pool = C.ALL_CARDS.filter((id) => save.cards[id].unlocked && id !== 'zapper');
  const dmg = pool.filter(isDamageId);
  const n = C.ECONOMY.shop.cardPackSize - 1;
  const ids = [];
  for (let i = 0; i < n; i++) ids.push(pool[Math.floor(rng() * pool.length) % pool.length]);
  if (dmg.length && !ids.some(isDamageId)) { const k = Math.floor(rng() * n) % n; ids[k] = dmg[Math.floor(rng() * dmg.length) % dmg.length]; }
  const got = [];
  for (const id of ids) { addCards(save, id, 1, 1); got.push(id); }
  const zapperOwned = !!save.cards.zapper.unlocked;
  const z = addCards(save, 'zapper', 1, 1); got.push('zapper'); save.cards.zapper.fresh = true;
  save.onboard.zapperGift = 'done';
  return { got, zapper: z, zapperOwned };
}
// v0.8.15: every booster costs 20 diamonds in the Shop in every world.
export function buyBonus(save, type) {
  const price = diamondQuote('shop', highestWorld(save));
  if ((save.diamonds || 0) < price) return false;
  save.diamonds -= price; save.bonusStock[type] = (save.bonusStock[type] || 0) + 1;
  return true;
}

// ----- v0.4 item 17: Cards button blink -----
// "Can buy a card" = coins cover a level-1 copy of a tower you already own. New towers are not for sale.
export function cheapestCardPrice(save, E = C.ECONOMY.shop) {
  if (C.ALL_CARDS.some((id) => save.cards[id].unlocked)) return E.cardL1;
  return Infinity;
}
export function canAffordCard(save) { return (save.coins || 0) >= cheapestCardPrice(save); }
// Called when a battle is lost: arms trigger (2) unless it has already fired.
export function noteLossForCardBlink(save) {
  save.cardBlink = save.cardBlink || newCardBlinkState();
  if (!save.cardBlink.afterLossShown) save.cardBlink.lossPending = true;
}
// Called on the map screen. Returns true when the Cards button should start its 5-second blink now.
// Trigger (1): first time the player can afford a card. Trigger (2): first time after a loss that he can afford one.
// If both become due at the same moment, one blink covers both (each trigger still fires only once ever).
export function checkCardBlink(save) {
  const b = save.cardBlink = save.cardBlink || newCardBlinkState();
  if (!canAffordCard(save)) return false;
  let fire = false;
  if (!b.affordShown) { b.affordShown = true; fire = true; }
  if (b.lossPending && !b.afterLossShown) { b.afterLossShown = true; b.lossPending = false; fire = true; }
  return fire;
}

// Bonuses are deducted from the save the moment they are used in battle (so Restart/Quit cannot refund them).
export function consumeBonus(save, type) {
  if ((save.bonusStock[type] || 0) <= 0) return false;
  save.bonusStock[type]--;
  return true;
}

export function unlockedCards(save) { return C.ALL_CARDS.filter((id) => save.cards[id].unlocked); }
// v0.5 item 14: the first level of world w > 1 needs EVERY level of world w-1 won AND >= minStarsInWorld stars there (v0.8.12: World 2 needs 12 of 30, tuning.json worlds[1].unlock).
export function worldStars(save, w) { let s = 0; C.LEVELS.forEach((L, i) => { if (L.world === w) s += (save.levels[i] && save.levels[i].stars) || 0; }); return s; }
export function worldCleared(save, w) { return C.LEVELS.every((L, i) => L.world !== w || (save.levels[i] && save.levels[i].cleared)); }
// v0.7.6 E2: the highest world the player has unlocked (the calendar coin prizes scale with it)
export function highestWorld(save) { let h = 1; for (const W of C.WORLDS) if (worldUnlocked(save, W.id)) h = Math.max(h, W.id); return h; }
// v0.8.1 U2: the first ant on this level with an intro card that the player has not met (never on a cleared level), or null
export function nextAntCard(save, levelIndex) {
  if (!save || !C.LEVELS[levelIndex] || (save.levels[levelIndex] && save.levels[levelIndex].cleared)) return null;
  const seen = save.seenAnts || [];
  for (const t of levelAntTypes(levelIndex)) if (C.ANT_CARD[t] && !seen.includes(t)) return t;
  return null;
}
export function markAntSeen(save, key) { if (!Array.isArray(save.seenAnts)) save.seenAnts = []; if (!save.seenAnts.includes(key)) { save.seenAnts.push(key); return true; } return false; }
// v0.8.1 U6: the levels of the world before `w` that could still give stars, lowest first (ties by level order). add = stars one more star there adds (always 1; an unwon level: 'win it').
export function lowestStarLevels(save, w) {
  const W = C.WORLDS.find((x) => x.id === w); if (!W || !W.unlock) return [];
  const prev = W.unlock.allLevelsWonInWorld ?? w - 1; const out = [];
  C.LEVELS.forEach((L, i) => { if (L.world !== prev) return; const lv = save.levels[i] || { stars: 0, cleared: false }; if ((lv.stars || 0) < 3) out.push({ i, n: i + 1, stars: lv.stars || 0, cleared: !!lv.cleared }); });
  out.sort((a, b) => a.stars - b.stars || a.i - b.i);
  return out;
}
export function worldUnlocked(save, w) {
  const W = C.WORLDS.find((x) => x.id === w); if (!W || !W.unlock) return true;
  const u = W.unlock; const prev = u.allLevelsWonInWorld ?? w - 1;
  return worldCleared(save, prev) && worldStars(save, prev) >= (u.minStarsInWorld || 0);
}
export function levelUnlocked(save, i) {
  if (i === 0) return true;
  const L = C.LEVELS[i]; if (!L) return false;
  // A level the player has already beaten stays open, so an older save does not lose progress.
  if (save.levels[i] && save.levels[i].cleared) return true;
  // The whole world stays shut until the previous world, including its queen, is beaten.
  if (L.world > 1 && !worldUnlocked(save, L.world)) return false;
  if (C.WORLD_START[L.world] === i) return true;
  return !!(save.levels[i - 1] && save.levels[i - 1].cleared);
}
export function cardLevels(save) { const o = {}; for (const id of C.ALL_CARDS) o[id] = Math.max(1, save.cards[id].level); return o; }

// Coins earned for a battle (pure). v0.8.12: Kill Reward = floor(sum of max HP of eliminated ants / 100).
// Win: Kill Reward + first clear (+ star rewards and daily bonus in applyBattleResult). Loss: Kill Reward only.
export function timeCoins(time, E = C.ECONOMY) { return 0; } // v0.8.6 EX1: time is not a coin line
export function killRewardCoins(killHp = 0) { return Math.floor(Math.max(0, Number(killHp) || 0) / 100); }
// v0.8.6.1: 3.2 made a World 7 clear pay about 300,000 coins (600,000 in two or three battles).
// 1.55 keeps World 1 the same and brings a World 7 first clear down to a few thousand.
export const COIN_GROWTH = 1.55;
// v0.8.7 EC7 (Yair's spec, 2026-12-07): the coin reward grows 3.5% from one level to the next inside a world and 10% when the next
// world starts (the factor chains, so W1 L10 -> W2 L1 is +10%). World 1 level 1 pays: first clear 100, victory 10-20, stars 10 / 30 / 60.
export const STEP_IN_WORLD = 1.035, STEP_NEW_WORLD = 1.10;
const _LF = [1];
export function levelFactor(levelIndex) {
  const i = Math.max(0, Math.min(C.LEVELS.length - 1, levelIndex | 0));
  while (_LF.length <= i) { const k = _LF.length; _LF.push(_LF[k - 1] * (C.worldOf(k) !== C.worldOf(k - 1) ? STEP_NEW_WORLD : STEP_IN_WORLD)); }
  return _LF[i];
}
export const FIRST_CLEAR_COINS = 100, STAR_COINS = [10, 30, 60], WIN_COINS = { min: 10, max: 20, powerLo: 50, powerHi: 600 };
// 'strength' of the ants a player killed: the sum of crumbsFor(type) (a worker = 1; a queen is worth several hundred).
export function killPowerOf(byType = {}) { let p = 0; for (const [t, n] of Object.entries(byType)) if (C.ANTS[t]) p += C.crumbsFor(t) * n; return p; }
// Victory (every win) = 10..20 coins at World 1 level 1, rising with the strength of the ants killed, times the level factor.
export function winBase(killPower = 0) { const k = Math.max(0, Math.min(1, (killPower - WIN_COINS.powerLo) / (WIN_COINS.powerHi - WIN_COINS.powerLo))); return WIN_COINS.min + (WIN_COINS.max - WIN_COINS.min) * k; }
export function starIncrements(levelIndex) { const F = levelFactor(levelIndex); return STAR_COINS.map((x) => Math.round(x * F)); }
export const TREF_S = 48; // fallback seconds when a level has no measured clear
// One smart-bot clear per level (seed 1000+17*level, card level 2/4/6 by world). Level 3 did not win; it uses 90 s.
export const TREF = [87.5,78.3,90,172.3,186.5,153.2,258.7,187.6,198.5,526.6,129.7,168.9,129.8,182.5,157.5,161.3,262.1,183.2,265.2,371.9,129.2,178,176.4,192.4,259.8,149,227.7,433,305,422.9,130.6,193.7,179.4,249.4,184.6,158.1,209,296.2,257.3,351.5,136.1,163,238.8,257.7,173.1,294.1,197.4,286.1,192.2,302,140.9,174.5,196.4,273.1,181,169.9,203.4,286.1,190.2,354.3,131.9,177,203.3,217.6,168.9,180.1,170,250.9,192.9,344,138.8,169.4,216.8,309.2,167,206,201.5,309.3,198.4,336.9];
export function trefSeconds(levelIndex) { return TREF[levelIndex] || TREF_S; }
export function replayBase(levelIndex, killPower = WIN_COINS.powerHi) { return levelFactor(levelIndex) * winBase(killPower); } // the victory pay for a given kill strength (default: the top of the 10-20 band)
export function battleCoins(result, { levelIndex = 0, firstClear = false, progress = 0, killPower = 0, killHp = 0 } = {}) {
  const F = levelFactor(levelIndex);
  const kill = killRewardCoins(killHp);
  if (result === 'win') {
    const clear = firstClear ? Math.round(FIRST_CLEAR_COINS * F) : 0;
    return { total: kill + clear, parts: { kill, firstClear: clear, replay: kill, base: kill } };
  }
  return { total: kill, parts: { kill } };
}
// Pick and grant a Perfect-level prize (cards or a booster). Only called for perfect wins.
export function grantPerfectPrize(save, rng = Math.random, table = C.ECONOMY.perfectPrizes, { noBooster = false } = {}) {
  if (noBooster) table = table.filter((p) => p.kind !== 'bonus'); // item 14: never more than ONE booster per award
  const total = table.reduce((s, p) => s + p.w, 0);
  let r = rng() * total, pick = table[0];
  for (const p of table) { r -= p.w; if (r <= 0) { pick = p; break; } }
  if (pick.kind === 'cards') {
    // v0.3 item 10: prizes are a way to OBTAIN cards - prefer one you don't own yet.
    // v0.5 item 7: a card prize lands in the inventory as ONE level-1 card.
    const locked = lockedCards(save);
    const pool = locked.length ? locked : C.ALL_CARDS.filter((id) => save.cards[id].unlocked);
    const id = pool[Math.floor(rng() * pool.length) % pool.length];
    const got = addCards(save, id, 1, 1); save.cards[id].fresh = true;
    return { kind: 'cards', id, level: 1, count: 1, newCard: got.newType, newLevel: got.newLevel, reveal: got.newType || got.newLevel };
  }
  return grantBooster(save, pick.id, pick.count);
}

// v0.7.7 S1 boss gift: the first clear of a world's queen pays ONE extra card, deterministic (no rng): the cheapest locked tower as an L1 card (ties: card order),
// otherwise one card of level max(2, cap - 2) (v0.7.8: cap - 1 from World 3 on) of the owned tower with the most cards (ties: card order). It lands in the inventory, marked fresh.
export function grantBossGift(save, levelIndex) {
  let id, level;
  const locked = lockedCards(save);
  if (locked.length) { const min = Math.min(...locked.map((x) => unlockPrice(x))); id = locked.find((x) => unlockPrice(x) === min); level = 1; }
  else {
    let best = -1; for (const x of C.ALL_CARDS) { const n = totalCards(save.cards[x]); if (n > best) { best = n; id = x; } }
    level = [2, 3, 4, 5, 5, 5, 5, 6][C.worldOf(levelIndex) - 1] || 2; // v0.8.6 UC1: explicit gift levels, not a cap derivative
  }
  const got = addCards(save, id, level, 1); save.cards[id].fresh = true;
  return { kind: 'cards', id, level, count: 1, newCard: got.newType, newLevel: got.newLevel, reveal: got.newType || got.newLevel, boss: true };
}
// Apply the outcome of a battle. Crumbs are NOT carried over (battle-only currency); only coins/unlocks/prizes persist.
// info: { kills, foodLeft, perfect, time }. Cards and prizes are granted ONLY on a win (prize only on a perfect win).
export function applyBattleResult(save, levelIndex, result, stars, info = {}, rng = Math.random) {
  const E = C.ECONOMY;
  const out = { coins: 0, parts: {}, unlocked: null, bonusReward: null, booster: null, prize: null, bossGift: null, firstClear: false, perfect: false, starCoins: 0, gems: 0 };
  if (result === 'win') {
    const lv = save.levels[levelIndex];
    out.firstClear = !lv.cleared;
    const lvW = C.WORLDS.find((x) => x.id === C.worldOf(levelIndex));
    const c = battleCoins('win', { levelIndex, firstClear: out.firstClear, killPower: info.killPower || 0, killHp: info.killHp || 0 });
    out.coins = c.total; out.parts = c.parts;
    // v0.7.6 E1: first-time star coins. The stored `stars` of an existing save count as already paid (no retroactive grant, nothing is paid on load).
    // A jump 1 -> 3 stars pays both steps; a repeat pays nothing.
    // v0.7.10 R1: the bonus is scaled by the world's coinMul (tuning economy.starBonusScale = 'coinMul'; anything else = flat) and rounded to 5.
    const before = lv.stars || 0; const inc = starIncrements(levelIndex); // v0.8.7 EC7: 10 / 30 / 60 x level factor, each star paid once, later improvements pay only the missing steps
    out.starParts = { s1: before < 1 && stars >= 1 ? inc[0] : 0, s2: before < 2 && stars >= 2 ? inc[1] : 0, s3: before < 3 && stars >= 3 ? inc[2] : 0 };
    out.starCoins = out.starParts.s1 + out.starParts.s2 + out.starParts.s3;
    if (out.starCoins) { out.coins += out.starCoins; out.parts.stars = out.starCoins; }
    // v0.8.2 EC6: the first win of each local day pays dailyWinBonus (info.day = 'YYYY-MM-DD' from the game; absent in sims = never paid)
    if (info.day && save.dailyWin !== info.day) { save.dailyWin = info.day; out.dailyBonus = Math.round(60 * Math.pow(COIN_GROWTH, highestWorld(save) - 1)); out.coins += out.dailyBonus; out.parts.daily = out.dailyBonus; }
    // v0.7.6 E3: gems from play - the first clear of a world's boss level, and the first 3 stars there
    out.gems = 0;
    if (out.firstClear && !lv.diamondTierPaid) { out.gems += stars >= 3 ? 5 : stars >= 2 ? 2 : 1; lv.diamondTierPaid = true; } // DX1: one total tier, never again
    if (C.isBossLevel(levelIndex) && out.firstClear) out.gems += E.bossGems.firstClear;
    if (out.gems) save.diamonds = (save.diamonds || 0) + out.gems;
    if (out.firstClear) {
      // v0.3 item 10: no card is unlocked by clearing a level any more.
      // v0.3 item 14: specific first-clear booster prizes (level 1 -> ONE Bomb)
      const fb = (E.firstClearBoosters || {})[levelIndex];
      if (fb) out.booster = grantBooster(save, fb, 1);
      if (E.bonusRewardOnFirstClear && !out.booster) { const b = C.BONUS_TYPES[Math.floor(rng() * C.BONUS_TYPES.length)]; out.booster = grantBooster(save, b, 1); out.bonusReward = b; }
    }
    if (out.firstClear && C.isBossLevel(levelIndex)) out.bossGift = grantBossGift(save, levelIndex); // v0.7.7 S1
    if (info.perfect) { out.perfect = true; out.prize = grantPerfectPrize(save, rng, undefined, { noBooster: !!out.booster }); }
    lv.cleared = true; lv.stars = Math.max(lv.stars, stars);
    if (info.time > 0 && (!lv.bestTime || info.time < lv.bestTime)) lv.bestTime = Math.round(info.time); // v0.8.2 U14: the best clear time (s)
    if (info.perfect) lv.perfect = true;
    // v0.6 item 5: first win of stage 2 -> the one-time Zapper onboarding (dimmed map, finger on Shop, free 5-card gift)
    save.onboard = save.onboard || newOnboardState();
    if (levelIndex === ZAPPER_STAGE && out.firstClear && save.onboard.zapperGift === 'none') { save.onboard.zapperGift = 'pending'; out.zapperGift = true; }
  } else {
    const c = battleCoins('lose', { levelIndex, progress: info.progress || 0, killPower: info.killPower || 0, killHp: info.killHp || 0 });
    out.coins = c.total; out.parts = c.parts;
  }
  save.coins += out.coins;
  return out;
}

// Prep-screen notes: a selected booster with 0 stock is a WARNING only (v0.3: it can be bought in battle with diamonds),
// it no longer blocks Defend.
export function prepIssues(save, bonuses) {
  return bonuses.filter((b) => (save.bonusStock[b] || 0) <= 0).map((b) => ({ kind: 'zeroBonus', bonus: b, blocking: false }));
}
// Prefer boosters that still have stock; fill the remaining slots with the previous picks (0-stock is allowed).
export function autoFixBonuses(save, bonuses, n = C.BATTLE.bonusTypesToBring) {
  const keep = bonuses.filter((b) => (save.bonusStock[b] || 0) > 0);
  for (const b of C.BONUS_TYPES) if (keep.length < n && !keep.includes(b) && (save.bonusStock[b] || 0) > 0) keep.push(b);
  for (const b of [...bonuses, ...C.BONUS_TYPES]) if (keep.length < n && !keep.includes(b)) keep.push(b);
  return keep.slice(0, n);
}

export function loadSave(storage) {
  try {
    const raw = storage && storage.getItem(SAVE_KEY);
    if (!raw) return newSave();
    const s = JSON.parse(raw);
    const base = newSave();
    // forward-compatible merge with defaults
    for (const id of C.ALL_CARDS) if (!s.cards[id]) s.cards[id] = base.cards[id];
    // v0.5 migration (save v2 -> v3): cards by level. An old card { level L, copies c } becomes ONE card of level L plus its
    // c loose copies (same value: 3 copies = L1, 2 x Ln = Ln+1); levels 1..L count as already seen (no NEW CARD reveal for them).
    for (const id of C.ALL_CARDS) {
      const c = s.cards[id];
      if (!c.inv || typeof c.inv !== 'object') {
        c.inv = {}; c.seen = [];
        if (c.unlocked && c.level >= 1) { c.inv[c.level] = 1; for (let L = 1; L <= c.level; L++) c.seen.push(L); }
        c.fresh = false;
      }
      // v0.6 migration (save v3 -> v4): no copies any more. Each loose copy becomes ONE level-1 card (a copy and a level-1
      // card both cost 12 coins, so nothing a player bought or won is lost). A type that only had copies gets unlocked.
      if (typeof c.copies === 'number' && c.copies > 0) { c.inv[1] = (c.inv[1] || 0) + c.copies; if (!c.seen.includes(1)) { c.seen.push(1); c.seen.sort((a, b) => a - b); c.fresh = true; } }
      delete c.copies;
      syncCard(c);
    }
    // v0.6 item 5: onboarding state. A player already past stage 2 skips the gift; without a Zapper he gets one now (+ reveal).
    if (!s.onboard || typeof s.onboard !== 'object') {
      s.onboard = newOnboardState();
      if (s.levels[ZAPPER_STAGE] && s.levels[ZAPPER_STAGE].cleared) {
        s.onboard.zapperGift = 'done';
        // v0.7: no direct Zapper grant any more - the one-time free pack below (D-P0) always holds the Zapper card
      }
    }
    if (s.onboard.firstBattle !== 'pending' && s.onboard.firstBattle !== 'done') s.onboard.firstBattle = 'done'; // v0.8.1 U1: a save from before the guide never sees it
    // v0.7 D-P0: saves from before v0.7 that are past stage 2 get the free pack ONCE (claimed in the Shop, map finger guides there).
    // A v0.6 save cannot tell "claimed" from "skipped on load" (both are 'done'), so every such save gets it once.
    if ((s.version || 1) < 5 && s.levels[ZAPPER_STAGE] && s.levels[ZAPPER_STAGE].cleared && s.onboard.zapperGift === 'done' && !s.onboard.legacyPack) {
      s.onboard.zapperGift = 'pending'; s.onboard.legacyPack = true; s.onboard.grantedOnLoad = false;
    }
    if (!s.seenSpecial || typeof s.seenSpecial !== 'object' || Array.isArray(s.seenSpecial)) s.seenSpecial = {}; // v0.8.2 U11: towers whose special-awakening banner has been shown
    // v0.8.1 U2: seenAnts = ants (and tips) the player has been introduced to. A save from before it pre-marks every ant of every level already cleared, so no card ever opens on a cleared level.
    if (!Array.isArray(s.seenAnts)) { s.seenAnts = []; s.levels.forEach((lv, i) => { if (lv && lv.cleared && C.LEVELS[i]) for (const t of levelAntTypes(i)) if (!s.seenAnts.includes(t)) s.seenAnts.push(t); }); }
    if (typeof s.packsSinceNew !== 'number') s.packsSinceNew = 0;
    for (const b of C.BONUS_TYPES) if (s.bonusStock[b] == null) s.bonusStock[b] = 0;
    while (s.levels.length < C.LEVELS.length) s.levels.push({ stars: 0, cleared: false });
    if (typeof s.diamonds !== 'number') s.diamonds = C.ECONOMY.diamonds.start;
    if (!s.calendar) s.calendar = newCalendarState();
    // v0.4 migration: card-blink flags (new field), new cards (Roasted Lava arrives locked via the loop above), save version 2
    if (!s.cardBlink || typeof s.cardBlink !== 'object') s.cardBlink = newCardBlinkState();
    for (const k of Object.keys(base.cardBlink)) if (typeof s.cardBlink[k] !== 'boolean') s.cardBlink[k] = false;
    if (!s.lastDeck) s.lastDeck = base.lastDeck.slice();
    if (!s.lastBonuses) s.lastBonuses = base.lastBonuses.slice();
    s.version = Math.max(s.version || 1, SAVE_VERSION);
    delete s.crumbs; // crumbs never persist
    s.settings = { ...defaultSettings(), ...(s.settings && typeof s.settings === 'object' ? s.settings : {}) }; // v0.8.1 J12: forward-compatible settings merge
    if (!['auto', 'on', 'off'].includes(s.settings.reduceMotion)) s.settings.reduceMotion = 'auto';
    if (typeof s.settings.haptics !== 'boolean') s.settings.haptics = true;
    if (typeof s.settings.lowGraphics !== 'boolean') s.settings.lowGraphics = false;
    s.debug = { reach: Array.isArray(s.debug && s.debug.reach) ? s.debug.reach.filter((x) => x && typeof x === 'object').slice(-20) : [] }; // v0.8.1 M8: local-only upgrade-reach log (last 20 battles), never sent anywhere
    return s;
  } catch (e) { return newSave(); }
}
export function writeSave(storage, save) {
  const copy = { ...save }; delete copy.crumbs;
  storage.setItem(SAVE_KEY, JSON.stringify(copy));
}

// v0.8.1 U7: consecutive losses on the same level (a win on it, or a loss on another level, restarts the count). Returns the run length after this result.
export function noteLossRun(save, li, won) {
  const r = save.lossRun;
  if (won) { if (r && r.li === li) save.lossRun = null; return 0; }
  if (r && r.li === li) r.n += 1; else save.lossRun = { li, n: 1 };
  return save.lossRun.n;
}
// v0.8.1 U9: the "next step" nudge (a pulsing ring + finger on the next unplayed level). Armed once after the Cards hint ('card') and once after the first L1 win ('l1');
// shown at most twice per save (onboard.nextHint = { shown, armed, done }).
export function nextHintState(save) { const o = save.onboard; if (!o || typeof o !== 'object') return { shown: 2, armed: '', done: [] }; /* no onboarding object (never in a loaded save): the nudge stays off */ if (!o.nextHint || typeof o.nextHint !== 'object') o.nextHint = { shown: 0, armed: '', done: [] }; return o.nextHint; }
export function armNextHint(save, kind) { const h = nextHintState(save); if (h.shown >= 2 || h.armed || h.done.includes(kind)) return false; h.armed = kind; return true; }
export function nextUnplayedLevel(save) { for (let i = 0; i < C.LEVELS.length; i++) if (!save.levels[i].cleared && levelUnlocked(save, i)) return i; return -1; }

// v0.8.2 U10: a save with at least one win is a returning player (the first-battle guide is not shown again)
export function isReturningPlayer(save) { return !!save && Array.isArray(save.levels) && save.levels.some((l) => l && l.cleared); }

// ---- v0.8.2 EC6: daily first-win bonus = 50 x coinMul of the level's world, capped at the W6 value (x2.0), rounded to 5
export function dailyWinBonus(coinMul) { return Math.round(C.DAILY_WIN.base * Math.min(coinMul, C.DAILY_WIN.capMul) / 5) * 5; }
export function calendarTable() { return C.COIN_MUL_SCHEDULE.map((m, i) => { const F = Math.pow(COIN_GROWTH, i); return { world: i + 1, coinMul: m, daily: Math.round(60 * F), star2: Math.round(20 * F), star3: Math.round(80 * F) }; }); }
// ---- v0.8.2 EC5a: cosmetic cabinet (coins only; a skin changes the pad colour and nothing else)
export function skinState(save) { if (!save.skins || typeof save.skins !== 'object') save.skins = { owned: [], equipped: {} }; return save.skins; }
export function skinOwned(save, id) { return skinState(save).owned.includes(id); }
export function buySkin(save, id) {
  const sk = C.SKINS.find((x) => x.id === id); if (!sk) return { ok: false, reason: 'unknown' };
  const st = skinState(save); if (st.owned.includes(id)) return { ok: false, reason: 'owned' };
  if ((save.coins || 0) < sk.price) return { ok: false, reason: 'coins' };
  save.coins -= sk.price; st.owned.push(id); st.equipped[sk.tower] = id; return { ok: true, price: sk.price };
}
export function equipSkin(save, tower, id) { const st = skinState(save); if (id == null) { delete st.equipped[tower]; return true; } const sk = C.SKINS.find((x) => x.id === id); if (!sk || sk.tower !== tower || !st.owned.includes(id)) return false; st.equipped[tower] = id; return true; }
export function skinPads(save) { const st = skinState(save), out = {}; for (const [t, id] of Object.entries(st.equipped)) { const sk = C.SKINS.find((x) => x.id === id); if (sk && st.owned.includes(id)) out[t] = sk.pad; } return out; }
export function nextSkinPrice(save) { const st = skinState(save); const left = C.SKINS.filter((x) => !st.owned.includes(x.id)).map((x) => x.price); return left.length ? Math.min(...left) : null; }

// ---- v0.8.2 U15: the Ant Book lists the ants of every level up to the next uncleared one (entered), plus ants shown by an intro card; unmet ants are silhouettes
export function metAnts(save) {
  let last = -1; (save.levels || []).forEach((l, i) => { if (l && l.cleared) last = i; });
  const met = new Set((save.seenAnts || []).filter((t) => C.ANTS[t]));
  for (let i = 0; i <= Math.min(C.LEVELS.length - 1, last + 1); i++) for (const t of levelAntTypes(i)) met.add(t);
  return met;
}
export function antLevels(type) { const out = []; C.LEVELS.forEach((_, i) => { if (levelAntTypes(i).includes(type)) out.push(i + 1); }); return out; }

// v0.8.3 U12: a level with flying ants and no air tower (Laser / Bug Zapper) in the deck -> offer one tap that adds one (the Laser first, else the Zapper) in place of the weakest card.
// deck: card ids; owned: unlocked card ids; levels: { id: { level } }; max: deck size. Returns { add, drop } (drop = null when the deck has a free slot) or null when nothing to offer.
export function airFixPlan(deck, owned, levels, max, air = C.AIR_COUNTERS) {
  if (deck.some((d) => air.includes(d))) return null;
  const add = ['laser', 'zapper'].find((id) => air.includes(id) && owned.includes(id)); if (!add) return null;
  if (deck.length < max) return { add, drop: null };
  const rank = (id) => (levels[id] ? levels[id].level : 1) * 10 + C.rarityRank(id); // lowest card level first, then the lower rarity; the last one in the deck on a tie
  let drop = null, best = 1e9; deck.forEach((id) => { const r = rank(id); if (r <= best) { best = r; drop = id; } });
  return { add, drop };
}
