// src/pages/rows/RowChart/overlays/Engine25VolumeTurnOverlay.jsx
// PREVIEW (feature-flagged): Engine 25 Volume Turn markers on the main ES 10m chart.
// SHADOW, evidence only. Engine 4 does not use it; nothing here changes any engine.
//   gray dot = 1H weakening start, arrow = 10M burst, gold square "SEQ" = sequence complete.
// Backend: GET /live/engine25-volume-turn (today) and /history?date= (other visible days,
// at most MAX_HISTORY_DATES per view; days cached at module level across remounts, today never cached).
// Every request times out after FETCH_TIMEOUT_MS -> unknown. A past day counts as known only when
// the reply is clean (see historyDayStatus); everything else is shown as unknown, never "no turn".
// When OFF this component renders nothing and runs no effects (no fetches).
// Plain language; no buy / sell / long / short / GO words. Times in Arizona.

import React, { useEffect, useMemo, useRef, useState } from "react";
import { MARKER_STYLE, markersAt } from "../../../engine25/volumeTurnPreviewModel";
import {
  FETCH_TIMEOUT_MS,
  cachedDay,
  dayReasonText,
  fetchJsonWithTimeout,
  historyDatesToFetch,
  loadDay,
  unknownDaysIn,
  isFinishedMarker,
  mergeMarkers,
  overlayChartMarkers,
  overlayMarkerLines,
  overlayStatus,
} from "../volumeTurnOverlayModel";

const API_BASE =
  (typeof window !== "undefined" && (window.__API_BASE__ || "")) ||
  process.env.REACT_APP_API_BASE ||
  process.env.REACT_APP_API_URL ||
  "https://frye-market-backend-1.onrender.com";
const API_ROOT = API_BASE.replace(/\/+$/, "").replace(/\/api$/, "");
const CURRENT_URL = `${API_ROOT}/live/engine25-volume-turn`;
const HISTORY_URL = (date) => `${API_ROOT}/live/engine25-volume-turn/history?date=${encodeURIComponent(date)}`;
const REFRESH_MS = 60_000;
const RANGE_DEBOUNCE_MS = 600;

const BOX = {
  position: "absolute",
  zIndex: 117,
  background: "rgba(7,10,14,.92)",
  border: "1px solid #303842",
  borderRadius: 8,
  padding: "5px 9px",
  fontSize: 11,
  color: "#94a3b8",
  pointerEvents: "none",
  maxWidth: 380,
};

