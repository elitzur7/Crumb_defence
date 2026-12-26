// Procedural, soft & cute art. Everything is drawn with canvas paths - no external assets.
import * as C from './config.js';
import { marbleDrawScale } from './sim.js';
import * as R8 from './recipes.js';
import { INK, FONT_BODY, FONT_DISPLAY, mixHex, drawGlossyBlob, drawCoin, ramp, candyStar, bakedBox, sprStats, clearSprites } from './recipes.js';
import { SPRITE_CACHE_BUDGET } from './gfx.js';
export * from './recipes.js'; // v0.8.0: the shared candy recipes (ramp, drawGlossyBlob, drawBeveledTile, drawPillButton, drawChunkyText, contactShadow, lightBurst, coin / pile, ...)

export const CRUMB_OUTLINE = '#2e1a12'; // v0.7.4 P: the carried crumb's outline (INK is #523c4b)
export const FONT = FONT_BODY; // v0.8.1 F1: plain body font for A.text; Lilita One (FONT_DISPLAY) only in drawChunkyText, pill labels and A.text calls with display=true (titles / numbers >= 16 px)

export function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
export function shade(hex, amt) {
  let c = hex.replace('#', ''); if (c.length === 3) c = c.split('').map((x) => x + x).join('');
  const n = parseInt(c, 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = (v) => Math.max(0, Math.min(255, Math.round(amt > 0 ? v + (255 - v) * amt : v * (1 + amt))));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
// v0.8.0: every blob in the game is now the glossy-candy blob (spec 6.3): 4-stop body ramp, bounce light, INK outline, ONE gloss (+ dot).
// opt: { gloss: 0..1 (default 1), cool, rim } as the 8th argument.
export function blob(ctx, x, y, rx, ry, color, lw = 2, rot = 0, opt) {
  drawGlossyBlob(ctx, x, y, rx, ry, color, opt ? { lw, rot, ...opt } : { lw, rot });
}
// soft radial contact shadow (v0.3: feathered edge instead of a hard ellipse)
export function shadow(ctx, x, y, rx, ry = rx * 0.35, a = 0.2) {
  ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / Math.max(rx, 0.01));
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx * 1.15);
  g.addColorStop(0, `rgba(74,40,60,${a * 1.25})`); g.addColorStop(0.55, `rgba(74,40,60,${a * 0.85})`); g.addColorStop(1, 'rgba(74,40,60,0)');
  ctx.beginPath(); ctx.arc(0, 0, rx * 1.15, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill(); ctx.restore();
}
// thin light rim on the upper-left of a shape just drawn as an ellipse
export function rim(ctx, x, y, rx, ry, a = 0.7, from = Math.PI * 1.05, to = Math.PI * 1.55) {
  ctx.beginPath(); ctx.ellipse(x, y, rx * 0.86, ry * 0.86, 0, from, to); ctx.lineWidth = Math.max(1, Math.min(rx, ry) * 0.16); ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineCap = 'round'; ctx.stroke();
}
export let TEXT_SCALE = 1;
export function setTextScale(v) { TEXT_SCALE = v; }
export function text(ctx, s, x, y, size = 16, fill = '#fff', align = 'center', stroke = INK, weight = 'bold', display = false) {
  const sz = TEXT_SCALE > 1 ? Math.max(14, size * TEXT_SCALE) : size;
  ctx.font = `${weight} ${sz}px ${display ? FONT_DISPLAY : FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, sz / 4.5); ctx.strokeStyle = stroke; ctx.strokeText(s, x, y); }
  ctx.fillStyle = fill; ctx.fillText(s, x, y);
}
function eye(ctx, x, y, r, look = 0.5, blink = false) {
  if (blink) { ctx.beginPath(); ctx.moveTo(x - r, y); ctx.quadraticCurveTo(x, y + r * 0.7, x + r, y); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke(); return; }
  ctx.beginPath(); ctx.ellipse(x, y, r, r * 1.12, 0, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.arc(x + r * 0.35 * look, y + r * 0.1, r * 0.6, 0, Math.PI * 2); ctx.fillStyle = '#2b1d28'; ctx.fill();
  ctx.beginPath(); ctx.arc(x + r * 0.35 * look - r * 0.22, y - r * 0.2, r * 0.22, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.beginPath(); ctx.arc(x + r * 0.35 * look + r * 0.2, y + r * 0.34, r * 0.1, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill(); // v0.8.0: bead eye, second small highlight
}

// ---------------- crumb icon ----------------
export function crumbIcon(ctx, x, y, s = 1, dark = false) { // dark: the crumb an ant carries (v0.7.4 P: a darker, heavier outline so it reads against the ant and the trail)
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath(); ctx.moveTo(-7, 3); ctx.quadraticCurveTo(-8, -5, -1, -7); ctx.quadraticCurveTo(7, -7, 7, 0); ctx.quadraticCurveTo(7, 6, 0, 6); ctx.quadraticCurveTo(-6, 7, -7, 3); ctx.closePath();
  const g = ctx.createLinearGradient(0, -7, 0, 7); g.addColorStop(0, '#f6c77d'); g.addColorStop(1, '#d48f45');
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = dark ? 2.3 : 1.8; ctx.strokeStyle = dark ? CRUMB_OUTLINE : INK; ctx.stroke();
  ctx.fillStyle = '#7a4a2a'; for (const [a, b] of [[-3, -2], [2, 1], [-1, 3]]) { ctx.beginPath(); ctx.arc(a, b, 1.1, 0, 7); ctx.fill(); }
  ctx.restore();
}
export function coinIcon(ctx, x, y, s = 1) { drawCoin(ctx, x, y, Math.round(8 * s * 2) / 2); } // v0.8.0: the embossed-star coin (baked sprite per size)
// diamond (premium currency, earned from Daily Rewards only - no real money)
export function diamondIcon(ctx, x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.lineJoin = 'round';
  const top = -6, mid = -1.5, bot = 8;
  ctx.beginPath(); ctx.moveTo(-8, mid); ctx.lineTo(-4.5, top); ctx.lineTo(4.5, top); ctx.lineTo(8, mid); ctx.lineTo(0, bot); ctx.closePath();
  const g = ctx.createLinearGradient(-8, top, 8, bot); g.addColorStop(0, '#d9f6ff'); g.addColorStop(0.45, '#7fd3ff'); g.addColorStop(1, '#4a9de8');
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 1.7; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-8, mid); ctx.lineTo(8, mid); ctx.moveTo(-2, top); ctx.lineTo(-3.4, mid); ctx.lineTo(0, bot); ctx.lineTo(3.4, mid); ctx.lineTo(2, top);
  ctx.lineWidth = 0.9; ctx.strokeStyle = 'rgba(40,90,150,0.55)'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-5.6, mid - 0.6); ctx.lineTo(-3.6, top + 1); ctx.lineTo(-1.6, top + 1); ctx.lineTo(-3.2, mid - 0.6); ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
  ctx.restore();
}
// little wrapped present (Daily Rewards)
export function giftIcon(ctx, x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.lineJoin = 'round';
  rr(ctx, -11, -3, 22, 15, 3); let g = ctx.createLinearGradient(0, -3, 0, 12); g.addColorStop(0, '#ffb3cb'); g.addColorStop(1, '#f17ea6'); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
  rr(ctx, -13, -8, 26, 7, 2.5); g = ctx.createLinearGradient(0, -8, 0, -1); g.addColorStop(0, '#ffd0e0'); g.addColorStop(1, '#ff9ab9'); ctx.fillStyle = g; ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffe36e'; ctx.fillRect(-2.2, -8, 4.4, 20); ctx.strokeRect(-2.2, -8, 4.4, 20);
  for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sx * 5, -11, 5, 3, sx * 0.5, 0, 7); ctx.fillStyle = '#ffe36e'; ctx.fill(); ctx.stroke(); }
  ctx.restore();
}
// v0.4 item 1: monthly streak boxes (days 10 / 20 / 30) - bigger, more colourful; tier 3 (day 30) is clearly the biggest and
// most attractive (gold, rainbow ribbon, rotating glow + sparkles). Contents stay a surprise (visual only).
const BOX_STYLES = [
  null,
  { body: ['#9ff0e0', '#3fc0b0'], lid: ['#c8fff4', '#69d8c8'], ribbon: '#ff7fa8', knot: '#ffb3cb' },        // day 10: mint + pink
  { body: ['#d7c2ff', '#9a72e8'], lid: ['#ece2ff', '#b896f5'], ribbon: '#ffd45e', knot: '#fff0a0' },        // day 20: violet + gold
  { body: ['#fff0a0', '#f2b632'], lid: ['#fff8cf', '#ffd45e'], ribbon: 'rainbow', knot: '#ff7fa8' },       // day 30: gold + rainbow
];
export function monthBox(ctx, x, y, s, tier, t = 0, reached = false) {
  const st = BOX_STYLES[tier] || BOX_STYLES[1];
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  if (tier === 3) { // glow + rays behind the big box
    ctx.save(); ctx.rotate(t * 0.5); for (let k = 0; k < 10; k++) { ctx.rotate(Math.PI / 5); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-4 * s, -30 * s); ctx.lineTo(4 * s, -30 * s); ctx.closePath(); ctx.fillStyle = 'rgba(255,226,120,0.35)'; ctx.fill(); } ctx.restore();
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 28 * s); g.addColorStop(0, 'rgba(255,240,170,0.9)'); g.addColorStop(1, 'rgba(255,240,170,0)'); ctx.beginPath(); ctx.arc(0, 0, 28 * s, 0, 7); ctx.fillStyle = g; ctx.fill();
  }
  const bob = Math.sin(t * 3 + tier) * (tier === 3 ? 1.6 : 0.8);
  ctx.translate(0, bob); ctx.scale(s, s);
  shadow(ctx, 0, 13, 13, 3, 0.18);
  // body
  rr(ctx, -12, -3, 24, 16, 3.5); let g = ctx.createLinearGradient(0, -3, 0, 13); g.addColorStop(0, st.body[0]); g.addColorStop(1, st.body[1]); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
  // polka dots on the body
  ctx.fillStyle = 'rgba(255,255,255,0.55)'; for (const [dx, dy] of [[-7, 3], [7, 8], [-6, 10], [8, 1]]) { ctx.beginPath(); ctx.arc(dx, dy, 1.3, 0, 7); ctx.fill(); }
  // lid (pops a little on tier 3)
  const lift = tier === 3 ? Math.max(0, Math.sin(t * 2.4)) * 1.6 : 0;
  rr(ctx, -14, -9 - lift, 28, 7.5, 2.5); g = ctx.createLinearGradient(0, -9, 0, -1); g.addColorStop(0, st.lid[0]); g.addColorStop(1, st.lid[1]); ctx.fillStyle = g; ctx.fill(); ctx.stroke();
  // ribbon
  const rib = st.ribbon === 'rainbow' ? (() => { const r = ctx.createLinearGradient(0, -9, 0, 13); for (const [o, c] of [[0, '#ff7fa8'], [0.25, '#ffb347'], [0.5, '#ffe36e'], [0.75, '#7fe0a0'], [1, '#7fc4ff']]) r.addColorStop(o, c); return r; })() : st.ribbon;
  ctx.fillStyle = rib; ctx.fillRect(-2.6, -9 - lift, 5.2, 22 + lift); ctx.strokeRect(-2.6, -9 - lift, 5.2, 22 + lift);
  ctx.fillRect(-12, 3, 24, 3.6); ctx.strokeRect(-12, 3, 24, 3.6);
  for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sx * 5.5, -12.5 - lift, 5.6, 3.4, sx * 0.5, 0, 7); ctx.fillStyle = st.knot; ctx.fill(); ctx.stroke(); }
  ctx.beginPath(); ctx.arc(0, -11.5 - lift, 2.2, 0, 7); ctx.fillStyle = st.knot; ctx.fill(); ctx.stroke();
  // shine + question mark (contents are a surprise)
  ctx.beginPath(); ctx.ellipse(-7, -0.5, 2.6, 1, -0.3, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill();
  if (!reached) { ctx.font = `bold 12px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.strokeText('?', 7.5, 9.5); ctx.fillStyle = '#ffffff'; ctx.fillText('?', 7.5, 9.5); }
  ctx.restore();
  if (tier >= 2) for (let k = 0; k < (tier === 3 ? 4 : 2); k++) { const a = t * 1.6 + k * (Math.PI * 2 / (tier === 3 ? 4 : 2)); starShape(ctx, x + Math.cos(a) * 20 * s, y + bob + Math.sin(a) * 13 * s, (tier === 3 ? 3.4 : 2.4) * (0.75 + 0.25 * Math.sin(t * 5 + k)), '#fff7a8', 1); }
}
// v0.4 item 16 (visuals only): stage markers on the level map - a chunky 3D disc (side + glossy top + inner ring) instead of a
// flat numbered circle. One template, small per-stage nuances: each stage has its own colour and a little ornament on top;
// cleared stages get a gold rim, a perfect (3-star) stage a little crown; the last (boss) stage is a crown-shaped badge.
const NODE_COLS = ['#ffc38a', '#ffb3c1', '#b9e89a', '#9fd6ff', '#c9b6f2', '#ffd27a', '#ff9e9e', '#a8e6e0', '#f7b6e8', '#d7b8ff'];
const W5_NODE_COLS = ['#a9d8de', '#8fcbd5', '#b9e2e6', '#9ecfd6', '#c4e8ec']; // v0.8.1 W8: world 5 map nodes - the teal-diner family (#a9d8de) with pink icing accents (ring, sprinkles, donut ornament)
const W6_NODE_COLS = ['#f0c078', '#e8a33d', '#f6d49a', '#eab25a', '#f9dfae']; // v0.8.2 PP8: world 6 map nodes - the maple/honey family with a syrup-amber ring and a pancake ornament
const W7_NODE_COLS = ['#d2b1e4', '#c45ad0', '#e7c6f2', '#b48cc8', '#f3c9ef'];
const W8_NODE_COLS = ['#f3e6d8', '#7ec8e8', '#fff6ea', '#e7b89a', '#d7f4ff'];
const NODE_ORN = ['leaf', 'crumb', 'bubble', 'wing', 'shield', 'cloud', 'cone', 'mask', 'dots', 'crown'];
function miniCrown(ctx, x, y, s, fill = '#ffe36e') {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath(); ctx.moveTo(-7, 3); ctx.lineTo(-8, -5); ctx.lineTo(-3.5, -1); ctx.lineTo(0, -7); ctx.lineTo(3.5, -1); ctx.lineTo(8, -5); ctx.lineTo(7, 3); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -0.5, 1.4, 0, 7); ctx.fillStyle = '#ff6f91'; ctx.fill();
  ctx.restore();
}
function nodeOrnament(ctx, kind, x, y, t) {
  ctx.save(); ctx.translate(x, y); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
  switch (kind) {
    case 'leaf': ctx.rotate(-0.5); ctx.beginPath(); ctx.ellipse(0, 0, 6, 3.2, 0, 0, 7); ctx.fillStyle = '#8fdc7a'; ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(5, 0); ctx.stroke(); break;
    case 'crumb': blob(ctx, 0, 0, 5, 4, '#e8b878', 1.6); ctx.fillStyle = '#8a5a3a'; ctx.beginPath(); ctx.arc(-1.5, -0.5, 1, 0, 7); ctx.arc(2, 1, 0.8, 0, 7); ctx.fill(); break;
    case 'bubble': for (const [bx, by, r] of [[-3, 1, 3.4], [3, -2, 2.6], [4, 3, 1.6]]) { ctx.beginPath(); ctx.arc(bx, by + Math.sin(t * 2 + bx) * 0.8, r, 0, 7); ctx.fillStyle = '#c9f5b8'; ctx.fill(); ctx.stroke(); } break;
    case 'wing': for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sx * 4, 0, 5, 2.8, sx * -0.5 + Math.sin(t * 8) * 0.15 * sx, 0, 7); ctx.fillStyle = 'rgba(225,245,255,0.95)'; ctx.fill(); ctx.strokeStyle = '#6f9cc2'; ctx.stroke(); } break;
    case 'shield': ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(5, -3); ctx.quadraticCurveTo(5, 3, 0, 6); ctx.quadraticCurveTo(-5, 3, -5, -3); ctx.closePath(); ctx.fillStyle = '#dfe4ef'; ctx.fill(); ctx.stroke(); break;
    case 'cloud': for (const [bx, by, r] of [[-4, 1, 3.2], [0, -1.5, 4], [4, 1, 3.2]]) { ctx.beginPath(); ctx.arc(bx, by, r, 0, 7); ctx.fillStyle = '#ffffff'; ctx.fill(); } ctx.beginPath(); ctx.ellipse(0, 0.5, 8, 4.5, 0, 0, 7); ctx.strokeStyle = 'rgba(82,60,75,0.5)'; ctx.stroke(); break;
    case 'cone': ctx.beginPath(); ctx.moveTo(-4.5, 4); ctx.lineTo(0, -6); ctx.lineTo(4.5, 4); ctx.closePath(); ctx.fillStyle = '#ffa25e'; ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillRect(-2.4, -1, 4.8, 1.8); break;
    case 'mask': blob(ctx, 0, 0, 6, 4, '#a7afbb', 1.6); for (const sx of [-2.5, 2.5]) { ctx.beginPath(); ctx.arc(sx, -0.5, 1.6, 0, 7); ctx.fillStyle = '#d9f3ff'; ctx.fill(); ctx.stroke(); } break;
    case 'dots': for (let k = 0; k < 5; k++) { const a = k * 1.256 + t; blob(ctx, Math.cos(a) * 4.5, Math.sin(a) * 2.6, 1.6, 1.6, '#f2a65f', 1.1); } break;
    case 'crown': miniCrown(ctx, 0, 0, 1.05); break;
    case 'pancake': for (const [py, c] of [[2.6, '#e8a33d'], [0, '#f3c98b'], [-2.6, '#f3c98b']]) { ctx.beginPath(); ctx.ellipse(0, py, 5.6, 2.6, 0, 0, 7); ctx.fillStyle = c; ctx.fill(); ctx.stroke(); } rr(ctx, -1.8, -4.4, 3.6, 2.4, 0.8); ctx.fillStyle = '#fff2b8'; ctx.fill(); break; // v0.8.2 PP8
    case 'tart': ctx.beginPath(); ctx.arc(0, 0, 5.2, 0, 7); ctx.fillStyle = '#e0a15a'; ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 3.1, 0, 7); ctx.fillStyle = '#c45ad0'; ctx.fill(); break;
    case 'donut': ctx.beginPath(); ctx.arc(0, 0, 5.4, 0, 7); ctx.fillStyle = '#f7b6c8'; ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 1.7, 0, 7); ctx.fillStyle = '#8a5a3a'; ctx.fill(); for (const [dx, dy, c] of [[-3, -2.4, '#ffe27a'], [3, -2, '#8fd0f7'], [0, 3.6, '#ffffff']]) { ctx.fillStyle = c; ctx.fillRect(dx - 1.1, dy - 0.5, 2.2, 1); } break; // v0.8.1 W8
  }
  ctx.restore();
}
export function mapNode(ctx, x, y, i, st, t = 0) {
  const w5 = C.ART81 && C.worldOf(i) === 5, w6 = C.ART81 && C.worldOf(i) === 6, w7 = C.ART81 && C.worldOf(i) === 7, w8 = C.ART81 && C.worldOf(i) === 8, base = !st.open ? '#cfc6cf' : w8 ? W8_NODE_COLS[i % W8_NODE_COLS.length] : w7 ? W7_NODE_COLS[i % W7_NODE_COLS.length] : w6 ? W6_NODE_COLS[i % W6_NODE_COLS.length] : w5 ? W5_NODE_COLS[i % W5_NODE_COLS.length] : NODE_COLS[i % NODE_COLS.length];
  const R = st.boss ? 29 : 27, depth = 7;
  ctx.save();
  shadow(ctx, x, y + 26, 30, 7, 0.28);
  if (st.next) { ctx.beginPath(); ctx.ellipse(x, y + 3, R + 7 + Math.sin(t * 4) * 2, R * 0.92 + 6, 0, 0, 7); ctx.fillStyle = 'rgba(255,212,94,0.35)'; ctx.fill(); }
  // side (depth)
  ctx.beginPath(); ctx.ellipse(x, y + depth, R, R * 0.9, 0, 0, Math.PI); ctx.lineTo(x - R, y); ctx.ellipse(x, y, R, R * 0.9, 0, Math.PI, 0, true); ctx.closePath();
  ctx.fillStyle = shade(base, -0.3); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  // top face: a crown-shaped badge for the boss stage, a round disc otherwise
  ctx.beginPath();
  if (st.boss) { const pts = 5; for (let k = 0; k <= pts * 2; k++) { const a = Math.PI + k / (pts * 2) * Math.PI; const rr2 = k % 2 ? R * 0.82 : R; if (k === 0) ctx.moveTo(x + Math.cos(a) * R, y + Math.sin(a) * R * 0.9); else ctx.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2 * 0.9 - (k % 2 ? 0 : 3)); } ctx.ellipse(x, y, R, R * 0.9, 0, 0, Math.PI); }
  else ctx.ellipse(x, y, R, R * 0.9, 0, 0, 7);
  const g = ctx.createRadialGradient(x - R * 0.35, y - R * 0.4, 2, x, y, R * 1.1); g.addColorStop(0, shade(base, 0.55)); g.addColorStop(0.6, base); g.addColorStop(1, shade(base, -0.12));
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = st.cleared ? '#e0a830' : INK; ctx.stroke();
  if (st.cleared) { ctx.beginPath(); ctx.ellipse(x, y, R - 2.5, R * 0.9 - 2.5, 0, 0, 7); ctx.lineWidth = 2; ctx.strokeStyle = '#ffe9a0'; ctx.stroke(); }
  // inner ring + gloss
  ctx.beginPath(); ctx.ellipse(x, y + 1, R * 0.66, R * 0.6, 0, 0, 7); ctx.lineWidth = 2; ctx.strokeStyle = w6 && st.open ? 'rgba(201,119,43,0.95)' : w5 && st.open ? 'rgba(247,182,200,0.95)' : `rgba(255,255,255,${st.open ? 0.55 : 0.3})`; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(x - R * 0.38, y - R * 0.5, R * 0.36, R * 0.16, -0.4, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill();
  if (st.open) {
    R8.drawChunkyText(ctx, String(i + 1), x, y + 1, 25, { mode: 'num' });
    nodeOrnament(ctx, w7 ? (st.boss ? 'crown' : 'tart') : w6 ? (st.boss ? 'crown' : 'pancake') : w5 ? (st.boss ? 'crown' : 'donut') : NODE_ORN[i % NODE_ORN.length], x + R * 0.72, y - R * 0.72, t);
    if (st.stars >= 3 && !st.boss) miniCrown(ctx, x, y - R - 3, 1.1);
  } else {
    rr(ctx, x - 8, y - 3, 16, 13, 3); ctx.fillStyle = '#8c8090'; ctx.fill(); ctx.beginPath(); ctx.arc(x, y - 4, 5.5, Math.PI, 0); ctx.lineWidth = 3; ctx.strokeStyle = '#8c8090'; ctx.stroke();
  }
  ctx.restore();
}
export function starShape(ctx, x, y, r, fill, lw = 2) { candyStar(ctx, x, y, r, fill, lw); } // v0.8.0: a gloss-ramped candy star (same call shape)

// ---------------- ANTS (chibi, side/3-4 view, facing right) ----------------
// Warm caramel palette, big heads, glossy eyes, thick clean outlines.
export const ANT_COL = { small: '#f8b05b', worker: '#f58f36', big: '#de6f2a', gasmask: '#f58f36', armored: '#e98031', flyer: '#f9a655', queen: '#fa7171', queen2: '#b17cfa', sprinter: '#f58f36', heavy: '#be5022', greasy: '#f3972e', mama: '#de6b36', queen3: '#eeaa46', nurse: '#f79872', queen4: '#f990ab', glazed: '#f6c271', queen5: '#ed5a89', drone: '#ed9f2b', queen6: '#ce7625', shieldbearer: '#7b52dc', queen7: '#d046df', sugarcube: '#efe6ff', queen8: '#7ec8e8', dropcarrier: '#f0c36a', crate: '#e0a060', black_small: '#3a3544', black_worker: '#2a2632', black_flyer: '#322e3c' }; // v0.8.5 ANT5a vivid hexes; v0.8.13 charcoal black variants
const BLACK_RIM = '#f4efe4'; // cream rim so charcoal bodies stay readable on every trail
const ALW = 2.4; // ant outline width (v0.3: thinner = softer)
export const PLAY_ANT_SCALE = 0.72; // v0.8.5 ANT4: play-field draw scale only. Book, prep and result stay full size.
let _play = null;
let _wp = false; // Plan v3 Phase A: painterly surface on the Worker only (orig === 'worker')
let _workerGrain = null, _workerGrainTried = false, _grainPatCtx = null, _grainPat = null;
export function workerGrainCanvas() { return bakeWorkerGrain(); }
function workerInk(col) {
  return col ? mixHex(shade(col, -0.42), '#6a3424', 0.48) : '#6a3a2c';
}
function workerPlayEdge(col) {
  return mixHex(shade(col, -0.16), '#e0a060', 0.34);
}
function bakeWorkerGrain() {
  if (_workerGrainTried) return _workerGrain;
  _workerGrainTried = true;
  try {
    const n = 96, cv = makeCanvas(n, n), g = cv.getContext('2d');
    const img = g.createImageData(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4;
      let h = (x * 374761393 + y * 668265263) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
      const v = 198 + (h % 48), warm = (h >>> 9) % 10;
      img.data[i] = Math.min(255, v + 10); img.data[i + 1] = Math.min(255, v - 4 + warm); img.data[i + 2] = Math.max(0, v - 22); img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    _workerGrain = cv;
  } catch (e) { _workerGrain = null; }
  return _workerGrain;
}
function workerGrainPattern(ctx) {
  const grain = bakeWorkerGrain();
  if (!grain) return null;
  if (_grainPatCtx !== ctx || !_grainPat) { _grainPatCtx = ctx; _grainPat = ctx.createPattern(grain, 'repeat'); }
  return _grainPat;
}
function workerSoftHighlight(ctx, x, y, rx, ry, gloss) {
  const hx = x - rx * 0.28, hy = y - ry * 0.4, rad = Math.max(rx, ry) * 0.62;
  const g = ctx.createRadialGradient(hx, hy, 0.15, hx + rx * 0.04, hy + ry * 0.06, rad);
  g.addColorStop(0, `rgba(255,246,226,${0.7 * gloss})`);
  g.addColorStop(0.38, `rgba(255,214,158,${0.32 * gloss})`);
  g.addColorStop(1, 'rgba(255,196,130,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(hx, hy, rx * 0.52, ry * 0.36, -0.42, 0, Math.PI * 2); ctx.fill();
}
function workerPlayEye(ctx, x, y, rx, ry) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fillStyle = '#fff8ee'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + rx * 0.12, y + ry * 0.08, rx * 0.55, ry * 0.55, 0, 0, 7); ctx.fillStyle = '#2a1814'; ctx.fill();
  const hg = ctx.createRadialGradient(x - rx * 0.22, y - ry * 0.28, 0.1, x - rx * 0.18, y - ry * 0.22, Math.max(0.7, rx * 0.28));
  hg.addColorStop(0, 'rgba(255,250,240,0.95)'); hg.addColorStop(1, 'rgba(255,230,190,0)');
  ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(x - rx * 0.2, y - ry * 0.24, Math.max(0.7, rx * 0.26), 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x + rx * 0.2, y + ry * 0.22, Math.max(0.4, rx * 0.1), 0, 7); ctx.fillStyle = 'rgba(255,220,170,0.7)'; ctx.fill();
}
function workerPaintBlob(ctx, x, y, rx, ry, col, lw = ALW, gloss = 1) {
  const play = !!_play, low = !!MOTION.lowGraphics, m = Math.min(rx, ry);
  const apricot = mixHex(col, '#ffc48a', play ? 0.36 : 0.28);
  const lit = mixHex(apricot, '#fff1d2', play ? 0.46 : 0.4);
  const terra = shade(mixHex(col, '#c44a22', play ? 0.4 : 0.32), -0.1);
  const deep = shade(mixHex(col, '#8a3218', 0.26), -0.2);
  const g = ctx.createRadialGradient(x - rx * 0.4, y - ry * 0.5, Math.max(0.4, m * 0.06), x + rx * 0.1, y + ry * 0.16, Math.max(rx, ry) * 1.2);
  g.addColorStop(0, lit); g.addColorStop(0.28, apricot); g.addColorStop(0.58, mixHex(col, '#f0a050', 0.12)); g.addColorStop(0.82, terra); g.addColorStop(1, deep);
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.clip();
  if (!low) {
    const sh = ctx.createRadialGradient(x + rx * 0.4, y + ry * 0.44, m * 0.06, x + rx * 0.1, y + ry * 0.16, Math.max(rx, ry) * 1.14);
    sh.addColorStop(0, 'rgba(168,72,32,0.34)'); sh.addColorStop(0.5, 'rgba(168,72,32,0.12)'); sh.addColorStop(1, 'rgba(168,72,32,0)');
    ctx.fillStyle = sh; ctx.fillRect(x - rx - 1, y - ry - 1, rx * 2 + 2, ry * 2 + 2);
    const bounce = ctx.createRadialGradient(x - rx * 0.05, y + ry * 0.55, 0.2, x, y + ry * 0.42, Math.max(rx, ry) * 0.7);
    bounce.addColorStop(0, 'rgba(255,196,120,0.34)'); bounce.addColorStop(1, 'rgba(255,196,120,0)');
    ctx.fillStyle = bounce; ctx.fillRect(x - rx - 1, y - ry - 1, rx * 2 + 2, ry * 2 + 2);
  }
  if (gloss > 0 && m >= 2.2) workerSoftHighlight(ctx, x, y, rx, ry, (low ? 0.72 : 1) * gloss);
  if (!low) {
    const pat = workerGrainPattern(ctx);
    if (pat) {
      ctx.globalAlpha = play ? 0.16 : 0.18; ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = pat; ctx.fillRect(x - rx - 1, y - ry - 1, rx * 2 + 2, ry * 2 + 2);
    }
  }
  ctx.restore();
  if (!low) {
    ctx.beginPath(); ctx.ellipse(x, y, rx * 0.86, ry * 0.86, 0, Math.PI * 0.08, Math.PI * 0.6);
    ctx.lineWidth = Math.max(1.05, m * 0.15); ctx.lineCap = 'round'; ctx.strokeStyle = mixHex(col, '#ffe2a8', 0.58); ctx.globalAlpha = play ? 0.42 : 0.5; ctx.stroke(); ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.ellipse(x, y, rx * 0.92, ry * 0.92, 0, Math.PI * 1.06, Math.PI * 1.54);
    ctx.lineWidth = Math.max(0.9, m * 0.11); ctx.strokeStyle = 'rgba(255,232,196,0.5)'; ctx.stroke();
  }
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  if (play) {
    ctx.lineWidth = 1; ctx.strokeStyle = workerPlayEdge(col); ctx.globalAlpha = 0.24; ctx.stroke(); ctx.globalAlpha = 1;
  } else {
    ctx.lineWidth = lw || ALW; ctx.strokeStyle = mixHex(INK, '#7a4030', 0.42); ctx.globalAlpha = 0.94; ctx.stroke(); ctx.globalAlpha = 1;
  }
}
function playSegment(ctx, x, y, rx, ry, col) {
  // v0.8.5 ANT5b: radial volume. Highlight up-left, terminator on the far side. No ink.
  if (_wp) { workerPaintBlob(ctx, x, y, rx, ry, col, 1.15, 0.85); return; }
  const g = ctx.createRadialGradient(x - rx * 0.35, y - ry * 0.45, Math.max(0.4, Math.min(rx, ry) * 0.05), x, y, Math.max(rx, ry));
  g.addColorStop(0, shade(col, 0.22)); g.addColorStop(0.45, col); g.addColorStop(0.78, shade(col, -0.14)); g.addColorStop(1, shade(col, -0.28));
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.save(); ctx.globalAlpha *= 0.22; ctx.lineWidth = 1; ctx.strokeStyle = shade(col, -0.22); ctx.stroke(); ctx.restore();
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.ellipse(-rx * 0.32, -ry * 0.40, Math.max(1.1, rx * 0.38), Math.max(0.7, ry * 0.22), -0.45, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.55; ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.ellipse(x, y, rx * 0.92, ry * 0.92, 0, Math.PI * 0.02, Math.PI * 0.52);
  ctx.save(); ctx.lineWidth = 1.2; ctx.strokeStyle = shade(col, -0.32); ctx.globalAlpha = 0.35; ctx.stroke(); ctx.restore();
  if (_play && _play.rim) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.lineWidth = 1.7; ctx.strokeStyle = _play.rim; ctx.stroke(); }
}
function playEye(ctx, x, y, rx, ry) {
  if (_wp) { workerPlayEye(ctx, x, y, rx, ry); return; }
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fillStyle = '#fffdf8'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + rx * 0.12, y + ry * 0.08, rx * 0.55, ry * 0.55, 0, 0, 7); ctx.fillStyle = '#1a1218'; ctx.fill();
  ctx.beginPath(); ctx.arc(x - rx * 0.22, y - ry * 0.28, Math.max(0.55, rx * 0.18), 0, 7); ctx.fillStyle = '#ffffff'; ctx.fill();
}
function softBlob(ctx, x, y, rx, ry, col, lw = ALW, gloss = 1) {
  if (_wp) { workerPaintBlob(ctx, x, y, rx, ry, col, lw, gloss); return; }
  if (_play) { playSegment(ctx, x, y, rx, ry, col); return; }
  drawGlossyBlob(ctx, x, y, rx, ry, col, { lw, gloss, line: _rim || undefined });
}
// v0.8.0 bead eye: a tall dark oval, a big upper-left highlight + a small lower-right one. mood: '' | 'hurt' (> <) | 'dizzy' (spiral) | 'cheer' (^ ^)
function glossyEye(ctx, x, y, rx, ry, blink, mood = '', side = 1) {
  if (mood === 'hurt') { ctx.beginPath(); ctx.moveTo(x - rx * 0.9 * side, y - ry * 0.55); ctx.lineTo(x + rx * 0.7 * side, y); ctx.lineTo(x - rx * 0.9 * side, y + ry * 0.55); ctx.lineWidth = 2.1; ctx.strokeStyle = INK; ctx.stroke(); return; }
  if (mood === 'dizzy') { ctx.beginPath(); for (let k = 0; k <= 18; k++) { const a = k / 18 * Math.PI * 4, q = k / 18 * rx * 1.05; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke(); return; }
  if (mood === 'cheer') { ctx.beginPath(); ctx.moveTo(x - rx, y + ry * 0.25); ctx.quadraticCurveTo(x, y - ry * 0.95, x + rx, y + ry * 0.25); ctx.lineWidth = 2.3; ctx.strokeStyle = INK; ctx.stroke(); return; }
  if (blink) {
    ctx.beginPath(); ctx.moveTo(x - rx, y + 0.5); ctx.quadraticCurveTo(x, y + ry * 0.9, x + rx, y + 0.5);
    ctx.lineWidth = 1.9; ctx.strokeStyle = _wp && !_play ? workerInk(null) : INK; ctx.stroke(); return;
  }
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7);
  const g = ctx.createLinearGradient(0, y - ry, 0, y + ry);
  if (_wp) { g.addColorStop(0, '#2a1814'); g.addColorStop(0.62, '#4a2a28'); g.addColorStop(1, '#8a5648'); }
  else { g.addColorStop(0, '#24151f'); g.addColorStop(0.65, '#3b2533'); g.addColorStop(1, '#7a4f62'); }
  ctx.fillStyle = g; ctx.fill();
  ctx.beginPath(); ctx.ellipse(x - rx * 0.26, y - ry * 0.36, rx * 0.48, ry * 0.3, -0.3, 0, 7); ctx.fillStyle = _wp ? '#fff8ee' : '#ffffff'; ctx.fill();
  ctx.beginPath(); ctx.arc(x + rx * 0.4, y + ry * 0.42, rx * 0.22, 0, 7); ctx.fillStyle = _wp ? 'rgba(255,244,220,0.94)' : 'rgba(255,255,255,0.92)'; ctx.fill();
  if (_wp && !MOTION.lowGraphics) { ctx.beginPath(); ctx.ellipse(x - rx * 0.08, y + ry * 0.18, rx * 0.18, ry * 0.1, -0.4, 0, 7); ctx.fillStyle = 'rgba(255,214,160,0.28)'; ctx.fill(); }
}
function cheek(ctx, x, y, r = 2.8) { ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.66, 0, 0, 7); ctx.fillStyle = _play ? 'rgba(255,100,130,0.55)' : 'rgba(255,100,130,0.6)'; ctx.fill(); }
function leg(ctx, x0, y0, x1, y1, col, knee) { // v0.8.0 mitten foot. v0.8.6 play: a bent knee, quieter far legs.
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x0, y0);
  if (knee) ctx.lineTo(knee[0], knee[1]);
  else ctx.quadraticCurveTo((x0 + x1) / 2 + 0.6, (y0 + y1) / 2 + 0.6, x1, y1);
  if (knee) ctx.lineTo(x1, y1);
  if (_play) {
    const quiet = knee && knee[2];
    ctx.save(); ctx.globalAlpha *= quiet ? 0.45 : 1; ctx.lineWidth = quiet ? 1.35 : 2.35; ctx.strokeStyle = col; ctx.stroke();
    if (_wp && !quiet) { ctx.lineWidth = 1.05; ctx.strokeStyle = mixHex(col, '#fff1cc', 0.42); ctx.globalAlpha *= 0.55; ctx.stroke(); }
    ctx.beginPath(); ctx.arc(x1, y1, quiet ? 0.55 : 0.95, 0, 7); ctx.fillStyle = col; ctx.fill(); ctx.restore(); return;
  }
  ctx.lineWidth = 5.6; ctx.strokeStyle = _wp ? workerInk(col) : INK; ctx.stroke();
  ctx.lineWidth = 3.4; ctx.strokeStyle = col; ctx.stroke();
  if (_wp) { ctx.save(); ctx.lineWidth = 1.15; ctx.strokeStyle = mixHex(col, '#fff3d0', 0.4); ctx.globalAlpha *= 0.55; ctx.stroke(); ctx.restore(); }
  ctx.beginPath(); ctx.ellipse(x1 + 0.7, y1 + 0.5, 2.7, 1.9, 0, 0, 7); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 1.7; ctx.strokeStyle = _wp ? workerInk(col) : INK; ctx.stroke();
}

