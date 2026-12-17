// Our ABC detector on the ES chart (owner 12/17: "put the abc indicator on chart so i can see it").
// Backend: GET /api/v1/strategies/abc-detector?tf=10m|5m. Evidence only — never a trade signal.
// Big swings (18 pt) get capital letters 0 A B C; small swings (5 pt) get lower case 0 a b c.

export const OUR_ABC_COLORS = { BULLISH: "#22d3ee", BEARISH: "#fb923c" };
const OPEN = new Set(["BUILDING", "SETUP_ACTIVE", "TRIGGERED", "TARGET_HIT"]);

export function ourAbcTf(chartTf) {
  return chartTf === "5m" || chartTf === "1m" ? "5m" : "10m";
}

const sec = (iso) => Math.floor(Date.parse(iso) / 1000);

// Snap a time to the chart candle that contains it (the last candle starting at or before it).
export function snapToBar(tSec, barTimes) {
  if (!Number.isFinite(tSec) || !barTimes.length || tSec < barTimes[0]) return null;
  let lo = 0, hi = barTimes.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (barTimes[mid] <= tSec) lo = mid; else hi = mid - 1; }
  return barTimes[lo];
}

// Which points are highs: an up ABC (BEARISH setup) has 0 low, A high, B low, C high; a down ABC is the mirror.
function isHigh(side, key) {
  const upAbc = side === "BEARISH";
  return (key === "a" || key === "c") ? upAbc : !upAbc;
}

export function ourAbcMarkers(setups, bars) {
  const barTimes = (Array.isArray(bars) ? bars : [])
    .map((b) => { const t = Number(b?.time); return t > 1e12 ? Math.floor(t / 1000) : t; })
    .filter(Number.isFinite).sort((a, b) => a - b);
  const out = [];
  for (const s of Array.isArray(setups) ? setups : []) {
    const big = Number(s?.swingPts) >= 10;
    const color = OUR_ABC_COLORS[s?.side] || "#fbbf24";
    for (const key of ["zero", "a", "b", "c"]) {
      const p = s?.points?.[key];
      if (!p || !Number.isFinite(Number(p.price))) continue;
      const time = snapToBar(sec(p.barStartUtc), barTimes);
      if (time == null) continue;
      const letter = key === "zero" ? "0" : big ? key.toUpperCase() : key;
      const high = isHigh(s.side, key);
      out.push({ time, position: high ? "aboveBar" : "belowBar", color, shape: "circle",
        text: `${letter}${key === "c" && p.provisional ? "?" : ""} ${p.price}`, _setup: s });
    }
  }
  return out.sort((a, b) => a.time - b.time);
}

// Price lines (50% of C and Inv) only for the latest still-open setup of each swing size.
export function ourAbcLines(setups) {
  const latest = new Map();
  for (const s of Array.isArray(setups) ? setups : []) {
    if (!OPEN.has(s?.status) || !s?.points?.b) continue;
    const prev = latest.get(s.swingPts);
    if (!prev || Date.parse(s.points.b.barStartUtc) > Date.parse(prev.points.b.barStartUtc)) latest.set(s.swingPts, s);
  }
  const lines = [];
  for (const s of latest.values()) {
    const big = Number(s.swingPts) >= 10;
    const color = OUR_ABC_COLORS[s.side] || "#fbbf24";
    const tag = big ? "ABC" : "abc";
    if (Number.isFinite(Number(s.mid50C))) lines.push({ price: Number(s.mid50C), color, lineStyle: 2, title: `${tag} 50% C` });
    if (Number.isFinite(Number(s.inv))) lines.push({ price: Number(s.inv), color: "#f87171", lineStyle: 1, title: `${tag} Inv` });
  }
  return lines;
}

export function ourAbcStatusText(s) {
  if (!s) return "";
  const trig = s.trigger ? ` · triggered ${(s.trigger.kinds || []).join("+")}` : "";
  return `${s.swingPts}pt ${s.side === "BEARISH" ? "up ABC (bearish setup)" : "down ABC (bullish setup)"} · ${s.status}${trig}`;
}
