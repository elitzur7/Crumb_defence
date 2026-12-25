// Painterly sprite / atlas pipeline for World 1 and later art drops.
// Add a remaining World 1 sprite by dropping a WebP/PNG in img/ and adding one manifest row.
// Single sprites and 1024px atlases (max 2048px) are both supported. Missing or still-loading
// art falls back to the existing procedural Canvas 2D drawing.

export const ATLAS_STD = 1024;
export const ATLAS_MAX = 2048;
export const WORLD1_THEME_INDEXES = [0, 1, 2, 3];
export const PATH_GROUND_MIN = 1.6;

// Moosie stays on its existing PNG path. Every World 1 tower now has a painterly idle sprite.
export const PAINTERLY_MANIFEST = {
  version: 1,
  ants: {
    worker: {
      id: 'worker',
      kind: 'ant',
      src: './img/w1-worker-ant.webp',
      anchor: { x: 0.4345, y: 0.9922 },
      scale: 1,
      playH: 36,
      bookH: 46,
      facing: 1,
      shadow: { rx: 15, ry: 4.6, a: 0.22 },
      motion: 'walk',
      poses: [
        { src: './img/w1-worker-ant.webp', anchor: { x: 0.4345, y: 0.9922 } },
        { src: './img/w1-worker-walk-b.webp', anchor: { x: 0.5197, y: 0.9878 } },
      ],
      carrySrc: './img/w1-worker-carry.webp',
      carryAnchor: { x: 0.4607, y: 0.9892 },
      carryScale: 1.344,
    },
    small: {
      id: 'small',
      kind: 'ant',
      src: './img/w1-scout-ant.webp',
      anchor: { x: 0.4158, y: 0.9988 },
      scale: 1,
      playH: 26,
      bookH: 34,
      facing: 1,
      shadow: { rx: 11, ry: 3.6, a: 0.2 },
      motion: 'walk',
      poses: null,
    },
    flyer: {
      id: 'flyer',
      kind: 'ant',
      src: './img/w1-flyer-ant.webp',
      anchor: { x: 0.4179, y: 0.9949 },
      scale: 1,
      playH: 38,
      bookH: 48,
      facing: 1,
      flying: true,
      shadow: { rx: 13, ry: 3.8, a: 0.16 },
      motion: 'fly',
      poses: null,
    },
    queen: {
      id: 'queen',
      kind: 'ant',
      src: './img/w1-queen-ant.webp',
      anchor: { x: 0.46, y: 0.9992 },
      scale: 1,
      playH: 72,
      bookH: 78,
      facing: 1,
      shadow: { rx: 24, ry: 6.2, a: 0.24 },
      motion: 'walk',
      poses: null,
    },
  },
  towers: {
    slingshot: {
      id: 'slingshot',
      kind: 'tower',
      src: './img/w1-slingshot.webp',
      anchor: { x: 0.4884, y: 0.994 },
      scale: 1,
      playH: 54,
      bookH: 56,
      facing: 1,
      ownBase: true,
      shadow: { rx: 18, ry: 5.6, a: 0.24 },
      motion: 'tower',
      poses: [
        { id: 'idle', src: './img/w1-slingshot.webp', anchor: { x: 0.4884, y: 0.994 } },
        { id: 'pulled', src: './img/w1-slingshot-pulled.webp', anchor: { x: 0.4944, y: 0.9921 }, scale: 1.29 },
        { id: 'fired', src: './img/w1-slingshot-fired.webp', anchor: { x: 0.4912, y: 0.9921 }, scale: 1.311 },
      ],
    },
    spray: {
      id: 'spray',
      kind: 'tower',
      src: './img/w1-spray.webp',
      anchor: { x: 0.4991, y: 0.9949 },
      scale: 1,
      playH: 56,
      bookH: 58,
      facing: 1,
      ownBase: true,
      shadow: { rx: 20, ry: 5.6, a: 0.24 },
      motion: 'tower',
      muzzle: { x: 0.442, y: 0.078 },
      poses: null,
    },
    laser: {
      id: 'laser',
      kind: 'tower',
      src: './img/w1-laser.webp',
      anchor: { x: 0.503, y: 0.9973 },
      scale: 1,
      playH: 72,
      bookH: 76,
      facing: 1,
      ownBase: true,
      shadow: { rx: 21, ry: 5.8, a: 0.24 },
      motion: 'tower',
      muzzle: { x: 0.858, y: 0.012 },
      poses: null,
    },
    sound: {
      id: 'sound',
      kind: 'tower',
      src: './img/w1-sound.webp',
      anchor: { x: 0.4947, y: 0.9935 },
      scale: 1,
      playH: 48,
      bookH: 52,
      facing: 1,
      ownBase: true,
      shadow: { rx: 22, ry: 6, a: 0.24 },
      motion: 'tower',
      poses: null,
    },
  },
};