// v0.4 item 14e: Sprint Knight sneakers (white with a red swoosh-free stripe)
function sneaker(ctx, x, y, far) {
  ctx.beginPath(); ctx.ellipse(x + 1, y + 0.6, 2.8, 1.7, 0, 0, 7); ctx.fillStyle = far ? '#e6e6ee' : '#ffffff'; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 0.8, y + 0.4); ctx.lineTo(x + 2.4, y + 0.1); ctx.lineWidth = 1.1; ctx.strokeStyle = '#ff5a6e'; ctx.stroke();
}
// v0.7: the small variants wear their parent's look (gas mask / knight armour / wings) on the small body
const ANT_LOOK = { small_gasmask: 'gasmask', small_armed: 'armored', small_fly: 'flyer', black_small: 'small', black_worker: 'worker', black_flyer: 'flyer' };
let _rim = null;
// v0.7.9: a medical plus (a SHAPE, never a colour-only cue): 12-point cross, half-length s, arm width s*0.62
export function plusShape(ctx, x, y, s, fill, lw = 1.5) {
  const a = s * 0.31, t = s;
  ctx.beginPath(); ctx.moveTo(x - a, y - t); ctx.lineTo(x + a, y - t); ctx.lineTo(x + a, y - a); ctx.lineTo(x + t, y - a); ctx.lineTo(x + t, y + a); ctx.lineTo(x + a, y + a);
  ctx.lineTo(x + a, y + t); ctx.lineTo(x - a, y + t); ctx.lineTo(x - a, y + a); ctx.lineTo(x - t, y + a); ctx.lineTo(x - t, y - a); ctx.lineTo(x - a, y - a); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill(); if (lw > 0) { ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.stroke(); }
}
export function drawAnt(ctx, type, phase = 0, opt = {}) {
  const S = C.ANTS[type].size;
  const LW = Math.min(3, Math.max(1.8, 2.2 * S)) / S; // v0.8.1 F6: the ant outline is 1.8-3 px on screen at every ant size (was a fixed 2.4 in ant space)
  const orig = type, black = orig === 'black_small' || orig === 'black_worker' || orig === 'black_flyer';
  type = ANT_LOOK[type] || type;
  const hue = black ? 0 : (opt.hue || 0);
  const col0 = ANT_COL[orig] || ANT_COL[type];
  const col = hue ? mixHex(col0, hue > 0 ? '#ffe0b0' : '#ffc0cc', Math.min(0.22, Math.abs(hue) / 28)) : col0;
  const legCol = black ? '#6d6878' : shade(col, -0.18), farCol = black ? '#524e5c' : shade(col, -0.32);
  _rim = black ? BLACK_RIM : null;
  _wp = orig === 'worker';
  const P = phase * Math.PI * 2;
  const step = Math.sin(P) * (opt.play ? 0.85 * 0.9 : 1); // play walk is 0.9 of the v0.8.4 play step
  const hop = Math.abs(Math.sin(P)) * (opt.play ? 0.75 : 1);
  const drone = type === 'drone', syrupQueen = type === 'queen6', jamQueen = type === 'queen7', frostQueen = type === 'queen8';
  const flying = type === 'flyer' || drone || type === 'dropcarrier', queen = type === 'queen' || type === 'queen2' || type === 'queen3' || type === 'queen4' || type === 'queen5' || syrupQueen || jamQueen || frostQueen, swiftQueen = type === 'queen2';
  const mama = type === 'mama', greasy = type === 'greasy', pieQueen = type === 'queen3'; // v0.7.7 world 3
  const nurse = type === 'nurse', sundaeQueen = type === 'queen4'; // v0.7.9 world 4
  const glazed = type === 'glazed', glazeQueen = type === 'queen5'; // v0.8.1 world 5 (W2 / M5)
  // v0.4 item 14: 'big' and 'heavy' are the LARGE size class (2x a regular ant, was ~3x); armour = shell + helmet
  const big = type === 'big' || type === 'heavy' || mama, shell = type === 'armored' || type === 'heavy' || type === 'sprinter';
  const sprinter = type === 'sprinter', heavy = type === 'heavy';
  const cheer = opt.pose === 'cheer'; // v0.8.0 hero pose (defeat screen + queen taunt only): both arms up, closed happy eyes, open mouth
  ctx.save();
  ctx.scale(S, S); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (opt.play) ctx.scale(PLAY_ANT_SCALE, PLAY_ANT_SCALE);
  if (type === 'dropcarrier') ctx.scale(1.6, 1.6);
  if (drone) ctx.scale(1.15, 1.15); // v0.8.2 PP2: 1.15x the flyer's body scale
  _play = opt.play ? { col, rim: black ? BLACK_RIM : null } : null;
  const _stroke = ctx.stroke;
  if (opt.play) ctx.stroke = function () {
    const ss = ctx.strokeStyle;
    if (ss !== INK && ss !== '#523c4b') { _stroke.call(ctx); return; }
    const lw = ctx.lineWidth, al = ctx.globalAlpha;
    ctx.strokeStyle = black ? BLACK_RIM : (_wp ? workerPlayEdge(col) : shade(col, -0.22)); ctx.globalAlpha = black ? al * 0.9 : al * 0.5; ctx.lineWidth = black ? 1.4 : 1; _stroke.call(ctx);
    ctx.strokeStyle = ss; ctx.globalAlpha = al; ctx.lineWidth = lw;
  };
  const endAnt = () => { ctx.stroke = _stroke; _play = null; _rim = null; _wp = false; ctx.restore(); };
  if (opt.play) { const bodyLen = queen ? 46 : big ? 42 : 36; if (!flying) shadow(ctx, 0, 8.5, 0.55 * bodyLen, 2.6, 0.20); else shadow(ctx, 0, 16, 0.42 * bodyLen, 2.4, 0.16); }
  else if (C.ART81) { if (!flying) shadow(ctx, 0, 10.5, 15 - hop * 2, 4, 0.22); else shadow(ctx, 0, 24, 11 * (1 - 0.1 * hop), 3.3 * (1 - 0.1 * hop), 0.15); }
  else if (!flying) shadow(ctx, 0, 10.5, 15 - hop * 2, 4, 0.2); else shadow(ctx, 0, 21, 10, 3, 0.13);
  // large ants: lower, heavier steps with a side-to-side waddle and a stomp puff (v0.4 item 14a: nicer large-ant animation)
  const lift = flying ? 9 + Math.sin(P * 2) * 2 : big ? hop * 1.8 : hop * 3.2;
  if (big && !flying) {
    ctx.translate(0, 10); ctx.rotate(Math.sin(P) * 0.06); ctx.translate(0, -10);
    if (hop < 0.18) { ctx.save(); ctx.globalAlpha = (0.18 - hop) * 3; for (const fx0 of [-12, 6]) { ctx.beginPath(); ctx.ellipse(fx0 + (Math.sin(P) > 0 ? 0 : 4), 11, 3.5, 1.4, 0, 0, 7); ctx.fillStyle = '#efe1c8'; ctx.fill(); } ctx.restore(); }
  }
  // Sprint Knight: speed lines behind (v0.4 item 14e: reads as FAST)
  // v0.5: world 2's Swift Queen (lavender, otherwise the queen's look) gets the same speed lines
  if (sprinter || swiftQueen) { ctx.save(); ctx.lineCap = 'round'; for (let k = 0; k < 3; k++) { const ph = (phase * 3 + k * 0.33) % 1; ctx.globalAlpha = 0.65 * (1 - ph); ctx.beginPath(); ctx.moveTo(-22 - ph * 6, -6 + k * 5); ctx.lineTo(-30 - ph * 10, -6 + k * 5); ctx.lineWidth = 2; ctx.strokeStyle = '#8fcfff'; ctx.stroke(); } ctx.restore(); }
  ctx.translate(0, -lift);
  if (!flying) { const sq = 1 + (0.5 - hop) * 0.09; ctx.translate(0, 10); ctx.scale(1 / sq, sq); ctx.translate(0, -10); }

  if (glazed && C.ART81) { // v0.8.2 R9: a flat shield-coloured halo ring behind the Glazed Ant (INK outline + one pastel ring 2 px outside the body) - the silhouette cue vs the nurse
    ctx.beginPath(); ctx.ellipse(1, -1, 20.5, 19, 0, 0, 7); ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(1, -1, 20.5, 19, 0, 0, 7); ctx.lineWidth = 2.4; ctx.strokeStyle = '#9fe7ff'; ctx.stroke();
  }
  // ---- behind the body: wings, cape, far legs
  if (flying) {
    const flap = Math.sin(P * 8);
    for (const k of [1, 0]) {
      ctx.save(); ctx.translate(-2, -4); ctx.rotate(-2.0 - flap * 0.45 - k * 0.5);
      ctx.beginPath(); ctx.ellipse(11, 0, 12.5, 6.5, 0, 0, 7);
      ctx.fillStyle = k ? 'rgba(205,236,255,0.8)' : 'rgba(232,247,255,0.92)'; ctx.fill();
      ctx.lineWidth = _play ? 1 : 2; ctx.strokeStyle = _play ? 'rgba(111,156,194,0.45)' : '#6f9cc2'; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(13, -1.5, 5, 1.6, 0, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill();
      ctx.restore();
    }
    if (drone) for (const k of [1, 0]) { // v0.8.2 PP2: the second (lower, shorter) wing pair - four wings in all (the flyer has one pair)
      ctx.save(); ctx.translate(-5, -1); ctx.rotate(-0.55 + flap * 0.4 - k * 0.55);
      ctx.beginPath(); ctx.ellipse(8.5, 0, 9.5, 4.8, 0, 0, 7);
      ctx.fillStyle = k ? 'rgba(255,238,200,0.78)' : 'rgba(255,246,222,0.92)'; ctx.fill();
      ctx.lineWidth = _play ? 1 : 2; ctx.strokeStyle = _play ? 'rgba(176,122,58,0.4)' : '#b07a3a'; ctx.stroke();
      ctx.restore();
    }
  }
  if (queen) {
    const sw = Math.sin(P) * 1.5;
    ctx.beginPath(); ctx.moveTo(3, -8); ctx.quadraticCurveTo(-14, -12 + sw, -24, 7); ctx.quadraticCurveTo(-11, 11, 2, 5); ctx.closePath();
    const g = ctx.createLinearGradient(0, -10, 0, 10); g.addColorStop(0, frostQueen ? '#d7f4ff' : jamQueen ? '#e7a0ea' : syrupQueen ? '#f3b868' : glazeQueen ? '#9fe3e6' : sundaeQueen ? '#8fe0c8' : pieQueen ? '#7f9be6' : '#b597f0'); g.addColorStop(1, frostQueen ? '#3a8fb8' : jamQueen ? '#8a3a96' : syrupQueen ? '#a85f1c' : glazeQueen ? '#4fb3bd' : sundaeQueen ? '#3fa88f' : pieQueen ? '#4f69b8' : '#8a68d8');
    ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = LW; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-22, 6.5); ctx.quadraticCurveTo(-10, 10, 1.5, 4.5); ctx.lineWidth = _play ? 1.6 : 3.4; ctx.strokeStyle = _play ? 'rgba(255,255,255,0.55)' : '#ffffff'; ctx.stroke();
    ctx.fillStyle = INK; for (const [a, b] of [[-17, 6.8], [-10, 8], [-4, 6.6]]) { ctx.beginPath(); ctx.arc(a, b, 0.9, 0, 7); ctx.fill(); }
  }
  const legY = 4.2, footY = flying ? 8.2 : 10.4;
  const playLeg = shade(col, -0.2);
  const gait = (i, side) => Math.sin(P + (i === 1 ? Math.PI : 0) + side) * (opt.play ? 1.15 : 1);
  for (let i = 0; i < 3; i++) {
    const rootX = -14 + i * 7.2, sw = gait(i, 0) * 3.2;
    const footX = rootX - 1.2 - sw, footYy = footY - 0.4;
    const knee = _play ? [rootX - sw * 0.35, (legY + footYy) / 2 - 2.4, true] : null;
    leg(ctx, rootX, legY - 1, footX, footYy, _play ? shade(col, -0.32) : farCol, knee);
    if (sprinter) sneaker(ctx, footX, footYy, true);
  }

  // ---- body
  const abRx = queen ? 13 : big ? 12 : 11, abRy = queen ? 11 : big ? 10 : 9.5; // v0.8.0 chibi: one plump abdomen
  softBlob(ctx, -10, 0.5, abRx, abRy, col, LW, 0.85);
  ctx.save(); ctx.beginPath(); ctx.ellipse(-10, 0.5, abRx - 1, abRy - 1, 0, 0, 7); ctx.clip();
  ctx.strokeStyle = drone ? INK : shade(col, -0.14); ctx.lineWidth = _play ? 1 : (drone ? 3.6 : 2); if (_play) ctx.globalAlpha *= 0.28; // v0.8.2 PP2: two INK stripes on the Drone's abdomen. Play: a soft shade, not a line.
  for (const sx of [-15, -10.5]) { ctx.beginPath(); ctx.ellipse(sx - (big ? 1.5 : 0), 0.5, 2, abRy + 2, 0, -1.3, 1.3); ctx.stroke(); }
  if (syrupQueen) { ctx.beginPath(); ctx.moveTo(-20.5, -5.2); ctx.quadraticCurveTo(-11, -9.6, -1.5, -6.4); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,248,224,0.72)'; ctx.stroke(); } // v0.8.2 PP4: the glossy syrup stripe
  ctx.restore();
  if (type === 'shieldbearer') {
    ctx.save(); ctx.translate(-15, -7); ctx.rotate(-0.35); ctx.scale(1.12, 1.12);
    if (_play) { ctx.scale(1.1, 1.1); playSegment(ctx, 0, 0, 7.4, 8.4, '#7b52dc'); } else softBlob(ctx, 0, 0, 7.4, 8.4, '#7b52dc', 2);
    ctx.beginPath(); ctx.moveTo(0, -4.2); ctx.lineTo(3.2, -1.2); ctx.lineTo(0.4, 3.4); ctx.lineTo(-2.6, -0.6); ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill();
    ctx.restore();
  }
  if (type === 'sugarcube') { // white sugar crust chips on the abdomen
    for (const [cx, cy, rw, rh] of [[-16, -3.2, 3.4, 2.2], [-9, -6.2, 2.8, 2.2], [-12.5, 2.4, 3, 2]]) {
      if (_play) playSegment(ctx, cx, cy, rw, rh, '#fffaf8'); else softBlob(ctx, cx, cy, rw, rh, '#fffaf8', 1.4);
    }
  }
  if (mama) { // v0.7.7 Brood Ant: three little eggs on her back = the three babies she drops
    for (const [ex, ey, er] of [[-16.5, -2.2, 2.9], [-10.5, -4.6, 3.1], [-5.2, -1.4, 2.7]]) { ctx.beginPath(); ctx.ellipse(ex, ey, er, er * 1.2, 0.2, 0, 7); ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.lineWidth = 1.7; ctx.strokeStyle = INK; ctx.stroke(); ctx.beginPath(); ctx.arc(ex - 0.7, ey - 0.8, 0.8, 0, 7); ctx.fillStyle = '#f2a0b0'; ctx.fill(); }
  }
  if (shell) {
    ctx.save(); ctx.beginPath(); ctx.ellipse(-10, 0, abRx + 1.2, abRy + 0.8, 0, Math.PI * 1.02, Math.PI * 1.98); ctx.quadraticCurveTo(-10, 3, -10 - abRx - 1, 0); ctx.closePath();
    const g = ctx.createLinearGradient(0, -9, 0, 2); g.addColorStop(0, '#ffffff'); g.addColorStop(1, heavy ? '#9aa3ba' : sprinter ? '#bfe3ff' : '#b4bdd0'); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = heavy ? '#f4b632' : '#8992aa'; for (const rx of [-16, -10, -4]) { ctx.beginPath(); ctx.arc(rx, -3, 1.1, 0, 7); ctx.fill(); }
    if (heavy) { ctx.beginPath(); ctx.ellipse(-10, -2.5, abRx * 0.8, 1.4, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.lineWidth = 1.6; ctx.strokeStyle = '#f4b632'; ctx.stroke(); }
    ctx.restore();
  }
  softBlob(ctx, -1, 1.5, _play ? 6.5 * 0.85 : 6.5, _play ? 6 * 0.85 : 6, col, LW, 0); // play thorax stays its own sphere (overlap capped at 0.85)
  if (opt.carrying) { if (_play) { ctx.save(); ctx.translate(-10.5, -12.5); ctx.scale(0.75, 0.75); ctx.translate(10.5, 12.5); } crumbIcon(ctx, -10.5, -12.5, 1.4, true); if (_play) ctx.restore(); }
  // near legs (in front of the body)
  for (let i = 0; i < 3; i++) {
    if (cheer && i === 2) continue;
    const rootX = -12 + i * 7.4, sw = gait(i, Math.PI) * 3.6;
    const footX = rootX + 2.4 + sw, footYy = footY + 1.6;
    const knee = _play ? [rootX + sw * 0.85, footYy - 4.8, false] : null;
    leg(ctx, rootX, legY + 1.6, footX, footYy, _play ? playLeg : legCol, knee);
    if (sprinter) sneaker(ctx, footX, footYy, false);
  }
  if (cheer) { // two raised arms with round mitts (the front near leg is the right arm; one more comes from behind the thorax)
    const wv = Math.sin(P * 2) * 1.6;
    for (const [sx0, sy0, mx, my, c0] of [[-3, 0, -9 + wv, -25, farCol], [3, 0, 27 - wv, -20, legCol]]) {
      ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.quadraticCurveTo((sx0 + mx) / 2 + (mx > 0 ? 8 : -5), (sy0 + my) / 2 + 2, mx, my);
      ctx.lineWidth = 6.4; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 4; ctx.strokeStyle = c0; ctx.stroke();
      ctx.save(); ctx.translate(-0.7, -0.9); ctx.lineWidth = 1.5; ctx.strokeStyle = shade(c0, 0.38); ctx.globalAlpha = 0.85; ctx.stroke(); ctx.restore(); // v0.8.1 F16: a lit upper edge (the same light/shade two-stop ramp as the legs) - no flat tube
      blob(ctx, mx, my, 3.4, 3.2, c0, 1.8, 0, { gloss: 0.6 });
    }
  }
  // Sprint Knight jersey: a sporty striped vest with a number on the thorax
  if (sprinter) {
    ctx.save(); ctx.beginPath(); ctx.ellipse(-1, 1.5, 6.5, 6, 0, 0, 7); ctx.clip();
    ctx.fillStyle = '#4fb4ff'; ctx.fillRect(-7, -4, 12, 12); ctx.fillStyle = '#ffffff'; ctx.fillRect(-7, -0.6, 12, 1.6);
    ctx.restore(); ctx.beginPath(); ctx.ellipse(-1, 1.5, 6.5, 6, 0, 0, 7); ctx.lineWidth = LW; ctx.strokeStyle = INK; ctx.stroke();
    ctx.font = `bold 5px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffffff'; ctx.fillText('7', -1, 4.2);
  }

  // ---- head
  const hr = 12.5; // v0.8.0 chibi head: rx 12.5, ry 11.5
  const hx = 8, hy = -10;
  // antennae (behind the head)
  const bob = Math.sin(P * 2 + 0.6) * 1.4;
  if (type !== 'armored' && type !== 'heavy' && type !== 'small') {
    for (const k of [0, 1]) {
      const bx0 = hx - 3 + k * 6, by0 = hy - hr + 3;
      const tx0 = hx - 4.5 + k * 10 + bob * (k ? 1 : -0.6), ty0 = hy - hr - 4.5 + k * 0.5 - Math.abs(bob) * 0.5;
      const tx = bx0 + (tx0 - bx0) * 1.2, ty = by0 + (ty0 - by0) * 1.2; // v0.8.1 F11: 20% longer, thinner (x0.7) with a 2 px tip bead - reads as an antenna, not a teddy ear
      ctx.beginPath(); ctx.moveTo(bx0, by0); ctx.quadraticCurveTo(bx0 + (k ? 3 : -2), ty + 3, tx, ty);
      if (_play) { ctx.lineWidth = 1.5; ctx.strokeStyle = legCol; ctx.stroke(); if (_wp) workerPaintBlob(ctx, tx, ty, 1.8, 1.8, shade(col, 0.25), 1.1, 0.4); else blob(ctx, tx, ty, 1.8, 1.8, shade(col, 0.25), 0, 0, { gloss: 0.4 }); }
      else { ctx.lineWidth = 3.2; ctx.strokeStyle = _wp ? workerInk(col) : INK; ctx.stroke(); ctx.lineWidth = 1.5; ctx.strokeStyle = legCol; ctx.stroke(); if (_wp) workerPaintBlob(ctx, tx, ty, 2, 2, shade(col, 0.25), 1.5, 0.6); else blob(ctx, tx, ty, 2, 2, shade(col, 0.25), 1.5, 0, { gloss: 0.6 }); }
    }
  }
  softBlob(ctx, hx, hy, hr, hr * 0.92, col, LW);
  if (flying && C.ART81) { ctx.beginPath(); ctx.ellipse(hx - 2, hy - 2, hr * 0.72, hr * 0.5, -0.4, Math.PI * 1.05, Math.PI * 1.7); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.stroke(); }
  if (black) { // crisp highlight so the charcoal body stays distinct from the trail
    ctx.beginPath(); ctx.ellipse(hx - 3.2, hy - 4.4, 3.4, 1.6, -0.5, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.72)'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(-12.5, -3.2, 3.6, 1.5, -0.4, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
  }

  // ---- face
  const e1x = hx + 0.2, e2x = hx + 8.6, ey = hy + 1.6;
  const blink = opt.blink, mood = opt.mood || (cheer ? 'cheer' : '');
  if (type === 'gasmask') {
    // strap
    ctx.beginPath(); ctx.moveTo(hx - hr + 1, hy - 3); ctx.quadraticCurveTo(hx - 2, hy - 6, e1x, ey - 1); ctx.lineWidth = 3; ctx.strokeStyle = '#6f6a7c'; ctx.stroke();
    for (const [ex, r] of [[e1x, 4.6], [e2x, 4.1]]) {
      ctx.beginPath(); ctx.arc(ex, ey - 0.3, r, 0, 7); ctx.fillStyle = '#d9f3ff'; ctx.fill();
      ctx.lineWidth = 2.6; ctx.strokeStyle = '#5d5a6b'; ctx.stroke();
      glossyEye(ctx, ex + 0.3, ey - 0.2, r * 0.55, r * 0.68, blink);
      ctx.beginPath(); ctx.arc(ex - r * 0.35, ey - r * 0.45, r * 0.22, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill();
    }
    blob(ctx, hx + 5, hy + 7.4, 5.2, 3.8, '#a7afbb', 2.4);
    ctx.fillStyle = '#7d8592'; for (const dx of [-1.8, 0.4, 2.6]) { ctx.beginPath(); ctx.arc(hx + 5 + dx, hy + 7.6, 0.8, 0, 7); ctx.fill(); }
    blob(ctx, hx + 10.5, hy + 9.2, 2.8, 3.1, '#7fd3ad', 2.2);
  } else if (_play && !blink && !mood) {
    playEye(ctx, e1x, ey, 4.0, 4.64); // sclera is 0.80 of the v0.8.4 play eye
    playEye(ctx, e2x, ey - 0.3, 3.68, 4.32);
    cheek(ctx, hx - 4.2, hy + 7); cheek(ctx, hx + 12.2, hy + 6.6, 2.4);
    ctx.save(); ctx.beginPath(); ctx.ellipse(hx + 4.2, hy + 6.6, 1.5, 1.05, 0, 0, 7); ctx.fillStyle = shade(col, -0.35); ctx.globalAlpha = 0.55; ctx.fill(); ctx.restore();
  } else {
    glossyEye(ctx, e1x, ey, 3.3, 4.6, blink, mood, -1);
    glossyEye(ctx, e2x, ey - 0.3, 3.0, 4.3, blink, mood, 1);
    cheek(ctx, hx - 4.2, hy + 7); cheek(ctx, hx + 12.2, hy + 6.6, 2.4);
    if (opt.carrying && !mood) { for (const [bx, k] of [[e1x, -1], [e2x, 1]]) { ctx.beginPath(); ctx.moveTo(bx - 3.2 * k, ey - 6.9 + 0.3); ctx.lineTo(bx + 3 * k, ey - 6.4 - 0.9); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke(); } } // carrying: a determined little brow
    if (big && !mama) {
      ctx.beginPath(); ctx.moveTo(hx + 1, hy + 6.2); ctx.quadraticCurveTo(hx + 4, hy + 3.6, hx + 4.2, hy + 5.4); ctx.quadraticCurveTo(hx + 4.6, hy + 3.6, hx + 8, hy + 6.2); ctx.quadraticCurveTo(hx + 4.4, hy + 8, hx + 1, hy + 6.2);
      ctx.fillStyle = '#8a4b33'; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = INK; ctx.stroke();
    } else {
      if (cheer || mood === 'hurt') { // open mouth: a big happy D (cheer) or a small round 'o' (hurt)
        const w = cheer ? 4.6 : 2.2; ctx.beginPath(); if (cheer) { ctx.moveTo(hx + 4.4 - w, hy + 6.6); ctx.quadraticCurveTo(hx + 4.4, hy + 7.4, hx + 4.4 + w, hy + 6.6); ctx.quadraticCurveTo(hx + 4.4 + w * 0.6, hy + 12.6, hx + 4.4, hy + 12.6); ctx.quadraticCurveTo(hx + 4.4 - w * 0.6, hy + 12.6, hx + 4.4 - w, hy + 6.6); } else ctx.ellipse(hx + 4.4, hy + 8.4, 2.1, 2.6, 0, 0, 7);
        ctx.fillStyle = '#7a3040'; ctx.fill(); ctx.lineWidth = 1.7; ctx.strokeStyle = INK; ctx.stroke();
        if (cheer) { ctx.beginPath(); ctx.ellipse(hx + 4.4, hy + 11, 2.4, 1.3, 0, 0, 7); ctx.fillStyle = '#ff8fa0'; ctx.fill(); }
      } else if (mood === 'dizzy') { ctx.beginPath(); ctx.moveTo(hx + 1.4, hy + 7.4); for (let k = 1; k <= 4; k++) ctx.lineTo(hx + 1.4 + k * 1.9, hy + 7.4 + (k % 2 ? 1.4 : -0.4)); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke(); }
      else { ctx.beginPath(); ctx.moveTo(hx + 2.4, hy + 7.4); ctx.quadraticCurveTo(hx + 4.4, hy + 10.4, hx + 6.4, hy + 7.4); ctx.lineWidth = 1.9; ctx.strokeStyle = INK; ctx.stroke(); }
      if (queen && !cheer) { ctx.beginPath(); ctx.ellipse(hx + 4.4, hy + 8.6, 1.6, 0.9, 0, 0, 7); ctx.fillStyle = '#ff6f91'; ctx.fill(); }
    }
    if (queen) {
      ctx.lineWidth = 1.5; ctx.strokeStyle = INK;
      for (const [ex, k] of [[e1x - 2.4, 0], [e1x - 1, 1], [e2x + 1.8, 2]]) { ctx.beginPath(); ctx.moveTo(ex, ey - 3); ctx.lineTo(ex + (k === 2 ? 1.6 : -1.2), ey - 5.2); ctx.stroke(); }
    }
  }

  // ---- hats & gear
  const top = hy - hr;
  if (type === 'worker') {
    ctx.beginPath(); ctx.ellipse(hx, hy - 3.6, hr * 0.98, hr * 0.78, 0, Math.PI, 0); ctx.closePath();
    const g = _wp
      ? ctx.createRadialGradient(hx - 4.2, top + 2.2, 0.6, hx, hy - 4.2, hr * 1.15)
      : ctx.createLinearGradient(0, top - 1, 0, hy - 3);
    if (_wp) { g.addColorStop(0, '#fff8d4'); g.addColorStop(0.38, '#ffe08a'); g.addColorStop(0.72, '#f0b83a'); g.addColorStop(1, '#d49228'); }
    else { g.addColorStop(0, '#fff3a3'); g.addColorStop(1, '#f6c33a'); }
    ctx.fillStyle = g; ctx.fill();
    if (_wp && !_play) { ctx.save(); ctx.beginPath(); ctx.ellipse(hx, hy - 3.6, hr * 0.98, hr * 0.78, 0, Math.PI, 0); ctx.closePath(); ctx.clip(); workerSoftHighlight(ctx, hx, hy - 5.2, hr * 0.7, hr * 0.42, 0.7); ctx.restore(); }
    else if (_wp && _play && !MOTION.lowGraphics) { ctx.save(); ctx.beginPath(); ctx.ellipse(hx, hy - 3.6, hr * 0.98, hr * 0.78, 0, Math.PI, 0); ctx.closePath(); ctx.clip(); workerSoftHighlight(ctx, hx, hy - 5.4, hr * 0.62, hr * 0.36, 0.62); ctx.restore(); }
    ctx.lineWidth = 2.5; ctx.strokeStyle = _wp && !_play ? mixHex(INK, '#7a4030', 0.42) : INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx - 1, top + 0.5); ctx.quadraticCurveTo(hx, hy - 7, hx - 0.5, hy - 3.8); ctx.lineWidth = 2.2; ctx.strokeStyle = '#e2a521'; ctx.stroke();
    rr(ctx, hx - hr - 1.5, hy - 5.2, hr * 2 + 5, 3.6, 1.8);
    if (_wp) { const bg = ctx.createLinearGradient(0, hy - 5.2, 0, hy - 1.6); bg.addColorStop(0, '#ffe9a0'); bg.addColorStop(0.55, '#f0bc42'); bg.addColorStop(1, '#d49828'); ctx.fillStyle = bg; }
    else ctx.fillStyle = '#f6c33a';
    ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = _wp && !_play ? mixHex(INK, '#7a4030', 0.42) : INK; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(hx - 4, top + 3.5, 2.5, 1.3, -0.5, 0, 7); ctx.fillStyle = _wp ? 'rgba(255,248,230,0.78)' : 'rgba(255,255,255,0.7)'; ctx.fill();
    if (_wp && !MOTION.lowGraphics) {
      ctx.save(); ctx.beginPath(); ctx.ellipse(hx, hy - 3.6, hr * 0.98, hr * 0.78, 0, Math.PI, 0); ctx.closePath(); ctx.clip();
      const pat = workerGrainPattern(ctx);
      if (pat) { ctx.globalAlpha = _play ? 0.14 : 0.12; ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = pat; ctx.fillRect(hx - hr - 2, top - 2, hr * 2 + 4, hr); }
      ctx.restore();
    }
  } else if (type === 'small') { // propeller beanie
    ctx.beginPath(); ctx.ellipse(hx - 0.5, hy - 4.2, hr * 0.92, hr * 0.7, 0, Math.PI, 0); ctx.closePath();
    ctx.fillStyle = '#8fd0f7'; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.ellipse(hx - 0.5, hy - 4.2, hr * 0.92, hr * 0.7, 0, Math.PI, 0); ctx.clip();
    ctx.fillStyle = '#ff9fb8'; ctx.fillRect(hx - 4, top - 4, 3.2, 14); ctx.fillStyle = '#ffe27a'; ctx.fillRect(hx + 3, top - 4, 3.2, 14); ctx.restore();
    ctx.beginPath(); ctx.ellipse(hx - 0.5, hy - 4.2, hr * 0.92, hr * 0.7, 0, Math.PI, 0); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx - 0.5, top + 1.5); ctx.lineTo(hx - 0.5, top - 3); ctx.lineWidth = 2; ctx.stroke();
    const sp = Math.cos(P * 3);
    ctx.beginPath(); ctx.ellipse(hx - 0.5 - 3.6 * sp, top - 3.5, 3.8 * Math.abs(sp) + 0.8, 1.5, 0, 0, 7); ctx.ellipse(hx - 0.5 + 3.6 * sp, top - 3.5, 3.8 * Math.abs(sp) + 0.8, 1.5, 0, 0, 7);
    ctx.fillStyle = '#ff7f9e'; ctx.fill(); ctx.lineWidth = 1.5; ctx.stroke();
    blob(ctx, hx - 0.5, top - 3.5, 1.4, 1.4, '#ffe27a', 1.2);
  } else if (greasy) { // v0.7.7 Buttery Ant: a pat of butter on its head, melting down one side, and an oily shine
    const ty = top + 1.5;
    ctx.beginPath(); ctx.moveTo(hx - 6.5, ty); ctx.lineTo(hx + 7.5, ty); ctx.lineTo(hx + 7.5, ty - 6.5); ctx.lineTo(hx - 6.5, ty - 6.5); ctx.closePath();
    ctx.fillStyle = '#fff3a8'; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx + 7.5, ty - 1); ctx.quadraticCurveTo(hx + 11, ty + 1, hx + 9.6, ty + 5 + Math.abs(step) * 0.8); ctx.quadraticCurveTo(hx + 8, ty + 6, hx + 7.5, ty + 2.5);
    ctx.fillStyle = '#ffe36a'; ctx.fill(); ctx.lineWidth = 1.8; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx - 4.5, ty - 4.6); ctx.lineTo(hx + 1.5, ty - 4.6); ctx.lineWidth = 1.6; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; for (const [gx, gy, gr] of [[-8, 1, 1.5], [-3, 6, 1.1], [-12, -3, 1]]) { ctx.beginPath(); ctx.arc(hx + gx + 2, hy + gy, gr, 0, 7); ctx.fill(); }
  } else if (mama) { // v0.7.7 Brood Ant: a pink polka-dot headscarf knotted on the side
    ctx.beginPath(); ctx.ellipse(hx, hy - 3.4, hr * 1.0, hr * 0.8, 0, Math.PI, 0); ctx.closePath();
    ctx.fillStyle = '#ff8fb0'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = '#ffffff'; for (const [dx, dy] of [[-6, -9], [0, -11.5], [6, -9], [-2, -6.2], [4, -5.6]]) { ctx.beginPath(); ctx.arc(hx + dx, hy + dy + 1, 1.15, 0, 7); ctx.fill(); }
    ctx.beginPath(); ctx.moveTo(hx - hr + 1, hy - 4.5); ctx.quadraticCurveTo(hx - hr - 6, hy - 9, hx - hr - 7, hy - 3 + step); ctx.quadraticCurveTo(hx - hr - 3, hy - 4, hx - hr + 1, hy - 1.6);
    ctx.fillStyle = '#ff8fb0'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(hx - 4, top + 3.2, 2.4, 1.2, -0.4, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fill();
  } else if (type === 'big') { // sweatband
    ctx.save(); ctx.beginPath(); ctx.ellipse(hx, hy, hr, hr * 0.92, 0, 0, 7); ctx.clip();
    ctx.fillStyle = '#ff6f91'; ctx.fillRect(hx - hr - 1, hy - 7.5, hr * 2 + 2, 4); ctx.fillStyle = '#ffffff'; ctx.fillRect(hx - hr - 1, hy - 6.2, hr * 2 + 2, 1.2);
    ctx.restore();
    ctx.beginPath(); ctx.ellipse(hx, hy, hr, hr * 0.92, 0, 0, 7); ctx.lineWidth = LW; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx - hr + 0.5, hy - 5.5); ctx.quadraticCurveTo(hx - hr - 4, hy - 4 + step, hx - hr - 5, hy + 0.5); ctx.lineWidth = 3; ctx.strokeStyle = '#ff6f91'; ctx.stroke();
  } else if (sprinter) { // light racing helmet with a visor stripe (sporty, still a knight)
    ctx.beginPath(); ctx.ellipse(hx, hy - 3.4, hr * 1.0, hr * 0.8, 0, Math.PI, 0); ctx.closePath();
    const g = ctx.createLinearGradient(0, top - 1, 0, hy - 3); g.addColorStop(0, '#e6f4ff'); g.addColorStop(1, '#4fb4ff');
    ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx - hr + 1, hy - 6); ctx.quadraticCurveTo(hx, top - 0.5, hx + hr - 1, hy - 6); ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    rr(ctx, hx - 2, hy - 5.8, hr + 3, 2.8, 1.4); ctx.fillStyle = '#ffe27a'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(hx - 4, top + 3, 2.4, 1.1, -0.4, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
  } else if (type === 'armored' || heavy) { // knight helmet with plume (face stays visible); Heavy Knight: darker steel, gold trim, horns
    ctx.beginPath(); ctx.moveTo(hx - hr - 1, hy - 3.5); ctx.quadraticCurveTo(hx - hr - 1.5, top - 2.5, hx, top - 2.5); ctx.quadraticCurveTo(hx + hr + 1.5, top - 2.5, hx + hr + 1, hy - 4.5); ctx.closePath();
    const g = ctx.createLinearGradient(0, top - 2, 0, hy - 1); g.addColorStop(0, '#ffffff'); g.addColorStop(1, heavy ? '#8c96ae' : '#aeb8cc'); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
    rr(ctx, hx - hr - 2, hy - 6.6, hr * 2 + 4, 3.6, 1.8); ctx.fillStyle = heavy ? '#f4c84a' : '#cfd6e4'; ctx.fill(); ctx.lineWidth = 2.2; ctx.stroke();
    if (heavy) for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(hx + sx * (hr - 2), top + 2); ctx.quadraticCurveTo(hx + sx * (hr + 4), top - 2, hx + sx * (hr + 3), top - 7); ctx.quadraticCurveTo(hx + sx * (hr + 0.5), top - 2, hx + sx * (hr - 5), top + 1); ctx.closePath(); ctx.fillStyle = '#fff6dc'; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke(); }
    ctx.fillStyle = '#8992aa'; for (const dx of [-6, 0, 6]) { ctx.beginPath(); ctx.arc(hx + dx, hy - 4.8, 0.9, 0, 7); ctx.fill(); }
    ctx.beginPath(); ctx.moveTo(hx - 2, top - 1.5); ctx.quadraticCurveTo(hx - 5, top - 11, hx - 13, top - 8 + step); ctx.quadraticCurveTo(hx - 8, top - 5, hx - 6, top);
    ctx.quadraticCurveTo(hx - 3.5, top - 3, hx - 2, top - 1.5);
    ctx.fillStyle = heavy ? '#b48cf0' : '#ff7b7b'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(hx - 4, top + 2, 2.6, 1.2, -0.4, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill();
  } else if (drone) { // v0.8.2 PP2: no aviator cap - two long antennae with pale pollen tips and a small honey-comb brow, so the silhouette (4 wings + antennae) and the amber/striped body differ from the Flying Ant
    for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(hx + sx * 3, top + 1); ctx.quadraticCurveTo(hx + sx * 7, top - 8, hx + sx * 10 + 1, top - 12 + step); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke(); blob(ctx, hx + sx * 10 + 1, top - 12 + step, 2.6, 2.6, '#fff2b8', 1.5); }
    ctx.beginPath(); ctx.ellipse(hx - 4.6, top + 3.6, 2.2, 1, -0.5, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill();
  } else if (flying) { // leather aviator cap + goggles on the forehead + scarf
    ctx.beginPath(); ctx.ellipse(hx, hy - 3, hr * 0.97, hr * 0.8, 0, Math.PI * 0.98, Math.PI * 2.02); ctx.closePath();
    ctx.fillStyle = '#b9805a'; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
    for (const [gx, r] of [[hx - 1, 3.3], [hx + 6, 3]]) { blob(ctx, gx, hy - 5.8, r, r, '#bfe8ff', 2.2); ctx.beginPath(); ctx.arc(gx - 1, hy - 7, 0.9, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); }
    ctx.beginPath(); ctx.moveTo(hx + 2.3, hy - 5.8); ctx.lineTo(hx + 3, hy - 5.8); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(1, -2); ctx.quadraticCurveTo(-7, -4 + step * 2, -15, -8 + step * 3); ctx.lineWidth = 5.6; ctx.strokeStyle = INK; ctx.stroke();
    ctx.lineWidth = 3.2; ctx.strokeStyle = '#ff7f9e'; ctx.stroke();
  } else if (nurse) { // v0.7.9 Nurse Ant: a white nurse cap with a red-pink plus (the plus is a SHAPE cue; the grey cap = recharging / frozen)
    const grey = !!opt.grey;
    ctx.beginPath(); ctx.ellipse(hx, hy - 3.4, hr * 0.98, hr * 0.8, 0, Math.PI, 0); ctx.closePath();
    const g = ctx.createLinearGradient(0, top - 1, 0, hy - 3); g.addColorStop(0, grey ? '#e3e3ea' : '#ffffff'); g.addColorStop(1, grey ? '#b9bac6' : '#eef3f6');
    ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
    rr(ctx, hx - hr - 1, hy - 5.2, hr * 2 + 2, 3.2, 1.6); ctx.fillStyle = grey ? '#b9bac6' : '#ffffff'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    plusShape(ctx, hx, hy - 12.6, 4.6, grey ? '#9a9ba8' : '#ff5a7e', 1.5);
    ctx.beginPath(); ctx.ellipse(hx - 5.6, top + 3.6, 2, 1, -0.5, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
  } else if (glazed) { // v0.8.1 W2 Glazed Ant: a pink icing cap WIDER than the head (reads as 'heavier' than the worker at 18 px), a scalloped drip edge and three sprinkles
    const cw = hr * 1.2;
    ctx.beginPath(); ctx.moveTo(hx - cw, hy - 2.2);
    ctx.bezierCurveTo(hx - cw - 1, hy - hr * 1.5, hx + cw + 1, hy - hr * 1.5, hx + cw, hy - 2.2);
    for (let k = 0; k < 4; k++) ctx.quadraticCurveTo(hx + cw - (k + 0.5) * cw * 0.5, hy + (k % 2 ? 0.6 : 2.4), hx + cw - (k + 1) * cw * 0.5, hy - 2.2);
    ctx.closePath(); const gz = ctx.createLinearGradient(0, top - 2, 0, hy); gz.addColorStop(0, '#ffd3e0'); gz.addColorStop(1, '#f48fb1'); ctx.fillStyle = gz; ctx.fill(); ctx.lineWidth = 2.3; ctx.strokeStyle = INK; ctx.stroke();
    for (const [dx, dy, c2, rot] of [[-4.6, -3.6, '#6fd0e8', 0.5], [0.4, -7.6, '#fff3a8', -0.6], [5, -3.2, '#8de0a8', 1.1]]) { ctx.save(); ctx.translate(hx + dx, hy + dy); ctx.rotate(rot); rr(ctx, -1.8, -0.7, 3.6, 1.4, 0.7); ctx.fillStyle = c2; ctx.fill(); ctx.restore(); }
    ctx.beginPath(); ctx.ellipse(hx - 5.6, top + 3.8, 2.2, 1, -0.5, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
  } else if (queen) { // crown
    const cy = top + 3;
    if (glazeQueen) { // v0.8.1 M5 Glaze Queen: an iced donut worn as a crown (pink icing ring, hole, sprinkles)
      blob(ctx, hx, cy - 6, 10.5, 6.6, '#f1cf9a', 2.4); blob(ctx, hx, cy - 7.4, 9, 5, '#ff9ec0', 2); blob(ctx, hx, cy - 7.4, 3.2, 1.9, '#f1cf9a', 1.6); blob(ctx, hx - 3, cy - 10, 2.6, 1.2, '#ffd9e6', 0.1);
      for (const [dx, dy, c2, rot] of [[-6, -6.6, '#6fd0e8', 0.4], [5.5, -7.6, '#fff3a8', -0.5], [-1, -11.2, '#8de0a8', 1], [7, -5, '#ffffff', 0.9]]) { ctx.save(); ctx.translate(hx + dx, cy + dy); ctx.rotate(rot); rr(ctx, -1.6, -0.6, 3.2, 1.2, 0.6); ctx.fillStyle = c2; ctx.fill(); ctx.restore(); }
      if (C.ART81) for (const [dx, dy, c2] of [[-6.6, -14, '#6fd0e8'], [0, -18, '#fff3a8'], [6.6, -14, '#8de0a8']]) { ctx.beginPath(); ctx.arc(hx + dx, cy + dy, 3.1, 0, 7); ctx.fillStyle = c2; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke(); } // v0.8.2 R9: three coloured dots above the donut crown
      endAnt(); return;
    }
    if (syrupQueen) { // v0.8.2 PP4 Syrup Queen: an amber syrup crown band with THREE drips hanging down the brow (distinct from the donut crown and the cone)
      blob(ctx, hx, cy - 6.5, 10.5, 4.4, '#e8a33d', 2.3);
      for (const [dx, len] of [[-6.4, 5.2], [0, 7.4], [6.4, 5.2]]) {
        ctx.beginPath(); ctx.moveTo(hx + dx - 2.6, cy - 6); ctx.lineTo(hx + dx - 2.2, cy - 6 + len - 2); ctx.arc(hx + dx, cy - 6 + len - 2, 2.2, Math.PI, 0, true); ctx.lineTo(hx + dx + 2.6, cy - 6); ctx.closePath();
        ctx.fillStyle = '#c9772b'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
        ctx.beginPath(); ctx.arc(hx + dx - 0.9, cy - 6 + len - 3, 0.8, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill();
      }
      blob(ctx, hx - 3.2, cy - 8, 2.8, 1.2, '#fff2b8', 0.1);
      for (const dx of [-7, 0, 7]) { ctx.beginPath(); ctx.arc(hx + dx, cy - 11.6 - (dx ? 0 : 3), 3, 0, 7); ctx.fillStyle = '#fff2b8'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke(); }
      endAnt(); return;
    }
    if (jamQueen) {
      blob(ctx, hx, cy - 6.2, 11, 6.4, '#f3c98b', 2.2); blob(ctx, hx, cy - 7.2, 8.2, 4.4, '#d046df', 1.8); blob(ctx, hx - 2.2, cy - 9.2, 2.4, 1.1, '#f7d0f4', 0.1);
      endAnt(); return;
    }
    if (frostQueen) {
      blob(ctx, hx, cy - 6.2, 11 * (_play ? 1.1 : 1), 6.4 * (_play ? 1.1 : 1), '#fff6ea', 2.2);
      blob(ctx, hx, cy - 7.4, 8.4 * (_play ? 1.1 : 1), 4.6 * (_play ? 1.1 : 1), '#7ec8e8', 1.8);
      blob(ctx, hx - 2.2, cy - 9.4, 2.6, 1.2, '#f4fbff', 0.1);
      endAnt(); return;
    }
    if (sundaeQueen) { // v0.7.9 Sundae Queen: a waffle cone worn point-down as a crown, with a pink scoop and a cherry on top
      ctx.beginPath(); ctx.moveTo(hx - 8.5, cy - 8.5); ctx.lineTo(hx + 8.5, cy - 8.5); ctx.lineTo(hx + 1.2, cy + 1); ctx.lineTo(hx - 1.2, cy + 1); ctx.closePath();
      const gc = ctx.createLinearGradient(0, cy - 9, 0, cy + 1); gc.addColorStop(0, '#f6cf8a'); gc.addColorStop(1, '#d99a4a'); ctx.fillStyle = gc; ctx.fill(); ctx.lineWidth = 2.3; ctx.strokeStyle = INK; ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.moveTo(hx - 8.5, cy - 8.5); ctx.lineTo(hx + 8.5, cy - 8.5); ctx.lineTo(hx + 1.2, cy + 1); ctx.lineTo(hx - 1.2, cy + 1); ctx.closePath(); ctx.clip();
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(122,70,30,0.7)'; for (const k of [-6, -2, 2, 6]) { ctx.beginPath(); ctx.moveTo(hx + k - 4, cy - 9); ctx.lineTo(hx + k + 4, cy + 1); ctx.moveTo(hx + k + 4, cy - 9); ctx.lineTo(hx + k - 4, cy + 1); ctx.stroke(); } ctx.restore();
      blob(ctx, hx, cy - 11, 8.2, 5.6, '#ff9ec0', 2.2); blob(ctx, hx - 1.6, cy - 12.6, 2.6, 1.4, '#ffd3e2', 0.1);
      ctx.beginPath(); ctx.moveTo(hx - 6.5, cy - 8.6); for (let k = 0; k < 4; k++) ctx.quadraticCurveTo(hx - 6.5 + k * 4.4 + 1.6, cy - 5.6, hx - 6.5 + (k + 1) * 4.4, cy - 8.6); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
      blob(ctx, hx + 1, cy - 17.4, 2.6, 2.6, '#e8304e', 1.6); ctx.beginPath(); ctx.moveTo(hx + 1, cy - 19.6); ctx.quadraticCurveTo(hx + 2.5, cy - 23, hx + 5, cy - 23.4); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
      endAnt(); return;
    }
    ctx.beginPath(); ctx.moveTo(hx - 7, cy); ctx.lineTo(hx - 8, cy - 9); ctx.lineTo(hx - 3.5, cy - 4.5); ctx.lineTo(hx, cy - 11); ctx.lineTo(hx + 3.5, cy - 4.5); ctx.lineTo(hx + 8, cy - 9); ctx.lineTo(hx + 7, cy); ctx.closePath();
    const g = ctx.createLinearGradient(0, cy - 11, 0, cy); g.addColorStop(0, pieQueen ? '#ff8aa0' : '#fff5ad'); g.addColorStop(1, pieQueen ? '#d93a5c' : '#f4b632'); ctx.fillStyle = g; ctx.fill(); // v0.7.7: the Pie Queen wears a cherry-red crown
    ctx.lineWidth = 2.3; ctx.strokeStyle = INK; ctx.stroke();
    blob(ctx, hx, cy - 2.6, 1.8, 1.8, '#ff6f91', 1.2); blob(ctx, hx - 5, cy - 2.2, 1.2, 1.2, '#7cc6f2', 1); blob(ctx, hx + 5, cy - 2.2, 1.2, 1.2, '#7cc6f2', 1);
    for (const [x, y] of [[hx - 8, cy - 9], [hx, cy - 11], [hx + 8, cy - 9]]) blob(ctx, x, y, 1.4, 1.4, '#fff5ad', 1.2);
  }
  endAnt();
}

// Sprite cache: renders each ant type/frame/carrying once at device scale.
// v0.8.14: LRU + ~20 MB byte budget so the cache cannot grow without bound.
const spriteCache = new Map();
let spriteBytes = 0;
export const ANT_FRAMES = 12; // v0.3: smoother walk cycle
function spriteEntryBytes(s) {
  const cv = s && s.cv;
  if (cv && cv.width && cv.height) return cv.width * cv.height * 4;
  return Math.max(4, Math.ceil((s && s.w) || 1) * Math.ceil((s && s.h) || 1) * 4);
}
function trimSpriteCache() {
  while (spriteBytes > SPRITE_CACHE_BUDGET && spriteCache.size > 1) {
    const k = spriteCache.keys().next().value;
    const e = spriteCache.get(k);
    spriteBytes -= spriteEntryBytes(e);
    spriteCache.delete(k);
  }
  if (spriteBytes < 0) spriteBytes = 0;
}
export function clearSpriteCache() { spriteCache.clear(); spriteBytes = 0; }
export function spriteCachePut(key, s) {
  if (spriteCache.has(key)) { spriteBytes -= spriteEntryBytes(spriteCache.get(key)); spriteCache.delete(key); }
  spriteCache.set(key, s);
  spriteBytes += spriteEntryBytes(s);
  trimSpriteCache();
  return s;
}
export function antSprite(type, frame, carrying, dpr, variant = '', opt = {}) {
  const play = !!(opt && opt.play), hue = (opt && opt.hue) || 0;
  const key = type + frame + (carrying ? 'c' : '') + dpr + variant + (play ? 'P' : '') + (hue ? 'h' + hue : ''); // v0.7.9 grey cap; v0.8.4 P = soft play ant
  let s = spriteCache.get(key);
  if (s) { spriteCache.delete(key); spriteCache.set(key, s); return s; } // LRU touch
  const S = C.ANTS[type].size;
  const w = Math.ceil(80 * S), h = Math.ceil(84 * S);
  const cv = makeCanvas(Math.ceil(w * dpr), Math.ceil(h * dpr));
  const g = cv.getContext('2d');
  g.scale(dpr, dpr); g.translate(w / 2, h * 0.66);
  drawAnt(g, type, frame / ANT_FRAMES, { carrying, blink: frame === 7 && !C.isQueen(type), grey: variant === 'g', mood: variant === 'h' ? 'hurt' : variant === 'd' ? 'dizzy' : '', pose: variant === 'cheer' ? 'cheer' : '', play, hue });
  s = { cv, w, h, ox: w / 2, oy: h * 0.66 };
  return spriteCachePut(key, s);
}
export function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
}

// v0.8.14: offscreen bakes for static map nodes and menu tower icons, keyed by DPR / Low Graphics.
const bakeCache = new Map();
let bakeDpr = 1, bakeLow = false;
export function setBakeEnv(dpr, low) {
  const d = dpr || 1, lg = !!low;
  if (d !== bakeDpr || lg !== bakeLow) { bakeCache.clear(); bakeDpr = d; bakeLow = lg; }
}
export function clearBakeCache() { bakeCache.clear(); }
function bakeSprite(key, w, h, ox, oy, dpr, draw) {
  const k = key + '@' + dpr + (bakeLow ? 'L' : '');
  let s = bakeCache.get(k);
  if (s) { bakeCache.delete(k); bakeCache.set(k, s); return s; }
  const cv = makeCanvas(Math.max(1, Math.ceil(w * dpr)), Math.max(1, Math.ceil(h * dpr)));
  const g = cv.getContext('2d');
  g.scale(dpr, dpr); g.translate(ox, oy);
  draw(g);
  s = { cv, w, h, ox, oy };
  bakeCache.set(k, s);
  return s;
}
export function drawMapNodeCached(ctx, x, y, i, st, t = 0, dpr = bakeDpr) {
  const R = st.boss ? 29 : 27;
  if (st.next) { ctx.save(); ctx.beginPath(); ctx.ellipse(x, y + 3, R + 7 + Math.sin(t * 4) * 2, R * 0.92 + 6, 0, 0, 7); ctx.fillStyle = 'rgba(255,212,94,0.35)'; ctx.fill(); ctx.restore(); }
  const key = 'mn:' + i + ':' + (st.open ? 1 : 0) + (st.cleared ? 1 : 0) + (st.boss ? 1 : 0) + ((st.stars || 0) >= 3 ? 1 : 0);
  const spr = bakeSprite(key, 96, 100, 48, 52, dpr, (g) => mapNode(g, 0, 0, i, { ...st, next: false }, 0));
  ctx.drawImage(spr.cv, x - spr.ox, y - spr.oy, spr.w, spr.h);
}
export function drawTowerIcon(ctx, type, dpr = bakeDpr) {
  const spr = bakeSprite('ti:' + type, 112, 120, 56, 80, dpr, (g) => drawTower(g, type, 0, null));
  ctx.drawImage(spr.cv, -spr.ox, -spr.oy, spr.w, spr.h);
}

// ---------------- TOWERS ----------------
export const CARD_COLORS = Object.fromEntries(Object.entries(C.TOWERS).map(([k, v]) => [k, v.color]));

// v0.8.0 (spec 9.1): every tower carries ONE hero gloss on its main body (white lens + dot), baked once per type, drawn over the body, under the crown.
const HERO_GLOSS = { spray: [-5.5, -16, 2.6, 6.2], sound: [-9, -19, 5.5, 2.2], heart: [-4, -16, 2, 5], zapper: [-5.4, -29, 2.2, 6], tractor: [-8, -21.5, 5, 2], slingshot: [-5.6, -14, 1.5, 4.5], ball: [-5, -34, 2.2, 3.6], gate: [-2, -20, 1.2, 5], fan: [-7, -19, 3, 5], laser: [-4, -22, 3.6, 2.2], lizard: null, glue: null, lava: null, moosie: null };
function heroGloss(ctx, type, lvl) {
  const h = HERO_GLOSS[type]; if (!h) return;
  // two flat fills drawn directly: cheaper than another drawImage per tower per frame
  ctx.save(); ctx.beginPath(); ctx.ellipse(h[0], h[1], h[2], h[3], -0.2, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.62)'; ctx.fill();
  ctx.beginPath(); ctx.arc(h[0] + h[2] * 0.4, h[1] + h[3] + 2.4, 1.1, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill(); ctx.restore();
}

// ---------------- tower body sprite cache (v0.6.1, research item 10) ----------------
// Every static part of a tower (pad, plinth, trim ring, the body itself, the level-2/3/5 parts, crown, pennant pole, studs)
// is rendered ONCE per tower type x visual level x variant (facing / aim / gate direction) x device scale into an offscreen
// sprite, trimmed to its pixels, and blitted with drawImage. Only genuinely animated bits (slingshot band + pebble, spray wave
// + drip, speaker cones + notes, marble, fan blades + wind, hearts, glue bubbles, molten lava, gate sparks, gecko tail + eyes,
// laser beam / lens / glow / orbiting crystal, zapper glow + spark + lamps, tractor arms + bucket + smoke, pennant flag, the
// trim-ring shine) are still drawn live on top, in the original order. Device scale comes from the current transform (DPR x
// fit scale x level scale), rounded UP to 0.25 steps, so sprites are never upscaled. clearTowerCache() runs on resize / DPR.
const partCache = new Map(); let partHits = 0, partMisses = 0, partBytes = 0, partClipped = 0;
const BAKE_BOX = C.ART81 ? [-48, -76, 48, 36] : [-44, -60, 44, 36]; // v0.8.1 G2: taller box for the x1.18 bodies (partClipped must stay 0 at L6)
export const TOWER_K = 1.18; // v0.8.1 G2: body scale about the pad top (fallback 1.12 if the overlap check fails)
let BODYK = 1; // >1 while a body is being drawn: baked strokes are compensated so outlines stay ~2.4 px on screen
// v0.8.1 G2: the saturated pad / base colours (ratio vs the lightest ground >= 1.60); C.TOWERS[...].color (the card tint) is unchanged
export const TOWER_PAD = { slingshot: '#e07c14', spray: '#47aa28', sound: '#a183e2', ball: '#2f9dea', laser: '#f76370', zapper: '#309af7', // v0.8.2 A10b: the six side-tower pads x0.97 (W6 ground is the lightest: pad vs ground 1.543 -> 1.636; every other theme rises too)
   fan: '#28aa9d', pheromone: '#f06da6', lizard: '#76a927', tractor: '#cf8a00', glue: '#d9a900', gate: '#d99a00', lava: '#ff6a00', moosie: '#6b3e26' };
export let SKIN_PAD = {}; export function setSkinPads(m) { SKIN_PAD = m || {}; } // v0.8.2 EC5a: an equipped skin replaces the pad accent (colour only)
const tpad = (type, old) => (C.ART81 ? (SKIN_PAD[type] || TOWER_PAD[type]) : old);
export const MOTION = { reduced: false, bobTowers: false, hop: 0 }; // v0.8.1: set by game.js every frame (reducedMotion() / 'drawing a placed tower')
MOTION.lowGraphics = false; // v0.8.14 Low Graphics
let BOBV = null; // sin(phase) while a placed tower is idle, else null (G6)
function bodyScale(ctx) { if (!C.ART81) return; if (MOTION.hop) ctx.translate(0, -MOTION.hop); if (BOBV !== null) { ctx.translate(0, 8); ctx.translate(0, -1.2 * (0.5 + 0.5 * BOBV)); ctx.scale(1, 1 + 0.012 * BOBV); ctx.translate(0, -8); } ctx.translate(0, 8); ctx.scale(TOWER_K, TOWER_K); ctx.translate(0, -8); BODYK = TOWER_K; }
export function spriteCacheStats(withKeys = false) { const o = { parts: partCache.size, hits: partHits, misses: partMisses, bytes: partBytes, clipped: partClipped, ants: spriteCache.size, spriteBytes, spriteBudget: SPRITE_CACHE_BUDGET, bakes: bakeCache.size }; if (withKeys) o.keys = [...partCache.keys()]; return o; }
export function bakedStats() { return sprStats(); }
export function clearBaked() { partCache.clear(); partBytes = 0; partClipped = 0; partHits = 0; partMisses = 0; clearSpriteCache(); clearBakeCache(); clearSprites(); } // QA3 only: a cold start // v0.8.1 QA3
export function clearTowerCache() { partCache.clear(); partBytes = 0; clearSpriteCache(); clearBakeCache(); } // v0.8.14: also drop ant sprites + menu/map bakes on DPR / layout / Low Graphics
function devScale(ctx) {
  let sc = 1;
  if (ctx.getTransform) { const m = ctx.getTransform(); sc = Math.hypot(m.a, m.b); }
  // 0.25 steps up to 4 (phones / battle); above that (card zoom + NEW CARD reveal) 2^(1/4) steps, so a zoom animation bakes few sizes
  if (sc <= 4) return Math.max(1, Math.ceil(sc * 4 - 1e-6) / 4);
  return Math.min(8, +Math.pow(2, Math.ceil(Math.log2(sc) * 4 - 1e-6) / 4).toFixed(3));
}
// draw(g) paints in tower-local units; os > 1 oversamples (used for the parts that are drawn rotated)
function baked(ctx, key, draw, os = 1) {
  const sc = devScale(ctx) * os; const k = key + '@' + sc; let e = partCache.get(k);
  if (!e) {
    partMisses++;
    if (partBytes > 40e6) clearTowerCache();
    const [x0, y0, x1, y1] = BAKE_BOX; const W0 = Math.ceil((x1 - x0) * sc), H0 = Math.ceil((y1 - y0) * sc);
    const big = makeCanvas(W0, H0); const g = big.getContext('2d');
    g.setTransform(sc, 0, 0, sc, -x0 * sc, -y0 * sc); g.lineJoin = 'round'; g.lineCap = 'round';
    if (BODYK !== 1) { const set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(g), 'lineWidth'); if (set && set.set) { const f = 1.2 / BODYK; let lw = 1; Object.defineProperty(g, 'lineWidth', { configurable: true, get() { return lw; }, set(v) { lw = v; set.set.call(g, v * f); } }); } } // v0.8.1 G2.2 (x1.2 => body outline 2.4 on screen, was 2.0): strokes baked inside the scaled body keep their on-screen width
    draw(g);
    // trim to the painted pixels (keeps memory small); a sprite that touches the bake box edge is counted as clipped
    let minX = W0, minY = H0, maxX = -1, maxY = -1;
    if (g.getImageData) {
      const d = g.getImageData(0, 0, W0, H0).data;
      for (let y = 0; y < H0; y++) { const row = y * W0 * 4; for (let x = 0; x < W0; x++) if (d[row + x * 4 + 3]) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; } }
    } else { minX = 0; minY = 0; maxX = W0 - 1; maxY = H0 - 1; }
    if (maxX < 0) e = { cv: null };
    else {
      if (minX === 0 || minY === 0 || maxX === W0 - 1 || maxY === H0 - 1) partClipped++;
      const w = maxX - minX + 1, h = maxY - minY + 1; const cv = makeCanvas(w, h); cv.getContext('2d').drawImage(big, minX, minY, w, h, 0, 0, w, h);
      e = { cv, x: x0 + minX / sc, y: y0 + minY / sc, w: w / sc, h: h / sc }; partBytes += w * h * 4;
    }
    partCache.set(k, e);
  } else partHits++;
  if (e.cv) ctx.drawImage(e.cv, e.x, e.y, e.w, e.h);
}
function pad(ctx, color) { baked(ctx, 'pad' + color, (g) => padPaths(g, color)); bodyScale(ctx); } // v0.8.1 G2: everything drawn after the pad is the body (x1.18 about the pad top)
function padPaths(ctx, color) {
  shadow(ctx, 0, 11, 18, 6.5, 0.24);
  // two-tier base: darker skirt + glossy top
  ctx.beginPath(); ctx.ellipse(0, 9.6, 16.4, 8.6, 0, 0, 7); ctx.fillStyle = shade(color, -0.3); ctx.fill(); ctx.lineWidth = 3.0; ctx.strokeStyle = INK; ctx.stroke(); // v0.8.0: the slab's lip
  blob(ctx, 0, 5.5, 15.5, 8, shade(color, -0.02), 3.0, 0, { gloss: 0.55 });
  const g = ctx.createRadialGradient(-4, 3, 1, 0, 5, 12); g.addColorStop(0, shade(color, 0.6)); g.addColorStop(1, shade(color, 0.2));
  ctx.beginPath(); ctx.ellipse(0, 4.5, 11, 5, 0, 0, 7); ctx.fillStyle = g; ctx.fill();
  rim(ctx, 0, 5.5, 15.5, 8, 0.75);
  if (C.ART81) { // v0.8.2 G10: a 2 px top highlight (white .35) and a 3 px bottom edge (pad colour -18 %) on the pad slab
    ctx.save(); ctx.lineCap = 'round'; ctx.beginPath(); ctx.ellipse(0, 5.5, 14, 6.6, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 5.5, 13.6, 6.3, 0, Math.PI * 0.12, Math.PI * 0.88); ctx.lineWidth = 3; ctx.strokeStyle = shade(color, -0.18); ctx.stroke(); ctx.restore();
  }
  // tiny rivets
  for (const a of [0.35, 1.2, 1.95, 2.8]) { const rx = Math.cos(a) * 13.2, ry = 6.5 + Math.sin(a) * 6.3; ctx.beginPath(); ctx.arc(rx, ry, 1.35, 0, 7); ctx.fillStyle = shade(color, -0.38); ctx.fill(); ctx.beginPath(); ctx.arc(rx - 0.4, ry - 0.45, 0.45, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill(); } // v0.8.0: glossy rivet dots (r 1.35 + spec dot)
}
const lvKey = (lvl) => (lvl >= 5 ? 5 : lvl >= 3 ? 3 : lvl >= 2 ? 2 : 1); // the visual steps of the level parts
const r2 = (v) => Math.round(v * 100) / 100;

// ---------------- Moosie full art (v0.8.11) ----------------
// The reference PNG /workspace/crumb-repo/notes/next-version/moosie-crumb-muncher.png, copied byte-for-byte to img/ and packaged
// with the app. Drawn everywhere drawTower('moosie') is called: board, placement ghost, card hand, shop, card screens.
// Content box inside the 977x1227 PNG (alpha bbox): x 34..943, y 33..1194.
const MOOSIE_BOX = [34, 33, 909, 1161];
const MOOSIE_H = 40; // drawn height in tower units (about one tile tall, like the other towers)
let moosieImg = null, moosieBase = null;
let MOOSIE_BT = null; // battle clock for the Moosie animations (set by game.js every frame)
export function setMoosieClock(bt) { MOOSIE_BT = bt; }
function moosieImage() {
  if (moosieImg || typeof Image === 'undefined') return moosieBase;
  moosieImg = new Image();
  moosieImg.onload = () => {
    // pre-shrink once, stepwise, so the per-frame downscale stays sharp and cheap
    let src = moosieImg, h = moosieImg.naturalHeight;
    while (h / 2 >= 240) { const cv = makeCanvas(Math.round(src.width / 2), Math.round(src.height / 2)); const g = cv.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, cv.width, cv.height); src = cv; h = cv.height; }
    moosieBase = { img: src, k: src.width / moosieImg.naturalWidth };
  };
  moosieImg.src = './img/moosie-crumb-muncher.png';
  return moosieBase;
}
export function moosieArtReady() { return !!moosieImage(); }
function moosieBlit(ctx, dx, dy, dw, dh) {
  const b = moosieImage(); if (!b) return false;
  const [sx, sy, sw, sh] = MOOSIE_BOX, k = b.k;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(b.img, sx * k, sy * k, sw * k, sh * k, dx, dy, dw, dh);
  return true;
}
// progress 0..1 of a Moosie visual action started at battle time 'at', lasting 'dur'; -1 when none or finished
function mAge(at, dur) { if (at == null || at < 0 || MOOSIE_BT == null) return -1; const a = MOOSIE_BT - at; return a >= 0 && a < dur ? a / dur : -1; }
const pulse = (p) => Math.sin(Math.PI * Math.min(1, Math.max(0, p)));
function drawMoosie(ctx, t, tw) {
  const H = MOOSIE_H, W = H * MOOSIE_BOX[2] / MOOSIE_BOX[3], feet = 11;
  const rm = MOTION.reduced;
  let bite = -1, swal = -1, burp = -1, satPop = -1, aim = 0, vortex = 0;
  if (tw) {
    bite = mAge(tw._mBiteAt, 0.26); swal = mAge(tw._mSwalAt, 0.42); burp = mAge(tw._mBurpAt, 0.6);
    satPop = mAge(tw._mSatAt, 0.45);
    aim = tw._mAim != null ? tw._mAim : (tw.aim || 0);
    vortex = tw.vortexT > 0 ? tw.vortexT : 0;
  }
  const dirx = Math.cos(aim), diry = Math.sin(aim);
  // vortex (battle level 5+): swirling purple disc with spiral arms on the ground while tw.vortexT > 0
  if (vortex > 0) {
    const vr = tw._mVortexR || 88, fade = Math.min(1, vortex / 0.3);
    ctx.save(); ctx.translate(0, 4); ctx.scale(1, 0.62);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, vr); g.addColorStop(0, 'rgba(60,20,90,' + 0.55 * fade + ')'); g.addColorStop(0.6, 'rgba(120,70,190,' + 0.32 * fade + ')'); g.addColorStop(1, 'rgba(150,100,220,0)');
    ctx.beginPath(); ctx.arc(0, 0, vr, 0, 7); ctx.fillStyle = g; ctx.fill();
    const spin = rm ? 0 : t * 5.5;
    ctx.lineCap = 'round';
    for (let arm = 0; arm < 3; arm++) {
      ctx.beginPath();
      for (let k = 0; k <= 24; k++) { const q = k / 24, rad = vr * (0.12 + 0.84 * q), a = spin + arm * (Math.PI * 2 / 3) + q * 3.2; const x = Math.cos(a) * rad, y = Math.sin(a) * rad; if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.lineWidth = 3.2; ctx.strokeStyle = 'rgba(214,180,255,' + 0.8 * fade + ')'; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, vr * 0.97, 0, 7); ctx.setLineDash([7, 6]); ctx.lineDashOffset = rm ? 0 : -t * 30; ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(120,70,190,' + 0.7 * fade + ')'; ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }
  // body transform: lunge / squash for bite, swallow, burp
  ctx.save();
  let sx = 1, sy = 1, ox = 0, oy = 0;
  if (bite >= 0) { const p = pulse(bite), m = rm ? 0.4 : 1; ox += dirx * 4.5 * p * m; oy += diry * 3 * p * m; sx *= 1 + 0.08 * p; sy *= 1 - 0.06 * p; }
  if (swal >= 0) { // lean back and stretch tall, then gulp (squash wide)
    const m = rm ? 0.5 : 1;
    if (swal < 0.4) { const p = pulse(swal / 0.4); ox -= dirx * 3 * p * m; sy *= 1 + 0.12 * p * m; sx *= 1 - 0.06 * p * m; }
    else { const p = pulse((swal - 0.4) / 0.6); sx *= 1 + 0.16 * p * m; sy *= 1 - 0.12 * p * m; oy += 1.5 * p * m; }
  }
  if (burp >= 0) { // inflate, then a quick jolt as the burp comes out
    const m = rm ? 0.5 : 1;
    if (burp < 0.35) { const p = burp / 0.35; sx *= 1 + 0.14 * p * m; sy *= 1 + 0.08 * p * m; }
    else { const q = (burp - 0.35) / 0.65, p = pulse(q); sx *= 1 + 0.14 * (1 - q) * m - 0.05 * p * m; sy *= 1 + 0.08 * (1 - q) * m + 0.06 * p * m; oy -= 2 * p * m; }
  }
  if (vortex > 0 && !rm) ctx.rotate(Math.sin(t * 14) * 0.03);
  ctx.translate(ox, oy + feet); ctx.scale(sx, sy); ctx.translate(0, -feet);
  const face = (bite >= 0 || swal >= 0) && dirx < 0 ? -1 : 1;
  ctx.save(); ctx.scale(face, 1);
  moosieBlit(ctx, -W / 2, feet - H, W, H); // while the local image loads (first frames) only the shadow shows
  ctx.restore();
  // mouth centre of the reference image is ~ (0.50, 0.375) of the content box
  const mx = 0, my = feet - H + 0.375 * H;
  const hasT = tw && tw._mTx != null;
  if (bite >= 0) { // chomp: open mouth with teeth over the smile, plus chomp lines toward the target
    const open = pulse(bite);
    ctx.save(); ctx.translate(mx + dirx * 2 * open, my);
    ctx.beginPath(); ctx.ellipse(0, 0.6, 5.2, 0.8 + 3.4 * open, 0, 0, 7); ctx.fillStyle = '#3a1530'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = '#fff'; for (const tx2 of [-2.6, 0, 2.6]) { ctx.beginPath(); ctx.moveTo(tx2 - 1.1, -0.2); ctx.lineTo(tx2 + 1.1, -0.2); ctx.lineTo(tx2, 1.2 + 0.8 * open); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    if (hasT && open > 0.2) { ctx.save(); ctx.globalAlpha = open; ctx.lineWidth = 1.6; ctx.strokeStyle = '#fff6d8'; for (let i = -1; i <= 1; i++) { const a = Math.atan2(tw._mTy - my, tw._mTx - mx) + i * 0.45; ctx.beginPath(); ctx.moveTo(mx + Math.cos(a) * 9, my + Math.sin(a) * 9); ctx.lineTo(mx + Math.cos(a) * (13 + 2 * open), my + Math.sin(a) * (13 + 2 * open)); ctx.stroke(); } ctx.restore(); }
  }
  if (swal >= 0) { // swallow: wide-open mouth that gulps shut, a crumb flying in from the target, gold gulp ring
    const open = swal < 0.45 ? swal / 0.45 : Math.max(0, 1 - (swal - 0.45) / 0.3);
    ctx.save(); ctx.translate(mx, my + 0.5);
    ctx.beginPath(); ctx.ellipse(0, 0, 6.4, 0.8 + 5.2 * open, 0, 0, 7); ctx.fillStyle = '#2a0e24'; ctx.fill(); ctx.lineWidth = 1.1; ctx.strokeStyle = INK; ctx.stroke();
    if (open > 0.25) { ctx.beginPath(); ctx.ellipse(0, 2.2 * open, 3.2, 1.6 * open, 0, 0, 7); ctx.fillStyle = '#d9587a'; ctx.fill(); }
    ctx.fillStyle = '#fff'; for (const tx2 of [-3.4, 0, 3.4]) { ctx.beginPath(); ctx.moveTo(tx2 - 1.2, 0); ctx.lineTo(tx2 + 1.2, 0); ctx.lineTo(tx2, 1.8 * open + 0.4); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    if (hasT && swal < 0.5) { const q = swal / 0.5; const cx = tw._mTx + (mx - tw._mTx) * q, cy = (tw._mTy - 4) + (my - tw._mTy + 4) * q - Math.sin(q * Math.PI) * 6; ctx.save(); ctx.translate(cx, cy); ctx.rotate(q * 6); rr(ctx, -3, -2.4, 6, 4.8, 1.4); ctx.fillStyle = '#d9a066'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore(); }
    if (swal >= 0.45) { const q = (swal - 0.45) / 0.55; ctx.save(); ctx.globalAlpha = 1 - q; ctx.beginPath(); ctx.arc(mx, my, 6 + 12 * q, 0, 7); ctx.lineWidth = 2.6 * (1 - q) + 0.6; ctx.strokeStyle = '#ffd45e'; ctx.stroke(); ctx.restore(); }
  }
  ctx.restore();
  if (burp >= 0) { // burp cloud: green-cream puffs rising from the mouth and drifting up
    const n = 5;
    for (let i = 0; i < n; i++) {
      const d = Math.max(0, burp - i * 0.08) / (1 - i * 0.08); if (d <= 0) continue;
      const a = -Math.PI / 2 + (i - (n - 1) / 2) * 0.46, dist = 8 + d * 26;
      const px = mx + Math.cos(a) * dist * 0.8 + (i % 2 ? 2 : -2), py = my - 2 + Math.sin(a) * dist;
      ctx.save(); ctx.globalAlpha = Math.min(1, d * 4) * (1 - d) * 0.95;
      ctx.beginPath(); ctx.arc(px, py, 4 + d * 6.5, 0, 7); ctx.fillStyle = i % 2 ? '#c4ee86' : '#e3f7b8'; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = 'rgba(82,60,75,0.85)'; ctx.stroke();
      ctx.restore();
    }
  }
  // satiety stacks: one crumb pip per stack in an arc over the horns; a pop ring when a stack is gained
  const sat = tw ? (tw.satiety || 0) : 0;
  if (tw && (sat > 0 || satPop >= 0)) {
    const smax = Math.max(sat, Math.round(tw._mSatMax || 5));
    for (let i = 0; i < sat; i++) {
      const a = -Math.PI / 2 + (i - (smax - 1) / 2) * 0.34;
      const px = Math.cos(a) * 25, py = feet - H + 16 + Math.sin(a) * 25;
      let ps = 1; if (satPop >= 0 && i === sat - 1) ps = 1 + 0.6 * pulse(satPop);
      ctx.save(); ctx.translate(px, py); ctx.scale(ps, ps); ctx.rotate(0.3 * (i % 2 ? 1 : -1));
      rr(ctx, -3, -2.5, 6, 5, 1.6); ctx.fillStyle = '#e2a95f'; ctx.fill(); ctx.lineWidth = 1.1; ctx.strokeStyle = INK; ctx.stroke();
      ctx.fillStyle = '#7a4a22'; for (const [qx, qy] of [[-1.2, -0.6], [1.1, 0.7]]) { ctx.beginPath(); ctx.arc(qx, qy, 0.6, 0, 7); ctx.fill(); }
      ctx.restore();
    }
    if (satPop >= 0) { ctx.save(); ctx.globalAlpha = 1 - satPop; ctx.beginPath(); ctx.arc(0, feet - H - 4, 5 + 14 * satPop, 0, 7); ctx.lineWidth = 2; ctx.strokeStyle = '#ffd98a'; ctx.stroke(); ctx.restore(); }
  }
}

// draw a tower centred at 0,0 (tile 40x40). t = time, tw = tower object (may be null for icons)
export function drawTower(ctx, type, t = 0, tw = null) {
  const T = C.TOWERS[type];
  const aim = tw ? tw.aim : -0.6;
  const fx = tw ? tw.fireFx : 0;
  if (MOTION.lowGraphics && !(fx > 0)) t = 0; // v0.8.14: freeze idle tower animations
  const lvl = tw ? tw.lvl || 1 : 1;
  const lk = lvKey(lvl);
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; BODYK = 1;
  BOBV = (C.ART81 && MOTION.bobTowers && tw && !MOTION.reduced && !(tw.fireFx > 0)) ? Math.sin(Math.PI * 2 * t / 2.4 + (tw.id || 0) * 0.83) : null; // v0.8.1 G6: idle bob (body only, never while firing, never for path items - they do not call bodyScale)
  // upgraded towers look fancier: gold trim ring (L2+), a bit bigger each level, and (v0.6 research item 8) every level adds
  // visible parts that change the silhouette: L2 + L3 tower-specific parts, L4 a studded stone plinth, L5 a third part,
  // L6 (max) the crown + a pennant.
  // v0.7.6 V2 (A10): one contact ring under every side tower (fan, lizard, tractor included; path items get none), drawn first
  if (T.place === 'side') baked(ctx, 'ring76', (g) => { g.beginPath(); g.ellipse(0, 10.2, 19.2, 9.6, 0, 0, 7); g.fillStyle = '#7d5a40'; g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); drawGlossyBlob(g, 0, 9, 19.5, 10.5, '#a67c5c', { lw: 2.6, gloss: 0.5 }); }); // v0.8.0: a slab with a lip (darker skirt below the #a67c5c contact ring, which the spec keeps)
  if (lvl >= 4 && T.place === 'side') baked(ctx, 'plinth', plinthPaths);
  if (lvl >= 2 && T.place === 'side') {
    baked(ctx, 'trim', (g) => { g.beginPath(); g.ellipse(0, 8.1, 19, 10.5, 0, 0, Math.PI); g.lineWidth = 3.2; g.strokeStyle = '#b8700a'; g.stroke(); g.beginPath(); g.ellipse(0, 7, 19, 10.5, 0, 0, 7); g.lineWidth = 3.2; g.strokeStyle = '#f4b632'; g.stroke(); g.beginPath(); g.ellipse(0, 6.6, 19, 10.5, 0, Math.PI * 1.05, Math.PI * 1.75); g.lineWidth = 1.3; g.strokeStyle = '#ffe566'; g.stroke(); }); // v0.8.0: bevelled gold ring (lite #ffe566 / base #f4b632 / deep #b8700a)
    ctx.beginPath(); ctx.ellipse(0, 7, 19, 10.5, 0, Math.PI * 1.1 + (t % 3) * 0.6, Math.PI * 1.3 + (t % 3) * 0.6); ctx.lineWidth = 2; ctx.strokeStyle = '#fff6c0'; ctx.stroke();
  }
  if (lvl > 1) ctx.scale(1 + 0.03 * (lvl - 1), 1 + 0.03 * (lvl - 1));
  if (lvl >= 4 && T.place === 'path') pathStuds(ctx, t);
  switch (type) {
    case 'slingshot': {
      pad(ctx, tpad('slingshot', '#f6c99a'));
      const face = Math.cos(aim) >= 0 ? 1 : -1;
      ctx.save(); ctx.scale(face, 1); // facing = a mirrored blit of the same sprites
      baked(ctx, 'sling:frame', (g) => {
        g.lineWidth = 7; g.strokeStyle = INK;
        g.beginPath(); g.moveTo(0, 6); g.lineTo(0, -4); g.moveTo(0, -4); g.quadraticCurveTo(-8, -8, -8, -17); g.moveTo(0, -4); g.quadraticCurveTo(8, -8, 8, -17); g.stroke();
        g.lineWidth = 4.2; g.strokeStyle = '#c98a55';
        g.beginPath(); g.moveTo(0, 6); g.lineTo(0, -4); g.moveTo(0, -4); g.quadraticCurveTo(-8, -8, -8, -17); g.moveTo(0, -4); g.quadraticCurveTo(8, -8, 8, -17); g.stroke();
      });
      const pull = fx > 0 ? 0 : 4.2 + Math.sin(t * 3) * 0.8;
      ctx.lineWidth = 2; ctx.strokeStyle = '#ff7a8a';
      ctx.beginPath(); ctx.moveTo(-8, -16); ctx.lineTo(-2 - pull, -12 + pull * 0.4); ctx.lineTo(8, -16); ctx.stroke();
      baked(ctx, 'sling:caps', (g) => {
        g.lineWidth = 1; g.strokeStyle = 'rgba(255,240,220,0.6)'; g.beginPath(); g.moveTo(-1, 4); g.lineTo(-1, -3); g.moveTo(-6.5, -10); g.quadraticCurveTo(-7, -14, -7, -16); g.stroke();
        for (const sx2 of [-8, 8]) { rr(g, sx2 - 2.6, -18, 5.2, 4, 1.5); g.fillStyle = '#ff9aa6'; g.fill(); g.lineWidth = 1.2; g.strokeStyle = INK; g.stroke(); }
      });
      ctx.beginPath(); ctx.ellipse(-2 - pull, -12 + pull * 0.4, 3.6, 2.6, 0.3, 0, 7); ctx.fillStyle = '#a0623a'; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
      if (!fx) { blob(ctx, -3 - pull, -12.5 + pull * 0.4, 2.8, 2.8, '#c9c2d6', 1.3); }
      if (lk >= 2) baked(ctx, 'sling:lp' + lk, (g) => levelParts(g, type, lvl, 0, 0, 0));
      ctx.restore();
      break;
    }
    case 'spray': {
      pad(ctx, tpad('spray', '#bfe8b2'));
      const sx = fx > 0 ? 1.06 : 1; ctx.scale(1 / sx, sx);
      baked(ctx, 'spray:can', (g) => {
        rr(g, -9, -20, 18, 26, 6);
        const gr = g.createLinearGradient(-9, 0, 9, 0); gr.addColorStop(0, '#ffd0e0'); gr.addColorStop(0.4, '#ffb3cb'); gr.addColorStop(1, '#ee86a8');
        g.fillStyle = gr; g.fill(); g.lineWidth = 2.2; g.strokeStyle = INK; g.stroke();
        rr(g, -9, -9, 18, 7, 2); g.fillStyle = '#9be38a'; g.fill(); g.stroke();
      });
      ctx.save(); rr(ctx, -8, -19, 16, 9, 4); ctx.clip(); ctx.beginPath(); ctx.moveTo(-9, -13 + Math.sin(t * 3) * 1.2);
      for (let k = -8; k <= 9; k += 3) ctx.lineTo(k, -13 + Math.sin(t * 3 + k * 0.4) * 1.4); ctx.lineTo(9, -10); ctx.lineTo(-9, -10); ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fill(); ctx.restore();
      baked(ctx, 'spray:top', (g) => {
        g.lineWidth = 2.2; g.strokeStyle = INK;
        g.fillStyle = INK; g.beginPath(); g.arc(-3, -6, 1.2, 0, 7); g.arc(3, -6, 1.2, 0, 7); g.fill();
        rr(g, -5, -27, 10, 7, 2); g.fillStyle = '#ffffff'; g.fill(); g.stroke();
        rr(g, 3, -26, 6, 3, 1); g.fillStyle = '#8fd17d'; g.fill(); g.stroke();
        rr(g, -7, -18, 3, 22, 1.5); g.fillStyle = 'rgba(255,255,255,0.45)'; g.fill();
      });
      { const dp = (t * 0.8) % 1; ctx.globalAlpha = 1 - dp; ctx.beginPath(); ctx.ellipse(11 + dp * 4, -24 + dp * 6, 1.6, 2.1, 0, 0, 7); ctx.fillStyle = '#b8f0a8'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = INK; ctx.stroke(); ctx.globalAlpha = 1; }
      if (lk >= 2) baked(ctx, 'spray:lp' + lk, (g) => levelParts(g, type, lvl, 0, 0, 0));
      if (lk >= 5) { ctx.beginPath(); ctx.moveTo(-11, -16); ctx.lineTo(-11 + Math.cos(-2 + Math.sin(t * 2) * 0.5) * 3, -16 + Math.sin(-2 + Math.sin(t * 2) * 0.5) * 3); ctx.lineWidth = 1.3; ctx.strokeStyle = '#e0607e'; ctx.stroke(); } // gauge needle
      break;
    }
    case 'sound': {
      pad(ctx, tpad('sound', '#d6c8f5'));
      const beat = Math.max(0, Math.sin(t * 7.5));
      const pump = fx > 0 ? 1 + fx * 0.25 : 1 + beat * 0.04;
      ctx.translate(0, 6); ctx.scale(pump, 1 / pump); ctx.translate(0, -6 - beat * 1.2);
      if (fx <= 0 && beat > 0.6) { ctx.save(); ctx.globalAlpha = (beat - 0.6) * 2; const ny = -26 - (t % 1) * 5; ctx.fillStyle = '#a58be0'; ctx.beginPath(); ctx.ellipse(13, ny, 2.4, 1.8, -0.4, 0, 7); ctx.fill(); ctx.fillRect(14.6, ny - 7, 1.3, 7); ctx.restore(); }
      baked(ctx, 'sound:body' + lk, (g) => {
        rr(g, -15, -19, 30, 22, 7);
        const gr = g.createLinearGradient(0, -19, 0, 3); gr.addColorStop(0, '#c9b6f2'); gr.addColorStop(1, '#9d84d8');
        g.fillStyle = gr; g.fill(); g.lineWidth = 2.2; g.strokeStyle = INK; g.stroke();
        rr(g, -12, -17, 4, 18, 2); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fill();
        for (const sx of [-7.5, 7.5]) { blob(g, sx, -8, 5.5, 5.5, '#5b4a7a', 1.8); g.beginPath(); g.arc(sx, -8, 3.6, 0, 7); g.lineWidth = 1; g.strokeStyle = 'rgba(232,221,255,0.6)'; g.stroke(); }
        g.beginPath(); g.moveTo(-8, -19); g.quadraticCurveTo(0, -27, 8, -19); g.lineWidth = 2.4; g.strokeStyle = INK; g.stroke();
        if (lk >= 2) levelParts(g, type, lvl, 0, 0, 0);
      });
      for (const sx of [-7.5, 7.5]) { ctx.beginPath(); ctx.arc(sx, -8, 2 + beat * 0.5, 0, 7); ctx.fillStyle = '#e8ddff'; ctx.fill(); } // pumping speaker cones
      break;
    }
    case 'ball': {
      pad(ctx, tpad('ball', '#b6defa'));
      // wooden chute pointing at the launch tile on the trail (sprite, rotated per tower; oversampled so it stays crisp)
      const ca = tw && tw.lx != null ? Math.atan2(tw.ly - tw.y, tw.lx - tw.x) : 0.5;
      ctx.save(); ctx.rotate(ca);
      const cl = lvl >= 2 ? 23 : 18; // v0.6 research item 8: L2+ a longer chute with side rails (v0.8.1 F9: 4 px shorter so it no longer overhangs the pad)
      baked(ctx, 'ball:chute' + (lvl >= 2 ? 2 : 1), (g) => {
        rr(g, 0, -5, cl, 10, 4); g.fillStyle = '#e8c08a'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
        g.beginPath(); g.moveTo(3, 0); g.lineTo(cl - 2, 0); g.lineWidth = 2; g.strokeStyle = '#c99a62'; g.stroke();
        if (lvl >= 2) { g.beginPath(); g.moveTo(4, -5.5); g.lineTo(cl - 3, -5.5); g.moveTo(4, 5.5); g.lineTo(cl - 3, 5.5); g.lineWidth = 1.8; g.strokeStyle = '#f4b632'; g.stroke(); }
      }, 2);
      ctx.restore();
      baked(ctx, 'ball:body', (g) => {
        rr(g, -11, -14, 22, 18, 6);
        const gr = g.createLinearGradient(-11, 0, 11, 0); gr.addColorStop(0, '#f6dcb4'); gr.addColorStop(1, '#ddb27c');
        g.fillStyle = gr; g.fill(); g.lineWidth = 2.2; g.strokeStyle = INK; g.stroke();
        g.beginPath(); g.moveTo(-9, -6); g.lineTo(9, -6); g.moveTo(-9, 0); g.lineTo(9, 0); g.lineWidth = 1.3; g.strokeStyle = '#c99a62'; g.stroke();
        g.beginPath(); g.ellipse(0, -14, 10, 4, 0, 0, 7); g.fillStyle = '#8f6a48'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
      });
      if (fx <= 0) { const wob = Math.sin(t * 2.2) * 0.8; marble(ctx, wob, -20 - Math.abs(Math.sin(t * 2.2)) * 0.8, 7.5 * (tw ? towerSize(tw) : 1), t * 0.3); }
      else { ctx.save(); ctx.globalAlpha = fx / 0.3; ctx.beginPath(); ctx.arc(0, -20, 10 + (0.3 - fx) * 30, 0, 7); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.restore(); }
      if (lk >= 3) baked(ctx, 'ball:lp' + lk, (g) => levelParts(g, type, lvl, 0, 0, 0));
      break;
    }
    case 'fan': {
      // v0.3: the head turns to the TRUE aim angle (toward the board centre); one sprite set per aim (fixed per tower)
      const ax = r2(tw && tw.ax != null ? tw.ax : 0.45), ay = r2(tw && tw.ay != null ? tw.ay : 0.9);
      const spin = t * (fx > 0 ? 30 : 5);
      const sx = ax < 0 ? -1 : 1, wf = Math.max(0.36, Math.abs(ay)), back = ay < -0.25;
      const mx = -ax * 7, my = -ay * 3, v = ax + ',' + ay;
      const cage = (g) => { g.translate(0, -16); g.translate(ax * 2, ay * 1); g.scale(wf * sx, 1); };
      pad(ctx, tpad('fan', '#bdeee8')); // v0.8.1 G2: the pad is drawn first and the body (stem, head, cage) is scaled
      baked(ctx, 'fan:below:' + v, (g) => {
        g.lineWidth = 4; g.strokeStyle = INK; g.beginPath(); g.moveTo(0, 6); g.lineTo(0, -8); g.stroke();
        g.lineWidth = 2.2; g.strokeStyle = '#7fcfc4'; g.beginPath(); g.moveTo(0, 6); g.lineTo(0, -8); g.stroke();
        g.save(); g.translate(0, -16); if (!back) blob(g, mx, my, 6, 6, '#bfe9e2', 1.8); g.restore();
        g.save(); cage(g); blob(g, 0, 0, 14, 14, '#effcfa', 2); g.restore();
      });
      ctx.save(); ctx.translate(0, -16); ctx.save(); ctx.translate(ax * 2, ay * 1); ctx.scale(wf * sx, 1);
      ctx.globalAlpha = back ? 0.55 : 1;
      const nb = lvl >= 2 ? 4 : 3; // v0.6 research item 8: L2+ four blades
      for (let k = 0; k < nb; k++) { const a = spin + k * Math.PI * 2 / nb; ctx.beginPath(); ctx.ellipse(Math.cos(a) * 6, Math.sin(a) * 6, 6, 3.2, a, 0, 7); if (MOTION.lowGraphics) { ctx.fillStyle = '#7fd4c8'; } else { const g = ctx.createLinearGradient(-6, -6, 6, 6); g.addColorStop(0, '#a6ece2'); g.addColorStop(1, '#5fc4b6'); ctx.fillStyle = g; } ctx.fill(); ctx.lineWidth = 1.3 / wf * 0.8; ctx.strokeStyle = INK; ctx.stroke(); }
      ctx.globalAlpha = 1; ctx.restore(); ctx.restore();
      baked(ctx, 'fan:above:' + v + ':' + (lvl >= 3 ? 3 : 1), (g) => {
        g.save(); cage(g);
        for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(k * 1.047 + 0.5) * 13, Math.sin(k * 1.047 + 0.5) * 13); g.lineWidth = 0.8 / wf; g.strokeStyle = 'rgba(82,60,75,0.45)'; g.stroke(); }
        g.beginPath(); g.arc(0, 0, 14, 0, 7); g.lineWidth = 2.6 / Math.max(wf, 0.6); g.strokeStyle = INK; g.stroke();
        if (lvl >= 3) { g.beginPath(); g.arc(0, 0, 16, 0, 7); g.lineWidth = 2.4 / Math.max(wf, 0.6); g.strokeStyle = '#c4ccd8'; g.stroke(); g.lineWidth = 1; g.strokeStyle = INK; g.stroke(); } // chrome cage
        g.beginPath(); g.arc(0, 0, 11.5, Math.PI * 1.1, Math.PI * 1.5); g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,255,255,0.8)'; g.stroke();
        g.restore();
        g.save(); g.translate(0, -16); if (back) blob(g, mx, my, 6, 6, '#bfe9e2', 1.8); else blob(g, ax * 3, ay * 1.5, 2.6, 2.6, '#ff9ab0', 1.3); g.restore();
      });
      // wind streaks in the aim direction
      if (tw && !MOTION.lowGraphics) { ctx.save(); ctx.translate(0, -16); ctx.globalAlpha = 0.5; for (let k = 0; k < 2; k++) { const p2 = (t * 1.6 + k * 0.5) % 1; const d = 16 + p2 * 10; ctx.beginPath(); ctx.moveTo(ax * d - ay * (k ? 4 : -4), ay * d * 0.6 + ax * (k ? 4 : -4)); ctx.lineTo(ax * (d + 6) - ay * (k ? 4 : -4), ay * (d + 6) * 0.6 + ax * (k ? 4 : -4)); ctx.lineWidth = 1.6; ctx.strokeStyle = '#ffffff'; ctx.stroke(); } ctx.globalAlpha = 1; ctx.restore(); }
      if (lk >= 3) for (const s2 of [-1, 1]) { const w = Math.sin(t * 9 + s2) * 3; ctx.beginPath(); ctx.moveTo(s2 * 12, -24); ctx.quadraticCurveTo(s2 * 18, -30 + w, s2 * 22, -26 - w); ctx.lineWidth = 2.2; ctx.strokeStyle = s2 < 0 ? '#ff9ab0' : '#ffd45e'; ctx.stroke(); } // streamers
      if (lk >= 5) baked(ctx, 'fan:lp5', (g) => { rr(g, -9, 1, 18, 5, 2); g.fillStyle = '#9fe0d6'; g.fill(); g.lineWidth = 1.4; g.strokeStyle = INK; g.stroke(); }); // motor base
      break;
    }
    case 'pheromone': {
      bodyScale(ctx);
      baked(ctx, 'pher:body', (g) => {
        shadow(g, 0, 9, 13, 4.5, 0.18);
        g.beginPath(); g.ellipse(0, 6, 15, 6, 0, 0, 7); g.fillStyle = C.ART81 ? 'rgba(240,109,166,0.85)' : 'rgba(255,170,210,0.45)'; g.fill();
        rr(g, -8, -12, 16, 18, 7);
        const gr = g.createLinearGradient(-8, 0, 8, 0); gr.addColorStop(0, C.ART81 ? '#ff9ec8' : '#ffd9ec'); gr.addColorStop(1, C.ART81 ? '#f06da6' : '#f59cc6');
        g.fillStyle = gr; g.fill(); g.lineWidth = 2.2; g.strokeStyle = INK; g.stroke();
        rr(g, -3.5, -18, 7, 6, 2); g.fillStyle = '#e7c4ff'; g.fill(); g.stroke();
        heart(g, 0, -3, 4, '#ff6fa5');
      });
      for (let k = 0; k < 2; k++) { const p = ((t * 0.6 + k * 0.5) % 1); ctx.globalAlpha = 1 - p; heart(ctx, -5 + k * 10 + Math.sin(p * 6) * 2, -20 - p * 16, 2.6, '#ff8fbf'); }
      ctx.globalAlpha = 1;
      if (lk >= 2) baked(ctx, 'pher:lp' + lk, (g) => levelParts(g, type, lvl, 0, 0, 0));
      break;
    }
    case 'glue': {
      baked(ctx, 'glue:body' + (lvl >= 2 ? 2 : 1), (g) => {
        shadow(g, 0, 8, 16, 4, 0.12);
        g.beginPath();
        for (let k = 0; k <= 12; k++) { const a = k / 12 * Math.PI * 2; const r = 15 + Math.sin(a * 3 + 1) * 2.5; g.lineTo(Math.cos(a) * r, 3 + Math.sin(a) * r * 0.5); }
        g.closePath(); g.fillStyle = C.ART81 ? '#d9a900' : 'rgba(255,248,205,0.92)'; g.fill(); g.lineWidth = 2; g.strokeStyle = C.ART81 ? INK : '#d8c27a'; g.stroke();
        g.beginPath(); g.ellipse(-5, 0, 4, 1.6, -0.3, 0, 7); g.fillStyle = '#fff'; g.fill();
        // glue bottle tipped over
        g.save(); g.translate(9, -5); g.rotate(0.9);
        rr(g, -5, -9, 10, 15, 4); g.fillStyle = '#fffdf3'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
        rr(g, -5, -3, 10, 5, 1); g.fillStyle = '#ffb347'; g.fill(); g.stroke();
        g.beginPath(); g.moveTo(-2, -9); g.lineTo(0, -14); g.lineTo(2, -9); g.closePath(); g.fillStyle = '#ff8c6b'; g.fill(); g.stroke();
        g.restore();
        if (lvl >= 2) { g.save(); g.translate(-10, -3); g.rotate(-0.7); rr(g, -3.5, -6, 7, 10, 3); g.fillStyle = '#fffdf3'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = INK; g.stroke(); rr(g, -3.5, -2, 7, 3, 1); g.fillStyle = '#7fd3ff'; g.fill(); g.restore(); } // second bottle
      });
      if (lk >= 3) for (let k = 0; k < 2; k++) { const p = (t * 0.8 + k * 0.5) % 1; ctx.globalAlpha = 1 - p; ctx.beginPath(); ctx.arc(-4 + k * 8, 2 - p * 8, 1.5 + p, 0, 7); ctx.lineWidth = 1; ctx.strokeStyle = '#d8c27a'; ctx.stroke(); ctx.globalAlpha = 1; } // sticky bubbles
      if (lk >= 5) baked(ctx, 'glue:lp5', (g) => { for (const [x, y] of [[-14, 8], [14, 9], [0, 12]]) blob(g, x, y, 2.6, 1.5, C.ART81 ? '#e8b800' : '#fff4c0', 1); }); // splats
      break;
    }
    case 'lava': { // v0.4 item 7: Roasted Lava - a molten puddle on the trail (like Glue) with a dark crust, bubbles and heat
      baked(ctx, 'lava:crust', (g) => {
        shadow(g, 0, 8, 17, 4.5, 0.14);
        g.beginPath();
        for (let k = 0; k <= 14; k++) { const a = k / 14 * Math.PI * 2; const r = 16.5 + Math.sin(a * 4 + 0.6) * 2; g.lineTo(Math.cos(a) * r, 3 + Math.sin(a) * r * 0.55); }
        g.closePath(); g.fillStyle = '#6b3a34'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
      });
      // molten centre (gently pulsing) - live
      const glow = 0.5 + Math.sin(t * 3) * 0.5;
      ctx.beginPath();
      for (let k = 0; k <= 14; k++) { const a = k / 14 * Math.PI * 2; const r = 12.5 + Math.sin(a * 3 + t * 1.5) * 1.6; ctx.lineTo(Math.cos(a) * r, 3 + Math.sin(a) * r * 0.5); }
      ctx.closePath();
      const g = ctx.createRadialGradient(-2, 2, 1, 0, 3, 14); g.addColorStop(0, '#fff3a0'); g.addColorStop(0.35, glow > 0.5 ? '#ffc04d' : '#ffb347'); g.addColorStop(1, '#ff6a3d');
      ctx.fillStyle = g; ctx.fill();
      for (const [px, py, w, h, r] of [[-7, 1, 4.5, 2.2, 0.3], [6, 5, 4, 1.8, -0.4], [3, -1, 2.6, 1.3, 0.8]]) { ctx.beginPath(); ctx.ellipse(px + Math.sin(t + px) * 0.6, py, w, h, r, 0, 7); ctx.fillStyle = '#8a4a3c'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = '#ffdf80'; ctx.stroke(); }
      for (let k = 0; k < 3; k++) { const p = (t * 0.9 + k * 0.37) % 1; const bx = [-3, 8, -9][k], by = [5, 0, 6][k]; ctx.globalAlpha = 1 - p * p; ctx.beginPath(); ctx.arc(bx, by - p * 2, 1 + p * 2.4, 0, 7); ctx.lineWidth = 1.2; ctx.strokeStyle = '#fff6c0'; ctx.stroke(); }
      ctx.globalAlpha = 1;
      for (let k = 0; k < 2; k++) { const p = (t * 0.7 + k * 0.5) % 1; ctx.globalAlpha = (1 - p) * 0.7; ctx.beginPath(); const x0 = -5 + k * 10; ctx.moveTo(x0, -2 - p * 14); ctx.quadraticCurveTo(x0 + 4, -6 - p * 14, x0, -10 - p * 14); ctx.quadraticCurveTo(x0 - 4, -14 - p * 14, x0, -18 - p * 14); ctx.lineWidth = 1.8; ctx.strokeStyle = '#ffb36b'; ctx.stroke(); }
      ctx.globalAlpha = 1;
      if (fx > 0) { ctx.globalAlpha = Math.min(1, fx * 2); ctx.beginPath(); ctx.ellipse(0, 3, 18, 9, 0, 0, 7); ctx.lineWidth = 2; ctx.strokeStyle = '#ffe08a'; ctx.stroke(); ctx.globalAlpha = 1; }
      if (lk >= 2) baked(ctx, 'lava:lp' + Math.min(lk, 3), (g2) => levelParts(g2, type, Math.min(lvl, 4), 0, 0, 0));
      if (lk >= 5) for (let k = 0; k < 3; k++) { const h = 4 + Math.sin(t * 8 + k * 2) * 2; ctx.beginPath(); ctx.moveTo(-8 + k * 8 - 2, 2); ctx.quadraticCurveTo(-8 + k * 8, 2 - h * 2, -8 + k * 8 + 2, 2); ctx.fillStyle = '#ff8a3d'; ctx.fill(); } // flame tongues
      break;
    }
    case 'gate': {
      const dirx = tw ? tw.dirx : 0, diry = tw ? tw.diry : 1;
      const nx = -diry, ny = dirx; // perpendicular to path
      const d = 16;
      const ax = nx * d, ay = ny * d * 0.8, bx = -nx * d, by = -ny * d * 0.8;
      // spark arcs (live)
      const live = fx > 0;
      ctx.beginPath(); ctx.moveTo(ax, ay - 14);
      for (let k = 1; k < 8; k++) { const f = k / 8; ctx.lineTo(ax + (bx - ax) * f + Math.sin(t * 40 + k * 2) * 2.5, ay - 14 + (by - ay) * f + Math.cos(t * 33 + k) * 3); }
      ctx.lineTo(bx, by - 14);
      ctx.lineWidth = live ? 4 : 2.5; ctx.strokeStyle = live ? '#fff7a8' : 'rgba(255,240,120,0.75)'; ctx.stroke();
      ctx.lineWidth = 1.2; ctx.strokeStyle = '#ffb000'; ctx.stroke();
      if (lvl >= 5) { ctx.beginPath(); ctx.moveTo(ax, ay - 6); for (let k = 1; k < 8; k++) { const f = k / 8; ctx.lineTo(ax + (bx - ax) * f + Math.sin(t * 37 + k * 3) * 2, ay - 6 + (by - ay) * f + Math.cos(t * 29 + k) * 2.5); } ctx.lineTo(bx, by - 6); ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(255,240,120,0.8)'; ctx.stroke(); } // L5 second arc
      // the two poles (sprite per direction x level look)
      baked(ctx, 'gate:poles:' + dirx + ',' + diry + ':' + Math.min(lk, 3), (g) => {
        for (const [px, py] of [[ax, ay], [bx, by]]) {
          shadow(g, px, py + 5, 6, 2.2, 0.22);
          rr(g, px - 3, py - 14, 6, 19, 3); g.fillStyle = C.ART81 ? '#d99a00' : '#c3c9d8'; g.fill(); g.lineWidth = 1.8; g.strokeStyle = INK; g.stroke();
          if (lvl >= 3) for (const k of [0, 1]) { g.beginPath(); g.ellipse(px, py - 3 - k * 5, 4.2, 1.6, 0, 0, 7); g.fillStyle = '#ffb3c1'; g.fill(); g.lineWidth = 1.1; g.strokeStyle = INK; g.stroke(); } // L3 insulator rings
          if (lvl >= 2) starShape(g, px, py - 16, 5.2, '#ffe066', 1.4); else blob(g, px, py - 15, 4.2, 4.2, '#ffe066', 1.8); // L2 star caps
        }
      });
      break;
    }
    case 'lizard': {
      baked(ctx, 'liz:shadow', (g) => shadow(g, 0, 11, 17, 5, 0.22));
      bodyScale(ctx);
      const chew = tw && tw.chew > 0;
      const face = Math.cos(aim) >= 0 ? 1 : -1;
      ctx.save(); ctx.scale(face, 1);
      // tail (live)
      ctx.beginPath(); ctx.moveTo(-8, 4); ctx.quadraticCurveTo(-20, 8 + Math.sin(t * 3) * 3, -18, -4); ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
      ctx.lineWidth = 3.6; ctx.strokeStyle = tpad('lizard', '#a7d96a') === '#76a927' ? '#6a9c22' : '#a7d96a'; ctx.stroke();
      baked(ctx, 'liz:body', (g) => {
        blob(g, -2, 2, 12, 8, tpad('lizard', '#b8e07a'));
        g.fillStyle = C.ART81 ? '#55851a' : '#8cc456'; for (const [a, b] of [[-6, 0], [-1, -2], [3, 1]]) { g.beginPath(); g.arc(a, b, 1.6, 0, 7); g.fill(); }
        for (const fx2 of [-9, 6]) blob(g, fx2, 9, 3.5, 2.2, C.ART81 ? '#5f8f1c' : '#a7d96a', 1.5);
        g.beginPath(); g.ellipse(-1, 5.4, 7.5, 2.6, 0, 0, 7); g.fillStyle = 'rgba(230,247,184,0.85)'; g.fill(); // v0.8.0: belly lite #e6f7b8
      });
      const hb = chew ? Math.sin(t * 25) * 1.5 : 0;
      ctx.save(); ctx.translate(0, hb); baked(ctx, 'liz:head', (g) => blob(g, 9, -6, 9, 7.5, C.ART81 ? '#8cc03a' : '#c4ea86')); ctx.restore();
      // big eyes on top (live: blink + bob)
      const blink = (t % 3.7) < 0.12, br = Math.sin(t * 2.4) * 0.6;
      eye(ctx, 6, -13 + hb + br, 3.6, 0.6, blink); eye(ctx, 12.5, -12.5 + hb + br, 3.4, 0.6, blink);
      ctx.save(); ctx.translate(0, hb); baked(ctx, 'liz:mouth', (g) => {
        g.beginPath(); g.arc(13, -3, 3, 0.1, Math.PI - 0.3); g.lineWidth = 1.5; g.strokeStyle = INK; g.stroke();
        g.beginPath(); g.ellipse(8, -2, 2, 1.2, 0, 0, 7); g.fillStyle = 'rgba(255,120,140,0.6)'; g.fill();
      }); ctx.restore();
      if (lk >= 2) baked(ctx, 'liz:lp' + Math.min(lk, 3), (g) => levelParts(g, type, Math.min(lvl, 4), 0, 0, 0)); // spikes, headband
      if (lk >= 5) { ctx.beginPath(); ctx.moveTo(-4, -2); ctx.quadraticCurveTo(-16, 2 + Math.sin(t * 4) * 2, -18, 9); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fillStyle = '#8fb6ff'; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = INK; ctx.stroke(); } // little cape (flutters)
      ctx.restore();
      break;
    }
    case 'laser': {
      // v0.3 redesign: rounded turret on a ring, crystal core, twin-rail emitter barrel with lens + cooling fins
      pad(ctx, tpad('laser', '#ffc2c7'));
      const charge = fx > 0 ? 1 : 0.5 + 0.5 * Math.sin(t * 4);
      baked(ctx, 'laser:ped', (g) => {
        rr(g, -7.5, -8, 15, 13, 4); const gr = g.createLinearGradient(-7, 0, 7, 0); gr.addColorStop(0, '#f3eff9'); gr.addColorStop(1, '#bdb5d1'); g.fillStyle = gr; g.fill(); g.lineWidth = 1.8; g.strokeStyle = INK; g.stroke();
        g.beginPath(); g.ellipse(0, -8, 10.5, 4.2, 0, 0, 7); g.fillStyle = '#e4dff0'; g.fill(); g.stroke();
        g.beginPath(); g.ellipse(0, -8, 10.5, 4.2, 0, Math.PI * 1.05, Math.PI * 1.6); g.lineWidth = 1.2; g.strokeStyle = '#fff'; g.stroke();
      });
      // rotating head: sprites (oversampled, they are drawn rotated) with the live beam / lens between them
      const ra = aim + (fx > 0 ? 0 : Math.sin(t * 1.3) * 0.12);
      ctx.save(); ctx.translate(0, -13); ctx.rotate(ra);
      baked(ctx, 'laser:rails', (g) => { for (const sy of [-3.2, 3.2]) { rr(g, 2, sy - 1.8, 18, 3.6, 1.8); g.fillStyle = '#cfc8e0'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = INK; g.stroke(); } }, 2);
      ctx.save(); ctx.globalAlpha = 0.35 + 0.5 * charge; ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(19, 0); ctx.lineWidth = 2.4; ctx.strokeStyle = '#ff4f6d'; ctx.stroke(); ctx.restore();
      baked(ctx, 'laser:lensbox', (g) => { rr(g, 17, -5.5, 5, 11, 2.2); g.fillStyle = '#ffd1d8'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = INK; g.stroke(); }, 2);
      ctx.beginPath(); ctx.arc(22.5, 0, 2.6 + charge * 0.6, 0, 7); ctx.fillStyle = fx > 0 ? '#ffffff' : '#ff3d63'; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
      if (fx > 0) { ctx.beginPath(); ctx.arc(22.5, 0, 6, 0, 7); ctx.fillStyle = 'rgba(255,90,120,0.4)'; ctx.fill(); }
      baked(ctx, 'laser:shell', (g) => {
        g.beginPath(); g.ellipse(-1, 0, 10, 8.5, 0, 0, 7);
        const gr = g.createRadialGradient(-4, -4, 1, 0, 0, 11); gr.addColorStop(0, '#ffe7ea'); gr.addColorStop(0.55, '#ff9aaa'); gr.addColorStop(1, '#e56a80');
        g.fillStyle = gr; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
        for (const k of [-1, 0, 1]) { g.beginPath(); g.moveTo(-9.5, k * 3.6); g.lineTo(-13.5, k * 4.4); g.lineWidth = 2.6; g.strokeStyle = INK; g.stroke(); g.lineWidth = 1.2; g.strokeStyle = '#ffd1d8'; g.stroke(); }
      }, 2);
      ctx.restore();
      // crystal core on top (does not rotate, so it always reads as a gem); its glow is live
      ctx.save(); ctx.translate(0, -15);
      ctx.beginPath(); ctx.arc(0, 0, 7 + charge * 1.5, 0, 7); ctx.fillStyle = `rgba(255,80,120,${0.12 + 0.18 * charge})`; ctx.fill();
      baked(ctx, 'laser:gem', (g) => {
        g.beginPath(); g.moveTo(0, -6); g.lineTo(4.4, -1); g.lineTo(0, 4.5); g.lineTo(-4.4, -1); g.closePath();
        const gr = g.createLinearGradient(-4, -6, 4, 4); gr.addColorStop(0, '#fff2f5'); gr.addColorStop(0.5, '#ff6f8f'); gr.addColorStop(1, '#c8324f'); g.fillStyle = gr; g.fill(); g.lineWidth = 1.5; g.strokeStyle = INK; g.stroke();
        g.beginPath(); g.moveTo(-1.6, -3.6); g.lineTo(-3, -1.2); g.lineWidth = 1.2; g.strokeStyle = '#fff'; g.stroke();
        g.beginPath(); g.moveTo(0, -6); g.lineTo(0, 4.5); g.lineTo(4.4, -1); g.closePath(); g.fillStyle = 'rgba(160,30,60,0.28)'; g.fill(); // v0.8.0: second facet (shade side)
      });
      ctx.restore();
      if (lk >= 2) { ctx.save(); ctx.translate(0, -13); ctx.rotate(aim); baked(ctx, 'laser:hood', (g) => { rr(g, 15, -7, 8, 14, 3); g.fillStyle = 'rgba(80,70,100,0.85)'; g.fill(); g.lineWidth = 1.4; g.strokeStyle = INK; g.stroke(); }, 2); ctx.restore(); } // lens hood
      if (lk >= 3) { const a = t * 2.2; const ox = Math.cos(a) * 11, oy = -18 + Math.sin(a) * 4; ctx.beginPath(); ctx.moveTo(ox, oy - 3.5); ctx.lineTo(ox + 2.6, oy); ctx.lineTo(ox, oy + 3); ctx.lineTo(ox - 2.6, oy); ctx.closePath(); ctx.fillStyle = '#ff9fb6'; ctx.fill(); ctx.lineWidth = 1.1; ctx.strokeStyle = INK; ctx.stroke(); } // orbiting crystal
      if (lk >= 5) baked(ctx, 'laser:sinks', (g) => { for (const sx of [-1, 1]) for (const k of [0, 1, 2]) { g.beginPath(); g.moveTo(sx * 8, -6 + k * 3.5); g.lineTo(sx * 13, -5 + k * 3.5); g.lineWidth = 2.2; g.strokeStyle = INK; g.stroke(); g.lineWidth = 1; g.strokeStyle = '#d9d2ea'; g.stroke(); } }); // heat sinks
      break;
    }
    case 'tractor': { // v0.6 item 6: a cute little tractor with a front bucket; scoops the trail tile next to it
      bodyScale(ctx);
      const dx = tw && tw.trailDir ? tw.trailDir.nc - tw.c : 1, dy = tw && tw.trailDir ? tw.trailDir.nr - tw.r : 0;
      const face = dx < 0 ? -1 : 1;
      ctx.save(); ctx.scale(face, 1);
      if (dy) ctx.translate(0, dy * 2); // leans a touch toward a tile above / below
      const bob = fx > 0 ? 0 : Math.sin(t * 9) * 0.35;
      ctx.translate(0, bob);
      baked(ctx, 'tractorBody', tractorBodyPaths);
      // front arms + bucket (live): idle low, scoop = dip down, then lift up high (throw), then back
      const p = fx > 0 ? 1 - fx / 0.9 : 0;
      const ang = fx > 0 ? (p < 0.25 ? 0.35 * (p / 0.25) : p < 0.55 ? 0.35 - 1.45 * ((p - 0.25) / 0.3) : -1.1 + 1.1 * ((p - 0.55) / 0.45)) : Math.sin(t * 1.5) * 0.04;
      ctx.save(); ctx.translate(5, -6); ctx.rotate(ang);
      for (const oy of [-1.2, 1.2]) { ctx.beginPath(); ctx.moveTo(0, oy); ctx.lineTo(12, oy + 5); ctx.lineWidth = 3.2; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 1.6; ctx.strokeStyle = '#ffb347'; ctx.stroke(); }
      ctx.translate(13, 6); ctx.rotate(-ang * 0.6);
      ctx.beginPath(); ctx.moveTo(-1, -5); ctx.lineTo(7, -6); ctx.quadraticCurveTo(10, 1, 6, 5); ctx.lineTo(-2, 5); ctx.closePath();
      ctx.fillStyle = '#c9cfdc'; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
      ctx.fillStyle = INK; for (const ty of [-3, 0.5, 3.5]) { ctx.beginPath(); ctx.moveTo(7.5, ty - 1); ctx.lineTo(10, ty); ctx.lineTo(7.5, ty + 1); ctx.fill(); }
      if (fx > 0 && p > 0.15 && p < 0.6) { ctx.beginPath(); ctx.arc(3, -5, 3, Math.PI, 0); ctx.fillStyle = '#c8956a'; ctx.fill(); } // a scoop of trail dirt
      ctx.restore();
      ctx.restore();
      if (lk >= 2) baked(ctx, 'tractor:lp' + (lk >= 5 ? 5 : 2), (g) => {
        rr(g, 4, -21, 3.4, 9, 1.5); g.fillStyle = '#9aa3b5'; g.fill(); g.lineWidth = 1.2; g.strokeStyle = INK; g.stroke(); // exhaust pipe
        if (lk >= 5) { g.beginPath(); g.moveTo(-16, -4); g.lineTo(-20, 2); g.lineTo(-16, 4); g.lineWidth = 2; g.strokeStyle = INK; g.stroke(); } // tow hook
      });
      if (lk >= 2) { const sp = (t * 1.2) % 1; ctx.globalAlpha = 0.6 * (1 - sp); ctx.beginPath(); ctx.arc(5.7 + sp * 2, -23 - sp * 8, 1.6 + sp * 2, 0, 7); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.globalAlpha = 1; } // exhaust puff
      if (lk >= 3) { const on = Math.sin(t * 7) > 0; baked(ctx, 'tractor:beacon' + (on ? 1 : 0), (g) => { rr(g, -9, -27, 6, 4, 2); g.fillStyle = on ? '#ffb347' : '#ffe0a8'; g.fill(); g.lineWidth = 1.2; g.strokeStyle = INK; g.stroke(); }); } // roof beacon (blinks)
      break;
    }
    case 'zapper': {
      pad(ctx, tpad('zapper', '#c5e4ff'));
      baked(ctx, 'zap:stem', (g) => { rr(g, -3, -8, 6, 12, 2); g.fillStyle = '#9aa3b5'; g.fill(); g.lineWidth = 1.8; g.strokeStyle = INK; g.stroke(); });
      const glow = 0.5 + Math.sin(t * 6) * 0.2 + (fx > 0 ? 0.5 : 0);
      ctx.beginPath(); ctx.arc(0, -20, 15, 0, 7); ctx.fillStyle = `rgba(150,200,255,${0.25 * glow})`; ctx.fill();
      baked(ctx, 'zap:box', (g) => { rr(g, -11, -29, 22, 22, 7); g.fillStyle = '#4a58b0'; g.fill(); g.lineWidth = 2.2; g.strokeStyle = INK; g.stroke(); rr(g, -11, -31, 22, 22, 7); g.fillStyle = '#6a7ad8'; g.fill(); g.stroke(); g.beginPath(); g.moveTo(-7, -29.2); g.lineTo(7, -29.2); g.lineWidth = 1.6; g.strokeStyle = 'rgba(255,255,255,0.5)'; g.stroke(); }); // v0.8.0: bevelled tile (lip +2, top light)
      rr(ctx, -7.5, -27.5, 15, 15, 4); ctx.fillStyle = `rgba(190,170,255,${0.7 + 0.3 * glow})`; ctx.fill();
      baked(ctx, 'zap:top' + (lk >= 5 ? 5 : lk >= 2 ? 2 : 1), (g) => {
        g.strokeStyle = '#f2f4ff'; g.lineWidth = 1.3;
        for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(-7, -20 + k * 4.5); g.lineTo(7, -20 + k * 4.5); g.stroke(); }
        g.beginPath(); g.moveTo(-8, -32); g.quadraticCurveTo(0, -38, 8, -32); g.lineWidth = 2.2; g.strokeStyle = INK; g.stroke();
        rr(g, -9.5, -29.5, 4, 18, 2); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fill();
        for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(0, -2 - k * 2.6, 4.2, 1.3, 0, 0, 7); g.lineWidth = 1.2; g.strokeStyle = '#f2b54a'; g.stroke(); }
        if (lk >= 2) for (let k = 0; k < 2; k++) { g.beginPath(); g.ellipse(0, -10 + k * 2.6, 6, 1.6, 0, 0, 7); g.lineWidth = 1.4; g.strokeStyle = '#f2b54a'; g.stroke(); } // second coil
        if (lk >= 5) { g.beginPath(); g.moveTo(0, -36); g.lineTo(0, -44); g.lineWidth = 2; g.strokeStyle = INK; g.stroke(); blob(g, 0, -45, 2.4, 2.4, '#fff3a0', 1.1); } // lightning rod
      });
      if (Math.sin(t * 9) > 0.7 || fx > 0) { ctx.beginPath(); ctx.moveTo(9, -34); ctx.lineTo(12, -38); ctx.lineTo(10, -38.5); ctx.lineTo(14, -43); ctx.lineWidth = 1.6; ctx.strokeStyle = '#fff3a0'; ctx.stroke(); }
      if (lk >= 3) for (const s2 of [-1, 1]) { const on = Math.sin(t * 6 + s2) > 0; baked(ctx, 'zap:lamp' + s2 + (on ? 1 : 0), (g) => blob(g, s2 * 14, -26, 3.2, 3.2, on ? '#fff3a0' : '#c9d4ff', 1.3)); } // twin lamps (blink)
      break;
    }
    case 'moosie': { // v0.8.11: full art - the reference image (purple furry monster), not the placeholder circle
      baked(ctx, 'moo:shadow', (g) => shadow(g, 0, 10, 14, 4.2, 0.22)); // static contact shadow, baked like the other tower bodies
      drawMoosie(ctx, t, tw, lvl);
      break;
    }
  }
  heroGloss(ctx, type, lvl);
  if (lvl >= 6) {
    // little crown for max level (v0.6: max is now level 6) + a pennant on side towers
    const side = T.place === 'side';
    baked(ctx, 'crown' + (side ? 's' : 'p'), (g) => {
      g.translate(side ? 13 : 11, side ? -24 : -14);
      g.beginPath(); g.moveTo(-5, 3); g.lineTo(-6, -4); g.lineTo(-2.5, -1); g.lineTo(0, -6); g.lineTo(2.5, -1); g.lineTo(6, -4); g.lineTo(5, 3); g.closePath();
      g.fillStyle = '#ffd45e'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = INK; g.stroke();
    });
    if (side) {
      baked(ctx, 'pennantPole', (g) => { g.translate(-15, 2); g.beginPath(); g.moveTo(0, 6); g.lineTo(0, -26); g.lineWidth = 2.2; g.strokeStyle = INK; g.stroke(); g.lineWidth = 1; g.strokeStyle = '#e8d9c8'; g.stroke(); });
      ctx.save(); ctx.translate(-15, 2);
      const wv = Math.sin(t * 5) * 1.5; ctx.beginPath(); ctx.moveTo(0, -26); ctx.quadraticCurveTo(6, -24 + wv, 11, -22 + wv); ctx.lineTo(0, -18); ctx.closePath();
      ctx.fillStyle = '#ff8fab'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
    }
  }
  BODYK = 1; BOBV = null; ctx.restore();
}
// L4: a round stone plinth with gold studs under the pad (wider silhouette). Static -> cached sprite.
function plinthPaths(ctx) {
  ctx.beginPath(); ctx.ellipse(0, 11, 22, 10, 0, 0, 7); ctx.fillStyle = '#d8ccd4'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, 9.5, 21, 8.6, 0, Math.PI * 1.05, Math.PI * 1.6); ctx.lineWidth = 1.4; ctx.strokeStyle = '#f6f0f3'; ctx.stroke();
  for (const a of [0.25, 0.95, 1.6, 2.25, 2.9]) { ctx.beginPath(); ctx.arc(Math.cos(a) * 19, 11 + Math.sin(a) * 8.4, 1.7, 0, 7); ctx.fillStyle = '#ffd45e'; ctx.fill(); ctx.lineWidth = 0.9; ctx.strokeStyle = INK; ctx.stroke(); }
}
// the Tractor's static chassis (cached): big rear wheel, small front wheel, yellow body with a cab and a cute face on the grille
function tractorBodyPaths(ctx) {
  shadow(ctx, 0, 9, 18, 5, 0.24);
  // body + hood
  rr(ctx, -12, -10, 25, 13, 5); let g = ctx.createLinearGradient(0, -10, 0, 3); g.addColorStop(0, C.ART81 ? '#eeb040' : '#ffe39e'); g.addColorStop(1, C.ART81 ? '#cf8a00' : '#f2b84a');
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-8, -8.2); ctx.lineTo(9, -8.2); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.stroke(); // v0.8.0: bevel light along the hood
  // cab with window and a pink roof
  rr(ctx, -13, -23, 13, 15, 3); ctx.fillStyle = C.ART81 ? '#e3a020' : '#ffd27a'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  rr(ctx, -10.5, -20.5, 8, 8, 2); ctx.fillStyle = '#bfe6ff'; ctx.fill(); ctx.lineWidth = 1.3; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-9, -19); ctx.lineTo(-6, -16); ctx.lineWidth = 1.2; ctx.strokeStyle = '#ffffff'; ctx.stroke();
  rr(ctx, -15, -25.5, 17, 4, 2); ctx.fillStyle = '#ff8fab'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
  // face on the grille: two glossy eyes + smile + blush
  for (const ex of [6, 10.5]) { ctx.beginPath(); ctx.ellipse(ex, -5.5, 1.7, 2.1, 0, 0, 7); ctx.fillStyle = INK; ctx.fill(); ctx.beginPath(); ctx.arc(ex + 0.5, -6.3, 0.6, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); }
  ctx.beginPath(); ctx.arc(8.3, -2.6, 2, 0.2, Math.PI - 0.2); ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(3.5, -2.5, 1.6, 1, 0, 0, 7); ctx.fillStyle = 'rgba(255,112,140,0.55)'; ctx.fill();
  // wheels
  for (const [wx, wy, r] of [[-7, 3, 8.5], [8, 5.5, 5.2]]) {
    ctx.beginPath(); ctx.arc(wx, wy, r, 0, 7); ctx.fillStyle = '#5a4652'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; ctx.beginPath(); ctx.moveTo(wx + Math.cos(a) * (r - 1.6), wy + Math.sin(a) * (r - 1.6)); ctx.lineTo(wx + Math.cos(a) * r, wy + Math.sin(a) * r); ctx.lineWidth = 1.4; ctx.strokeStyle = '#3d2a36'; ctx.stroke(); }
    ctx.beginPath(); ctx.arc(wx, wy, r * 0.48, 0, 7); ctx.fillStyle = '#c9b6a0'; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.arc(wx, wy, r * 0.82, Math.PI * 1.1, Math.PI * 1.45); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.stroke(); // v0.8.0: glossy tyre arc, #c9b6a0 hubs
    ctx.beginPath(); ctx.arc(wx, wy, r * 0.16, 0, 7); ctx.fillStyle = INK; ctx.fill();
  }
  g = null;
}
// L4 on-path items: four little gold studs at the tile corners (their area is their own tile)
function pathStuds(ctx, t) {
  for (const [x, y] of [[-15, -9], [15, -9], [-15, 15], [15, 15]]) { ctx.save(); ctx.translate(x, y + Math.sin(t * 3 + x) * 0.6); baked(ctx, 'stud', (g) => starShape(g, 0, 0, 2.8, '#ffd45e', 1)); ctx.restore(); }
}
// v0.6 research item 8: the STATIC per-tower parts for levels 2, 3 and 5, baked into the body sprites (v0.6.1). The animated
// level parts (spray gauge needle, fan streamers, glue bubbles, lava flames, gecko cape, laser orbiting crystal, zapper lamps,
// tractor smoke + beacon) are drawn live in drawTower; fan / glue / laser / zapper / tractor / gate statics are baked there.
function levelParts(ctx, type, lvl, t, fx, aim) {
  if (lvl < 2) return;
  const L2 = lvl >= 2, L3 = lvl >= 3, L5 = lvl >= 5;
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const steel = (x, y, w, h, r = 1.5) => { rr(ctx, x, y, w, h, r); ctx.fillStyle = '#c9cfdc'; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = INK; ctx.stroke(); };
  switch (type) {
    case 'slingshot': {
      const face = Math.cos(aim) >= 0 ? 1 : -1; ctx.scale(face, 1);
      if (L2) for (const sx of [-8, 8]) steel(sx - 3, -21, 6, 5, 2);                            // metal-capped prongs
      if (L3) { ctx.beginPath(); ctx.moveTo(-8, -14); ctx.lineTo(-1, -9); ctx.lineTo(8, -14); ctx.lineWidth = 1.6; ctx.strokeStyle = '#ffb3c1'; ctx.stroke(); // double band
        blob(ctx, 7, 4, 4.5, 3.6, '#c98a55', 1.3); blob(ctx, 6, 2, 1.6, 1.4, '#f3d2a2', 0.8); }               // crumb pouch
      if (L5) { rr(ctx, -15, -2, 7, 9, 2); ctx.fillStyle = '#e0b07a'; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = INK; ctx.stroke(); // pebble basket
        for (const [x, y] of [[-13, -3], [-10, -4]]) blob(ctx, x, y, 2, 2, '#c9c2d6', 1); }
      break;
    }
    case 'spray': {
      if (L2) { rr(ctx, -9, -26, 6, 3, 1); ctx.fillStyle = '#8fd17d'; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke(); } // twin nozzle
      if (L3) { rr(ctx, 9, -12, 7, 15, 3); ctx.fillStyle = '#9be38a'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke(); // side tank + hose
        ctx.beginPath(); ctx.moveTo(12.5, -12); ctx.quadraticCurveTo(13, -22, 6, -24); ctx.lineWidth = 1.6; ctx.stroke(); }
      if (L5) { ctx.beginPath(); ctx.arc(-11, -16, 4, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = INK; ctx.stroke(); } // pressure gauge (needle is live)
      break;
    }
    case 'sound': {
      if (L2) { blob(ctx, 0, -25, 4, 4, '#5b4a7a', 1.5); ctx.beginPath(); ctx.arc(0, -25, 1.8, 0, 7); ctx.fillStyle = '#e8ddff'; ctx.fill(); } // tweeter on top
      if (L3) for (const sx of [-1, 1]) { rr(ctx, sx * 15 - (sx < 0 ? 7 : 0), -14, 7, 14, 3); ctx.fillStyle = '#b39ee6'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke(); blob(ctx, sx * 18.5, -7, 2.3, 2.3, '#5b4a7a', 1); } // side cabinets
      if (L5) { ctx.beginPath(); ctx.moveTo(6, -21); ctx.lineTo(10, -31); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke(); blob(ctx, 10, -32, 2.2, 2.2, '#ff8fab', 1.1); } // antenna
      break;
    }
    case 'ball': {
      if (L3) { // v0.8.1 F9: a soft radial gold halo (alpha .35 -> 0) behind the cup + a gold trim on the FRONT of the rim only (no floating hoop)
        const hg = ctx.createRadialGradient(0, -14, 8, 0, -14, 19); hg.addColorStop(0, 'rgba(244,182,50,0)'); hg.addColorStop(0.3, 'rgba(244,182,50,0.35)'); hg.addColorStop(1, 'rgba(244,182,50,0)'); ctx.save(); ctx.beginPath(); ctx.rect(-30, -13, 60, 40); ctx.clip(); ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, -14, 19, 0, 7); ctx.fill(); ctx.restore(); // (ring-shaped glow clipped to the cup and below: it never tints the marble)
        ctx.beginPath(); ctx.ellipse(0, -14, 10.4, 4.2, 0, 0.12, Math.PI - 0.12); ctx.lineWidth = 2.2; ctx.strokeStyle = '#f4b632'; ctx.stroke(); } // gold-trimmed cup
      if (L5) for (const [x, y] of [[-14, 2], [-11, -2], [-15, -3]]) marble(ctx, x, y, 3, x); // spare marbles
      break;
    }
    case 'lizard': {
      const face = Math.cos(aim) >= 0 ? 1 : -1; ctx.scale(face, 1);
      if (L2) for (const x of [-9, -4, 1]) { ctx.beginPath(); ctx.moveTo(x - 2, -4); ctx.lineTo(x, -9); ctx.lineTo(x + 2, -4); ctx.closePath(); ctx.fillStyle = '#ffb36b'; ctx.fill(); ctx.lineWidth = 1.1; ctx.strokeStyle = INK; ctx.stroke(); } // back spikes
      if (L3) { ctx.beginPath(); ctx.ellipse(9, -11, 8.5, 2.2, 0, Math.PI, 0); ctx.lineWidth = 2.6; ctx.strokeStyle = '#ff6f91'; ctx.stroke(); } // headband
      break;
    }
    case 'pheromone': {
      if (L2) { rr(ctx, -2, -23, 4, 5, 1.5); ctx.fillStyle = '#ff9ec0'; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke(); } // pump top
      if (L3) { for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sx * 4, -12, 4, 2.2, sx * 0.4, 0, 7); ctx.fillStyle = '#c9b6f2'; ctx.fill(); ctx.lineWidth = 1.1; ctx.strokeStyle = INK; ctx.stroke(); } } // ribbon bow
      if (L5) { rr(ctx, 9, -4, 6, 9, 3); ctx.fillStyle = '#ffd9ec'; ctx.fill(); ctx.lineWidth = 1.3; ctx.strokeStyle = INK; ctx.stroke(); } // second vial
      break;
    }
    case 'lava': {
      if (L2) for (const [x, y] of [[-16, 2], [16, 3], [-8, 10], [9, 10]]) blob(ctx, x, y, 3, 2.2, '#8c7a86', 1.1); // rim rocks
      if (L3) { ctx.beginPath(); ctx.moveTo(-5, 3); ctx.lineTo(-2, -5); ctx.lineTo(2, -5); ctx.lineTo(5, 3); ctx.closePath(); ctx.fillStyle = '#7a4238'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke(); blob(ctx, 0, -5, 2.2, 1, '#ffb347', 0.8); } // mini volcano
      break;
    }
  }
  ctx.restore();
}
function towerSize(tw) {
  if (!tw || tw.type !== 'ball') return 1;
  return marbleDrawScale(tw.stat ? tw.stat('power') : undefined);
}
export function arrow(ctx, x, y, ang, s, col) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.beginPath(); ctx.moveTo(s, 0); ctx.lineTo(-s * 0.6, -s * 0.8); ctx.lineTo(-s * 0.25, 0); ctx.lineTo(-s * 0.6, s * 0.8); ctx.closePath();
  ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = Math.max(1.2, s / 5); ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.restore();
}
export function stunStars(ctx, x, y, t, s = 1) {
  for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1; starShape(ctx, x + Math.cos(a) * 9 * s, y + Math.sin(a) * 3, 2.6, '#fff27a', 1); }
}
// animated red "lava" border (selected bonus with 0 left)
export function lavaBorder(ctx, x, y, w, h, r, t) {
  ctx.save();
  rr(ctx, x, y, w, h, r); ctx.lineWidth = 6; ctx.strokeStyle = '#c0281e'; ctx.stroke();
  ctx.setLineDash([10, 8]); ctx.lineDashOffset = -t * 40; ctx.lineWidth = 3.5; ctx.strokeStyle = '#ff9a2e'; ctx.stroke();
  ctx.setLineDash([3, 15]); ctx.lineDashOffset = t * 25; ctx.lineWidth = 2; ctx.strokeStyle = '#ffe36e'; ctx.stroke();
  ctx.restore();
}
export function marble(ctx, x, y, r, rot = 0) {
  if (!Number.isFinite(r) || r <= 0) return;
  shadow(ctx, x, y + r * 0.9, r * 0.9, r * 0.3, 0.2);
  blob(ctx, x, y, r, r, '#7fc4f0', 2);
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r - 1, 0, 7); ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = r * 0.35;
  ctx.beginPath(); ctx.ellipse(x, y, r * 0.9, r * 0.35, rot, 0, 7); ctx.stroke();
  ctx.restore();
  ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.4, r * 0.22, 0, 7); ctx.fillStyle = '#fff'; ctx.fill();
}
export function heart(ctx, x, y, s, col) {
  ctx.beginPath(); ctx.moveTo(x, y + s);
  ctx.bezierCurveTo(x - s * 2, y - s * 0.5, x - s * 0.8, y - s * 2, x, y - s * 0.7);
  ctx.bezierCurveTo(x + s * 0.8, y - s * 2, x + s * 2, y - s * 0.5, x, y + s);
  ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
}

// ---------------- Bonus icons ----------------
export function drawBonusIcon(ctx, type, t = 0) {
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (type === 'bomb') {
    blob(ctx, 0, 2, 11, 11, '#5f5a78');
    ctx.beginPath(); ctx.arc(-4, -2, 3, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
    rr(ctx, -3.5, -12, 7, 5, 2); ctx.fillStyle = '#9a96b0'; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -12); ctx.quadraticCurveTo(5, -18, 9, -15); ctx.lineWidth = 1.8; ctx.stroke();
    starShape(ctx, 9, -15, 4 + Math.sin(t * 20), '#ffd45e', 1.2);
  } else if (type === 'plane') {
    ctx.save(); ctx.rotate(-0.15);
    rr(ctx, -13, -4, 24, 9, 4.5); ctx.fillStyle = '#ffd36e'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    rr(ctx, -5, -12, 8, 24, 3); ctx.fillStyle = '#ff8c8c'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(-17, -7); ctx.lineTo(-11, -3); ctx.closePath(); ctx.fillStyle = '#ff8c8c'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(2, -3, 2.6, 0, 7); ctx.fillStyle = '#bfe7ff'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(12, 0, 1.5, 6 * Math.abs(Math.sin(t * 30)) + 1, 0, 0, 7); ctx.fillStyle = '#ccc'; ctx.fill();
    ctx.restore();
  } else if (type === 'freeze') {
    blob(ctx, 0, 0, 12, 12, '#bfe9ff');
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
    for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8); ctx.lineTo(-Math.cos(a) * 8, -Math.sin(a) * 8); ctx.stroke(); }
    ctx.strokeStyle = '#6fb8e8'; ctx.lineWidth = 1;
    for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8); ctx.lineTo(-Math.cos(a) * 8, -Math.sin(a) * 8); ctx.stroke(); }
  } else if (type === 'decoy') {
    sugarCube(ctx, 0, 2, 10);
  }
  ctx.restore();
}
export function sugarCube(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(-s, -s * 0.4); ctx.lineTo(0, -s); ctx.lineTo(s, -s * 0.4); ctx.lineTo(s, s * 0.6); ctx.lineTo(0, s * 1.1); ctx.lineTo(-s, s * 0.6); ctx.closePath();
  ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-s, -s * 0.4); ctx.lineTo(0, s * 0.15); ctx.lineTo(s, -s * 0.4); ctx.moveTo(0, s * 0.15); ctx.lineTo(0, s * 1.1); ctx.lineWidth = 1.4; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, s * 0.15); ctx.lineTo(s, -s * 0.4); ctx.lineTo(s, s * 0.6); ctx.lineTo(0, s * 1.1); ctx.closePath(); ctx.fillStyle = 'rgba(200,180,160,0.35)'; ctx.fill();
  ctx.fillStyle = '#e8dccb'; for (const [a, b] of [[-4, 2], [-6, -1], [3, -5], [-2, -6]]) { ctx.fillRect(a * s / 10, b * s / 10, 1.4, 1.4); }
  ctx.restore();
}

// ---------------- COOKIE (the food) ----------------
// v0.3 item 4: the cookie's mood follows how much is left (C.UI.cookieFaces). Never scary: worried -> sad -> crying ->
// screaming (cartoon "AAAH!") -> pleading puppy eyes -> fainted (swirly eyes). opts: legacy bool or { face, ouch }.
export function cookieFace(pct) { for (const f of C.UI.cookieFaces) if (pct >= f.min) return f.face; return 'fainted'; }
// v0.4 item 18: every world's treat is drawn by drawTreat(kind): the body comes from TREAT_BODIES, the faces (mood faces by
// food left + the animated bite reactions from src/treat.js) are SHARED by every treat. drawCookie stays as the cookie shortcut.
function cookieBody(ctx, r, pct) {
  ctx.save();
  const bites = Math.round((1 - pct) * 9);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
  for (let k = 0; k < bites; k++) { const a = -0.6 + k * 0.72; const bx = Math.cos(a) * r * 0.98, by = Math.sin(a) * r * 0.98; ctx.moveTo(bx + 9, by); ctx.arc(bx, by, 9, 0, Math.PI * 2, true); }
  ctx.clip('evenodd');
  const g = ctx.createRadialGradient(-8, -10, 4, 0, 0, r * 1.1); g.addColorStop(0, '#ffe2a8'); g.addColorStop(0.7, '#f2b866'); g.addColorStop(1, '#d58f3f');
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fillStyle = g; ctx.fill();
  ctx.fillStyle = '#6b3d2a';
  for (const [a, b, s] of [[-12, -8, 3.4], [9, -12, 3], [14, 5, 3.6], [-4, 13, 3.2], [-16, 7, 2.6], [3, -2, 2.4], [-6, -17, 2.2], [18, -6, 2]]) { ctx.beginPath(); ctx.ellipse(a, b, s, s * 0.8, a, 0, 7); ctx.fill(); }
  ctx.restore();
  // outline (approximate, including bites)
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = INK;
  ctx.save();
  ctx.beginPath(); ctx.rect(-r - 12, -r - 12, r * 2 + 24, r * 2 + 24);
  for (let k = 0; k < bites; k++) { const a = -0.6 + k * 0.72; ctx.moveTo(Math.cos(a) * r * 0.98 + 9, Math.sin(a) * r * 0.98); ctx.arc(Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98, 9, 0, Math.PI * 2, true); }
  ctx.clip('evenodd');
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke(); ctx.restore();
  // bite edges
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r + 1, 0, 7); ctx.clip();
  for (let k = 0; k < bites; k++) { const a = -0.6 + k * 0.72; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98, 9, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); }
  ctx.restore();
}
// A second body only to prove the scheme is shared (a future world's cake): same faces, same reactions, different body.
function cakeBody(ctx, r, pct) {
  const w = r * 1.05, h = r * 0.95, cut = Math.round((1 - pct) * 4);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(-w, -h * 0.55, w * 2, h * 1.35, 6);
  if (cut) { ctx.rect(w - cut * w * 0.42, -h * 0.6, cut * w * 0.42 + 1, h * 1.5); }
  ctx.clip('evenodd');
  const g = ctx.createLinearGradient(0, -h, 0, h); g.addColorStop(0, '#ffd9e6'); g.addColorStop(1, '#f2a7c0');
  ctx.beginPath(); ctx.roundRect(-w, -h * 0.55, w * 2, h * 1.35, 6); ctx.fillStyle = g; ctx.fill();
  ctx.fillStyle = '#fff6f0'; ctx.fillRect(-w, h * 0.18, w * 2, 4);
  ctx.beginPath(); ctx.moveTo(-w, -h * 0.5); for (let k = 0; k <= 8; k++) ctx.quadraticCurveTo(-w + (k - 0.5) * w / 4, -h * 0.5 + 8, -w + k * w / 4, -h * 0.5); ctx.lineTo(w, -h * 0.62); ctx.lineTo(-w, -h * 0.62); ctx.fillStyle = '#fffaf2'; ctx.fill();
  ctx.beginPath(); ctx.roundRect(-w, -h * 0.55, w * 2, h * 1.35, 6); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, -h * 0.75, 4.5, 0, 7); ctx.fillStyle = '#e8304e'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
}
// v0.7.7 world 3: the Pie (a lattice-top apple pie in a tin). Same bite scheme as the cookie (bites bitten out of the rim), the shared faces sit on the lattice.
function pieBody(ctx, r, pct) {
  const bites = Math.round((1 - pct) * 9), bAt = (k) => { const a = -0.6 + k * 0.72; return [Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98]; };
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
  for (let k = 0; k < bites; k++) { const [bx, by] = bAt(k); ctx.moveTo(bx + 9, by); ctx.arc(bx, by, 9, 0, Math.PI * 2, true); }
  ctx.clip('evenodd');
  const g = ctx.createRadialGradient(-8, -10, 4, 0, 0, r * 1.1); g.addColorStop(0, '#fff0c4'); g.addColorStop(0.7, '#f3c878'); g.addColorStop(1, '#d99a4a');
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fillStyle = g; ctx.fill();
  // pie tin rim + fluted crust edge
  ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, 7); ctx.lineWidth = 7; ctx.strokeStyle = '#e2a65c'; ctx.stroke();
  ctx.fillStyle = '#c98a3e'; for (let k = 0; k < 18; k++) { const a = k * Math.PI / 9; ctx.beginPath(); ctx.arc(Math.cos(a) * (r - 3.4), Math.sin(a) * (r - 3.4), 1.7, 0, 7); ctx.fill(); }
  // lattice: two sets of diagonal strips (kept light so the face reads), with red apple showing between
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r - 7, 0, 7); ctx.clip();
  ctx.fillStyle = '#f0a58f'; ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.lineWidth = 4.2; ctx.strokeStyle = '#fbe0a0'; ctx.lineCap = 'butt';
  for (let k = -3; k <= 3; k++) { ctx.beginPath(); ctx.moveTo(-r, -r + k * 12 + 4); ctx.lineTo(r, r + k * 12 + 4); ctx.stroke(); ctx.beginPath(); ctx.moveTo(r, -r + k * 12 + 4); ctx.lineTo(-r, r + k * 12 + 4); ctx.stroke(); }
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, 0, r - 7, 0, 7); ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(122,70,30,0.7)'; ctx.stroke();
  ctx.restore();
  // outline incl. bites (same as the cookie)
  ctx.save();
  ctx.beginPath(); ctx.rect(-r - 12, -r - 12, r * 2 + 24, r * 2 + 24);
  for (let k = 0; k < bites; k++) { const [bx, by] = bAt(k); ctx.moveTo(bx + 9, by); ctx.arc(bx, by, 9, 0, Math.PI * 2, true); }
  ctx.clip('evenodd');
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r + 1, 0, 7); ctx.clip();
  for (let k = 0; k < bites; k++) { const [bx, by] = bAt(k); ctx.beginPath(); ctx.arc(bx, by, 9, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); }
  ctx.restore();
}
// v0.7.9 world 4: the Sundae (a glass dish seen from above: pink scoop, fudge drizzle, sprinkles, a cherry). Same bite scheme as the cookie; the shared faces sit on the scoop.
function sundaeBody(ctx, r, pct) {
  const bites = Math.round((1 - pct) * 9), bAt = (k) => { const a = -0.6 + k * 0.72; return [Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98]; };
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
  for (let k = 0; k < bites; k++) { const [bx, by] = bAt(k); ctx.moveTo(bx + 9, by); ctx.arc(bx, by, 9, 0, Math.PI * 2, true); }
  ctx.clip('evenodd');
  const g = ctx.createRadialGradient(-8, -10, 4, 0, 0, r * 1.1); g.addColorStop(0, '#fff3f6'); g.addColorStop(0.7, '#ffc4d6'); g.addColorStop(1, '#f08fb0');
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fillStyle = g; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, 7); ctx.lineWidth = 6; ctx.strokeStyle = '#d6f1ea'; ctx.stroke(); // glass dish rim
  ctx.beginPath(); ctx.arc(0, 0, r - 4.2, 0, 7); ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(80,150,135,0.7)'; ctx.stroke();
  ctx.lineWidth = 3.4; ctx.strokeStyle = '#7a4a34'; ctx.lineCap = 'round'; // fudge drizzle
  ctx.beginPath(); ctx.moveTo(-r + 7, -9); for (let k = 0; k < 5; k++) ctx.quadraticCurveTo(-r + 7 + k * 9 + 4.5, -9 + (k % 2 ? 8 : -8), -r + 7 + (k + 1) * 9, -9); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-r + 10, 15); for (let k = 0; k < 4; k++) ctx.quadraticCurveTo(-r + 10 + k * 10 + 5, 15 + (k % 2 ? -7 : 7), -r + 10 + (k + 1) * 10, 15); ctx.stroke();
  for (const [x, y, c, a] of [[-14, -17, '#ffe27a', 0.6], [12, -15, '#8fd0f7', -0.5], [17, 8, '#ffffff', 0.9], [-17, 3, '#ffe27a', -0.3], [5, 18, '#8fd0f7', 0.4], [-6, 19, '#ffffff', 1.2], [20, -3, '#ffe27a', 0.2]]) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = c; ctx.fillRect(-2.2, -0.8, 4.4, 1.7); ctx.restore(); }
  ctx.restore();
  blob(ctx, -r * 0.5, -r * 0.62, 4.4, 4.4, '#e8304e', 1.8); ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.62 - 3.8); ctx.quadraticCurveTo(-r * 0.5 + 3, -r * 0.62 - 8, -r * 0.5 + 6.5, -r * 0.62 - 8); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.rect(-r - 12, -r - 12, r * 2 + 24, r * 2 + 24);
  for (let k = 0; k < bites; k++) { const [bx, by] = bAt(k); ctx.moveTo(bx + 9, by); ctx.arc(bx, by, 9, 0, Math.PI * 2, true); }
  ctx.clip('evenodd');
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r + 1, 0, 7); ctx.clip();
  for (let k = 0; k < bites; k++) { const [bx, by] = bAt(k); ctx.beginPath(); ctx.arc(bx, by, 9, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); }
  ctx.restore();
}
// v0.8.1 W8 world 5: the Donut (a ring seen from above: golden dough, a scalloped pink icing top, 6 sprinkles). Same bite scheme as the cookie; the shared faces sit on the icing, and the
// hole is a small dimple between the eyes and the mouth so the face never loses its place. Baked per bite count (treatBaked), so no per-frame gradients.
const DONUT_SPR = [[-16, -15, '#ffe27a', 0.6], [15, -16, '#8fd0f7', -0.5], [-21, 5, '#ffffff', 0.2], [21, 4, '#a8e6a1', 1.1], [-12, 20, '#ff6f91', 0.9], [13, 20, '#ffe27a', -0.4]];
function donutBody(ctx, r, pct) {
  const bites = Math.round((1 - pct) * 9), bAt = (k) => { const a = -0.6 + k * 0.72; return [Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98]; };
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
  for (let k = 0; k < bites; k++) { const [bx, by] = bAt(k); ctx.moveTo(bx + 9, by); ctx.arc(bx, by, 9, 0, Math.PI * 2, true); }
  ctx.clip('evenodd');
  const g = ctx.createRadialGradient(-8, -10, 4, 0, 0, r * 1.1); g.addColorStop(0, '#fbe3b0'); g.addColorStop(0.7, '#e9b266'); g.addColorStop(1, '#c98a3e');
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fillStyle = g; ctx.fill();
  // scalloped icing top (a wavy pink cap that leaves a golden dough rim)
  ctx.beginPath(); for (let k = 0; k <= 48; k++) { const a = k / 48 * Math.PI * 2, rr = r * 0.8 + Math.sin(a * 7) * 2.2; (k ? ctx.lineTo : ctx.moveTo).call(ctx, Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath();
  const ig = ctx.createRadialGradient(-8, -10, 3, 0, 0, r * 0.9); ig.addColorStop(0, '#ffdbe6'); ig.addColorStop(0.65, '#f7b6c8'); ig.addColorStop(1, '#ec97b2');
  ctx.fillStyle = ig; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = 'rgba(82,60,75,0.7)'; ctx.stroke();
  for (const [x, y, c, a] of DONUT_SPR) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = c; ctx.fillRect(-2.5, -1, 5, 2.2); ctx.lineWidth = 0.8; ctx.strokeStyle = 'rgba(82,60,75,0.55)'; ctx.strokeRect(-2.5, -1, 5, 2.2); ctx.restore(); }
  ctx.beginPath(); ctx.ellipse(0, 1.6, 3.6, 3, 0, 0, 7); ctx.fillStyle = '#8a5a3a'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke(); // the hole
  ctx.restore();
  ctx.save();
  ctx.beginPath(); ctx.rect(-r - 12, -r - 12, r * 2 + 24, r * 2 + 24);
  for (let k = 0; k < bites; k++) { const [bx, by] = bAt(k); ctx.moveTo(bx + 9, by); ctx.arc(bx, by, 9, 0, Math.PI * 2, true); }
  ctx.clip('evenodd');
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r + 1, 0, 7); ctx.clip();
  for (let k = 0; k < bites; k++) { const [bx, by] = bAt(k); ctx.beginPath(); ctx.arc(bx, by, 9, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); }
  ctx.restore();
}
// v0.8.2 PP8 world 6: the Pancake stack (seen from above: a browned rim, three layer lines, a buttery top with a syrup pool + three drips over the rim, a butter pat). Same bite scheme as the cookie; baked per bite count.
function pancakeBody(ctx, r, pct) {
  const bites = Math.round((1 - pct) * 9), bAt = (k) => { const a = -0.6 + k * 0.72; return [Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98]; };
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
  for (let k = 0; k < bites; k++) { const [bx, by] = bAt(k); ctx.moveTo(bx + 9, by); ctx.arc(bx, by, 9, 0, Math.PI * 2, true); }
  ctx.clip('evenodd');
  const g = ctx.createRadialGradient(-8, -10, 4, 0, 0, r * 1.1); g.addColorStop(0, '#f9dcae'); g.addColorStop(0.7, '#f3c98b'); g.addColorStop(1, '#e8a33d');
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fillStyle = g; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, 7); ctx.lineWidth = 5; ctx.strokeStyle = '#e8a33d'; ctx.stroke(); // browned rim
  ctx.lineCap = 'round'; ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(138,84,32,0.55)'; // the stack: two layer lines low on the rim
  for (const [rr, a0, a1] of [[r - 3, 0.35, 2.8], [r - 7, 0.6, 2.55]]) { ctx.beginPath(); ctx.arc(0, 0, rr, a0, a1); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(-r * 0.15, r * 0.52); for (let k = 0; k <= 36; k++) { const a = 0.15 + k / 36 * 2.9, rr = r * 0.74 + Math.sin(a * 5) * 2.2; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr + 3); } ctx.closePath(); // syrup pool along the lower half
  ctx.fillStyle = 'rgba(214,134,40,0.88)'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(138,84,32,0.7)'; ctx.stroke();
  ctx.lineCap = 'round'; ctx.lineWidth = 5.2; ctx.strokeStyle = '#d98a28'; for (const [dx, dy] of [[-r * 0.55, r * 0.62], [r * 0.12, r * 0.92], [r * 0.7, r * 0.5]]) { ctx.beginPath(); ctx.moveTo(dx, dy - 5); ctx.lineTo(dx, dy + 3); ctx.stroke(); } // three drips over the rim
  rr(ctx, -r * 0.62, -r * 0.7, 11, 8, 2.4); ctx.fillStyle = '#fff2b8'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke(); // the butter pat (upper left; the faces sit lower)
  ctx.beginPath(); ctx.moveTo(-r * 0.62 + 2.4, -r * 0.7 + 2.4); ctx.lineTo(-r * 0.62 + 6, -r * 0.7 + 2.4); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.beginPath(); ctx.rect(-r - 12, -r - 12, r * 2 + 24, r * 2 + 24);
  for (let k = 0; k < bites; k++) { const [bx, by] = bAt(k); ctx.moveTo(bx + 9, by); ctx.arc(bx, by, 9, 0, Math.PI * 2, true); }
  ctx.clip('evenodd');
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r + 1, 0, 7); ctx.clip();
  for (let k = 0; k < bites; k++) { const [bx, by] = bAt(k); ctx.beginPath(); ctx.arc(bx, by, 9, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); }
  ctx.restore();
}
function tartBody(ctx, r, pct) {
  const bites = Math.round((1 - pct) * 9), bAt = (k) => { const a = -0.6 + k * 0.72; return [Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98]; };
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
  for (let k = 0; k < bites; k++) { const [bx, by] = bAt(k); ctx.moveTo(bx + 9, by); ctx.arc(bx, by, 9, 0, Math.PI * 2, true); }
  ctx.clip('evenodd');
  const g = ctx.createRadialGradient(-6, -8, 4, 0, 0, r); g.addColorStop(0, '#f7d7a4'); g.addColorStop(1, '#e0a15a');
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fillStyle = g; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, 7); const j = ctx.createRadialGradient(-4, -6, 2, 0, 0, r * 0.7); j.addColorStop(0, '#e7a0ea'); j.addColorStop(1, '#c45ad0'); ctx.fillStyle = j; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#b48cc8'; ctx.stroke();
  ctx.restore();
  ctx.save(); ctx.beginPath(); ctx.rect(-r - 12, -r - 12, r * 2 + 24, r * 2 + 24);
  for (let k = 0; k < bites; k++) { const [bx, by] = bAt(k); ctx.moveTo(bx + 9, by); ctx.arc(bx, by, 9, 0, Math.PI * 2, true); }
  ctx.clip('evenodd'); ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore();
}
function cupcakeBody(ctx, r) {
  ctx.beginPath(); ctx.moveTo(-r * 0.72, r * 0.15); ctx.lineTo(-r * 0.55, r * 0.85); ctx.lineTo(r * 0.55, r * 0.85); ctx.lineTo(r * 0.72, r * 0.15); ctx.closePath();
  const w = ctx.createLinearGradient(0, r * 0.1, 0, r * 0.9); w.addColorStop(0, '#f6d7b0'); w.addColorStop(1, '#e0a56a'); ctx.fillStyle = w; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, r * 0.05, r * 0.78, r * 0.42, 0, 0, 7); const s = ctx.createRadialGradient(-r * 0.2, -r * 0.15, 2, 0, 0, r); s.addColorStop(0, '#f7fbff'); s.addColorStop(1, '#7ec8e8'); ctx.fillStyle = s; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -r * 0.55, r * 0.16, 0, 7); ctx.fillStyle = '#ed5a89'; ctx.fill(); ctx.stroke();
}
export const TREAT_BODIES = { cookie: cookieBody, cake: cakeBody, pie: pieBody, sundae: sundaeBody, donut: donutBody, pancake: pancakeBody, tart: tartBody, cupcake: cupcakeBody };
// The body moves with the reaction: a jump (surprised), a fast shiver (oy oy oy), sinking (sad), sobbing bounces (crying).
function reactMotion(react, t) {
  if (!react) return { dx: 0, dy: 0, sx: 1, sy: 1 };
  const a = react.age, e = Math.max(0, 1 - a / 1.6);
  switch (react.face) {
    case 'surprised': { const hop = a < 0.45 ? Math.sin(a / 0.45 * Math.PI) : 0; return { dx: 0, dy: -hop * 9, sx: 1 - hop * 0.06, sy: 1 + hop * 0.08 }; }
    case 'oyoy': return { dx: Math.sin(t * 46) * 2.2 * e, dy: 0, sx: 1 + Math.sin(t * 23) * 0.03, sy: 1 - Math.sin(t * 23) * 0.03 };
    case 'sad': { const d = Math.min(1, a / 0.4); return { dx: 0, dy: d * 2, sx: 1 + d * 0.05, sy: 1 - d * 0.07 }; }
    case 'crying': { const b = Math.abs(Math.sin(t * 9)) * e; return { dx: 0, dy: -b * 2.5, sx: 1 + b * 0.04, sy: 1 - b * 0.03 }; }
  }
  return { dx: 0, dy: 0, sx: 1, sy: 1 };
}
// v0.8.0 (spec 9.4): one hero gloss (a soft white lens + dot) and a thin bevel light on the upper-left rim of every treat; skipped on the bitten side
function treatGloss(ctx, kind, r, pct) {
  const bites = kind === 'cake' ? 0 : Math.round((1 - pct) * 9);
  ctx.save();
  if (kind === 'cake') {
    ctx.beginPath(); ctx.ellipse(-r * 0.55, -r * 0.2, r * 0.36, 2.2, -0.05, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
  } else if (kind === 'donut' && bites < 6) { // v0.8.1 W8: three rim glints (a long arc + a lens + a dot) and a tiny 4-point star on the upper-left rim; the star is smaller once bitten (3 variants by bites 0 / 1-2 / 3-5)
    ctx.beginPath(); ctx.arc(0, 0, r - 2.6, Math.PI * 1.08, Math.PI * 1.46); ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-r * 0.5, -r * 0.5, 6, 2.8, -0.7, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
    const sr = bites === 0 ? 3.4 : bites < 3 ? 2.7 : 2.1; ctx.save(); ctx.translate(-r * 0.7, -r * 0.62); ctx.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 - Math.PI / 2, rr = k % 2 ? sr * 0.3 : sr; (k ? ctx.lineTo : ctx.moveTo).call(ctx, Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill(); ctx.restore();
  } else if (bites < 6) {
    ctx.beginPath(); ctx.arc(0, 0, r - 4.2, Math.PI * 1.08, Math.PI * 1.46); ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-r * 0.46, -r * 0.55, 6.5, 3, -0.7, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
    ctx.beginPath(); ctx.arc(-r * 0.22, -r * 0.8, 1.5, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
  }
  ctx.restore();
}
// v0.8.1 F10: the treat body is baked per (kind, bites) as a FULL body; each bite is then CUT OUT of the sprite (destination-out circle; the cake loses a slab), and the bite rim is stroked
// INK only over what is left (source-atop). No ghost ring from a clip edge, no white box. The rim highlight (treatGloss) is drawn after, on the screen.
function treatBaked(ctx, kind, r, pct) {
  const cake = kind === 'cake', bites = cake ? Math.round((1 - pct) * 4) : Math.round((1 - pct) * 9), P = r + 9, S2 = P * 2;
  bakedBox(ctx, 'treat|' + kind + '|' + bites, -P, -P, S2, S2, 0, (g) => {
    g.translate(P, P); (TREAT_BODIES[kind] || cookieBody)(g, r, 1);
    if (!bites) return;
    if (cake) {
      const w = r * 1.05, h = r * 0.95, x0 = w - bites * w * 0.42;
      g.globalCompositeOperation = 'destination-out'; g.fillRect(x0, -h * 0.9, w * 2, h * 2.2);
      g.globalCompositeOperation = 'source-atop'; g.beginPath(); g.moveTo(x0 - 1.5, -h * 0.9); g.lineTo(x0 - 1.5, h * 0.9); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
      return;
    }
    const bAt = (k) => { const an = -0.6 + k * 0.72; return [Math.cos(an) * r * 0.98, Math.sin(an) * r * 0.98]; };
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
    for (let k = 0; k < bites; k++) { const [bx, by] = bAt(k); g.beginPath(); g.arc(bx, by, 9, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'source-atop'; g.lineWidth = 3.2; g.strokeStyle = INK;
    for (let k = 0; k < bites; k++) { const [bx, by] = bAt(k); g.beginPath(); g.arc(bx, by, 10.4, 0, 7); g.stroke(); }
  });
}
// opts: legacy bool or { face, ouch, react: { face, age }, kind }  (v0.5 item 3: faces only, no text)
export function drawTreat(ctx, kind, x, y, pct, t, opts = {}) {
  if (typeof opts === 'boolean') opts = {};
  const face = opts.face || cookieFace(pct);
  const react = opts.react || null;
  const r = 26, m = reactMotion(react, t);
  ctx.save(); ctx.translate(x, y);
  shadow(ctx, 0, r * 0.75, r * 1.05 * (1 - Math.min(0.2, -m.dy / 40)), r * 0.32, 0.25);
  const tb = C.ART81 && !MOTION.reduced && !react && !opts.ouch && !opts.face && !opts.still ? 1 + 0.025 * Math.sin(Math.PI * 2 * t / 2.8) : 1; // v0.8.1 G6: treat idle breathing (suspended during reactions)
  ctx.save(); ctx.translate(m.dx, m.dy + r * 0.75); ctx.scale(m.sx, m.sy * tb); ctx.translate(0, -r * 0.75);
  treatBaked(ctx, kind, r, pct);
  treatGloss(ctx, kind, r, pct);
  if (react) drawTreatFace(ctx, react.face, t, react.age);
  else drawCookieFace(ctx, opts.ouch ? 'ouch' : face, t);
  ctx.restore();
  ctx.restore();
}
export function drawCookie(ctx, x, y, pct, t, opts = {}) { return drawTreat(ctx, 'cookie', x, y, pct, t, opts); }
// v0.5 item 3: no speech bubbles / words at all - the treat reacts with animated FACES only (drawTreatFace).
// The four animated bite reactions (shared by every treat). age = seconds since the reaction started.
export const TREAT_REACTION_FACES = ['surprised', 'oyoy', 'sad', 'crying'];
export function drawTreatFace(ctx, face, t, age = 0) {
  ctx.lineCap = 'round';
  switch (face) {
    case 'surprised': { // eyes pop open (overshoot), brows fly up, little "o" mouth that opens
      const pop = age < 0.25 ? 0.6 + age / 0.25 * 0.65 : 1.25 - Math.min(0.25, (age - 0.25) * 0.6);
      for (const sx of [-7, 7]) { ctx.beginPath(); ctx.ellipse(sx, -3, 3.4 * pop, 4 * pop, 0, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke(); ctx.beginPath(); ctx.arc(sx, -3, 1.6, 0, 7); ctx.fillStyle = '#2b1d28'; ctx.fill(); }
      const bu = Math.min(1, age / 0.2) * 3;
      brow(ctx, -7, -9 - bu, -0.2); brow(ctx, 7, -9 - bu, 0.2);
      const o = 2 + Math.min(1, age / 0.3) * 2;
      ctx.beginPath(); ctx.ellipse(0, 8, o * 0.8, o, 0, 0, 7); ctx.fillStyle = '#7a3040'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
      blushes(ctx, 0.5); break;
    }
    case 'oyoy': { // "they're eating me!": eyes squeezed > <, mouth chattering open/closed, sweat drops flying
      ctx.beginPath(); ctx.moveTo(-10, -5); ctx.lineTo(-5, -2); ctx.lineTo(-10, 1); ctx.moveTo(10, -5); ctx.lineTo(5, -2); ctx.lineTo(10, 1); ctx.lineWidth = 1.9; ctx.strokeStyle = INK; ctx.stroke();
      brow(ctx, -7, -9, 0.45, 3.5); brow(ctx, 7, -9, -0.45, 3.5);
      const open = 1 + Math.abs(Math.sin(t * 16)) * 3.2;
      ctx.beginPath(); ctx.ellipse(0, 8, 4.6, open, 0, 0, 7); ctx.fillStyle = '#7a3040'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
      for (const sx of [-1, 1]) { const p = (age * 2.2 + (sx > 0 ? 0.5 : 0)) % 1; ctx.globalAlpha = 1 - p; tear(ctx, sx * (17 + p * 8), -12 - p * 6, 0.8); ctx.globalAlpha = 1; }
      blushes(ctx, 0.75); break;
    }
    case 'sad': { // eyes droop, lip trembles, one big tear rolls down
      const d = Math.min(1, age / 0.4);
      eye(ctx, -7, -1 + d, 3.2, 0); eye(ctx, 7, -1 + d, 3.2, 0);
      for (const sx of [-7, 7]) { ctx.beginPath(); ctx.moveTo(sx - 3.6, -3.4 + d); ctx.quadraticCurveTo(sx, -1.6 + d * 1.4, sx + 3.6, -3.4 + d); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke(); } // heavy lids (treat-neutral)
      brow(ctx, -7, -7 + d, 0.55); brow(ctx, 7, -7 + d, -0.55);
      const tr = Math.sin(t * 30) * 0.6;
      ctx.beginPath(); ctx.arc(0 + tr, 11, 4, Math.PI + 0.35, -0.35); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
      const p = Math.min(1, age / 1.2); tear(ctx, -9, 3 + p * 12, 1.0);
      blushes(ctx, 0.3); break;
    }
    case 'crying': { // squeezed eyes, two streams of tears, big wailing mouth
      closedEye(ctx, -7, -1, 3.6, false); closedEye(ctx, 7, -1, 3.6, false);
      brow(ctx, -7, -7, 0.6); brow(ctx, 7, -7, -0.6);
      for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) { const p = (t * 1.8 + k * 0.33) % 1; ctx.globalAlpha = 1 - p * 0.7; tear(ctx, sx * (9 + p * 5), 2 + p * 18, 0.9); ctx.globalAlpha = 1; }
      const w = 5.5 + Math.sin(t * 10) * 0.8;
      ctx.beginPath(); ctx.moveTo(-w, 6); ctx.quadraticCurveTo(0, 2, w, 6); ctx.quadraticCurveTo(w * 0.6, 14, 0, 14); ctx.quadraticCurveTo(-w * 0.6, 14, -w, 6); ctx.fillStyle = '#7a3040'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 11.5, 2.6, 1.4, 0, 0, 7); ctx.fillStyle = '#ff8fa0'; ctx.fill();
      blushes(ctx, 0.6); break;
    }
    default: drawCookieFace(ctx, face, t);
  }
}

function brow(ctx, x, y, ang, len = 4) { ctx.beginPath(); ctx.moveTo(x - Math.cos(ang) * len, y - Math.sin(ang) * len); ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); ctx.lineWidth = 1.7; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.stroke(); }
function tear(ctx, x, y, s = 1) { ctx.beginPath(); ctx.moveTo(x, y - 3.2 * s); ctx.quadraticCurveTo(x + 2.6 * s, y + 0.6 * s, x, y + 2.6 * s); ctx.quadraticCurveTo(x - 2.6 * s, y + 0.6 * s, x, y - 3.2 * s); ctx.fillStyle = '#9fdcff'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = '#4a9de8'; ctx.stroke(); }
function closedEye(ctx, x, y, r, up = true) { ctx.beginPath(); ctx.moveTo(x - r, y); ctx.quadraticCurveTo(x, y + (up ? -r : r) * 0.9, x + r, y); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.stroke(); }
function blushes(ctx, a = 0.5) { ctx.beginPath(); ctx.ellipse(-12, 5, 3, 1.8, 0, 0, 7); ctx.ellipse(12, 5, 3, 1.8, 0, 0, 7); ctx.fillStyle = `rgba(255,120,140,${a})`; ctx.fill(); }
export const COOKIE_FACES = ['happy', 'content', 'worried', 'nervous', 'sad', 'crying', 'screaming', 'pleading', 'fainted', 'ouch'];
export function drawCookieFace(ctx, face, t) {
  const by = Math.sin(t * 2) * 0.8; const blink = (t % 4) < 0.12;
  ctx.lineCap = 'round';
  switch (face) {
    case 'happy': // ^ ^ big smile
      closedEye(ctx, -7, -1 + by, 3.4, true); closedEye(ctx, 7, -1 + by, 3.4, true);
      ctx.beginPath(); ctx.moveTo(-5, 4 + by); ctx.quadraticCurveTo(0, 11 + by, 5, 4 + by); ctx.closePath(); ctx.fillStyle = '#7a3040'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 7.6 + by, 2.4, 1.3, 0, 0, 7); ctx.fillStyle = '#ff8fa0'; ctx.fill();
      blushes(ctx, 0.6); break;
    case 'content':
      eye(ctx, -7, -2 + by, 3.2, 0.2, blink); eye(ctx, 7, -2 + by, 3.2, 0.2, blink);
      ctx.beginPath(); ctx.arc(0, 4 + by, 4, 0.25, Math.PI - 0.25); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
      blushes(ctx, 0.5); break;
    case 'worried':
      eye(ctx, -7, -2 + by, 3.3, 0, blink); eye(ctx, 7, -2 + by, 3.3, 0, blink);
      brow(ctx, -7, -8 + by, 0.35); brow(ctx, 7, -8 + by, -0.35);
      ctx.beginPath(); ctx.moveTo(-4, 7 + by); ctx.quadraticCurveTo(-2, 5 + by, 0, 7 + by); ctx.quadraticCurveTo(2, 9 + by, 4, 7 + by); ctx.lineWidth = 1.7; ctx.strokeStyle = INK; ctx.stroke();
      blushes(ctx, 0.4); break;
    case 'nervous': { // side glance + sweat drop
      const look = Math.sin(t * 3) > 0 ? 0.8 : -0.8;
      eye(ctx, -7, -2 + by, 3.4, look); eye(ctx, 7, -2 + by, 3.4, look);
      brow(ctx, -7, -8 + by, 0.4); brow(ctx, 7, -8 + by, -0.4);
      ctx.beginPath(); ctx.moveTo(-4, 7 + by); for (let k = 1; k <= 4; k++) ctx.lineTo(-4 + k * 2, 7 + by + (k % 2 ? -1.4 : 0)); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
      tear(ctx, 15, -10 + Math.sin(t * 4) * 0.8, 1.1); blushes(ctx, 0.35); break;
    }
    case 'sad':
      eye(ctx, -7, -1 + by, 3.2, 0); eye(ctx, 7, -1 + by, 3.2, 0);
      brow(ctx, -7, -7 + by, 0.5); brow(ctx, 7, -7 + by, -0.5);
      ctx.beginPath(); ctx.arc(0, 10 + by, 4, Math.PI + 0.35, -0.35); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
      tear(ctx, -9, 4 + by, 0.8); blushes(ctx, 0.3); break;
    case 'crying': { // closed eyes, streaming tears, wobbly open mouth
      closedEye(ctx, -7, -1 + by, 3.4, false); closedEye(ctx, 7, -1 + by, 3.4, false);
      brow(ctx, -7, -7 + by, 0.55); brow(ctx, 7, -7 + by, -0.55);
      for (const sx of [-1, 1]) for (let k = 0; k < 2; k++) { const p = (t * 1.4 + k * 0.5) % 1; ctx.globalAlpha = 1 - p * 0.6; tear(ctx, sx * (9 + p * 2), 2 + p * 14 + by, 0.85); ctx.globalAlpha = 1; }
      ctx.beginPath(); ctx.ellipse(0, 8 + by, 4.2, 3 + Math.sin(t * 9) * 0.6, 0, 0, 7); ctx.fillStyle = '#7a3040'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke();
      blushes(ctx, 0.45); break;
    }
    case 'screaming': { // cartoon "AAAH!" - wide eyes, big round mouth, little shake
      const sh = Math.sin(t * 40) * 0.8;
      ctx.save(); ctx.translate(sh, 0);
      for (const sx of [-7, 7]) { ctx.beginPath(); ctx.ellipse(sx, -3, 3.8, 4.4, 0, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke(); ctx.beginPath(); ctx.arc(sx, -3, 1.5, 0, 7); ctx.fillStyle = '#2b1d28'; ctx.fill(); }
      brow(ctx, -7, -10, -0.25); brow(ctx, 7, -10, 0.25);
      ctx.beginPath(); ctx.ellipse(0, 8, 5, 6, 0, 0, 7); ctx.fillStyle = '#7a3040'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 11, 3, 2, 0, 0, 7); ctx.fillStyle = '#ff8fa0'; ctx.fill();
      ctx.restore();
      ctx.font = `bold 8px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#e0607e';
      ctx.fillText('!', 21 + Math.sin(t * 8), -18); ctx.fillText('!', -21 - Math.sin(t * 8), -16);
      break;
    }
    case 'pleading': { // big shiny puppy eyes, tiny wobbly mouth, "pls"
      for (const sx of [-7, 7]) {
        ctx.beginPath(); ctx.ellipse(sx, -2 + by, 4.4, 4.8, 0, 0, 7); ctx.fillStyle = '#2b1d28'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke();
        ctx.beginPath(); ctx.arc(sx - 1.4, -3.6 + by, 1.8, 0, 7); ctx.arc(sx + 1.6, 0 + by, 0.9, 0, 7); ctx.fillStyle = '#fff'; ctx.fill();
        ctx.beginPath(); ctx.ellipse(sx, 2 + by, 3.6, 1.1, 0, 0, Math.PI); ctx.fillStyle = 'rgba(159,220,255,0.9)'; ctx.fill();
      }
      brow(ctx, -7, -9 + by, 0.5, 3); brow(ctx, 7, -9 + by, -0.5, 3);
      ctx.beginPath(); ctx.moveTo(-2.5, 8 + by); ctx.quadraticCurveTo(0, 6.5 + by, 2.5, 8 + by); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
      blushes(ctx, 0.65); break;
    }
    case 'fainted': // swirly eyes, little tongue, floating stars
      for (const sx of [-7, 7]) { ctx.beginPath(); for (let k = 0; k <= 24; k++) { const a = k / 24 * Math.PI * 4 + t * 3; const rr2 = k / 24 * 3.6; ctx.lineTo(sx + Math.cos(a) * rr2, -2 + Math.sin(a) * rr2); } ctx.lineWidth = 1.4; ctx.strokeStyle = INK; ctx.stroke(); }
      ctx.beginPath(); ctx.arc(0, 6, 3.5, 0.2, Math.PI - 0.2); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(1.5, 9, 1.8, 2.2, 0.2, 0, 7); ctx.fillStyle = '#ff8fa0'; ctx.fill();
      for (let k = 0; k < 3; k++) { const a = t * 2 + k * 2.1; starShape(ctx, Math.cos(a) * 14, -22 + Math.sin(a) * 4, 2.8, '#ffe36e', 1); }
      break;
    case 'ouch': // a bite just got taken: squeezed eyes > <, wavy mouth
      ctx.beginPath(); ctx.moveTo(-10, -5); ctx.lineTo(-5, -2); ctx.lineTo(-10, 1); ctx.moveTo(10, -5); ctx.lineTo(5, -2); ctx.lineTo(10, 1); ctx.lineWidth = 1.9; ctx.strokeStyle = INK; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-4, 7); ctx.quadraticCurveTo(-2, 4, 0, 7); ctx.quadraticCurveTo(2, 10, 4, 7); ctx.lineWidth = 1.8; ctx.stroke();
      blushes(ctx, 0.7); break;
  }
}

