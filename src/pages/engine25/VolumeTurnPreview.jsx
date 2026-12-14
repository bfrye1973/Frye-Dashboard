// src/pages/engine25/VolumeTurnPreview.jsx
// PREVIEW ONLY: Engine 25 Volume Turn add-on (SHADOW, evidence only).
// Route /engine25-volume-turn-preview. The live main page and live chart are not touched.
// Turn Watch strip (1H weakening, 10M burst, sequence) + ES 10m chart with markers:
//   gray dot = 1H weakening start, arrow = 10M burst, gold square = sequence complete.
// Backend: GET /live/engine25-volume-turn (+ /history?date=). ES candles: getOHLC (same
// client as the live chart); chart: RowChart's useLwcChart (Arizona time).
// Plain language; no buy / sell / long / short / GO words.

import React, { useEffect, useMemo, useState } from "react";
import useLwcChart from "../rows/RowChart/useLwcChart";
import { getOHLC } from "../../lib/ohlcClient";
import {
  MARKER_STYLE,
  azTime,
  azToday,
  barsForAzDate,
  buildTurnWatch,
  markerLines,
  markersAt,
  markersForAzDate,
  toChartMarkers,
} from "./volumeTurnPreviewModel";

const API_BASE =
  (typeof window !== "undefined" && (window.__API_BASE__ || "")) ||
  process.env.REACT_APP_API_BASE ||
  process.env.REACT_APP_API_URL ||
  "https://frye-market-backend-1.onrender.com";
const API_ROOT = API_BASE.replace(/\/+$/, "").replace(/\/api$/, "");
const CURRENT_URL = `${API_ROOT}/live/engine25-volume-turn`;
const HISTORY_URL = (date) => `${API_ROOT}/live/engine25-volume-turn/history?date=${encodeURIComponent(date)}`;
const REFRESH_MS = 60_000;

const COLORS = {
  text: "#f8fafc",
  muted: "#94a3b8",
  border: "#303842",
  green: "#22c55e",
  yellow: "#fbbf24",
  orange: "#f97316",
  red: "#ef4444",
  blue: "#38bdf8",
  gray: "#9ca3af",
};
const TONE = {
  calm: COLORS.border,
  watch: COLORS.orange,
  alert: COLORS.yellow,
  warn: COLORS.red,
  muted: COLORS.border,
  stale: COLORS.border,
};

// Same colors as the live RowChart (DEFAULTS in RowChart/index.jsx). Module-level: stable.
const CHART_THEME = {
  layout: { background: { color: "#0b0b14" }, textColor: "#d1d5db" },
  grid: { vertLines: { color: "rgba(255,255,255,0.06)" }, horzLines: { color: "rgba(255,255,255,0.06)" } },
  rightPriceScale: { borderColor: "#1f2a44" },
  timeScale: { borderColor: "#1f2a44", timeVisible: true, secondsVisible: false },
  crosshair: { mode: 0 },
  upColor: "#26a69a",
  downColor: "#ef5350",
  borderUpColor: "#26a69a",
  borderDownColor: "#ef5350",
  wickUpColor: "#26a69a",
  wickDownColor: "#ef5350",
};

export function ShadowLabel() {
  return (
    <span
      data-testid="shadow-label"
      style={{
        border: `1px solid ${COLORS.yellow}`,
        color: COLORS.yellow,
        borderRadius: 999,
        padding: "4px 10px",
        fontSize: 11,
        fontWeight: 900,
        letterSpacing: 0.4,
      }}
    >
      SHADOW — evidence only
    </span>
  );
}

function Cell({ item, color: colorIn, stale = false }) {
  const color = stale ? COLORS.gray : colorIn;
  return (
    <div
      style={{
        flex: "1 1 220px",
        minWidth: 0,
        borderLeft: `3px solid ${item.active ? color : COLORS.border}`,
        padding: "4px 10px",
      }}
    >
      <div style={{ color: COLORS.muted, fontSize: 11, fontWeight: 900, textTransform: "uppercase", letterSpacing: 0.5 }}>
        {item.title}
      </div>
      <div style={{ color: item.active && !stale ? COLORS.text : COLORS.muted, fontSize: 14, fontWeight: 800, marginTop: 2 }}>{item.text}</div>
      {item.detail ? <div style={{ color: COLORS.muted, fontSize: 12, marginTop: 2 }}>{item.detail}</div> : null}
    </div>
  );
}

