// Engine 20 BACKTEST tab — pure helpers (no React, no network). Tested in engine20BacktestModel.test.js.
// Prices: the backtest trades on raw contract prices (ESZ6 before the Dec 13 roll, ESH7 after; Engine 11, Dec 20).
// The chart feed is back-adjusted, so every bar is turned back into its own contract's price: raw = price − adjustment.

const TEN = 600; // seconds

/** Back-adjusted feed bar -> the raw price the dashboard saw that day. */
export function toRawBar(b) {
  const adj = Number(b.adjustment) || 0;
  return { time: b.time, open: b.open - adj, high: b.high - adj, low: b.low - adj, close: b.close - adj, contract: b.sourceContract ?? null };
}

/** The 10m bar a fill belongs to. Fill and exit times are the close of the bar they happened in, so step back 1 s. */
export const barTimeOf = (iso) => Math.floor((Date.parse(iso) / 1000 - 1) / TEN) * TEN;

const EXIT_LABEL = { TARGET_EXIT: "TARGET", STOP_EXIT: "STOP", OPEN_AT_WINDOW_END: "OPEN", CLOSED_AT_CONTRACT_ROLL: "ROLL" };
function exitText(x, side, entry) {
  const pts = Math.round((side === "SHORT" ? entry - x.price : x.price - entry) * 100) / 100;
  const what = x.reason === "TARGET_EXIT" ? (x.blockId === "BLOCK_1" ? "P1" : "P2")
    : x.reason === "STOP_EXIT" ? (x.stopReason === "BREAKEVEN_STOP" ? "BE" : x.stopReason === "PROFIT_LOCK_STOP" ? "LOCK" : "STOP")
    : EXIT_LABEL[x.reason] ?? x.reason;
  return `${what} ${x.qty}@${x.price} (${pts >= 0 ? "+" : ""}${pts})`;
}

/** Entry and exit markers for lightweight-charts (sorted by time, as it requires). */
export function tradeMarkers(trades = [], selectedId = null) {
  const m = [];
  trades.forEach((t, i) => {
    const long = t.side === "LONG", sel = t.tradeId === selectedId;
    m.push({ time: barTimeOf(t.entryTimeUtc), position: long ? "belowBar" : "aboveBar", shape: long ? "arrowUp" : "arrowDown",
      color: long ? "#22c55e" : "#ef4444", size: sel ? 2 : 1, text: `#${i + 1} ${long ? "BUY" : "SELL"} ${t.contracts}@${t.entryPrice}`, id: `${t.tradeId}-in` });
    for (const x of t.exits ?? []) {
      const win = (long ? x.price - t.entryPrice : t.entryPrice - x.price) > 0;
      m.push({ time: barTimeOf(x.timeUtc), position: long ? "aboveBar" : "belowBar", shape: "circle",
        color: win ? "#38bdf8" : x.price === t.entryPrice ? "#a3a3a3" : "#f97316", size: sel ? 1.5 : 1, text: `#${i + 1} ${exitText(x, t.side, t.entryPrice)}`, id: `${t.tradeId}-${x.timeUtc}-${x.blockId ?? ""}` });
    }
  });
  return m.sort((a, b) => a.time - b.time);
}

/** Lines for the selected trade: entry, stop, P1, P2, and both zones' edges. */
export function tradeLevels(t) {
  if (!t) return [];
  return [
    { price: t.entryPrice, color: "#e2e8f0", title: `ENTRY ${t.entryPrice}`, style: 0 },
    { price: t.stop, color: "#ef4444", title: `STOP ${t.stop}`, style: 0 },
    { price: t.p1, color: "#38bdf8", title: `P1 ${t.p1}`, style: 0 },
    { price: t.p2, color: "#0ea5e9", title: `P2 ${t.p2}`, style: 0 },
    { price: t.zone.low, color: "#14b8a6", title: "zone", style: 2 }, { price: t.zone.high, color: "#14b8a6", title: "zone", style: 2 },
    { price: t.zone.midline, color: "#14b8a6", title: "mid", style: 1 },
    { price: t.targetZone.low, color: "#a78bfa", title: "target zone", style: 2 }, { price: t.targetZone.high, color: "#a78bfa", title: "target zone", style: 2 },
  ].filter((l) => Number.isFinite(l.price));
}

/** Visible window around a trade: 6 h before the entry to 2 h after the last exit. */
export function tradeWindow(t) {
  const a = barTimeOf(t.entryTimeUtc);
  const b = Math.max(a, ...(t.exits ?? []).map((x) => barTimeOf(x.timeUtc)));
  return { from: a - 6 * 3600, to: b + 2 * 3600 };
}

const AZ = { timeZone: "America/Phoenix", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false };
export const azTime = (iso) => (iso ? new Date(iso).toLocaleString("en-US", AZ) : "");
export const fmt = (x, d = 2) => (Number.isFinite(x) ? x.toLocaleString("en-US", { maximumFractionDigits: d }) : "—");

/**
 * Owner zones to draw for a time span (seconds). versions: from GET /api/v1/engine20/backtest/zones
 * ({fromMs, toMs|null, zones:[{low,high}]}, raw contract prices, the zones as they were each day).
 * Returns one box per zone per version, cut to the span. Boxes of the selected trade's entry / target zone are tagged.
 */
export function zoneBoxes(versions = [], fromSec, toSec, trade = null) {
  const out = [];
  const same = (z, t) => t && Math.abs(z.low - t.low) < 0.01 && Math.abs(z.high - t.high) < 0.01;
  for (const v of versions) {
    const a = Math.max(fromSec, v.fromMs / 1000), b = Math.min(toSec, v.toMs == null ? Infinity : v.toMs / 1000);
    if (!(b > a)) continue;
    for (const z of v.zones ?? []) {
      const kind = same(z, trade?.zone) ? "ENTRY" : same(z, trade?.targetZone) ? "TARGET" : "ZONE";
      out.push({ from: a, to: b, low: z.low, high: z.high, kind });
    }
  }
  return out;
}