// ---------------- NEST ----------------
export function drawNest(ctx, x, y, t) { // v0.8.0 (spec 9.5): a glossy dirt mound on a lipped base, lit doorway, pebbles, a pennant on a ball-topped pole
  ctx.save(); ctx.translate(x, y);
  // everything except the waving cloth is baked once per scale (the mound has gradients; the live part is flat fills only)
  const K7 = C.ART81, topY = K7 && y < 40 ? -24 : -36; // v0.8.1 G7: the pole stands on the mound centre; plan said 16 px for nests near the top edge, but at 16 the flag leaves the board (nest y 26 => pole top at -6), so 8 px there
  bakedBox(ctx, K7 ? (y < 40 ? 'nest7s' : 'nest7') : 'nest', -40, -42, 80, 68, 4, (ctx) => { ctx.translate(40, 42);
  shadow(ctx, 0, 13, 32, 8, 0.24);
  ctx.beginPath(); ctx.ellipse(0, 10.5, 32, 7.5, 0, 0, 7); ctx.fillStyle = '#7d5436'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); // base lip
  ctx.beginPath(); ctx.moveTo(-30, 10); ctx.quadraticCurveTo(-25, -15, 0, -17); ctx.quadraticCurveTo(25, -15, 30, 10); ctx.quadraticCurveTo(0, 16, -30, 10); ctx.closePath();
  const g = ctx.createRadialGradient(-9, -10, 2, 0, -2, 38); g.addColorStop(0, '#f1c79a'); g.addColorStop(0.45, '#d29a69'); g.addColorStop(1, '#a8754e');
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(-12, -8.5, 8.5, 3.2, -0.55, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill(); // hero gloss
  ctx.beginPath(); ctx.arc(-4.5, -13, 1.4, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
  for (const [a, b, r] of [[-20, 4, 2.4], [17, -3, 2.2], [22, 6, 2.6], [-6, -9, 1.8], [8, -11, 1.6]]) blob(ctx, a, b, r, r * 0.8, '#d9a77a', 1.2, 0, { gloss: 0 });
  // doorway: a dark arch with a lit lower lip
  ctx.beginPath(); ctx.ellipse(0, 5, 10.5, 7.5, 0, 0, 7); const dg = ctx.createLinearGradient(0, -2, 0, 12); dg.addColorStop(0, '#2c1a24'); dg.addColorStop(1, '#4a2e3a'); ctx.fillStyle = dg; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, 5, 8.6, 5.7, 0, 0.25, Math.PI - 0.25); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,214,170,0.8)'; ctx.stroke();
  if (K7) { ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(0, topY); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke(); blob(ctx, 0, topY - 1, 2.2, 2.2, '#ffd45e', 1.4, 0, { gloss: 0.8 }); }
  else { ctx.beginPath(); ctx.moveTo(14, -11); ctx.lineTo(14, -31); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
  blob(ctx, 14, -32, 2.2, 2.2, '#ffd45e', 1.4, 0, { gloss: 0.8 }); }
  });
  if (K7) { const s = 0.95, w = Math.sin(t * 4); ctx.beginPath(); ctx.moveTo(0, topY + 1); ctx.quadraticCurveTo(8 * s, topY + 3 * s + w * 2, 15 * s, topY + 6 * s); ctx.lineTo(0, topY + 10.5 * s); ctx.closePath(); ctx.fillStyle = '#ff6f86'; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(2, topY + 4); ctx.quadraticCurveTo(7, topY + 5.2 + w * 1.4, 10, topY + 6.5); ctx.lineWidth = 1.3; ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.stroke(); ctx.restore(); return; }
  ctx.beginPath(); ctx.moveTo(14, -31); ctx.quadraticCurveTo(22, -29 + Math.sin(t * 4) * 2, 29, -26); ctx.lineTo(14, -21.5); ctx.closePath(); ctx.fillStyle = '#ff6f86'; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke(); // v0.8.1 F12: the cloth stroke is INK, never the leftover black
  ctx.beginPath(); ctx.moveTo(16, -28.5); ctx.quadraticCurveTo(21, -27.2 + Math.sin(t * 4) * 1.4, 24, -26); ctx.lineWidth = 1.3; ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.stroke();
  ctx.restore();
}

