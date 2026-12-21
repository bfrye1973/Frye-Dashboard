// Pure helpers for the 4h SMI pane (tested in dashboardSmiPaneModel.test.js).

/** Feed bars -> each contract's own price (price − adjustment), sorted, de-duplicated. Bars without an adjustment pass through. */
export function rawContractBars(feed = []) {
  const seen = new Set();
  return feed
    .map((b) => {
      const adj = Number(b.adjustment) || 0;
      return { time: Number(b.time), open: b.open - adj, high: b.high - adj, low: b.low - adj, close: b.close - adj };
    })
    .filter((b) => Number.isFinite(b.time) && b.time > 0 && [b.open, b.high, b.low, b.close].every(Number.isFinite))
    .sort((a, b) => a.time - b.time)
    .filter((b) => (seen.has(b.time) ? false : seen.add(b.time)));
}

/** Make the SMI pane show the same time window as the main chart, with the same right-scale width so the times line up. */
export function syncTimeRange(main, pane) {
  if (!main || !pane) return false;
  let range = null;
  try { range = main.timeScale().getVisibleRange(); } catch { range = null; }
  if (!range || range.from == null || range.to == null) return false;
  try { pane.timeScale().setVisibleRange({ from: range.from, to: range.to }); } catch { return false; }
  try {
    const w = main.priceScale("right").width();
    if (Number.isFinite(w) && w > 0) pane.applyOptions({ rightPriceScale: { minimumWidth: w } });
  } catch { /* width not ready yet */ }
  return true;
}
