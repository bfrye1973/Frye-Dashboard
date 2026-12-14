// src/pages/engine25/volumeTurnPreviewModel.js
// PREVIEW ONLY: Engine 25 Volume Turn add-on (SHADOW, evidence only).
// Pure helpers for /engine25-volume-turn-preview: the Turn Watch strip text and the
// chart markers. Backend: GET /live/engine25-volume-turn (+ /history?date=).
// Plain language; never buy / sell / long / short / GO words. Times in Arizona.

export const FORBIDDEN_WORDS = /\b(BUY|SELL|LONG|SHORT|GO)\b/i;

export const MARKER_STYLE = Object.freeze({
  WEAKENING_START: { color: "#9ca3af", shape: "circle", label: "1H weakening start" },
  BURST_TO_BUYERS: { color: "#22c55e", shape: "arrowUp", label: "10M burst" },
  BURST_TO_SELLERS: { color: "#ef4444", shape: "arrowDown", label: "10M burst" },
  SEQUENCE_COMPLETE: { color: "#fbbf24", shape: "square", label: "Sequence complete" },
});

const AZ_TIME = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Phoenix", hour: "numeric", minute: "2-digit", hour12: true,
});
const AZ_DATE = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Phoenix", year: "numeric", month: "2-digit", day: "2-digit",
});

function msOf(isoText) {
  const t = Date.parse(String(isoText || ""));
  return Number.isFinite(t) ? t : null;
}

/** "10:20 AM" in Arizona time, or "—". */
export function azTime(isoText) {
  const t = msOf(isoText);
  return t === null ? "—" : AZ_TIME.format(new Date(t));
}

/** Today's date in Arizona (YYYY-MM-DD). */
export function azToday(nowMs = Date.now()) {
  return AZ_DATE.format(new Date(nowMs));
}

function num(v, digits = 1) {
  const x = Number(v);
  return v === null || v === undefined || !Number.isFinite(x) ? "—" : x.toFixed(digits);
}

const METRIC_NAME = { stocksUpPct: "stocks up", volumeBuyPct: "up-volume share", rvolDirectionalPct: "relative-volume share" };
const SIDE_WORDS = { TO_BUYERS: "buyers' side", TO_SELLERS: "sellers' side" };
const WEAKEN_WORDS = { BUYERS_FADING: "1H buyers fading", SELLERS_FADING: "1H sellers fading" };
const SEQ_REASON_TEXT = {
  ES_BARS_MISSING: "ES candles missing",
  ES_BARS_STALE: "ES candles not updating",
  V2_READING_NOT_OK: "latest v2 reading not OK",
  SEQUENCE_ERROR: "sequence could not be computed",
  NO_READING_YET: "no reading yet",
};
export function sequenceReasonText(reason) {
  const r = String(reason || "");
  return SEQ_REASON_TEXT[r] || (r ? r.replace(/_/g, " ").toLowerCase() : "unknown reason");
}

const V2_REASON_TEXT = {
  V2_TOKEN_MISSING: "the v2 read token is not set on the server",
  V2_FETCH_FAILED: "the v2 cards could not be read",
  V2_FETCH_TIMEOUT: "the v2 cards read timed out",
  V2_INVALID_FILE: "the v2 cards file is not valid",
  V2_STALE: "the v2 cards are not updating",
};

function v2ReasonText(reason) {
  const r = String(reason || "");
  if (V2_REASON_TEXT[r]) return V2_REASON_TEXT[r];
  if (r.startsWith("V2_STATUS_NOT_OK")) return "the v2 run is not OK (low coverage or feed problem)";
  if (r.startsWith("V2_READING_NOT_OK")) return "the latest v2 reading is thin or not OK";
  return r ? r.replace(/_/g, " ").toLowerCase() : "unknown reason";
}

/**
 * Turn Watch strip model from the /live/engine25-volume-turn body.
 * Returns { tone, headline, weakening, burst, sequence, freshness }.
 * Each of weakening / burst / sequence: { active, title, text, detail }.
 */
