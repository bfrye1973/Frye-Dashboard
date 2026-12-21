// Pure helpers for the 4h SMI pane (tested in dashboardSmiPaneModel.test.js).
// Owner Dec 20 2026: match TradingView ES1! 4h Stoch MI (48 / 3 / 3, B-ADJ, ETH) and line up under the candles.
// Checked Dec 20 19:33 AZ: back-adjusted 4h candles starting 5 pm CT -> 80.17 / 69.33 vs TradingView 80.35 / 69.57.

const HOUR = 3600;

// US daylight time: 2nd Sunday of March 2:00 local -> 1st Sunday of November 2:00 local.
function nthSunday(year, month, n) {
  const first = new Date(Date.UTC(year, month, 1)).getUTCDay();
  return 1 + ((7 - first) % 7) + 7 * (n - 1);
}
/** Chicago offset from UTC in hours (-5 daylight, -6 standard) at unix time t. */
export function chicagoOffsetHours(t) {
  const y = new Date(t * 1000).getUTCFullYear();
  const start = Date.UTC(y, 2, nthSunday(y, 2, 2), 8) / 1000; // 2:00 CST = 08:00 UTC
  const end = Date.UTC(y, 10, nthSunday(y, 10, 1), 7) / 1000; // 2:00 CDT = 07:00 UTC
  return t >= start && t < end ? -5 : -6;
}

/** Clean feed bars: numbers, sorted, one bar per time. Back-adjusted prices are kept (TradingView B-ADJ). */
export function cleanBars(feed = []) {
  const seen = new Set();
  return feed
    .map((b) => ({ time: Number(b.time), open: +b.open, high: +b.high, low: +b.low, close: +b.close }))
    .filter((b) => Number.isFinite(b.time) && b.time > 0 && [b.open, b.high, b.low, b.close].every(Number.isFinite))
    .sort((a, b) => a.time - b.time)
    .filter((b) => (seen.has(b.time) ? false : seen.add(b.time)));
}

/** 1h ES bars -> 4h candles that start at the 5 pm CT futures open (17, 21, 01, 05, 09, 13 CT), like TradingView. */
export function sessionFourHourBars(hourBars = []) {
  const out = [];
  let cur = null;
  for (const b of cleanBars(hourBars)) {
    const ct = b.time + chicagoOffsetHours(b.time) * HOUR;
    const sinceOpen = (((new Date(ct * 1000).getUTCHours() - 17) % 24) + 24) % 24;
    const start = b.time - (sinceOpen % 4) * HOUR - (b.time % HOUR);
    if (!cur || cur.time !== start) {
      cur = { time: start, open: b.open, high: b.high, low: b.low, close: b.close };
      out.push(cur);
    } else {
      cur.high = Math.max(cur.high, b.high);
      cur.low = Math.min(cur.low, b.low);
      cur.close = b.close;
    }
  }
  return out;
}

/**
 * Put the 4h SMI on the main chart's own candles so it lines up candle for candle (same bar count, same times).
 * Each main candle gets the SMI of the 4h candle it falls in; candles before the first SMI value are blanks.
 */
export function smiOnMainBars(mainBars = [], points = []) {
  const pts = points.filter((p) => Number.isFinite(p.main) && Number.isFinite(p.signal));
  const out = [];
  let j = -1;
  for (const b of mainBars) {
    const t = Number(b?.time);
    if (!Number.isFinite(t)) continue;
    while (j + 1 < pts.length && pts[j + 1].time <= t) j++;
    out.push(j >= 0 ? { time: t, main: pts[j].main, signal: pts[j].signal } : { time: t });
  }
  return out;
}

/** Copy the main chart's visible window (bar positions, including empty space on the right) and right-scale width. */
export function syncLogicalRange(main, pane) {
  if (!main || !pane) return false;
  let range = null;
  try { range = main.timeScale().getVisibleLogicalRange(); } catch { range = null; }
  if (!range || !Number.isFinite(range.from) || !Number.isFinite(range.to)) return false;
  try { pane.timeScale().setVisibleLogicalRange({ from: range.from, to: range.to }); } catch { return false; }
  try {
    const w = main.priceScale("right").width();
    if (Number.isFinite(w) && w > 0) pane.applyOptions({ rightPriceScale: { minimumWidth: w } });
  } catch { /* width not ready yet */ }
  return true;
}
