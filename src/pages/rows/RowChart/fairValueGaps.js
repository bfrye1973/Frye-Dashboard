// src/pages/rows/RowChart/fairValueGaps.js
//
// Fair value gaps (owner Dec 27 2026: "build a separate indicator for fair value gaps ... with that and liquidity
// we can get better answers when the indicator is yellow"). Display only; never a signal, never trades.
//
// A fair value gap is a 3-candle pattern on CLOSED candles:
//   UP gap:   candle 1's high is below candle 3's low  -> the gap is [candle 1 high, candle 3 low]
//   DOWN gap: candle 1's low is above candle 3's high  -> the gap is [candle 3 high, candle 1 low]
// Candle 2 (the middle one) must be a real push in that direction: its body >= MIN_BODY_ATR x ATR(14), with ATR
// taken as of candle 1 (before the push) — the same test as the AMD detector (logic/strategies/amd).
// Gaps smaller than MIN_GAP_PTS are ignored.
// Filling: an UP gap shrinks as later candles trade down into it and is FILLED when a candle's low reaches its
// bottom (mirror for DOWN). The chart works on whatever timeframe is shown.

export const FVG_ATR_PERIOD = 14;
export const FVG_MIN_BODY_ATR = 1.0;
export const FVG_MIN_GAP_PTS = 1.0;

const toSec = (t) => { const n = Number(t); return n > 1e11 ? Math.floor(n / 1000) : n; };

/** ATR(period) as a simple mean of true range, value at each index (null until ready). */
export function atrSeries(bars, period = FVG_ATR_PERIOD) {
  const tr = bars.map((b, i) => (i === 0 ? b.high - b.low : Math.max(b.high - b.low, Math.abs(b.high - bars[i - 1].close), Math.abs(b.low - bars[i - 1].close))));
  const out = new Array(bars.length).fill(null);
  let sum = 0;
  for (let i = 0; i < bars.length; i += 1) {
    sum += tr[i];
    if (i >= period) sum -= tr[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

/**
 * bars: chart candles, oldest first. closedCount: how many of them are closed (default: all but the last).
 * Returns [{ side: "UP"|"DOWN", top, bottom, size, t1, t2, t3, filledAt|null, left: [bottom, top] still open }].
 */
export function findFairValueGaps(bars, { closedCount, minBodyAtr = FVG_MIN_BODY_ATR, minGapPts = FVG_MIN_GAP_PTS, atrPeriod = FVG_ATR_PERIOD } = {}) {
  const b = (Array.isArray(bars) ? bars : []).map((x) => ({ ...x, time: toSec(x.time) }))
    .filter((x) => [x.time, x.open, x.high, x.low, x.close].every(Number.isFinite)).sort((p, q) => p.time - q.time);
  const n = Math.min(b.length, Number.isFinite(closedCount) ? closedCount : b.length - 1);
  if (n < 3) return [];
  const atr = atrSeries(b.slice(0, n), atrPeriod);
  const gaps = [];
  for (let i = 2; i < n; i += 1) {
    const c1 = b[i - 2], c2 = b[i - 1], c3 = b[i], a = atr[i - 2];
    if (a == null) continue;
    const body = Math.abs(c2.close - c2.open);
    if (body < minBodyAtr * a) continue;
    let gap = null;
    if (c2.close > c2.open && c1.high < c3.low) gap = { side: "UP", bottom: c1.high, top: c3.low };
    else if (c2.close < c2.open && c1.low > c3.high) gap = { side: "DOWN", bottom: c3.high, top: c1.low };
    if (!gap || gap.top - gap.bottom < minGapPts) continue;
    gap.size = gap.top - gap.bottom;
    gap.t1 = c1.time; gap.t2 = c2.time; gap.t3 = c3.time;
    gap.filledAt = null; gap.left = [gap.bottom, gap.top];
    for (let j = i + 1; j < n; j += 1) {
      const x = b[j];
      if (gap.side === "UP") {
        if (x.low <= gap.bottom) { gap.filledAt = x.time; gap.left = null; break; }
        if (x.low < gap.left[1]) gap.left = [gap.bottom, x.low];
      } else {
        if (x.high >= gap.top) { gap.filledAt = x.time; gap.left = null; break; }
        if (x.high > gap.left[0]) gap.left = [x.high, gap.top];
      }
    }
    gaps.push(gap);
  }
  return gaps;
}