export function buildTurnWatch(body, nowMs = Date.now()) {
  const empty = (title, text) => ({ active: false, title, text, detail: null });
  if (!body || body.ok === false || !body.state) {
    const why = body?.reason ? String(body.reason).replace(/_/g, " ").toLowerCase() : "no data";
    return {
      tone: "muted",
      headline: `Volume Turn add-on not available (${why}).`,
      weakening: empty("1H weakening", "—"),
      burst: empty("10M burst", "—"),
      sequence: empty("Sequence", "—"),
      freshness: null,
    };
  }
  const st = body.state.status || {};
  const v2 = body.state.v2 || {};
  const read = st.read;
  if (read === "SESSION_CLOSED") {
    return {
      tone: "muted",
      headline: "Stock market closed. Turn Watch runs during the regular session (7:30 AM – 2:00 PM AZ).",
      weakening: empty("1H weakening", "—"),
      burst: empty("10M burst", "—"),
      sequence: empty("Sequence", "—"),
      freshness: null,
    };
  }
  if (read === "V2_UNAVAILABLE" || read === "WAITING_FIRST_CANDLE") {
    const headline = read === "WAITING_FIRST_CANDLE"
      ? "Waiting for today's first 10M v2 reading."
      : `v2 cards unavailable: ${v2ReasonText(st.reason || v2.reason)}. Nothing is shown from the old cards.`;
    return {
      tone: read === "WAITING_FIRST_CANDLE" ? "muted" : "warn",
      headline,
      weakening: empty("1H weakening", "—"),
      burst: empty("10M burst", "—"),
      sequence: empty("Sequence", "—"),
      freshness: st.lastReading ? `Last reading ${azTime(st.lastReading.sourceTimestamp)} AZ (${String(st.lastReading.freshness || "").toLowerCase()})` : null,
    };
  }

  const bodyStale = body.status === "STALE";
  const seqStatus = st.sequenceStatus || body.sequenceStatus || null;
  if (seqStatus && seqStatus.status === "UNAVAILABLE") {
    const why = `Sequence unavailable (${sequenceReasonText(seqStatus.reason)})`;
    const unk = (title) => ({ active: false, title, text: why, detail: null });
    return {
      tone: "stale",
      stale: true,
      headline: null,
      weakening: unk("1H weakening"),
      burst: unk("10M burst"),
      sequence: unk("Sequence"),
      freshness: st.sourceTimestamp ? `10M candle ending ${azTime(st.sourceTimestamp)} AZ` : null,
    };
  }

  const w = st.oneHourWeakening || {};
  const b = st.tenMinBurst || {};
  const s = st.sequence || {};

  const weakening = w.active
    ? {
        active: true,
        title: "1H weakening",
        text: `${WEAKEN_WORDS[w.direction] || "1H weakening"} since ${azTime(w.sinceCandleUtc)} AZ`,
        detail: `${num(w.pointsTowards50)} pts toward 50 (${METRIC_NAME[w.metric] || w.metric} ${num(w.from)}% → ${num(w.to)}%)`,
      }
    : empty("1H weakening", "No 1H weakening");

  const burst = b.active
    ? {
        active: true,
        title: "10M burst",
        text: `10M burst at ${azTime(b.candleUtc)} AZ — unusual volume ${num(b.unusualVolumeX)}x normal`,
        detail: `10M flipped to the ${SIDE_WORDS[b.flipDirection] || "other side"} (${(b.flipMetrics || [b.flipMetric]).map((m) => METRIC_NAME[m] || m).join(", ")})`,
      }
    : empty("10M burst", b.candleUtc ? `Last burst ${azTime(b.candleUtc)} AZ` : "No 10M burst");

  let sequence;
  if (s.state === "BURST_AFTER_WEAKENING") {
    sequence = { active: true, title: "Sequence", text: "Sequence complete: 1H weakened first, then the 10M burst", detail: null };
  } else if (s.state === "WEAKENING") {
    sequence = {
      active: false,
      title: "Sequence",
      text: s.wrongOrder ? "Burst came before the weakening (wrong order)" : "1H weakening — waiting for a 10M burst",
      detail: null,
    };
  } else {
    sequence = empty("Sequence", "No sequence");
  }

  const ageMs = st.sourceTimestamp ? nowMs - msOf(st.sourceTimestamp) : null;
  const stale = bodyStale || st.freshness === "STALE" || (ageMs !== null && ageMs > 15 * 60_000);
  return {
    // Stale: alert colours are greyed out, not only the freshness text.
    tone: stale ? "stale" : sequence.active ? "alert" : weakening.active || burst.active ? "watch" : "calm",
    stale,
    headline: null,
    weakening,
    burst,
    sequence,
    freshness: st.sourceTimestamp
      ? `10M candle ending ${azTime(st.sourceTimestamp)} AZ${stale ? ` — STALE${bodyStale ? " (add-on not updating)" : ""}` : ""}`
      : null,
  };
}

