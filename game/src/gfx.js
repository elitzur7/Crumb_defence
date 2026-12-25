// v0.8.14: DOM-free graphics helpers for DPR caps, ant hue, map culling, and Low Graphics.
export const MAPVIEW = { top: 194, bottom: 654 };
export const DPR_CAP = 3;
export const DPR_CAP_LOW = 2; // Low Graphics: cap at 2 (not 1.5)
export const SPRITE_CACHE_BUDGET = 20 * 1024 * 1024; // ~20 MB LRU / byte budget
export const MAP_NODE_PAD = 56; // node radius + stars + label so a partly visible node still draws

export function lowGraphicsOn(settings) {
  return !!(settings && settings.lowGraphics);
}

export function canvasDpr(devicePixelRatio, lowGraphics) {
  const cap = lowGraphics ? DPR_CAP_LOW : DPR_CAP;
  return Math.min(devicePixelRatio || 1, cap);
}

export function antPlayHue(type, id, lowGraphics) {
  if (lowGraphics) return 0;
  const vary = type === 'worker' || type === 'small' || type === 'flyer' || type === 'black_worker' || type === 'black_small' || type === 'black_flyer';
  return vary && !String(type).startsWith('black_') ? ((id * 17) % 11) - 5 : 0;
}

export function mapNodeInView(sy, view = MAPVIEW, pad = MAP_NODE_PAD) {
  return sy >= view.top - pad && sy <= view.bottom + pad;
}

export function battleFxCap(speed, lowGraphics) {
  if (lowGraphics) return speed >= 4 ? 100 : 140;
  return speed >= 4 ? 220 : 300;
}