function Legend({ status, count, unknownDays = [], note }) {
  const glyphs = [
    [MARKER_STYLE.WEAKENING_START.color, "●", "1H weakening"],
    [MARKER_STYLE.BURST_TO_BUYERS.color, "▲", "burst"],
    [MARKER_STYLE.BURST_TO_SELLERS.color, "▼", "burst"],
    [MARKER_STYLE.SEQUENCE_COMPLETE.color, "■", "SEQ"],
  ];
  return (
    <div data-testid="volume-turn-legend" style={{ ...BOX, right: 80, bottom: 34 }}>
      <div style={{ color: "#fbbf24", fontWeight: 900, letterSpacing: 0.3 }}>
        VOLUME TURN — SHADOW, evidence only
      </div>
      {note ? (
        <div>{note}</div>
      ) : (
        <>
          <div>
            {glyphs.map(([color, g, label], i) => (
              <span key={i} style={{ marginRight: 8 }}>
                <span style={{ color, fontWeight: 900 }}>{g}</span> {label}
              </span>
            ))}
          </div>
          <div data-testid="volume-turn-status" style={{ color: status.known ? "#94a3b8" : "#f97316" }}>
            {status.text}
          </div>
          <div>
            {count} marker{count === 1 ? "" : "s"} on finished candles
            {" · hover a marked candle · AZ times"}
          </div>
          {unknownDays.length ? (
            <div data-testid="volume-turn-unknown-days" style={{ color: "#f97316" }}>
              Unknown (not "no turn"): {unknownDays.map((u) => `${u.date} ${dayReasonText(u.why)}`).join(" · ")}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

function ActiveOverlay({ chart, priceSeries, bars }) {
  const [current, setCurrent] = useState(null);
  const [range, setRange] = useState(null);
  const [historyVersion, setHistoryVersion] = useState(0);
  const [hover, setHover] = useState([]);
  const currentInFlightRef = useRef(false);
  const currentSeqRef = useRef(0);
  const seriesUsedRef = useRef(null);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  // Today: current route, refreshed every minute while ON. Skips while a request is open;
  // only the newest request's reply is used; timeout -> unknown.
  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (currentInFlightRef.current) return;
      currentInFlightRef.current = true;
      const seq = ++currentSeqRef.current;
      let body;
      try {
        body = await fetchJsonWithTimeout(CURRENT_URL, { timeoutMs: FETCH_TIMEOUT_MS });
      } catch (e) {
        body = { ok: false, reason: e?.message === "TIMEOUT" ? "TIMEOUT" : "BACKEND_UNREACHABLE" };
      } finally {
        currentInFlightRef.current = false;
      }
      if (alive && seq === currentSeqRef.current) setCurrent(body);
    };
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  // Visible time range (debounced).
  useEffect(() => {
    if (!chart) return undefined;
    let timer = null;
    const ts = chart.timeScale();
    const read = () => {
      try {
        const r = ts.getVisibleRange();
        if (r && Number.isFinite(Number(r.from)) && Number.isFinite(Number(r.to))) {
          setRange({ from: Number(r.from), to: Number(r.to) });
        }
      } catch {}
    };
    const onChange = () => {
      clearTimeout(timer);
      timer = setTimeout(read, RANGE_DEBOUNCE_MS);
    };
    read();
    try { ts.subscribeVisibleTimeRangeChange(onChange); } catch {}
    return () => {
      clearTimeout(timer);
      try { ts.unsubscribeVisibleTimeRangeChange(onChange); } catch {}
    };
  }, [chart]);

  // Past visible days: history route through the module-level day cache (bounded per view).
  const pastDates = useMemo(() => (range ? historyDatesToFetch(range.from, range.to) : []), [range]);
  useEffect(() => {
    pastDates.forEach((d) => {
      loadDay(d, (date) => fetchJsonWithTimeout(HISTORY_URL(date), { timeoutMs: FETCH_TIMEOUT_MS }))
        .then((changed) => { if (changed && mountedRef.current) setHistoryVersion((v) => v + 1); })
        .catch(() => {});
    });
  }, [pastDates]);

  const markers = useMemo(() => {
    const hist = pastDates.map((d) => cachedDay(d)).filter((c) => c && c.known).map((c) => c.markers);
    return mergeMarkers(Array.isArray(current?.markers) ? current.markers : [], ...hist);
  }, [current, pastDates, historyVersion]); // eslint-disable-line react-hooks/exhaustive-deps -- day cache is read on each update

  const unknownDays = useMemo(
    () => unknownDaysIn(pastDates),
    [pastDates, historyVersion] // eslint-disable-line react-hooks/exhaustive-deps
  );

  // Bars identity changes on every tick; markers only need re-placing when the candle set changes.
  const lastBarTime = bars?.length ? bars[bars.length - 1]?.time : null;
  const barsKey = `${bars?.length || 0}|${lastBarTime}`;
  const chartMarkers = useMemo(
    () => overlayChartMarkers(markers, bars),
    [markers, barsKey] // eslint-disable-line react-hooks/exhaustive-deps
  );

  // Draw on the price series; clear only what this overlay drew when it turns OFF.
  useEffect(() => {
    if (!priceSeries) return undefined;
    try {
      priceSeries.setMarkers(chartMarkers);
      seriesUsedRef.current = priceSeries;
    } catch {}
    return undefined;
  }, [priceSeries, chartMarkers]);
  useEffect(() => () => {
    try { seriesUsedRef.current?.setMarkers([]); } catch {}
  }, []);

  // Hover numbers.
  useEffect(() => {
    if (!chart) return undefined;
    const onMove = (param) => {
      const t = typeof param?.time === "number" ? param.time : null;
      setHover(t === null ? [] : markersAt(markers, t).filter((m) => isFinishedMarker(m)));
    };
    try { chart.subscribeCrosshairMove(onMove); } catch {}
    return () => {
      try { chart.unsubscribeCrosshairMove(onMove); } catch {}
    };
  }, [chart, markers]);

  const status = overlayStatus(current);

  return (
    <>
      <Legend status={status} count={chartMarkers.length} unknownDays={unknownDays} />
      {hover.length ? (
        <div data-testid="volume-turn-hover" style={{ ...BOX, right: 80, bottom: 112, color: "#f8fafc", fontSize: 12 }}>
          {hover.map((m) => (
            <div key={m.key || `${m.type}|${m.candleStartUtc}`} style={{ marginBottom: 6 }}>
              {overlayMarkerLines(m).map((line, i) => (
                <div key={i} style={{ fontWeight: i === 0 ? 900 : 500, color: i === 0 ? "#f8fafc" : "#94a3b8" }}>{line}</div>
              ))}
            </div>
          ))}
          <div style={{ color: "#fbbf24", fontSize: 10 }}>Evidence only — shadow. Engine 4 does not use it.</div>
        </div>
      ) : null}
    </>
  );
}

/**
 * visible: flag on AND toggle on AND symbol ES (decided by RowChart).
 * OFF -> returns null; no hooks run, nothing fetched, nothing drawn.
 */
export default function Engine25VolumeTurnOverlay({
  visible = false,
  timeframe = "10m",
  chart = null,
  priceSeries = null,
  chartReady = false,
  bars = [],
}) {
  if (!visible) return null;
  if (timeframe !== "10m") {
    return <Legend note="Volume Turn markers show on the 10m chart only." status={{ known: false, text: "" }} count={0} />;
  }
  if (!chartReady || !chart || !priceSeries) return null;
  return <ActiveOverlay chart={chart} priceSeries={priceSeries} bars={bars} />;
}