// v0.8.1 G8: the food bar as a candy tube. Geometry is unchanged: track (60,22,84,20) r10, fill (62,24,80*f,16) r8.
// Track and the three fills (+ stripes) are baked once; per frame only a rounded clip, up to three drawImage calls and flat overlays (no gradients).
export function drawFoodBar(ctx, f, label, t, st = {}) {
  f = Math.max(0, Math.min(1, f));
  bakedBox(ctx, 'foodTrack', 60, 22, 84, 20, 3, (g) => { g.translate(-60, -22);
    rr(g, 60, 22, 84, 20, 10); const gr = g.createLinearGradient(0, 22, 0, 42); gr.addColorStop(0, '#e9d6cc'); gr.addColorStop(1, '#f6e9e2'); g.fillStyle = gr; g.fill(); g.lineWidth = 2.4; g.strokeStyle = INK; g.stroke();
    g.beginPath(); g.moveTo(68, 25.6); g.lineTo(136, 25.6); g.lineWidth = 3; g.strokeStyle = 'rgba(82,60,75,0.18)'; g.stroke(); });
  const kind = f >= 0.9 ? 'g' : f >= 0.5 ? 'y' : 'r', cols = { g: ['#b8f5ae', '#8fe388', '#52b955'], y: ['#ffe9a0', '#ffd45e', '#e2a92a'], r: ['#ffb4b4', '#ff8a8a', '#e05a64'] }[kind];
  const sprite = (k, c, stripes) => bakedBox(ctx, 'foodFill' + k + (stripes ? 's' : ''), 62, 24, 80, 16, 2, (g) => { g.translate(-62, -24);
    g.fillStyle = c[1]; g.fillRect(62, 24, 80, 16); g.fillStyle = c[2]; g.fillRect(62, 35.2, 80, 4.8); g.fillStyle = c[0]; g.fillRect(62, 24, 80, 5.2);
    if (stripes) { g.save(); g.beginPath(); g.rect(62, 24, 80, 16); g.clip(); g.fillStyle = 'rgba(255,255,255,0.22)'; for (let x = 54; x < 150; x += 12) { g.beginPath(); g.moveTo(x, 40); g.lineTo(x + 6, 40); g.lineTo(x + 14, 24); g.lineTo(x + 8, 24); g.closePath(); g.fill(); } g.restore(); }
    g.beginPath(); g.moveTo(67, 28); g.lineTo(136, 28); g.lineWidth = 4; g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,0.55)'; g.stroke(); // hero gloss strip y 26-30
    g.beginPath(); g.arc(138.5, 28.5, 1.5, 0, 7); g.fillStyle = 'rgba(255,255,255,0.8)'; g.fill(); // highlight dot at the right cap
    g.lineCap = 'butt'; g.lineWidth = 1; g.strokeStyle = 'rgba(82,60,75,0.35)'; for (const tx of [102, 134]) { g.beginPath(); g.moveTo(tx, 25); g.lineTo(tx, 39); g.stroke(); } }); // 1 px ticks at 50% / 90%
  const pulse = f > 0 && f < 0.25 && !st.still ? 0.85 + 0.15 * (0.5 + 0.5 * Math.sin(t * 9.42)) : 1; // 1.5 Hz
  const drawFill = (ff, alpha) => { if (ff <= 0) return; const w = 80 * ff; ctx.save(); if (alpha < 1) ctx.globalAlpha = alpha; rr(ctx, 62, 24, w, 16, 8); ctx.clip();
    ctx.globalAlpha = alpha; sprite(kind, cols, f < 0.5); ctx.restore();
    ctx.beginPath(); const ex = 62 + w - 3.2; ctx.moveTo(ex, 28); ctx.lineTo(ex, 36); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(82,60,75,0.28)'; if (ff < 0.98) ctx.stroke(); };
  // drain: the lost segment drains away in white (st.drain = { from, a })
  if (st.drain && st.drain.a > 0 && st.drain.from > f) { const w0 = 80 * f, w1 = 80 * st.drain.from; ctx.save(); rr(ctx, 62, 24, w1, 16, 8); ctx.clip(); ctx.globalAlpha = Math.min(1, st.drain.a) * 0.85; ctx.fillStyle = '#fff7f2'; ctx.fillRect(62 + w0, 24, w1 - w0, 16); ctx.restore(); }
  drawFill(f, pulse);
  if (f > 0) { // flash on a loss
    const fl = st.flash || 0;
    if (fl > 0) { ctx.save(); rr(ctx, 62, 24, 80 * f, 16, 8); ctx.clip(); ctx.globalAlpha = Math.min(0.7, fl); ctx.fillStyle = '#fff'; ctx.fillRect(62, 24, 80 * f, 16); ctx.restore(); } }
  text(ctx, label, 102, 33, 14, '#fff');
}