export function painterlyAnt(type) {
  return (PAINTERLY_MANIFEST.ants && PAINTERLY_MANIFEST.ants[type]) || null;
}
export function painterlyTower(type) {
  return (PAINTERLY_MANIFEST.towers && PAINTERLY_MANIFEST.towers[type]) || null;
}
export function hasPainterlyAnt(type) { return !!painterlyAnt(type); }
export function hasPainterlyTower(type) { return !!painterlyTower(type); }

export function resolveArt(kind, id, ready = false) {
  const entry = kind === 'tower' ? painterlyTower(id) : painterlyAnt(id);
  if (!entry) return { mode: 'fallback', reason: 'missing', entry: null };
  if (!ready) return { mode: 'fallback', reason: 'loading', entry };
  return { mode: 'painterly', reason: 'ready', entry };
}

export function poseCount(entry) {
  if (!entry) return 0;
  if (Array.isArray(entry.poses) && entry.poses.length) return entry.poses.length;
  return 1;
}

export function pickPoseIndex(entry, phase = 0, opt = {}) {
  const n = poseCount(entry);
  if (n <= 1 || opt.lowGraphics || opt.reduced) return 0;
  const p = ((phase % 1) + 1) % 1;
  return Math.min(n - 1, Math.floor(p * n));
}

export function poseSource(entry, phase = 0, opt = {}) {
  if (!entry) return null;
  if (Array.isArray(entry.poses) && entry.poses.length) return entry.poses[pickPoseIndex(entry, phase, opt)];
  return entry;
}

export function hasPainterlyCarry(type) {
  const entry = painterlyAnt(type);
  return !!(entry && entry.carrySrc);
}

// Battle slingshot: pulled while winding up / reloading, fired during recoil, idle otherwise.
// Cards, Shop, icons, and Low Graphics stay on the idle pose.
export function towerPoseIndex(entry, tw = null, opt = {}) {
  if (!entry || !Array.isArray(entry.poses) || entry.poses.length < 2) return 0;
  if (opt.icon || opt.lowGraphics || !tw) return 0;
  if (entry.id !== 'slingshot') return 0;
  if (tw.fireFx > 0) return Math.min(2, entry.poses.length - 1);
  if (tw.cd > 0) return 1;
  return 0;
}

export function validateAtlasSize(w, h) {
  const W = w || 0, H = h || 0;
  if (W <= 0 || H <= 0) return { ok: false, reason: 'empty' };
  if (W > ATLAS_MAX || H > ATLAS_MAX) return { ok: false, reason: 'over-max' };
  return { ok: true, std: W <= ATLAS_STD && H <= ATLAS_STD };
}

export function spriteDrawSize(entry, play = false, pose = null) {
  if (!entry) return { w: 0, h: 0 };
  const src = pose || poseSource(entry, 0) || entry;
  const h = (play ? entry.playH : entry.bookH) * (entry.scale || 1) * ((src && src.scale) || 1);
  const sw = (src.frame && src.frame.w) || src.natW || entry.natW || 1;
  const sh = (src.frame && src.frame.h) || src.natH || entry.natH || 1;
  const aspect = sw / Math.max(1, sh);
  return { w: h * aspect, h };
}

