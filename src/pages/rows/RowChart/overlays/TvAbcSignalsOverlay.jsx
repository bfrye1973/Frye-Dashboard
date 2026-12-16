// src/pages/rows/RowChart/overlays/TvAbcSignalsOverlay.jsx
// PREVIEW (?abcOverlay=1): the owner's TradingView "ABC Model [TriggerTrades]" alerts as markers on the ES chart candles
// (owner 12/16 14:41 AZ). Backend: GET /api/v1/engine22/tv-signals. Markers sit on their own invisible line series, so they never
// replace another overlay's markers. Evidence only — no trade permission. Times in Arizona.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { abcChartMarkers, azTime } from "../tvAbcSignalsModel";

const API_BASE =
  (typeof window !== "undefined" && (window.__API_BASE__ || "")) ||
  process.env.REACT_APP_API_BASE ||
  process.env.REACT_APP_API_URL ||
  "https://frye-market-backend-1.onrender.com";
const API_ROOT = API_BASE.replace(/\/+$/, "").replace(/\/api$/, "");
const URL = `${API_ROOT}/api/v1/engine22/tv-signals?limit=300`;
const REFRESH_MS = 30_000;

const BOX = {
  position: "absolute", zIndex: 118, background: "rgba(7,10,14,.92)", border: "1px solid #303842", borderRadius: 8,
  padding: "5px 9px", fontSize: 11, color: "#94a3b8", pointerEvents: "none", maxWidth: 420,
};

function Active({ chart, bars }) {
  const [events, setEvents] = useState([]);
  const [status, setStatus] = useState("loading");
  const [hover, setHover] = useState([]);
  const seriesRef = useRef(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 15000);
        const r = await fetch(URL, { signal: ctl.signal, cache: "no-store" }); clearTimeout(to);
        const j = await r.json();
        if (!alive) return;
        setEvents(Array.isArray(j?.events) ? j.events : []);
        setStatus(j?.webhookOn ? "on" : "off");
      } catch { if (alive) setStatus("unreachable"); }
    };
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => { alive = false; clearInterval(id); };
  }, []);

  const lastBarTime = bars?.length ? bars[bars.length - 1]?.time : null;
  const barsKey = `${bars?.length || 0}|${lastBarTime}`;
  const markers = useMemo(() => abcChartMarkers(events, bars), [events, barsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Own invisible series carrying the candle times, so the markers sit on the candles without touching the price series markers.
  useEffect(() => {
    if (!chart) return undefined;
    let s = null;
    try {
      s = chart.addLineSeries({ priceScaleId: "right", color: "rgba(0,0,0,0)", lineVisible: false, lineWidth: 1,
        priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
      seriesRef.current = s;
    } catch (err) { console.error("[TvAbcSignalsOverlay] attach failed:", err); }
    return () => { try { if (s) chart.removeSeries(s); } catch {} seriesRef.current = null; };
  }, [chart]);

  useEffect(() => {
    const s = seriesRef.current;
    if (!s) return;
    try {
      const data = (Array.isArray(bars) ? bars : []).map((b) => {
        const t = Number(b?.time); return { time: t > 1e12 ? Math.floor(t / 1000) : t, value: Number(b?.close) };
      }).filter((p) => Number.isFinite(p.time) && Number.isFinite(p.value));
      s.setData(data);
      s.setMarkers(markers.map(({ time, position, color, shape, text }) => ({ time, position, color, shape, text })));
    } catch {}
  }, [markers, barsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!chart) return undefined;
    const onMove = (p) => { const t = typeof p?.time === "number" ? p.time : null; setHover(t === null ? [] : markers.filter((m) => m.time === t)); };
    try { chart.subscribeCrosshairMove(onMove); } catch {}
    return () => { try { chart.unsubscribeCrosshairMove(onMove); } catch {} };
  }, [chart, markers]);

  const statusText = status === "on" ? `${markers.length} ABC signal${markers.length === 1 ? "" : "s"} on the loaded candles`
    : status === "off" ? "webhook off" : status === "unreachable" ? "backend unreachable" : "loading…";
  return (
    <>
      <div data-testid="abc-legend" style={{ ...BOX, left: 70, bottom: 34 }}>
        <div style={{ color: "#2dd4bf", fontWeight: 900 }}>ABC MODEL (TradingView) — PREVIEW, evidence only</div>
        <div><span style={{ color: "#2dd4bf" }}>▲</span> bullish · <span style={{ color: "#f87171" }}>▼</span> bearish · <span style={{ color: "#fbbf24" }}>●</span> other · {statusText}</div>
      </div>
      {hover.length ? (
        <div data-testid="abc-hover" style={{ ...BOX, left: 70, bottom: 80, color: "#f8fafc", fontSize: 12 }}>
          {hover.map((m, i) => (
            <div key={i} style={{ marginBottom: 4 }}>
              <div style={{ fontWeight: 900 }}>ABC Model · {azTime(m._receivedAtUtc)}</div>
              <div style={{ color: "#94a3b8", whiteSpace: "pre-wrap" }}>{m._message.slice(0, 400)}</div>
            </div>
          ))}
          <div style={{ color: "#fbbf24", fontSize: 10 }}>Evidence only — never a trade signal.</div>
        </div>
      ) : null}
    </>
  );
}

/** visible: preview flag on AND symbol ES (decided by RowChart). OFF -> nothing runs. */
export default function TvAbcSignalsOverlay({ visible = false, chart = null, chartReady = false, bars = [] }) {
  if (!visible || !chartReady || !chart) return null;
  return <Active chart={chart} bars={bars} />;
}
