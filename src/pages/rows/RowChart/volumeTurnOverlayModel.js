// src/pages/rows/RowChart/volumeTurnOverlayModel.js
// PREVIEW (feature-flagged): Engine 25 Volume Turn markers on the main ES 10m chart.
// SHADOW, evidence only. Pure helpers (no React, no fetch) so they can be unit tested.
// Reuses the marker style / hover text of the merged preview page (PR #324).
// Plain language; never buy / sell / long / short / GO words. Times in Arizona.

import {
  azToday,
  markerLines,
  markerTime,
  toChartMarkers,
} from "../../engine25/volumeTurnPreviewModel";

// ---------------------------------------------------------------------------
// Feature flag. Flipping the overlay live later = change this ONE line to true
// (owner approval required). Until then the menu toggle only exists when the URL
// has ?volumeTurnOverlay=1 or the build sets REACT_APP_VOLUME_TURN_OVERLAY=1.
export const VOLUME_TURN_OVERLAY_LIVE = false;
// ---------------------------------------------------------------------------

export const VOLUME_TURN_STORAGE_KEY = "engine25VolumeTurnOverlayV1";
export const MAX_HISTORY_DATES = 7; // bounded: at most 7 history fetches per view
export const TEN_MIN_SEC = 600;

/** True when the Volume Turn toggle may appear in the Indicators menu. */
export function volumeTurnOverlayEnabled({
  search = typeof window !== "undefined" ? window.location?.search || "" : "",
  env = typeof process !== "undefined" ? process.env?.REACT_APP_VOLUME_TURN_OVERLAY : undefined,
  live = VOLUME_TURN_OVERLAY_LIVE,
} = {}) {
  if (live === true) return true;
  if (String(env || "") === "1") return true;
  try {
    return new URLSearchParams(search).get("volumeTurnOverlay") === "1";
  } catch {
    return false;
  }
}

/** Arizona dates (YYYY-MM-DD) covered by a visible time range in seconds, newest first, bounded. */
export function azDatesInRange(fromSec, toSec, maxDates = MAX_HISTORY_DATES + 1) {
  const from = Number(fromSec);
  const to = Number(toSec);
  if (!Number.isFinite(from) || !Number.isFinite(to) || to < from) return [];
  const first = azToday(from * 1000);
  const out = [];
  // Walk back from the end of the range one day at a time (Arizona has no DST).
  for (let t = to; out.length < maxDates; t -= 86400) {
    const d = azToday(t * 1000);
    if (d < first) break;
    if (!out.includes(d)) out.push(d);
  }
  return out;
}

/** Saturday in Arizona: no ES session, no fetch. */
export function isAzSaturday(azDate) {
  const t = Date.parse(`${azDate}T12:00:00-07:00`);
  return Number.isFinite(t) && new Date(t).getUTCDay() === 6;
}

/**
 * History dates to fetch for the visible range: not today (the current route covers it),
 * not Saturdays, not after today, at most MAX_HISTORY_DATES.
 */
export function historyDatesToFetch(fromSec, toSec, nowMs = Date.now()) {
  const today = azToday(nowMs);
  return azDatesInRange(fromSec, toSec, MAX_HISTORY_DATES + 1)
    .filter((d) => d < today && !isAzSaturday(d))
    .slice(0, MAX_HISTORY_DATES);
}

function msOf(isoText) {
  const t = Date.parse(String(isoText || ""));
  return Number.isFinite(t) ? t : null;
}

/** A marker is shown only once its 10m candle has finished (and the reading was known). */
export function isFinishedMarker(m, nowMs = Date.now()) {
  const start = msOf(m?.candleStartUtc);
  if (start === null) return false;
  const end = msOf(m?.candleEndUtc) ?? start + TEN_MIN_SEC * 1000;
  if (end > nowMs) return false;
  const known = msOf(m?.availableAtUtc);
  if (known !== null && known > nowMs) return false;
  return true;
}

/** Merge marker lists (current + history days), each marker counted once. */
export function mergeMarkers(...lists) {
  const seen = new Map();
  for (const list of lists) {
    for (const m of Array.isArray(list) ? list : []) {
      if (!m || markerTime(m) === null) continue;
      const k = m.key || `${m.type}|${m.direction || ""}|${m.candleStartUtc}`;
      if (!seen.has(k)) seen.set(k, m);
    }
  }
  return [...seen.values()];
}

/** Bar time (seconds, tolerates ms) set for "marker sits on a candle" checks. */
export function barTimeSet(bars = []) {
  const s = new Set();
  for (const b of Array.isArray(bars) ? bars : []) {
    const t = Number(b?.time);
    if (Number.isFinite(t)) s.add(t > 1e12 ? Math.floor(t / 1000) : t);
  }
  return s;
}

/** Finished backend markers -> LWC markers on candles that exist on the chart. */
export function overlayChartMarkers(markers, bars, nowMs = Date.now()) {
  const finished = (Array.isArray(markers) ? markers : []).filter((m) => isFinishedMarker(m, nowMs));
  return toChartMarkers(finished, barTimeSet(bars));
}

const SESSION_TEXT = {
  OVERNIGHT: "overnight",
  PRE: "pre-market",
  REGULAR: "regular session",
  POST: "after hours",
};
const SOURCE_TEXT = {
  STOCK_CARDS_V2: "stock cards v2",
  INDEX_FUTURES: "index futures",
};

/** Hover lines: preview page text + session / source when the backend sends them. */
export function overlayMarkerLines(m) {
  const lines = markerLines(m);
  if (!lines.length) return lines;
  const extra = [];
  if (m?.session) extra.push(`Session: ${SESSION_TEXT[m.session] || String(m.session).toLowerCase()}`);
  if (m?.source) extra.push(`Source: ${SOURCE_TEXT[m.source] || String(m.source).replace(/_/g, " ").toLowerCase()}`);
  return extra.length ? [...lines, extra.join(" · ")] : lines;
}

/**
 * Today's status line from the /live/engine25-volume-turn body.
 * STALE / UNAVAILABLE / SESSION_CLOSED / errors -> "unknown" (never "no turn").
 * Returns { known: boolean, text }.
 */
export function overlayStatus(body, nowMs = Date.now()) {
  if (!body) return { known: false, text: "Today: unknown (loading)" };
  if (body.ok === false || !body.state) {
    const why = body.reason ? String(body.reason).replace(/_/g, " ").toLowerCase() : "no data";
    return { known: false, text: `Today: unknown (${why})` };
  }
  const st = body.state.status || {};
  const read = st.read;
  if (read === "SESSION_CLOSED") return { known: false, text: "Today: unknown (stock market closed)" };
  if (read === "V2_UNAVAILABLE") return { known: false, text: "Today: unknown (v2 cards unavailable)" };
  if (read === "WAITING_FIRST_CANDLE") return { known: false, text: "Today: unknown (waiting for the first 10M reading)" };
  const seq = st.sequenceStatus || body.sequenceStatus;
  if (seq && seq.status === "UNAVAILABLE") return { known: false, text: "Today: unknown (sequence unavailable)" };
  const src = msOf(st.sourceTimestamp);
  const stale = body.status === "STALE" || st.freshness === "STALE" || (src !== null && nowMs - src > 15 * 60_000);
  if (stale) return { known: false, text: "Today: unknown (STALE — not updating)" };
  const when = src !== null
    ? new Intl.DateTimeFormat("en-US", { timeZone: "America/Phoenix", hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(src))
    : null;
  return { known: true, text: when ? `Today: updated to the 10M candle ending ${when} AZ` : "Today: updating" };
}