// Local muzzle offset from the tower origin, after play/book scale and facing flip.
export function painterlyFxOrigin(type, x, y, aim = -0.6, play = true) {
  const entry = painterlyTower(type);
  if (!entry || !entry.muzzle) return { x, y };
  const face = Math.cos(aim) >= 0 ? 1 : -1;
  const size = spriteDrawSize(entry, play);
  return {
    x: x + (entry.muzzle.x - entry.anchor.x) * size.w * face,
    y: y + (entry.muzzle.y - entry.anchor.y) * size.h,
  };
}

// Card icons clip a short window above the tower origin. Tall / own-base painterly
// towers are scaled and recentred so the full sprite stays inside with padding.
export const PAINTERLY_ICON_BOX = { w: 50, h: 52, padX: 5, padTop: 6, padBot: 5, feetY: 15 };

export function painterlyIconFit(entry, box = PAINTERLY_ICON_BOX) {
  const src = poseSource(entry, 0) || entry || {};
  const sw = (src.frame && src.frame.w) || src.natW || (entry && entry.natW) || 566;
  const sh = (src.frame && src.frame.h) || src.natH || (entry && entry.natH) || 750;
  const aspect = sw / Math.max(1, sh);
  const anchorX = (entry && entry.anchor && entry.anchor.x) || 0.5;
  const anchorY = (entry && entry.anchor && entry.anchor.y) || 0.99;
  const shadowRy = (entry && entry.shadow && entry.shadow.ry) || 5;
  const topLimit = -box.h / 2 + box.padTop;
  const botLimit = box.h / 2 - box.padBot;
  const shadow = Math.max(2.5, shadowRy * 0.7);
  const feetY = Math.min(box.feetY, botLimit - shadow);
  const maxH = Math.min(box.h - box.padTop - box.padBot, (feetY - topLimit) / Math.max(anchorY, 0.01));
  const maxW = box.w - box.padX * 2;
  let h = maxH;
  let w = h * aspect;
  if (w > maxW) { w = maxW; h = w / Math.max(aspect, 0.01); }
  const top = feetY - h * anchorY;
  const bottom = feetY + shadow;
  const dx = (anchorX - 0.5) * w;
  return { w, h, feetY, top, bottom, aspect, dx, box };
}

export function painterlyIconFits(fit) {
  const box = fit.box || PAINTERLY_ICON_BOX;
  const halfW = box.w / 2, topLimit = -box.h / 2 + box.padTop, botLimit = box.h / 2 - box.padBot;
  return fit.top >= topLimit - 1e-6 && fit.bottom <= botLimit + 1e-6 && fit.w / 2 <= halfW - box.padX + 1e-6;
}

export function walkMotion(phase, opt = {}) {
  if (opt.lowGraphics || opt.reduced) return { bob: 0, tilt: 0, sx: 1, sy: 1 };
  const P = phase * Math.PI * 2;
  const hop = Math.abs(Math.sin(P));
  return {
    bob: -hop * (opt.play ? 1.15 : 1.6),
    tilt: Math.sin(P) * (opt.play ? 0.045 : 0.06),
    sx: 1 + hop * 0.035,
    sy: 1 - hop * 0.045,
  };
}

export function flyMotion(phase, opt = {}) {
  if (opt.lowGraphics || opt.reduced) return { bob: 0, tilt: 0, sx: 1, sy: 1 };
  const P = phase * Math.PI * 2;
  return {
    bob: Math.sin(P) * (opt.play ? 1.7 : 2.3),
    tilt: Math.sin(P * 0.5) * (opt.play ? 0.028 : 0.04),
    sx: 1 + Math.sin(P * 2) * 0.018,
    sy: 1 - Math.sin(P * 2) * 0.014,
  };
}

export function antMotion(entry, phase, opt = {}) {
  return entry && entry.motion === 'fly' ? flyMotion(phase, opt) : walkMotion(phase, opt);
}

