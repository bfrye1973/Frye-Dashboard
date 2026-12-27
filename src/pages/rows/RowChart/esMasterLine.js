// src/pages/rows/RowChart/esMasterLine.js
//
// ES Master line (owner Dec 12 2026): a 20 EMA drawn over the candles, colored by the ES Master
// reading at each candle: red under 50, yellow 50 to under 60, green 60 and up (green was 62 until owner Dec 26 2026).
// 2-point buffer (owner Dec 27 2026): yellow turns green at 60 and back to yellow only under 58;
// yellow turns red only under 48 and back to yellow only at 52 or more. Stops the colour flickering on a line.
// Display only. Readings come from /api/v1/futures/es-master-history (every 10 min since Nov 23 2026).

import { computeEMA } from "../../../indicators/ema/compute";

export const ES_MASTER_LINE_PERIOD = 20;
export const ES_MASTER_COLORS = { RED: "#ef4444", YELLOW: "#facc15", GREEN: "#22c55e" };

export function esMasterBand(score) {
  if (!Number.isFinite(score)) return null;
  if (score < 50) return "RED";
  if (score < 60) return "YELLOW"; // owner Dec 26 2026: green from 60 (was 62)
  return "GREEN";
}

export const ES_MASTER_BUFFER = 2;

/** Next colour with the 2-point buffer, from the previous colour and the new reading. */
export function esMasterBandBuffered(prevBand, score, buffer = ES_MASTER_BUFFER) {
  if (!Number.isFinite(score)) return prevBand || null;
  const red = 50 - buffer; // 48: yellow / green -> red
  if (prevBand === "GREEN") return score >= 60 - buffer ? "GREEN" : score < red ? "RED" : "YELLOW";
  if (prevBand === "RED") return score < 50 + buffer ? "RED" : esMasterBand(score);
  if (prevBand === "YELLOW") return score >= 60 ? "GREEN" : score < red ? "RED" : "YELLOW";
  return esMasterBand(score); // first reading: plain bands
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
