// Pure helpers for the ES Master strategy trades overlay (owner Dec 25 2026). Research only.

export const EXIT_COLORS = { P1: "#22c55e", P2: "#4ade80", STOP: "#ef4444", TRAIL: "#a78bfa", BE: "#9ca3af", FLIP: "#f59e0b", MIDLINE: "#22c55e", BAND_EXIT: "#facc15", EMA20_EXIT: "#38bdf8", EMA10_EXIT: "#38bdf8", END: "#94a3b8" };
export const EXIT_LABELS = { P1: "P1", P2: "P2", STOP: "stop", TRAIL: "profit lock", BE: "breakeven", FLIP: "colour flip", MIDLINE: "runner at midline", BAND_EXIT: "line color", EMA20_EXIT: "20 EMA", EMA10_EXIT: "10 EMA", END: "end" };

const toSec = (t) => { const n = Number(t); return n > 1e11 ? Math.floor(n / 1000) : n; };

/** Fractional bar position of time t (seconds) among bar times (seconds, oldest first); extrapolates past the ends. */
export function barPosition(times, t, stepSec = 600) {
  const n = times.length;
  if (!n) return null;
  if (t <= times[0]) return -(times[0] - t) / stepSec;
  if (t >= times[n - 1]) return n - 1 + (t - times[n - 1]) / stepSec;
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (times[m] <= t) lo = m; else hi = m; }
  return lo + (t - times[lo]) / Math.max(1, times[hi] - times[lo]);
}

/** Trades whose life (entry → last exit) overlaps the visible window [from, to] (seconds). */
export function visibleTrades(trades = [], from, to) {
  return trades.filter((tr) => {
    const end = Math.max(tr.t, ...(tr.exits || []).map((x) => x[2]));
    return end >= from && tr.t <= to;
  });
}

/** Strategy 2 test (owner Dec 28 2026): the 10m chart shows the "buy on the 10-minute reading" version,
 *  every other timeframe shows the "buy at the 30-minute close" version. */
export function versionFor(timeframe = "30m") {
  return String(timeframe).toLowerCase() === "10m" ? "s2_10m" : "s2_30m";
}

export function barTimes(bars = []) {
  return bars.map((b) => toSec(b.time)).filter(Number.isFinite).sort((a, b) => a - b);
}

export const RESULT_COLORS = { WIN: "#16a34a", LOSS: "#dc2626", EVEN: "#9ca3af" };
export const RESULT_WORDS = { WIN: "WIN", LOSS: "LOSS", EVEN: "EVEN" };

/** Judged after costs, the same as the $ shown (fixes "WIN −$7"). WIN if the trade made more than 0.5 pt after costs, LOSS if it lost more than 0.5 pt, else EVEN. */
export function resultOf(tr) {
  const p = netPts(tr);
  return p > 0.5 ? "WIN" : p < -0.5 ? "LOSS" : "EVEN";
}

/** Points to MES dollars ($5 per point), e.g. +236 -> "+$1,180". */
export function dollars(pts) {
  const d = Math.round((Number(pts) || 0) * 5);
  return `${d < 0 ? "−" : "+"}$${Math.abs(d).toLocaleString("en-US")}`;
}

/** Points after costs: the backtest charges 1 pt per contract (round turn). */
export const COST_PTS_PER_CONTRACT = 1;
export function netPts(tr) {
  return (Number(tr?.pts) || 0) - (Number(tr?.qty) || 0) * COST_PTS_PER_CONTRACT;
}

export function tally(trades = []) {
  const out = { win: 0, loss: 0, even: 0, pts: 0 };
  trades.forEach((tr) => { const r = resultOf(tr); if (r === "WIN") out.win += 1; else if (r === "LOSS") out.loss += 1; else out.even += 1; out.pts += netPts(tr); });
  return out;
}

/** Exits grouped by time, price and reason: [{ n, price, t, label, pts }] (pts per contract, short or long). */
export function exitGroups(tr) {
  const m = new Map();
  (tr?.exits || []).forEach(([, price, t, label]) => {
    const k = `${t}|${price}|${label}`;
    const g = m.get(k) || { n: 0, price, t, label, pts: (tr.side === "LONG" ? price - tr.entry : tr.entry - price) };
    g.n += 1; m.set(k, g);
  });
  return [...m.values()].sort((a, b) => a.t - b.t);
}
