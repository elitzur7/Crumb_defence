import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { serve } from './serve.mjs';
const OUT = process.env.OUT || '/workspace/ant-td/screens/v0.8.11';
mkdirSync(OUT, { recursive: true });
const srv = await serve(18913, 'www-test');
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage();
await page.emulate({ viewport: { width: 393, height: 852, deviceScaleFactor: 2.75, isMobile: true, hasTouch: true } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const reqs = [];
page.on('response', (r) => { if (r.url().includes('img/')) reqs.push(r.status() + ' ' + r.url()); });
await page.goto('http://127.0.0.1:18913/index.html', { waitUntil: 'load' });
await page.waitForFunction(() => window.__game);
await new Promise((r) => setTimeout(r, 1000));
const G = (fn, arg) => page.evaluate(fn, arg);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (n) => { await page.screenshot({ path: OUT + '/' + n + '.png' }); console.log('saved', n); };
await G(() => { const g = window.__game; g.S.cal = null; const s = g.S.save; for (const id of Object.keys(s.cards)) g.M.unlockCard(s, id); });
await G(() => {
  const g = window.__game; g.startBattle(2, ['moosie', 'slingshot', 'spray'], [], 3); const b = g.S.battle;
  b.nextWaveAt = 1e9; b.foodStored = 1e9;
  window.__tw = b.addTower('moosie', 4, 5); window.__tw.cd = 1e9;
  window.__upd = Object.getPrototypeOf(b).update.bind(b);
  window.__step = (n) => { for (let i = 0; i < n; i++) { window.__upd(1 / 60); g.consumeEvents(); } g.renderOnce(1 / 60); };
  window.__ant = (back, hp, type = 'worker') => { const a = b.spawn(type, Math.max(0, window.__tw.pathD - back)); a.speed = 0; a.hp = hp ?? a.hp; return a; };
  b.update = () => {}; // freeze the rAF sim without the pause overlay; we step manually
});
await sleep(300);
await G(() => window.__step(1));
await shot('01-board-moosie');
// placement ghost: simulate a drag of the moosie card
const ghost = await G(() => { const g = window.__game; const b = g.S.battle; const i = b.picks.indexOf('moosie'); return { i, picks: b.picks }; });
console.log(JSON.stringify(ghost));
// bite
const ev1 = await G(() => { const b = window.__game.S.battle; window.__tw.cd = 0; window.__a1 = window.__ant(12, 400); const log = []; for (let i = 0; i < 40; i++) { window.__upd(1 / 60); for (const e of b.events) log.push(e.type); window.__game.consumeEvents(); if (log.includes('bite')) break; } window.__step(4); window.__game.S.fx = []; window.__step(1); return { log, bites: window.__tw.bites, t: b.time, at: window.__tw._mBiteAt }; });
console.log('bite', JSON.stringify(ev1));
await shot('05-bite');
// swallow: every fifth bite
const ev2 = await G(() => { const b = window.__game.S.battle; const log = []; window.__a1.hp = 4000; window.__a1.maxHp = 4000; for (let i = 0; i < 600; i++) { window.__upd(1 / 60); const got = b.events.some((e) => e.type === 'swallow'); for (const e of b.events) log.push(e.type); window.__game.consumeEvents(); if (got) break; } window.__step(6); window.__game.S.fx = []; return { log, bites: window.__tw.bites }; });
console.log('swallow', JSON.stringify(ev2));
await shot('06-swallow');
// satiety: kill ants with moosie
const ev3 = await G(() => { const b = window.__game.S.battle; for (const a of b.ants) a.dead = true; b.ants.length = 0; window.__tw.satiety = 0; window.__tw.bites = 1; const log = []; for (let k = 0; k < 3; k++) { const a = window.__ant(10, 1); for (let i = 0; i < 120; i++) { window.__upd(1 / 60); for (const e of b.events) log.push(e.type); window.__game.consumeEvents(); if (a.dead) break; } } window.__step(3); window.__game.S.fx = []; window.__game.S.ui = []; b.ants.length = 0; window.__step(1); return { log, sat: window.__tw.satiety }; });
console.log('satiety', JSON.stringify(ev3));
await shot('07-satiety');
// burp: fill satiety
const ev4 = await G(() => { const b = window.__game.S.battle; const tw = window.__tw; tw.satiety = tw.stat('satietyMax'); tw.satietyT = 6; tw.cd = 0; const a = window.__ant(10, 400); const log = []; for (let i = 0; i < 120; i++) { window.__upd(1 / 60); const got = b.events.some((e) => e.type === 'burp'); for (const e of b.events) log.push(e.type); window.__game.consumeEvents(); if (got) break; } window.__step(12); window.__game.S.fx = []; window.__game.S.ui = []; b.ants.length = 0; window.__step(1); return { log, sat: tw.satiety }; });
console.log('burp', JSON.stringify(ev4));
await shot('08-burp');
// vortex: level 5
const ev5 = await G(() => { const g = window.__game, b = g.S.battle; const tw = window.__tw; tw.lvl = 5; tw.cd = 1e9; tw.vortexCd = 0; for (const a of b.ants) a.dead = true; b.ants.length = 0; window.__ant(50, 900); const log = []; for (let i = 0; i < 120; i++) { window.__upd(1 / 60); const got = b.events.some((e) => e.type === 'vortex'); for (const e of b.events) log.push(e.type); g.consumeEvents(); if (got) break; } window.__step(20); window.__game.S.fx = []; window.__step(1); return { log, vortexT: tw.vortexT }; });
console.log('vortex', JSON.stringify(ev5));
await shot('09-vortex');
await G(() => { const g = window.__game; const b = g.S.battle; window.__tw.lvl = 1; const i = b.picks.indexOf('moosie'); g.S.drag = { i, x: 6.5 * 40, y: 5.5 * 40 + 68 + 34, moved: true }; g.renderOnce(1 / 60); });
await sleep(100); await shot('01b-placement-ghost');
await G(() => { window.__game.S.drag = null; });
console.log('img requests', reqs, 'errors', errors);
await browser.close(); srv.close();