export function towerMotion(t, tw, opt = {}) {
  const low = !!opt.lowGraphics, reduced = !!opt.reduced;
  const fx = tw && tw.fireFx > 0 ? tw.fireFx : 0;
  const aim = tw && tw.aim != null ? tw.aim : (opt.aim != null ? opt.aim : -0.6);
  const face = Math.cos(aim) >= 0 ? 1 : -1;
  if (low && !(fx > 0)) return { bob: 0, tilt: 0, sx: 1, sy: 1, face, recoil: 0 };
  const idle = reduced || low ? 0 : Math.sin((t || 0) * Math.PI * 2 / 2.4 + ((tw && tw.id) || 0) * 0.83);
  const recoil = fx > 0 ? Math.min(1, fx / 0.12) : 0;
  return {
    bob: idle * 1.15 - recoil * 1.4,
    tilt: (reduced ? 0 : Math.sin(aim) * 0.05) + recoil * 0.04 * face,
    sx: 1 + recoil * 0.08,
    sy: 1 - recoil * 0.07,
    face,
    recoil,
  };
}

export function wcagChannel(v) {
  v /= 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}
export function wcagLum(hex) {
  let c = String(hex || '').replace('#', '');
  if (c.length === 3) c = c.split('').map((x) => x + x).join('');
  const n = parseInt(c, 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.2126 * wcagChannel(r) + 0.7152 * wcagChannel(g) + 0.0722 * wcagChannel(b);
}
export function contrastRatio(a, b) {
  const L1 = wcagLum(a), L2 = wcagLum(b);
  const hi = Math.max(L1, L2), lo = Math.min(L1, L2);
  return (hi + 0.05) / (lo + 0.05);
}
export function pathGroundContrast(theme) {
  if (!theme || !theme.trail || !theme.a || !theme.b) return 0;
  return Math.min(contrastRatio(theme.trail, theme.a), contrastRatio(theme.trail, theme.b));
}
export function world1PathGroundReport(themes) {
  return WORLD1_THEME_INDEXES.map((i) => {
    const th = themes[i];
    const ratio = pathGroundContrast(th);
    return { theme: i, name: th && th.name, ratio: +ratio.toFixed(3), ok: ratio >= PATH_GROUND_MIN };
  });
}

export function shouldBakeTowerIcon(type, ready) {
  if (type === 'moosie') return !!ready;
  if (hasPainterlyTower(type)) return !!ready;
  return true;
}

export function createAsyncIconCache() {
  const store = new Map();
  return {
    get(key, ready, bake) {
      if (!ready) return { cached: false, value: bake() };
      if (store.has(key)) return { cached: true, value: store.get(key) };
      const value = bake();
      store.set(key, value);
      return { cached: true, value };
    },
    invalidate(key) { if (key) store.delete(key); else store.clear(); },
    size() { return store.size; },
  };
}

// ---------------- runtime loader (no-ops in node) ----------------
const images = new Map();
const readyListeners = [];
let preloadStarted = false;

export function onPainterlyReady(fn) { if (typeof fn === 'function') readyListeners.push(fn); }
function emitReady(id) { for (const fn of readyListeners) try { fn(id); } catch (e) { /* listener errors stay local */ } }

function poseEntry(entry, poseIdx = 0) {
  if (entry && Array.isArray(entry.poses) && entry.poses[poseIdx]) return entry.poses[poseIdx];
  return entry;
}

function carryPose(entry) {
  if (!entry || !entry.carrySrc) return null;
  if (!entry._carryPose) {
    entry._carryPose = {
      src: entry.carrySrc,
      anchor: entry.carryAnchor || entry.anchor,
      scale: entry.carryScale || 1,
      carry: true,
    };
  }
  return entry._carryPose;
}

function imageKey(entry, poseIdx = 0) {
  const src = poseIdx === 'carry' ? carryPose(entry) : poseEntry(entry, poseIdx);
  const frame = src && src.frame;
  return (src && (src.src || src.atlas) || entry.src || '') + '#' + poseIdx + (frame ? `:${frame.x},${frame.y},${frame.w},${frame.h}` : '');
}

function loadOne(entry, poseIdx = 0) {
  if (!entry || typeof Image === 'undefined') return null;
  const key = imageKey(entry, poseIdx);
  let rec = images.get(key);
  if (rec) return rec;
  const src = (poseIdx === 'carry' ? carryPose(entry) : poseEntry(entry, poseIdx)) || entry;
  const url = src.atlas || src.src || entry.src;
  rec = { key, url, img: null, ready: false, failed: false, natW: 0, natH: 0, frame: src.frame || null, pose: src };
  images.set(key, rec);
  const img = new Image();
  rec.img = img;
  img.onload = () => {
    rec.natW = img.naturalWidth; rec.natH = img.naturalHeight;
    const atlas = !!(src.atlas || entry.atlas);
    if (atlas) {
      const chk = validateAtlasSize(rec.natW, rec.natH);
      if (!chk.ok) { rec.failed = true; rec.ready = false; return; }
    }
    rec.ready = true;
    src.natW = rec.frame ? rec.frame.w : rec.natW;
    src.natH = rec.frame ? rec.frame.h : rec.natH;
    if (poseIdx === 0) {
      entry.natW = src.natW;
      entry.natH = src.natH;
    }
    emitReady(entry.id);
  };
  img.onerror = () => { rec.failed = true; rec.ready = false; emitReady(entry.id); };
  img.src = url;
  return rec;
}

export function preloadPainterly() {
  if (preloadStarted || typeof Image === 'undefined') return;
  preloadStarted = true;
  for (const entry of Object.values(PAINTERLY_MANIFEST.ants)) {
    const n = poseCount(entry);
    for (let i = 0; i < n; i++) loadOne(entry, i);
    if (entry.carrySrc) loadOne(entry, 'carry');
  }
  for (const entry of Object.values(PAINTERLY_MANIFEST.towers)) {
    const n = poseCount(entry);
    for (let i = 0; i < n; i++) loadOne(entry, i);
  }
}

export function painterlyCarryReady(type) {
  const entry = painterlyAnt(type);
  if (!entry || !entry.carrySrc || typeof Image === 'undefined') return false;
  preloadPainterly();
  const rec = loadOne(entry, 'carry');
  return !!(rec && rec.ready);
}

export function painterlyRecord(kind, id, phase = 0, opt = {}) {
  const entry = kind === 'tower' ? painterlyTower(id) : painterlyAnt(id);
  if (!entry) return null;
  preloadPainterly();
  if (kind === 'ant' && opt.carrying && entry.carrySrc) {
    const carry = loadOne(entry, 'carry');
    if (carry && carry.ready) return carry;
  }
  const idx = kind === 'tower' ? towerPoseIndex(entry, opt.tw, opt) : pickPoseIndex(entry, phase, opt);
  return loadOne(entry, idx);
}

export function painterlyReady(kind, id) {
  const entry = kind === 'tower' ? painterlyTower(id) : painterlyAnt(id);
  if (!entry) return false;
  if (typeof Image === 'undefined') return false;
  const n = poseCount(entry);
  for (let i = 0; i < n; i++) {
    const rec = loadOne(entry, i);
    if (!rec || !rec.ready) return false;
  }
  return true;
}

export function clearPainterlyRuntime() {
  images.clear();
  preloadStarted = false;
}

export function drawContactShadow(ctx, x, y, shadow, lowGraphics) {
  if (!shadow) return;
  const rx = shadow.rx || 14, ry = shadow.ry || 4.5, a = lowGraphics ? (shadow.a || 0.2) * 0.7 : (shadow.a || 0.2);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / Math.max(rx, 0.01));
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx * 1.15);
  g.addColorStop(0, `rgba(74,40,60,${a * 1.25})`);
  g.addColorStop(0.55, `rgba(74,40,60,${a * 0.85})`);
  g.addColorStop(1, 'rgba(74,40,60,0)');
  ctx.beginPath(); ctx.arc(0, 0, rx * 1.15, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
  ctx.restore();
}

