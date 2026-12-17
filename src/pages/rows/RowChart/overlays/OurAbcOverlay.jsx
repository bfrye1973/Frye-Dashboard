// src/pages/rows/RowChart/overlays/OurAbcOverlay.jsx
// LIVE (owner 12/17 14:57 AZ: "put the abc indicator on chart so i can see it"): our own ABC detector (PR #948) on the ES chart —
// letters 0/A/B/C on the candles (capitals = 18-pt swings, lower case = 5-pt swings), plus the 50%-of-C and Inv lines of the
// latest open setup. Backend: GET /api/v1/strategies/abc-detector. Own invisible series, so no other overlay's markers change.
// Evidence only — never a trade signal.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ourAbcMarkers, ourAbcLines, ourAbcTf, ourAbcStatusText, OUR_ABC_COLORS } from "../ourAbcModel";

const API_BASE =
  (typeof window !== "undefined" && (window.__API_BASE__ || "")) ||
  process.env.REACT_APP_API_BASE ||
  process.env.REACT_APP_API_URL ||
  "https://frye-market-backend-1.onrender.com";
const API_ROOT = API_BASE.replace(/\/+$/, "").replace(/\/api$/, "");
const REFRESH_MS = 60_000;

const BOX = {
  position: "absolute", zIndex: 118, background: "rgba(7,10,14,.92)", border: "1px solid #303842", borderRadius: 8,
  padding: "5px 9px", fontSize: 11, color: "#94a3b8", pointerEvents: "none", maxWidth: 440,
};

function Active({ chart, bars, timeframe }) {
  const tf = ourAbcTf(timeframe);
  const [setups, setSetups] = useState([]);
  const [status, setStatus] = useState("loading");
  const seriesRef = useRef(null);
  const linesRef = useRef([]);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 20000);
        const r = await fetch(`${API_ROOT}/api/v1/strategies/abc-detector?tf=${tf}&hours=24`, { signal: ctl.signal, cache: "no-store" });
        clearTimeout(to);
        const j = await r.json();
        if (!alive) return;
        setSetups(Array.isArray(j?.setups) ? j.setups : []);
        setStatus(r.ok ? "on" : "unreachable");
      } catch { if (alive) setStatus("unreachable"); }
    };
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => { alive = false; clearInterval(id); };
  }, [tf]);

  const lastBarTime = bars?.length ? bars[bars.length - 1]?.time : null;
  const barsKey = `${bars?.length || 0}|${lastBarTime}`;
  const markers = useMemo(() => ourAbcMarkers(setups, bars), [setups, barsKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const lines = useMemo(() => ourAbcLines(setups), [setups]);

  useEffect(() => {
    if (!chart) return undefined;
    let s = null;
    try {
      s = chart.addLineSeries({ priceScaleId: "right", color: "rgba(0,0,0,0)", lineVisible: false, lineWidth: 1,
        priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
      seriesRef.current = s;
    } catch (err) { console.error("[OurAbcOverlay] attach failed:", err); }
    return () => { try { if (s) chart.removeSeries(s); } catch {} seriesRef.current = null; linesRef.current = []; };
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
      for (const pl of linesRef.current) { try { s.removePriceLine(pl); } catch {} }
      linesRef.current = lines.map((l) => s.createPriceLine({ price: l.price, color: l.color, lineWidth: 1, lineStyle: l.lineStyle,
        axisLabelVisible: true, title: l.title }));
    } catch {}
  }, [markers, lines, barsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const latest = setups.reduce((m, x) => (!m || Date.parse(x?.points?.b?.barStartUtc) > Date.parse(m?.points?.b?.barStartUtc) ? x : m), null);
  const statusText = status === "on" ? `${setups.length} setup${setups.length === 1 ? "" : "s"} (last 24 h, ${tf} candles)`
    : status === "unreachable" ? "backend unreachable" : "loading…";
  return (
    <div data-testid="our-abc-legend" style={{ ...BOX, right: 80, bottom: 34 }}>
      <div style={{ color: "#e2e8f0", fontWeight: 900 }}>OUR ABC DETECTOR — evidence only</div>
      <div>
        <span style={{ color: OUR_ABC_COLORS.BULLISH }}>●</span> down ABC · <span style={{ color: OUR_ABC_COLORS.BEARISH }}>●</span> up ABC ·
        {" "}ABC = 18 pt · abc = 5 pt · {statusText}
      </div>
      {latest ? <div style={{ color: "#cbd5e1" }}>Latest: {ourAbcStatusText(latest)}</div> : null}
    </div>
  );
}

/** visible: ES chart only (decided by RowChart). */
export default function OurAbcOverlay({ visible = false, chart = null, chartReady = false, bars = [], timeframe = "10m" }) {
  if (!visible || !chartReady || !chart) return null;
  return <Active chart={chart} bars={bars} timeframe={timeframe} />;
}