/** The Turn Watch strip (pure render from the model). */
export function TurnWatchStrip({ model }) {
  const m = model || buildTurnWatch(null);
  return (
    <div
      data-testid="turn-watch"
      data-stale={m.stale ? "true" : "false"}
      style={{
        opacity: m.stale ? 0.7 : 1,
        filter: m.stale ? "grayscale(1)" : "none",
        border: "1px solid rgba(239,68,68,.24)",
        borderLeft: `4px solid ${TONE[m.tone] || COLORS.border}`,
        borderRadius: 12,
        padding: "10px 12px",
        background: "linear-gradient(90deg, rgba(127,29,29,.16), rgba(10,13,17,.96) 32%)",
        marginBottom: 12,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 6 }}>
        <div style={{ color: COLORS.text, fontSize: 16, fontWeight: 1000 }}>TURN WATCH</div>
        <ShadowLabel />
        {m.freshness ? <div style={{ color: COLORS.muted, fontSize: 12 }}>{m.freshness}</div> : null}
      </div>
      {m.headline ? (
        <div style={{ color: m.tone === "warn" ? COLORS.red : COLORS.muted, fontSize: 13, fontWeight: 700 }}>{m.headline}</div>
      ) : (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Cell item={m.weakening} color={COLORS.gray} stale={m.stale} />
          <Cell item={m.burst} color={COLORS.orange} stale={m.stale} />
          <Cell item={m.sequence} color={COLORS.yellow} stale={m.stale} />
        </div>
      )}
    </div>
  );
}

export function MarkerLegend() {
  const items = [
    [MARKER_STYLE.WEAKENING_START, "●", "1H weakening start"],
    [MARKER_STYLE.BURST_TO_BUYERS, "▲", "10M burst (to buyers' side)"],
    [MARKER_STYLE.BURST_TO_SELLERS, "▼", "10M burst (to sellers' side)"],
    [MARKER_STYLE.SEQUENCE_COMPLETE, "■", "Sequence complete"],
  ];
  return (
    <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 12, color: COLORS.muted, margin: "6px 0" }}>
      {items.map(([st, glyph, label]) => (
        <span key={label}>
          <span style={{ color: st.color, fontWeight: 900 }}>{glyph}</span> {label}
        </span>
      ))}
      <span>Hover a marked candle for the numbers. Times in Arizona.</span>
    </div>
  );
}