// v0.8.1 G3: the reward header. A baked ribbon (body x82-318, y138-172, folded tails x48-82 / 318-352) behind the title and a baked crown on its top edge.
const RIBBON_PAL = { pink: ['#ff8fa3', '#e0546e', '#b83a55'], gold: ['#ffd45e', '#f0a82a', '#b8700a'], slate: ['#b9aecb', '#8f84a6', '#6e6488'] };
const CROWN_PAL = { bronze: '#d9a77a', silver: '#dfe6f0', gold: '#ffd23f' };
export function rewardPalette(win, stars, perfect) { return !win ? { ribbon: 'slate', crown: null } : (perfect || stars >= 3) ? { ribbon: 'gold', crown: 'gold' } : stars === 2 ? { ribbon: 'pink', crown: 'silver' } : { ribbon: 'pink', crown: 'bronze' }; }
function ribbonSprite(ctx, pal) {
  const [face, shd, lip] = RIBBON_PAL[pal];
  bakedBox(ctx, 'rwRibbon:' + pal, 48, 138, 304, 42, 4, (g) => { g.translate(-48, -138);
    for (const s of [-1, 1]) { const ex = s < 0 ? 82 : 318, fx = s < 0 ? 48 : 352, nx = fx - s * 9; // tail: behind the body, V-notch end, dark fold triangle under the body corner
      g.beginPath(); g.moveTo(ex, 146); g.lineTo(fx, 146); g.lineTo(nx, 163); g.lineTo(fx, 180); g.lineTo(ex, 180); g.closePath(); g.fillStyle = shd; g.fill(); g.lineWidth = 2.4; g.strokeStyle = INK; g.stroke();
      g.beginPath(); g.moveTo(ex, 172); g.lineTo(ex, 180); g.lineTo(ex - s * 12, 172); g.closePath(); g.fillStyle = shade(shd, -0.35); g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke(); }
    rr(g, 82, 138, 236, 34, 6); const gr = g.createLinearGradient(0, 138, 0, 172); gr.addColorStop(0, face); gr.addColorStop(0.62, face); gr.addColorStop(0.63, shd); gr.addColorStop(1, shd); g.fillStyle = gr; g.fill();
    g.save(); rr(g, 82, 138, 236, 34, 6); g.clip(); g.fillStyle = lip; g.fillRect(82, 168.6, 236, 3.4); g.restore();
    rr(g, 82, 138, 236, 34, 6); g.lineWidth = 2.4; g.strokeStyle = INK; g.stroke();
    g.beginPath(); g.moveTo(90, 141.4); g.lineTo(310, 141.4); g.lineWidth = 1.6; g.strokeStyle = 'rgba(255,255,255,0.6)'; g.stroke(); });
}
function crownSprite(ctx, pal) {
  const base = CROWN_PAL[pal];
  bakedBox(ctx, 'rwCrown:' + pal, 160, 96, 80, 50, 4, (g) => { g.translate(-160, -96);
    g.beginPath(); g.moveTo(166, 141); g.lineTo(164, 108); g.lineTo(183, 125); g.lineTo(200, 101); g.lineTo(217, 125); g.lineTo(236, 108); g.lineTo(234, 141); g.closePath();
    const gr = g.createLinearGradient(0, 100, 0, 141); gr.addColorStop(0, shade(base, 0.25)); gr.addColorStop(0.55, base); gr.addColorStop(1, shade(base, -0.22)); g.fillStyle = gr; g.fill(); g.lineWidth = 2.4; g.strokeStyle = INK; g.lineJoin = 'round'; g.stroke();
    g.beginPath(); g.moveTo(167, 133); g.lineTo(233, 133); g.lineWidth = 1.6; g.strokeStyle = shade(base, -0.35); g.stroke();
    for (const [x, y, c] of [[164.5, 111, '#ff6f86'], [200, 105.5, '#8fe9fb'], [235.5, 111, '#ff6f86']]) { g.beginPath(); g.arc(x, y, 3.4, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = 1.6; g.strokeStyle = INK; g.stroke(); g.beginPath(); g.arc(x - 1, y - 1.1, 0.9, 0, 7); g.fillStyle = 'rgba(255,255,255,0.85)'; g.fill(); }
    g.beginPath(); g.ellipse(180, 118, 7, 2.6, -0.7, 0, 7); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fill(); });
}
// k = seconds since the panel appeared (99 = final state); still = reduced motion (150 ms fade, no drop / pop / sparkles)
export function drawRewardHeader(ctx, pal, k, still, stars3) {
  const rp = pal.ribbon, cr = pal.crown;
  // v0.8.2 R5: the sparkle layer is drawn BEFORE the ribbon and crown, and never inside the 10 px margin round the ribbon text box (x 50..350, y 140..172) or the crown jewel (x 176..224, y 117..165)
  if (stars3 && !still) {
    const tw = 0.6 + 0.4 * Math.sin(k * 6); if (k > 0.3) for (const x of [40, 360]) R8.sparkle(ctx, x, 163, 3.4 * tw, '#fff7a8', k);
    if (k > 0.4 && k < 1.0) for (const x of [164, 236]) R8.sparkle(ctx, x, 104, 5 * (1 - (k - 0.4) / 0.6) + 1, '#fff7a8', k * 2);
  }
  ctx.save(); let dy = 0, alpha = 1, cs = 1;
  if (still) alpha = Math.min(1, k / 0.15); else { dy = -36 * (1 - R8.easeOutBack(k / 0.24)); alpha = Math.min(1, k / 0.1); cs = k < 0.15 ? 0 : 0.4 + 0.6 * R8.easeOutBack((k - 0.15) / 0.25); }
  ctx.globalAlpha = alpha; ctx.translate(0, dy); ribbonSprite(ctx, rp);
  if (cr && cs > 0.01) { ctx.save(); if (!still && k >= 0.15 && k < 0.4) R8.squashAt(ctx, 200, 141, (k - 0.15) / 0.25, 0.1); ctx.translate(200, 141); ctx.scale(cs, cs); ctx.translate(-200, -141); crownSprite(ctx, cr); ctx.restore(); }
  ctx.restore();
}

// v0.8.1 G6: hero ants (prep icons, U2 card, result cheer, card view, pack): y +-1.5 px, sy 1 +- .02, period 1.9 s, phase i * 0.6
export function heroBob(ctx, t, i = 0) { if (!C.ART81 || MOTION.reduced) return; const s = Math.sin(Math.PI * 2 * t / 1.9 + i * 0.6); ctx.translate(0, 1.5 * s); ctx.scale(1, 1 + 0.02 * s); }
// v0.8.1 G5: in-battle sparkle (4-point) - twinkle 1 -> 1.25 -> 0, rotation 0 -> 0.6 rad; reduced motion: fade only
export const coinSprite = (...q) => R8.drawCoin(...q);
export const sparkleAt = (...q) => R8.sparkle(...q);
export const SPARK_COLS = ['#ffffff', '#ffe27a', '#8fe9fb', '#ffa6dc'];
export function fxSparkle(ctx, x, y, r, col, k) {
  const rm = MOTION.reduced; ctx.globalAlpha = rm ? 1 - k : 1;
  const sc = rm ? 1 : k < 0.35 ? 1 + 0.25 * (k / 0.35) : 1.25 * (1 - (k - 0.35) / 0.65);
  R8.sparkle(ctx, x, y, Math.max(0.8, r * sc), col, rm ? 0 : 0.6 * k);
}

// ---------------- MAP BACKGROUND ----------------
export const THEMES = [
  { name: 'gingham', a: '#f7d3ca', b: '#f1c7bd', check: 'rgba(222,112,122,0.10)', grout: 'rgba(200,160,130,0.18)', trail: '#fff8ec', edge: '#d9a08c', dot: '#e7a3a3' },
  { name: 'wood', a: '#ead1a8', b: '#e1c49b', grain: 'rgba(120,80,40,0.16)', grout: 'rgba(120,80,45,0.3)', trail: '#fffaf0', edge: '#c49766', dot: '#c9a074' },
  { name: 'midnight', a: '#d2cbee', b: '#c7bfe7', grout: 'rgba(120,110,175,0.3)', trail: '#fffaf2', edge: '#a89fd8', dot: '#b9aee6', moon: true },
  { name: 'picnic', a: '#c9e6b2', b: '#bddca3', check: 'rgba(80,160,100,0.19)', grout: 'rgba(100,150,90,0.2)', trail: '#fffdf2', edge: '#98c283', dot: '#a6d18c' },
  // v0.7.7 world 3 (Crumb Design palettes-W3-W10.json, the first three): butter, blueberry, crust. Checked by the A1-A7/A10 contrast pass on every W3 map.
  { name: 'W3 butter', a: '#ecd37f', b: '#e5c974', grout: 'rgba(160,130,50,0.25)', trail: '#fffaf0', edge: '#c9a64f', dot: '#d9bb60' },
  { name: 'W3 blueberry', a: '#bcd5ef', b: '#b0cbea', check: 'rgba(90,130,200,0.14)', grout: 'rgba(90,120,170,0.22)', trail: '#fffaf2', edge: '#86a9d6', dot: '#9dbde4' },
  { name: 'W3 crust', a: '#dfb686', b: '#deb88a', grain: 'rgba(130,80,40,0.14)', grout: 'rgba(130,85,45,0.28)', trail: '#fffaf0', edge: '#b98a57', dot: '#c99c6a' },
  // v0.7.9 world 4 (Crumb Design w4-paste.json artThemes_add index 7): mint. Contrast A1/A2/A3 on all ten W4 maps in qa/v0.7.9/contrast.
  { name: 'W4 mint', a: '#b6e4d6', b: '#abdccd', check: 'rgba(60,170,150,0.14)', grout: 'rgba(70,150,130,0.22)', trail: '#fffdf5', edge: '#80c3b0', dot: '#98d3c2' },
  // v0.8.1 world 5 (plan W4, Crumb Design palettes-W3-W10.json): teal diner, with a pink icing accent for the flowers/dots. A1/A2/A3/A5 measured on the G1 renderer over all ten W5 maps (qa/v0.8.1/contrast-w5.json).
  { name: 'W5 teal-diner', a: '#a9d8de', b: '#9ecfd6', check: 'rgba(60,150,170,0.13)', grout: 'rgba(60,130,150,0.22)', trail: '#fffdf5', edge: '#7fbcc6', dot: '#f7b6c8' },
  // v0.8.2 world 6 (Crumb Design palettes-W3-W10.json 'W6 maple'): warm maple planks. If the rendered A10b is < 1.6 on any W6 map, darken the pad by steps (see qa/v0.8.2 contrast-w6).
  { name: 'W6 maple', a: '#e6b98a', b: '#e1b27f', grain: 'rgba(120,70,20,0.15)', grout: 'rgba(130,80,30,0.28)', trail: '#fffaf0', edge: '#b98550', dot: '#c99660' },
  { name: 'W7 grape', a: '#d2b1e4', b: '#cca8e0', grout: 'rgba(120,70,150,0.22)', trail: '#fffaf5', edge: '#b48cc8', dot: '#e7c6f2' },
  { name: 'W8 frosting', a: '#e8d4c4', b: '#e0c8b4', grout: 'rgba(160,110,80,0.24)', trail: '#fffaf5', edge: '#c9a07c', dot: '#7ec8e8' }, // proposal #f3e6d8/#ead7c4 measured A2 1.18; one step darker so the trail clears 1.30
];
export function renderMapBackground(routes, theme, w, h, dpr, props = [], art = {}) { // art = the map's tuning.json "art" overrides: { chev: chevron alpha, plate: { dy, scale } } (v0.8.2, Crumbie's A1/A3r rulings)
  if (!Array.isArray(routes)) routes = [routes];
  const cv = makeCanvas(Math.ceil(w * dpr), Math.ceil(h * dpr));
  const g = cv.getContext('2d'); g.scale(dpr, dpr);
  const th = THEMES[theme % THEMES.length];
  let seed = 7 + theme * 13; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // base surface
  // v0.8.2 R7: the grain themes' checker step is 30 % softer, taken from the lighter tile only (it moves 30 % of the way to the darker one), so the mean ground never gets lighter than v0.8.0 (A1) (the render only; THEMES stays the palette of record)
  const soft = C.ART81 && th.grain, ta = soft ? mixHex(th.a, th.b, 0.3) : th.a, tb = th.b;
  for (let c = 0; c < C.GRID_COLS; c++) for (let r = 0; r < C.GRID_ROWS; r++) { g.fillStyle = (c + r) % 2 ? ta : tb; g.fillRect(c * C.TILE, r * C.TILE, C.TILE, C.TILE); }
  if (th.check) {
    // woven tablecloth: translucent stripes both ways
    g.fillStyle = th.check;
    for (let x = 0; x < w; x += 40) g.fillRect(x + 10, 0, 20, h);
    for (let y = 0; y < h; y += 40) g.fillRect(0, y + 10, w, 20);
  } else if (th.grain) {
    // wooden planks with grain and knots
    for (let x = 0; x < w; x += 80) { g.fillStyle = (x / 80) % 2 ? `rgba(255,255,255,${C.ART81 ? 0.065 : 0.08})` : `rgba(120,80,40,${C.ART81 ? 0.04 : 0.05})`; g.fillRect(x, 0, 80, h); g.fillStyle = `rgba(110,70,40,${C.ART81 ? 0.2975 : 0.35})`; g.fillRect(x, 0, 1.5, h); } // v0.8.2 R7: plank seam alpha -15 %, plank tint -20 %
    g.strokeStyle = th.grain; g.lineWidth = 1.2;
    for (let k = 0; k < 40; k++) { const x = rnd() * w; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= h; y += 20) g.lineTo(x + Math.sin(y * 0.02 + k) * 4, y); g.stroke(); }
    for (let k = 0; k < 5; k++) { const x = rnd() * w, y = rnd() * h; g.beginPath(); g.ellipse(x, y, 5, 3, 0, 0, 7); g.lineWidth = 1.5; g.stroke(); }
  } else {
    g.strokeStyle = th.grout; g.lineWidth = 1.5;
    for (let c = 1; c < C.GRID_COLS; c++) { g.beginPath(); g.moveTo(c * C.TILE, 0); g.lineTo(c * C.TILE, h); g.stroke(); }
    for (let r = 1; r < C.GRID_ROWS; r++) { g.beginPath(); g.moveTo(0, r * C.TILE); g.lineTo(w, r * C.TILE); g.stroke(); }
    for (let k = 0; k < 30; k++) { g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(Math.floor(rnd() * 10) * 40 + 3, Math.floor(rnd() * 12) * 40 + 3, 12, 3); }
  }
  if (C.ART81) { g.fillStyle = 'rgba(70,35,50,' + (art.wash ?? 0.02) + ')'; g.fillRect(0, 0, w, h); } // v0.8.3 F6: a 2 % ground wash (the headroom bank for the A1/A2 anchor; one fillRect in the baked cache; per-map override art.wash)
  if (th.moon) { const mg = g.createRadialGradient(w * 0.85, -20, 10, w * 0.85, -20, 300); mg.addColorStop(0, 'rgba(255,255,230,0.45)'); mg.addColorStop(1, 'rgba(255,255,230,0)'); g.fillStyle = mg; g.fillRect(0, 0, w, h); }
  if (C.ART81) {
    const end = routes[0] && routes[0].pts && routes[0].pts[routes[0].pts.length - 1];
    const cx = end ? end.x : 130, cy = end ? end.y : 110, rad = Math.min(w, h) * 0.22, pa = art.pool ?? 0.06;
    const lp = g.createRadialGradient(cx, cy, 8, cx, cy, rad); lp.addColorStop(0, 'rgba(255,250,228,' + pa + ')'); lp.addColorStop(1, 'rgba(255,250,228,0)'); g.fillStyle = lp; g.fillRect(0, 0, w, h);
  }
  // little printed flowers / dots
  for (let k = 0; k < 10; k++) {
    const x = rnd() * w, y = rnd() * h;
    g.globalAlpha = 0.5; g.fillStyle = th.dot;
    for (let p = 0; p < 5; p++) { const a = p * Math.PI * 2 / 5; g.beginPath(); g.arc(x + Math.cos(a) * 3, y + Math.sin(a) * 3, 2.2, 0, 7); g.fill(); }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); g.globalAlpha = 1;
  }
  // trail(s): drop shadow, outline, body, stitched border
  const strokeAll = (lw, col, dash) => {
    for (const path of routes) {
      const pts = path.pts;
      g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (const p of pts.slice(1)) g.lineTo(p.x, p.y);
      g.lineWidth = lw; g.strokeStyle = col; g.lineJoin = 'round'; g.lineCap = 'round'; g.setLineDash(dash || []); g.stroke(); g.setLineDash([]);
    }
  };
  // v0.7.5 C18: cast shadow (falls down), INK outline, lip (darker, 1.5 px lower), edge, body. No dashed stitching.
  g.save(); g.translate(0, 5); strokeAll(40, 'rgba(70,35,50,0.26)'); g.restore();
  if (C.ART81) { g.save(); g.translate(2, 3); strokeAll(42, 'rgba(70,35,50,0.07)'); g.restore(); g.save(); g.translate(-1.5, -1.5); strokeAll(39, 'rgba(255,248,232,0.22)'); g.restore(); } // v0.8.1 G1.2: raised lane bank (shaded lower-right, lit upper-left)
  strokeAll(36, INK);
  g.save(); g.translate(0, 1.5); strokeAll(32, shade(th.edge, -0.28)); g.restore();
  strokeAll(30, th.edge);
  if (C.ART81) { strokeAll(25, 'rgba(70,35,50,0.20)'); g.save(); g.translate(0, 1); strokeAll(25, th.trail); g.restore(); } // v0.8.2 G10: the lane is a groove - a 1 px inner shadow along its top edge (alpha .20)
  else strokeAll(25, th.trail);
  // v0.8.0 (spec 9.3): the trail is a soft raised path - a lit upper band and a shaded lower band inside the edge
  g.save(); g.globalAlpha = 0.34; g.translate(-2, -2); strokeAll(15, mixHex(th.trail, '#ffffff', 0.5)); g.restore();
  g.save(); g.globalAlpha = 0.16; g.translate(6.5, 6.5); strokeAll(5, shade(th.trail, -0.4)); g.restore();
  // ant footprints and sprinkled crumbs along the trail
  for (const path of routes) {
    for (let d = 14; d < path.length; d += 15) {
      const p = path.at(d); const side = (Math.floor(d / 15) % 2 ? 1 : -1) * 4;
      g.fillStyle = 'rgba(160,110,80,0.22)'; g.beginPath(); g.arc(p.x + p.dy * side, p.y - p.dx * side, 1.3, 0, 7); g.fill();
    }
    for (let d = 20; d < path.length; d += 37) {
      const p = path.at(d); const o = (rnd() - 0.5) * 14;
      g.fillStyle = '#e8b878'; g.beginPath(); g.ellipse(p.x + p.dy * o, p.y - p.dx * o, 2, 1.5, rnd() * 3, 0, 7); g.fill();
    }
  }
  if (C.ART81 && (art.chev ?? 0.08) > 0) { // v0.8.2 G18: faint lane-direction chevrons every 120 px (a baked layer; 6 px; alpha .08 globally (v0.8.3 F7; v0.8.2 shipped .03 = invisible), tuning.json maps[].art.chev overrides it, 0 = none)
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 1.8; g.strokeStyle = `rgba(82,60,75,${art.chev ?? 0.08})`;
    for (const path of routes) for (let d = 70; d < path.length - 30; d += 120) { const p = path.at(d); g.save(); g.translate(p.x, p.y); g.rotate(Math.atan2(p.dy, p.dx)); g.beginPath(); g.moveTo(-3, -4); g.lineTo(3, 0); g.lineTo(-3, 4); g.stroke(); g.restore(); }
    g.restore();
  }
  // grass tufts around the nest openings
  for (const path of routes) {
    const p = path.pts[0]; const nx = Math.max(30, Math.min(w - 30, p.x)), ny = Math.max(26, p.y + 6);
    for (let k = 0; k < 6; k++) { const a = Math.PI * (0.1 + k * 0.16); tuft(g, nx + Math.cos(a) * 36 * (k % 2 ? 1 : -1), ny + 10 + Math.sin(a) * 6, 0.8 + rnd() * 0.4); }
  }
  if (C.ART81 && !(art.plate && art.plate.hide)) plates(g, routes, art.plate); // (plate.hide: QA only, renders the map without plates) // v0.8.1 G1.4: a plate under the treat at the end of each route
  for (const pr of props) drawProp(g, pr.k, (pr.c + 0.5) * C.TILE, (pr.r + 0.5) * C.TILE);
  // soft vignette
  const vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.max(w, h) * 0.75);
  vg.addColorStop(0, 'rgba(80,40,50,0)'); vg.addColorStop(1, C.ART81 ? 'rgba(80,40,50,0.12)' : 'rgba(80,40,50,0.18)');
  g.fillStyle = vg; g.fillRect(0, 0, w, h);
  if (C.ART81) { // v0.8.1 G1.5: the board is a well - shaded top/left walls, lit bottom/right walls (light from the upper-left); replaces the 12 px top inset
    const wall = (x0, y0, x1, y1, c0, c1, rx, ry, rw, rh) => { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, c0); q.addColorStop(1, c1); g.fillStyle = q; g.fillRect(rx, ry, rw, rh); };
    wall(0, 5, 0, 21, 'rgba(70,35,50,0.26)', 'rgba(70,35,50,0)', 0, 5, w, 16);
    wall(5, 0, 19, 0, 'rgba(70,35,50,0.20)', 'rgba(70,35,50,0)', 5, 0, 14, h);
    wall(0, h - 15, 0, h - 5, 'rgba(255,248,230,0)', 'rgba(255,248,230,0.20)', 0, h - 15, w, 10);
    wall(w - 15, 0, w - 5, 0, 'rgba(255,248,230,0)', 'rgba(255,248,230,0.20)', w - 15, 0, 10, h);
  } else { const ig = g.createLinearGradient(0, 0, 0, 12); ig.addColorStop(0, 'rgba(70,35,50,0.22)'); ig.addColorStop(1, 'rgba(70,35,50,0)'); g.fillStyle = ig; g.fillRect(0, 0, w, 12); } // v0.7.5 C18: inset top edge (the board sits below the HUD)
  // v0.8.0 (spec 9.3): the board rim - a 5 px bevelled wooden-cream frame (palette #f0d0a4 / #e6bf8f / #c99a68) with an INK inner edge; drawn last on the baked board, entities draw above it
  { const RW = 5; g.save(); g.beginPath(); g.rect(0, 0, w, h); g.rect(RW, RW, w - 2 * RW, h - 2 * RW); const rg = g.createLinearGradient(0, 0, 0, h); rg.addColorStop(0, '#f0d0a4'); rg.addColorStop(0.5, '#e6bf8f'); rg.addColorStop(1, '#c99a68'); g.fillStyle = rg; g.fill('evenodd');
    g.lineWidth = 2; g.strokeStyle = INK; g.strokeRect(RW, RW, w - 2 * RW, h - 2 * RW);
    g.lineWidth = 1.4; g.strokeStyle = 'rgba(255,246,222,0.85)'; g.beginPath(); g.moveTo(1.5, h - 2); g.lineTo(1.5, 1.5); g.lineTo(w - 2, 1.5); g.stroke();
    if (C.ART81) { g.lineWidth = 1.6; g.strokeStyle = 'rgba(110,70,45,0.6)'; g.beginPath(); g.moveTo(1, h - 1); g.lineTo(w - 1, h - 1); g.lineTo(w - 1, 1); g.stroke(); } // v0.8.1 G1.6: lower-right outer shade
    g.restore(); }
  return cv;
}
// v0.8.1 G1.4: treat plate (rx 30, ry 11, 4 px below the treat's base), one per distinct route end
function plates(g, routes, po = {}) { // po = { dy, scale }: a per-map override (v0.8.2: L58 only, so the plate and its shadow stay clear of the next tile row)
  const ends = []; for (const rt of routes) { const p = rt.pts[rt.pts.length - 1]; if (!ends.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 5)) ends.push(p); }
  for (const p of ends) {
    const cy = p.y + 19.5 + 4 + (po.dy || 0); g.save(); g.translate(p.x, cy); if (po.scale) g.scale(po.scale, po.scale);
    g.beginPath(); g.ellipse(0, 10, 32, 7, 0, 0, 7); g.fillStyle = 'rgba(70,35,50,0.22)'; g.fill();
    g.beginPath(); g.ellipse(0, 0, 30, 11, 0, 0, 7); const pg = g.createLinearGradient(0, -11, 0, 11); pg.addColorStop(0, '#fff6e4'); pg.addColorStop(1, '#f1dcc0'); g.fillStyle = pg; g.fill(); g.lineWidth = 2.4; g.strokeStyle = INK; g.stroke();
    g.beginPath(); g.ellipse(0, 0, 26, 8, 0, Math.PI * 0.9, Math.PI * 1.45); g.lineWidth = 1.4; g.strokeStyle = 'rgba(255,255,255,0.85)'; g.stroke();
    g.restore();
  }
}
function tuft(g, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s);
  for (const [a, l] of [[-0.5, 8], [0, 10], [0.5, 8]]) { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(Math.sin(a) * 4, -l * 0.6, Math.sin(a) * 6, -l); g.lineWidth = 3.4; g.strokeStyle = INK; g.lineCap = 'round'; g.stroke(); g.lineWidth = 1.8; g.strokeStyle = '#8fd17d'; g.stroke(); }
  g.restore();
}
// kitchen props on blocked tiles (drawn into the cached background)
export function drawProp(g, kind, x, y) {
  g.save(); g.translate(x, y); g.lineJoin = 'round'; g.lineCap = 'round';
  if (C.ART81) { // v0.8.1 G1.3: a coaster under the prop and a two-layer contact shadow
    g.beginPath(); g.ellipse(0, 12.5, 17, 5.5, 0, 0, 7); g.fillStyle = 'rgba(255,248,232,0.5)'; g.fill(); g.lineWidth = 1.4; g.strokeStyle = 'rgba(82,60,75,0.45)'; g.stroke();
    g.beginPath(); g.ellipse(2, 14, 19, 6, 0, 0, 7); g.fillStyle = 'rgba(70,35,50,0.14)'; g.fill();
    g.beginPath(); g.ellipse(1, 13, 12, 3.6, 0, 0, 7); g.fillStyle = 'rgba(70,35,50,0.30)'; g.fill();
  } else shadow(g, 2, 13, 17, 5, 0.25);
  if (kind === 'mug') {
    g.beginPath(); g.arc(13, -2, 7, -1.4, 1.4); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#ff9fb2'; g.stroke();
    rr(g, -13, -14, 26, 27, 6); const gr = g.createLinearGradient(-13, 0, 13, 0); gr.addColorStop(0, '#ffc4cf'); gr.addColorStop(1, '#f28aa0'); g.fillStyle = gr; g.fill(); g.lineWidth = 2.4; g.strokeStyle = INK; g.stroke();
    g.beginPath(); g.ellipse(0, -14, 13, 4, 0, 0, 7); g.fillStyle = '#7a4a34'; g.fill(); g.lineWidth = 2.2; g.stroke();
    heart(g, 0, -1, 4, '#fff');
    g.globalAlpha = 0.5; g.strokeStyle = '#fff'; g.lineWidth = 2; for (const k of [-4, 3]) { g.beginPath(); g.moveTo(k, -20); g.quadraticCurveTo(k + 4, -25, k, -30); g.stroke(); }
    g.globalAlpha = 1; if (C.ART81) propGloss(g, -8, -4, 2.6, 6.5, -9, -9);
  } else if (kind === 'sugar') {
    blob(g, 0, 2, 16, 11, '#cfe8ff', 2.4);
    g.beginPath(); g.ellipse(0, -6, 14, 5, 0, 0, 7); g.fillStyle = '#fffaf0'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
    sugarCube(g, -4, -9, 4); sugarCube(g, 4, -10, 3.5);
    g.fillStyle = '#8fc2ef'; for (const k of [-8, 0, 8]) { g.beginPath(); g.arc(k, 5, 2, 0, 7); g.fill(); }
    if (C.ART81) propGloss(g, -10, 3, 2.8, 5, -11, -1);
  } else if (kind === 'jam') {
    rr(g, -11, -10, 22, 23, 6); const gr = g.createLinearGradient(-11, 0, 11, 0); gr.addColorStop(0, '#ff7a8a'); gr.addColorStop(1, '#c9304a'); g.fillStyle = gr; g.fill(); g.lineWidth = 2.4; g.strokeStyle = INK; g.stroke();
    rr(g, -12, -16, 24, 8, 3); g.fillStyle = '#fff0f0'; g.fill(); g.stroke();
    g.fillStyle = '#ff9aa8'; for (let k = -10; k < 12; k += 5) { g.beginPath(); g.arc(k, -8, 2.4, 0, Math.PI); g.fill(); }
    rr(g, -7, -2, 14, 9, 3); g.fillStyle = '#fff6e8'; g.fill(); g.lineWidth = 1.4; g.stroke();
    g.beginPath(); g.ellipse(-5, -4, 2, 5, 0.2, 0, 7); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fill();
  } else if (kind === 'spoon') {
    g.rotate(-0.6);
    rr(g, -2.5, -4, 5, 24, 2.5); g.fillStyle = '#d8dce8'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke();
    blob(g, 0, -11, 8, 10, '#eef0f7', 2.2);
    g.beginPath(); g.ellipse(-2, -14, 2, 4, 0, 0, 7); g.fillStyle = '#fff'; g.fill();
    if (C.ART81) { g.beginPath(); g.ellipse(-0.6, 8, 1.2, 6, 0, 0, 7); g.fillStyle = 'rgba(255,255,255,0.55)'; g.fill(); g.beginPath(); g.arc(-3.5, -17, 1.1, 0, 7); g.fillStyle = 'rgba(255,255,255,0.8)'; g.fill(); }
  } else if (kind === 'plant') {
    for (const [a, l] of [[-0.8, 16], [-0.3, 20], [0.2, 19], [0.7, 15]]) { g.save(); g.translate(0, -6); g.rotate(a); g.beginPath(); g.ellipse(0, -l / 2, 5, l / 2, 0, 0, 7); g.fillStyle = '#8fd17d'; g.fill(); g.lineWidth = 2; g.strokeStyle = INK; g.stroke(); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -l + 3); g.lineWidth = 1; g.strokeStyle = '#5fa34e'; g.stroke(); g.restore(); }
    g.beginPath(); g.moveTo(-11, -4); g.lineTo(11, -4); g.lineTo(8, 13); g.lineTo(-8, 13); g.closePath(); g.fillStyle = '#e88a5c'; g.fill(); g.lineWidth = 2.4; g.strokeStyle = INK; g.stroke();
    rr(g, -12, -7, 24, 5, 2); g.fillStyle = '#f2a274'; g.fill(); g.stroke();
    if (C.ART81) propGloss(g, -6, 4, 1.8, 4.5, -6.5, 0);
  }
  if (C.ART81 && kind === 'jam') { g.beginPath(); g.arc(-8, -13, 1.2, 0, 7); g.fillStyle = 'rgba(255,255,255,0.8)'; g.fill(); } // the jam keeps its strip gloss; one dot only
  g.restore();
}
function propGloss(g, x, y, rx, ry, dx, dy) { g.beginPath(); g.ellipse(x, y, rx, ry, 0.15, 0, 7); g.fillStyle = 'rgba(255,255,255,0.55)'; g.fill(); g.beginPath(); g.arc(dx, dy, 1.4, 0, 7); g.fillStyle = 'rgba(255,255,255,0.8)'; g.fill(); }