export function blitPainterly(ctx, rec, entry, dw, dh) {
  if (!rec || !rec.ready || !rec.img) return false;
  const fr = rec.frame;
  const anchor = (rec.pose && rec.pose.anchor) || entry.anchor || { x: 0.5, y: 0.99 };
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (fr) ctx.drawImage(rec.img, fr.x, fr.y, fr.w, fr.h, -dw * anchor.x, -dh * anchor.y, dw, dh);
  else ctx.drawImage(rec.img, -dw * anchor.x, -dh * anchor.y, dw, dh);
  return true;
}

export function drawPainterlyAnt(ctx, type, phase = 0, opt = {}) {
  const entry = painterlyAnt(type);
  if (!entry) return false;
  const rec = painterlyRecord('ant', type, phase, opt);
  if (!rec || !rec.ready) return false;
  const play = !!opt.play;
  const pose = rec.pose || entry;
  const size = spriteDrawSize(entry, play, pose);
  const motion = antMotion(entry, phase, { play, lowGraphics: !!opt.lowGraphics, reduced: !!opt.reduced });
  const flying = !!(entry.flying || entry.motion === 'fly');
  ctx.save();
  if (opt.grey) ctx.globalAlpha *= 0.55;
  if (!opt.noShadow) drawContactShadow(ctx, 0, flying ? (play ? 14 : 18) : (play ? 7.5 : 10), entry.shadow, !!opt.lowGraphics);
  ctx.translate(0, motion.bob);
  ctx.rotate(motion.tilt);
  ctx.scale(motion.sx, motion.sy);
  blitPainterly(ctx, rec, entry, size.w, size.h);
  ctx.restore();
  return true;
}

