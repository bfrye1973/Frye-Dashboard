// Keeps canvas overlays glued to their prices when the chart is zoomed, panned or rescaled.
//
// Why: lightweight-charts v4 has no event for PRICE-scale (vertical) changes. Overlays that redraw only on
// subscribeVisibleLogicalRangeChange draw with the OLD price scale (the event fires before autoscale has
// recomputed the y-range for the new bars), and never redraw when autoscale, a price-axis drag or a resize
// changes the y-range afterwards — so zones end up drawn at the wrong prices.
//
// Fix: one cheap requestAnimationFrame loop per overlay that checks where two reference prices land on screen
// (plus the container size) and redraws whenever that changes. No redraw when nothing moved.
export function watchPriceScale({ priceSeries, container, onChange, refLow = 1000, refHigh = 9000 }) {
  let raf = 0, stopped = false, last = "";
  const tick = () => {
    if (stopped) return;
    let key = "";
    try {
      const a = priceSeries?.priceToCoordinate?.(refLow);
      const b = priceSeries?.priceToCoordinate?.(refHigh);
      key = `${a}|${b}|${container?.clientWidth || 0}|${container?.clientHeight || 0}`;
    } catch { key = ""; }
    if (key && key !== last) {
      last = key;
      try { onChange(); } catch (e) { console.warn("[priceScaleWatch] redraw failed:", e); }
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => { stopped = true; if (raf) cancelAnimationFrame(raf); };
}

/** Defer a draw to the next frame (after the chart has applied the new range + autoscale). */
export function nextFrame(fn) {
  let raf = 0;
  return () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; fn(); }); };
}