// ---------------- v0.7.2 C13: the cookie guard - a cute fly swatter (code-drawn) ----------------
// Pivot (0,0) = the bottom of the handle; the swatter points up (-y). ang: rotation in radians (+ = clockwise).
// Pink frame (#ff9fb6), cream mesh with two dot eyes, wooden handle (#d9a066), INK outline. No slingshot fork, no elastic.
// v0.7.4 P: where the swatter head's centre is for a pivot / angle / scale (the head is 55 design px up the handle axis)
export function swatHead(px, py, ang, sc = 0.8) { const L = 55 * sc; return { x: px + L * Math.sin(ang), y: py - L * Math.cos(ang) }; }
export function drawSwatter(ctx, x, y, ang = 0, sc = 1, flash = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(sc, sc);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  shadow(ctx, 0, 2, 9, 3, 0.22);
  // handle
  rr(ctx, -3.2, -34, 6.4, 34, 3.2); ctx.fillStyle = '#d9a066'; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-1, -6); ctx.lineTo(-1, -28); ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(255,240,210,0.55)'; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -2.5, 1.7, 0, 7); ctx.fillStyle = '#b97f48'; ctx.fill(); // the hanging-hole at the grip end
  // head: pink frame, cream mesh
  const hx = -15, hy = -78, hw = 30, hh = 46;
  rr(ctx, hx, hy, hw, hh, 12); ctx.fillStyle = '#ff9fb6'; ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
  rr(ctx, hx + 4, hy + 4, hw - 8, hh - 8, 8); ctx.fillStyle = '#fff6ee'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
  ctx.save(); rr(ctx, hx + 4, hy + 4, hw - 8, hh - 8, 8); ctx.clip();
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,159,182,0.75)';
  for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(hx + 4 + k * 5.5, hy + 4); ctx.lineTo(hx + 4 + k * 5.5, hy + hh - 4); ctx.stroke(); }
  for (let k = 1; k < 6; k++) { ctx.beginPath(); ctx.moveTo(hx + 4, hy + 4 + k * 6); ctx.lineTo(hx + hw - 4, hy + 4 + k * 6); ctx.stroke(); }
  ctx.restore();
  // two dot eyes (cute)
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-4.6, hy + 20, 2.3, 0, 7); ctx.arc(4.6, hy + 20, 2.3, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-5.3, hy + 19.2, 0.8, 0, 7); ctx.arc(3.9, hy + 19.2, 0.8, 0, 7); ctx.fill();
  // cheeks
  ctx.fillStyle = 'rgba(255,111,145,0.45)'; ctx.beginPath(); ctx.ellipse(-8.6, hy + 25, 2.6, 1.7, 0, 0, 7); ctx.ellipse(8.6, hy + 25, 2.6, 1.7, 0, 0, 7); ctx.fill();
  if (flash > 0) { rr(ctx, hx, hy, hw, hh, 12); ctx.globalAlpha = flash * 0.7; ctx.fillStyle = '#fff'; ctx.fill(); }
  ctx.restore();
}