function styleKey(m) {
  if (m.type === "BURST") return m.direction === "TO_BUYERS" ? "BURST_TO_BUYERS" : "BURST_TO_SELLERS";
  return m.type;
}

/** Candle start (UTC ISO) -> chart time (seconds), same as the ES bars' time. */
export function markerTime(m) {
  const t = msOf(m?.candleStartUtc);
  return t === null ? null : Math.floor(t / 1000);
}

/**
 * Backend markers -> lightweight-charts markers (sorted by time; LWC requires it).
 * Only markers that sit on a candle present in `barTimes` (Set of seconds) are kept
 * when barTimes is given.
 */
export function toChartMarkers(markers = [], barTimes = null) {
  return (Array.isArray(markers) ? markers : [])
    .filter((m) => m && MARKER_STYLE[styleKey(m)] && markerTime(m) !== null)
    .filter((m) => !barTimes || barTimes.has(markerTime(m)))
    .map((m) => {
      const st = MARKER_STYLE[styleKey(m)];
      const above = m.type === "SEQUENCE_COMPLETE" || (m.type === "BURST" && m.direction === "TO_SELLERS") ||
        (m.type === "WEAKENING_START" && m.direction === "BUYERS_FADING");
      return {
        time: markerTime(m),
        position: above ? "aboveBar" : "belowBar",
        color: st.color,
        shape: st.shape,
        text: m.type === "SEQUENCE_COMPLETE" ? "SEQ" : "",
        id: m.key || `${m.type}|${m.candleStartUtc}`,
      };
    })
    .sort((a, b) => a.time - b.time);
}

/** Hover lines for one marker (plain language, Arizona time). */
export function markerLines(m) {
  const n = m?.numbers || {};
  const when = `${azTime(m?.candleStartUtc)}–${azTime(m?.candleEndUtc)} AZ`;
  const seen = m?.availableAtUtc ? `known at ${azTime(m.availableAtUtc)} AZ` : null;
  if (m?.type === "WEAKENING_START") {
    return [
      `${WEAKEN_WORDS[m.direction] || "1H weakening"} — start`,
      `Candle ${when}${seen ? `, ${seen}` : ""}`,
      `${METRIC_NAME[n.metric] || n.metric}: ${num(n.from)}% → ${num(n.to)}% (${num(n.pointsTowards50)} pts toward 50, ${n.spanMinutes ?? "—"} min)`,
    ];
  }
  if (m?.type === "BURST") {
    return [
      `10M burst — flipped to the ${SIDE_WORDS[m.direction] || "other side"}`,
      `Candle ${when}${seen ? `, ${seen}` : ""}`,
      `Unusual volume ${n.unusualVolume ?? "—"} stocks = ${num(n.unusualVolumeX)}x normal (normal ${num(n.priorMedian)})`,
      `Flipped: ${(n.flipMetrics || [n.flipMetric]).map((x) => METRIC_NAME[x] || x).join(", ")}`,
    ];
  }
  if (m?.type === "SEQUENCE_COMPLETE") {
    return [
      "Sequence complete — 1H weakened, then the 10M burst",
      `Candle ${when}${seen ? `, ${seen}` : ""}`,
      `Burst ${num(n.unusualVolumeX)}x normal, ${n.minutesAfterWeaken ?? "—"} min after the 1H weakening`,
    ];
  }
  return [];
}

/** Markers whose candle is at chart time `timeSec`. */
export function markersAt(markers = [], timeSec) {
  return (Array.isArray(markers) ? markers : []).filter((m) => markerTime(m) === timeSec);
}

/** Bars for one Arizona date (preview day view). bars: [{time (s), ...}]. */
export function barsForAzDate(bars = [], azDate) {
  return (Array.isArray(bars) ? bars : []).filter((b) => azToday(b.time * 1000) === azDate);
}

/** Markers whose candle falls on the given Arizona date. */
export function markersForAzDate(markers = [], azDate) {
  return (Array.isArray(markers) ? markers : []).filter((m) => {
    const t = msOf(m?.candleStartUtc);
    return t !== null && azToday(t) === azDate;
  });
}