export function drawPainterlyTowerIcon(ctx, type, opt = {}) {
  const entry = painterlyTower(type);
  if (!entry) return false;
  const rec = painterlyRecord('tower', type, 0, { icon: true, lowGraphics: !!opt.lowGraphics });
  if (!rec || !rec.ready) return false;
  const fit = painterlyIconFit(entry);
  const shadow = entry.shadow ? {
    rx: Math.max(10, (entry.shadow.rx || 16) * fit.h / Math.max(entry.bookH || fit.h, 1)),
    ry: Math.max(3.2, (entry.shadow.ry || 5) * 0.72),
    a: entry.shadow.a || 0.22,
  } : null;
  ctx.save();
  if (shadow) drawContactShadow(ctx, 0, fit.feetY, shadow, !!opt.lowGraphics);
  ctx.translate(fit.dx || 0, fit.feetY);
  blitPainterly(ctx, rec, entry, fit.w, fit.h);
  ctx.restore();
  return true;
}

export function drawPainterlyTower(ctx, type, t = 0, tw = null, opt = {}) {
  const entry = painterlyTower(type);
  if (!entry) return false;
  const rec = painterlyRecord('tower', type, 0, { tw, lowGraphics: !!opt.lowGraphics, icon: !tw });
  if (!rec || !rec.ready) return false;
  const play = opt.play !== false && !!tw;
  const pose = rec.pose || entry;
  const size = spriteDrawSize(entry, play || !tw, pose);
  const motion = towerMotion(t, tw, { aim: opt.aim, lowGraphics: !!opt.lowGraphics, reduced: !!opt.reduced });
  ctx.save();
  if (!opt.noShadow) drawContactShadow(ctx, 0, 11, entry.shadow, !!opt.lowGraphics);
  ctx.translate(0, 11 + motion.bob);
  ctx.rotate(motion.tilt);
  ctx.scale(motion.face * motion.sx, motion.sy);
  ctx.translate(0, -11);
  blitPainterly(ctx, rec, entry, size.w, size.h);
  ctx.restore();
  return true;
}