function EsChartWithMarkers({ bars, markers }) {
  const { containerRef, chart, setData, setMarkers } = useLwcChart({ theme: CHART_THEME });
  const [hover, setHover] = useState([]);
  const barTimes = useMemo(() => new Set(bars.map((b) => b.time)), [bars]);

  useEffect(() => {
    if (!chart) return;
    setData(bars);
    setMarkers(toChartMarkers(markers, barTimes));
  }, [chart, bars, markers, barTimes]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!chart) return undefined;
    const onMove = (param) => {
      const t = typeof param?.time === "number" ? param.time : null;
      setHover(t === null ? [] : markersAt(markers, t));
    };
    chart.subscribeCrosshairMove(onMove);
    return () => {
      try { chart.unsubscribeCrosshairMove(onMove); } catch {}
    };
  }, [chart, markers]);

  return (
    <div style={{ position: "relative", height: 460, border: `1px solid ${COLORS.border}`, borderRadius: 12, overflow: "hidden" }}>
      <div ref={containerRef} style={{ position: "absolute", inset: 0 }} />
      {hover.length ? (
        <div
          data-testid="marker-hover"
          style={{
            position: "absolute", top: 8, left: 8, zIndex: 5, maxWidth: 420,
            background: "rgba(7,10,14,.94)", border: `1px solid ${COLORS.border}`, borderRadius: 10,
            padding: "8px 10px", fontSize: 12, color: COLORS.text, pointerEvents: "none",
          }}
        >
          {hover.map((m) => (
            <div key={m.key || m.type} style={{ marginBottom: 6 }}>
              {markerLines(m).map((line, i) => (
                <div key={i} style={{ fontWeight: i === 0 ? 900 : 500, color: i === 0 ? COLORS.text : COLORS.muted }}>{line}</div>
              ))}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default function VolumeTurnPreview() {
  const today = azToday();
  const [date, setDate] = useState(today);
  const [current, setCurrent] = useState(null);
  const [historyMarkers, setHistoryMarkers] = useState(null);
  const [bars, setBars] = useState([]);
  const [barsError, setBarsError] = useState(null);

  // Current state + today's markers (refresh every minute).
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch(CURRENT_URL, { cache: "no-store" });
        const j = await r.json();
        if (alive) setCurrent(j);
      } catch {
        if (alive) setCurrent({ ok: false, reason: "BACKEND_UNREACHABLE" });
      }
    };
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => { alive = false; clearInterval(id); };
  }, []);

  // Another day's markers from the history route.
  useEffect(() => {
    let alive = true;
    if (date === today) { setHistoryMarkers(null); return undefined; }
    fetch(HISTORY_URL(date), { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => { if (alive) setHistoryMarkers(Array.isArray(j?.markers) ? j.markers : []); })
      .catch(() => { if (alive) setHistoryMarkers([]); });
    return () => { alive = false; };
  }, [date, today]);

  // ES 10m candles (same client as the live chart).
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const all = await getOHLC("ES", "10m", 1500);
        if (alive) { setBars(all); setBarsError(null); }
      } catch (e) {
        if (alive) setBarsError(String(e?.message || e));
      }
    };
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => { alive = false; clearInterval(id); };
  }, []);

  const model = useMemo(() => buildTurnWatch(current), [current]);
  // Only markers whose candle is on the selected Arizona date (chart and count).
  const markers = markersForAzDate(
    date === today ? (Array.isArray(current?.markers) ? current.markers : []) : historyMarkers || [],
    date
  );
  const dayBars = useMemo(() => barsForAzDate(bars, date), [bars, date]);

  return (
    <div style={{ width: "100%", padding: 4 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 10 }}>
        <div style={{ color: COLORS.text, fontSize: 22, fontWeight: 1000 }}>ENGINE 25 — VOLUME TURN (PREVIEW)</div>
        <ShadowLabel />
        <label style={{ color: COLORS.muted, fontSize: 12 }}>
          Day{" "}
          <input
            type="date"
            value={date}
            max={today}
            onChange={(e) => setDate(e.target.value || today)}
            style={{ background: "#0b0b14", color: COLORS.text, border: `1px solid ${COLORS.border}`, borderRadius: 6, padding: "2px 6px" }}
          />
        </label>
      </div>
      <div style={{ color: COLORS.muted, fontSize: 12, marginBottom: 10 }}>
        Reads the Engine 25 cards v2 (10M and 1H). Watches for the 1H weakening first, then a 10M burst of unusual volume with a flip.
        Shadow only: nothing here changes the live dashboard or any engine. Engine 4 does not use it.
      </div>

      {date === today ? <TurnWatchStrip model={model} /> : (
        <div style={{ color: COLORS.muted, fontSize: 13, marginBottom: 12 }}>
          Showing markers for {date} (history). Turn Watch shows today only.
        </div>
      )}

      <MarkerLegend />
      {barsError ? <div style={{ color: COLORS.red, fontSize: 12 }}>ES candles unavailable: {barsError}</div> : null}
      {!barsError && dayBars.length === 0 ? (
        <div style={{ color: COLORS.muted, fontSize: 12 }}>No ES 10m candles for {date} yet.</div>
      ) : null}
      <EsChartWithMarkers bars={dayBars} markers={markers} />
      <div style={{ color: COLORS.muted, fontSize: 11, marginTop: 6 }}>
        {markers.length} marker{markers.length === 1 ? "" : "s"} for {date}
        {markers.length ? ` · first ${azTime(markers[0].candleStartUtc)} AZ` : ""}
      </div>
    </div>
  );
}