// ---------------- v0.8.2 G9: the table around the board (oversize props; baked, nothing animated) ----------------
export const TABLE_SETS = { 1: ['leaf', 'twig', 'leaf', 'pebble'], 2: ['pebble', 'pebble', 'twig', 'leaf'], 3: ['cup', 'cup', 'plate'], 4: ['plate', 'cutlery', 'plate', 'cup'], 5: ['donutbox', 'napkin', 'ring', 'donutbox'], 6: ['syrup', 'butter', 'berry', 'berry'], 7: ['berry', 'syrup', 'napkin', 'plate'], 8: ['cup', 'napkin', 'plate', 'berry'] };
export function drawTableProp(g, kind, x, y, r, rot = 0, shadow = true) {
  g.save(); g.translate(x, y);
  if (shadow) { g.beginPath(); g.ellipse(r * 0.18, r * 0.62, r * 0.95, r * 0.32, 0, 0, 7); g.fillStyle = 'rgba(70,35,50,0.18)'; g.fill(); } // contact shadow (alpha .18)
  g.rotate(rot); g.lineWidth = 2; g.strokeStyle = INK; g.lineJoin = 'round'; g.lineCap = 'round';
  const fs = (col) => { g.fillStyle = col; g.fill(); g.stroke(); };
  switch (kind) {
    case 'leaf': g.beginPath(); g.moveTo(-r, 0); g.quadraticCurveTo(0, -r * 0.9, r, 0); g.quadraticCurveTo(0, r * 0.9, -r, 0); g.closePath(); fs('#8fcf6a'); g.beginPath(); g.moveTo(-r * 0.8, 0); g.lineTo(r * 0.7, 0); g.strokeStyle = '#4f9a3c'; g.stroke(); break;
    case 'twig': g.beginPath(); g.moveTo(-r, r * 0.1); g.lineTo(r, -r * 0.1); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); g.lineWidth = 3.4; g.strokeStyle = '#b98355'; g.stroke(); g.beginPath(); g.moveTo(-r * 0.1, 0); g.lineTo(r * 0.3, -r * 0.5); g.lineWidth = 5; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2; g.strokeStyle = '#b98355'; g.stroke(); break;
    case 'pebble': g.beginPath(); g.ellipse(0, 0, r, r * 0.72, 0, 0, 7); fs('#cdc3c0'); g.beginPath(); g.ellipse(-r * 0.3, -r * 0.25, r * 0.28, r * 0.14, -0.4, 0, 7); g.fillStyle = 'rgba(255,255,255,0.55)'; g.fill(); break;
    case 'cup': g.beginPath(); g.arc(r * 0.95, 0, r * 0.38, -1.2, 1.2); g.lineWidth = 5; g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(0, 0, r * 0.82, 0, 7); fs('#fff1e0'); g.beginPath(); g.arc(0, 0, r * 0.58, 0, 7); fs('#a7794f'); g.beginPath(); g.ellipse(-r * 0.2, -r * 0.2, r * 0.18, r * 0.08, -0.6, 0, 7); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fill(); break;
    case 'plate': g.beginPath(); g.arc(0, 0, r, 0, 7); fs('#fff6ea'); g.beginPath(); g.arc(0, 0, r * 0.66, 0, 7); g.lineWidth = 1.4; g.strokeStyle = 'rgba(82,60,75,0.45)'; g.stroke(); break;
    case 'cutlery': g.beginPath(); g.rect(-r, -r * 0.1, r * 1.1, r * 0.2); fs('#d9dde3'); g.beginPath(); g.ellipse(r * 0.25, 0, r * 0.2, r * 0.3, 0, 0, 7); fs('#d9dde3'); for (const o of [-0.22, 0, 0.22]) { g.beginPath(); g.rect(r * 0.25, (o - 0.04) * r, r * 0.7, r * 0.08); fs('#d9dde3'); } break;
    case 'donutbox': g.beginPath(); g.rect(-r * 0.9, -r * 0.7, r * 1.8, r * 1.4); fs('#f6a8c6'); g.beginPath(); g.rect(-r * 0.9, -r * 0.7, r * 1.8, r * 0.3); fs('#fff1f6'); g.beginPath(); g.arc(0, r * 0.12, r * 0.3, 0, 7); g.fillStyle = '#ffd89a'; g.fill(); g.stroke(); break;
    case 'napkin': g.beginPath(); g.rect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6); fs('#fff5f0'); g.beginPath(); g.moveTo(-r * 0.8, -r * 0.1); g.lineTo(r * 0.8, -r * 0.1); g.lineWidth = 1.4; g.strokeStyle = 'rgba(240,120,150,0.7)'; g.stroke(); break;
    case 'ring': g.beginPath(); g.arc(0, 0, r * 0.8, 0, 7); g.lineWidth = 6; g.strokeStyle = 'rgba(120,70,40,0.5)'; g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(0, 0, r * 0.8, 0.3, 5.9); g.strokeStyle = 'rgba(80,45,30,0.5)'; g.stroke(); break;
    case 'syrup': g.beginPath(); A_rrp(g, -r * 0.5, -r * 0.6, r, r * 1.3, r * 0.3); fs('#c9742a'); g.beginPath(); A_rrp(g, -r * 0.28, -r * 0.95, r * 0.56, r * 0.4, 3); fs('#ffe0a0'); g.beginPath(); g.rect(-r * 0.4, -r * 0.1, r * 0.8, r * 0.45); g.fillStyle = '#fff3d6'; g.fill(); break;
    case 'butter': g.beginPath(); A_rrp(g, -r * 0.9, -r * 0.5, r * 1.8, r, 4); fs('#ffe27a'); g.beginPath(); g.moveTo(-r * 0.7, -r * 0.3); g.lineTo(r * 0.4, -r * 0.3); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,0.7)'; g.stroke(); break;
    case 'berry': g.beginPath(); g.arc(0, 0, r * 0.7, 0, 7); fs('#b8456f'); g.beginPath(); g.arc(-r * 0.22, -r * 0.2, r * 0.16, 0, 7); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fill(); g.beginPath(); g.ellipse(0, -r * 0.7, r * 0.3, r * 0.14, 0.2, 0, 7); fs('#5fb24a'); break;
  }
  g.restore();
}
function A_rrp(g, x, y, w, h, r) { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// Bakes the whole-screen table (CSS px space, scaled by sc) and a transparent "lip" layer; margins = [{x,y,w,h,side}] outside the logical canvas; board = the board rect in CSS px.
export function renderTable(theme, world, seedStr, cw, ch, sc, margins, board) {
  const th = THEMES[theme % THEMES.length];
  const mk = () => { const c = makeCanvas(Math.max(1, Math.round(cw * sc)), Math.max(1, Math.round(ch * sc))); const g = c.getContext('2d'); g.scale(sc, sc); return [c, g]; };
  const [bd, g] = mk(), [lip, lg] = mk();
  let sd = 17; for (let i = 0; i < seedStr.length; i++) sd = (sd * 31 + seedStr.charCodeAt(i)) % 2147483647; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  g.fillStyle = shade(th.a, -0.12); g.fillRect(0, 0, cw, ch); // theme ground, 12 % darker
  const nN = Math.min(2600, Math.round(cw * ch / 40)); for (let i = 0; i < nN; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(60,30,40,0.05)'; g.fillRect(rnd() * cw, rnd() * ch, 1.5, 1.5); } // ~2 % noise
  const fr = (inf, a) => { A_rrp(g, board.x - inf, board.y - inf + 2, board.w + inf * 2, board.h + inf * 2, 10 + inf); g.fillStyle = `rgba(70,35,50,${a})`; g.fill(); };
  g.beginPath(); fr(10, 0.06); g.beginPath(); fr(8, 0.07); g.beginPath(); fr(6, 0.08); g.beginPath(); fr(4, 0.1); // a 6 px baked drop shadow around the frame (HUD side too)
  const kinds = TABLE_SETS[world] || TABLE_SETS[1];
  let n = 0;
  for (const m of margins) {
    if (m.side === 'L' || m.side === 'R') {
      if (m.w < 24) continue;
      const r = Math.max(12, Math.min(42, m.w * 0.6)), cnt = Math.max(1, Math.min(4, Math.floor(m.h / (r * 3.2))));
      for (let i = 0; i < cnt; i++) {
        const cy = m.y + (i + 0.5 + (rnd() - 0.5) * 0.4) * m.h / cnt, kind = kinds[n++ % kinds.length], rot = (rnd() - 0.5) * 1.4;
        const inward = i % 2 === 0, cx = m.side === 'L' ? (inward ? m.w + 4 - r * 0.9 : m.w * 0.4) : (inward ? m.x - 4 + r * 0.9 : m.x + m.w * 0.6);
        drawTableProp(g, kind, cx, cy, r, rot, true);
        if (inward) { lg.save(); lg.beginPath(); if (m.side === 'L') lg.rect(m.w, cy - r * 1.4, 4, r * 2.8); else lg.rect(m.x - 4, cy - r * 1.4, 4, r * 2.8); lg.clip(); drawTableProp(lg, kind, cx, cy, r, rot, false); lg.restore(); } // a lip 4 px over the board's rim (the rim is 5 px wide: never a path tile or a pad)
      }
    } else {
      if (m.h < 24) continue;
      const r = Math.max(9, Math.min(34, (m.h - 6) * 0.45)), cnt = Math.max(1, Math.floor(m.w / (r * 4)));
      for (let i = 0; i < cnt; i++) { const cx = m.x + (i + 0.5 + (rnd() - 0.5) * 0.4) * m.w / cnt, cy = m.side === 'T' ? m.y + m.h - 6 - r - rnd() * Math.max(0, m.h - 12 - 2 * r) : m.y + 6 + r + rnd() * Math.max(0, m.h - 12 - 2 * r); drawTableProp(g, kinds[n++ % kinds.length], cx, cy, r, (rnd() - 0.5) * 1.4, true); }
    }
  }
  return { bd, lip, props: n };
}
