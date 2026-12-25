// Pure helpers for the ES Master strategy trades overlay (owner Dec 25 2026). Research only.

export const EXIT_COLORS = { P1: "#22c55e", P2: "#4ade80", STOP: "#ef4444", BAND_EXIT: "#facc15", EMA20_EXIT: "#38bdf8", EMA10_EXIT: "#38bdf8", END: "#94a3b8" };
export const EXIT_LABELS = { P1: "P1", P2: "P2", STOP: "stop", BAND_EXIT: "line color", EMA20_EXIT: "20 EMA", EMA10_EXIT: "10 EMA", END: "end" };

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

/** Pick the version for the chart timeframe: 30m -> "30m", everything else -> "1h". */
export function versionFor(timeframe) {
  return String(timeframe || "").toLowerCase() === "30m" ? "30m" : "1h";
}

export function barTimes(bars = []) {
  return bars.map((b) => toSec(b.time)).filter(Number.isFinite).sort((a, b) => a - b);
}
