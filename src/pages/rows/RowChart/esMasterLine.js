// src/pages/rows/RowChart/esMasterLine.js
//
// ES Master line (owner Dec 12 2026): a 20 EMA drawn over the candles, colored by the ES Master
// reading at each candle. Owner Dec 30 2026 11:04: yellow is 48 to 61.
//   green: turns on ABOVE 61, back to yellow only BELOW 59;
//   red:   turns on BELOW 48, back to yellow only at 50 OR MORE;
//   yellow: everything in between. The 2-point buffer stops the colour flickering on a line.
// (History: green at 62 until Dec 26; 60/58 and 48/52 on Dec 27 until 18:28; 45/63 until Dec 30.)
// Display only. Readings come from /api/v1/futures/es-master-history (every 10 min since Nov 23 2026).

import { computeEMA } from "../../../indicators/ema/compute";

export const ES_MASTER_LINE_PERIOD = 20;
export const ES_MASTER_COLORS = { RED: "#ef4444", YELLOW: "#facc15", GREEN: "#22c55e" };

export const ES_MASTER_RED_BELOW = 48;   // red turns on below this
export const ES_MASTER_GREEN_ABOVE = 61; // green turns on above this
export const ES_MASTER_BUFFER = 2;       // leaving a colour needs 2 points past its line

/** Plain colour of one reading, no memory: red below 48, green above 61, yellow in between. */
export function esMasterBand(score) {
  if (!Number.isFinite(score)) return null;
  if (score < ES_MASTER_RED_BELOW) return "RED";
  if (score > ES_MASTER_GREEN_ABOVE) return "GREEN";
  return "YELLOW";
}

/** Next colour with the buffer, from the previous colour and the new reading. */
export function esMasterBandBuffered(prevBand, score, buffer = ES_MASTER_BUFFER) {
  if (!Number.isFinite(score)) return prevBand || null;
  if (prevBand === "GREEN" && score >= ES_MASTER_GREEN_ABOVE - buffer) return "GREEN"; // stays green down to 59
  if (prevBand === "RED" && score < ES_MASTER_RED_BELOW + buffer) return "RED";         // stays red up to 50
  return esMasterBand(score);
}

/** Colours for readings in time order, carrying the buffer from one reading to the next. */
export function esMasterBandsBuffered(scores, buffer = ES_MASTER_BUFFER) {
  const out = [];
  let prev = null;
  for (const s of scores) {
    prev = esMasterBandBuffered(prev, s, buffer);
    out.push(prev);
  }
  return out;
}

const toSec = (t) => {
  const n = Number(t);
  return n > 1e11 ? Math.floor(n / 1000) : n;
};

/**
 * bars: chart candles [{time, open, high, low, close}] (time in seconds or ms), oldest first.
 * rows: history readings [{time, master}] (time = the 10m close the reading belongs to, seconds).
 * Each candle takes the last reading at or before its close; the forming candle takes the latest.
 * Candles before the first reading get no point, so the line starts where readings start.
 */
export function buildEsMasterLine(bars, rows, period = ES_MASTER_LINE_PERIOD) {
  const candles = (Array.isArray(bars) ? bars : [])
    .map((b) => ({ ...b, time: toSec(b.time) }))
    .filter((b) => Number.isFinite(b.time))
    .sort((a, b) => a.time - b.time);
  const readings = (Array.isArray(rows) ? rows : [])
    .map((r) => ({ time: toSec(r.time), master: Number(r.master) }))
    .filter((r) => Number.isFinite(r.time) && Number.isFinite(r.master))
    .sort((a, b) => a.time - b.time);
  if (candles.length < 2 || !readings.length) return [];
  const bands = esMasterBandsBuffered(readings.map((r) => r.master));

  // Candle length from the most common spacing (ignores weekend and session gaps).
  const gaps = new Map();
  for (let i = 1; i < candles.length; i += 1) {
    const g = candles[i].time - candles[i - 1].time;
    if (g > 0) gaps.set(g, (gaps.get(g) || 0) + 1);
  }
  const stepSec = [...gaps.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || 600;

  const ema = computeEMA(candles, period, "close");
  const out = [];
  let j = -1;
  for (const p of ema) {
    const close = p.time + stepSec;
    while (j + 1 < readings.length && readings[j + 1].time <= close) j += 1;
    if (j < 0) continue;
    const band = bands[j];
    out.push({ time: p.time, value: p.value, color: ES_MASTER_COLORS[band], master: readings[j].master, band });
  }
  return out;
}

const NY_PARTS = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour12: false, weekday: "short", hour: "2-digit", minute: "2-digit" });
/** True when a candle starting at timeSec (UTC seconds) is inside the New York stock session, 9:30–16:00 Mon–Fri (owner Dec 29 2026). */
export function isStockHours(timeSec) {
  const n = Number(timeSec);
  if (!Number.isFinite(n)) return false;
  const p = Object.fromEntries(NY_PARTS.formatToParts(new Date((n > 1e11 ? n / 1000 : n) * 1000)).map((x) => [x.type, x.value]));
  if (p.weekday === "Sat" || p.weekday === "Sun") return false;
  const m = (Number(p.hour) % 24) * 60 + Number(p.minute);
  return m >= 570 && m < 960;
}

/** Day-only copy of the line, split into one piece per stock session, so nothing is drawn after hours.
 *  (Blank points alone do not break a line in our chart library: it joined the days with long straight lines.) */
export function dayOnlySessions(line = []) {
  const out = []; let cur = null;
  for (const p of line) {
    if (isStockHours(p.time)) {
      if (!cur) { cur = []; out.push(cur); }
      cur.push({ time: p.time, value: p.value, color: p.color });
    } else cur = null;
  }
  return out;
}
