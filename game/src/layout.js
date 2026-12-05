// Screen fit. Meta screens (map, cards, shop) keep a 56 px tab bar at the bottom of the visible viewport.
// Battle, prep, and the results screen use the full design height in the space above the bottom inset.
export function screenLayout({ cw, ch, insetB = 0, insetT = 0, meta = false, W = 400, H = 800, metaH = 660, barH = 56 } = {}) {
  const barTop = ch - barH - insetB;
  if (meta) {
    const availH = Math.max(100, ch - (barH + insetB));
    const scale = Math.min(cw / W, availH / metaH);
    const offX = (cw - W * scale) / 2;
    const offY = (availH - metaH * scale) / 2;
    return { scale, offX, offY, barTop, availH, contentBottom: offY + metaH * scale };
  }
  const availH = Math.max(100, ch - insetB - insetT);
  const scale = Math.min(cw / W, availH / H);
  const offX = (cw - W * scale) / 2;
  const offY = insetT + (availH - H * scale) / 2;
  return { scale, offX, offY, barTop, availH, contentBottom: offY + H * scale };
}
