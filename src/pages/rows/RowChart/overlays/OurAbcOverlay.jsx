// src/pages/rows/RowChart/overlays/OurAbcOverlay.jsx
// LIVE (owner 12/17): our own ABC detector on the ES chart. Owner 12/17 15:34: "make it look like trading view, just abc,
// looks professional". So: only the current ABC of each swing size, small letter tags 0 A B C on the candles (price on hover),
// and short "50% of C" / "Inv of C (price)" lines from C to the right while the setup is open. Drawn as HTML on top of the chart
// (positions from the chart's own coordinates); an invisible line series gives the price scale. Evidence only — never a trade signal.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ourAbcBadges, ourAbcLines, ourAbcTf, ourAbcRules, ourAbcStatusText, latestPerSize, OUR_ABC_COLORS } from "../ourAbcModel";

const API_BASE =
  (typeof window !== "undefined" && (window.__API_BASE__ || "")) ||
  process.env.REACT_APP_API_BASE ||
  process.env.REACT_APP_API_URL ||
  "https://frye-market-backend-1.onrender.com";
const API_ROOT = API_BASE.replace(/\/+$/, "").replace(/\/api$/, "");
const REFRESH_MS = 60_000;

const LEGEND = {
  position: "absolute", zIndex: 118, background: "rgba(7,10,14,.88)", border: "1px solid #303842", borderRadius: 6,
  padding: "4px 8px", fontSize: 11, color: "#94a3b8", pointerEvents: "none", maxWidth: 420, right: 80, bottom: 34,
};

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function Tag({ b, x, y }) {
  const size = b.big ? 24 : 19; // owner 12/17 16:02: bigger letters
  const gap = b.big ? 12 : 10;
  const top = b.above ? y - gap - size : y + gap;
  const fill = hexA(b.color, b.done ? 0.6 : b.big ? 0.9 : 0.65);
  return (
    <div title={b.hint} style={{
      position: "absolute", left: x, transform: "translateX(-50%)", top, minWidth: size, height: size, padding: "0 5px", whiteSpace: "nowrap",
      boxSizing: "border-box", borderRadius: 4, background: fill, color: "#fff",
      fontSize: b.big ? 15 : 12.5, fontWeight: 800, lineHeight: `${size}px`, textAlign: "center", fontFamily: "Inter, Arial, sans-serif",
      boxShadow: "0 1px 2px rgba(0,0,0,.4)", pointerEvents: "auto", cursor: "default", zIndex: 117,
    }}>
      {b.letter}
      <div style={{ position: "absolute", left: "50%", marginLeft: -4, width: 0, height: 0,
        borderLeft: "4px solid transparent", borderRight: "4px solid transparent",
        ...(b.above ? { bottom: -4, borderTop: `4px solid ${fill}` } : { top: -4, borderBottom: `4px solid ${fill}` }) }} />
    </div>
  );
}

function Level({ l, x, y, width }) {
  const w = Math.max(0, width - x - 2);
  return (
    <>
      <div style={{ position: "absolute", left: x, top: y, width: w, height: 0, zIndex: 116, pointerEvents: "none",
        borderTop: `1px ${l.dash ? "dashed" : "dotted"} ${hexA(l.color, l.big ? 0.9 : 0.6)}` }} />
      <div style={{ position: "absolute", left: Math.max(x, x + w - 160), top: y - 10, zIndex: 117, pointerEvents: "none",
        background: hexA(l.color, l.big ? 0.85 : 0.6), color: "#fff", fontSize: 12, fontWeight: 700, padding: "1px 7px",
        borderRadius: 3, whiteSpace: "nowrap", fontFamily: "Inter, Arial, sans-serif" }}>{l.label}</div>
    </>
  );
}

function Active({ chart, bars, timeframe }) {
  const tf = ourAbcTf(timeframe);
  const rules = ourAbcRules();
  const [setups, setSetups] = useState([]);
  const [status, setStatus] = useState("loading");
  const [layout, setLayout] = useState({ tags: [], levels: [], width: 0 });
  const seriesRef = useRef(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 20000);
        const r = await fetch(`${API_ROOT}/api/v1/strategies/abc-detector?tf=${tf}&hours=48&per=20&rules=${rules}`, { signal: ctl.signal, cache: "no-store" });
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
  }, [tf, rules]);

  const lastBarTime = bars?.length ? bars[bars.length - 1]?.time : null;
  const barsKey = `${bars?.length || 0}|${lastBarTime}`;
  const badges = useMemo(() => ourAbcBadges(setups, bars), [setups, barsKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const lines = useMemo(() => ourAbcLines(setups, bars), [setups, barsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Invisible series on the right price scale: gives priceToCoordinate without touching other series.
  useEffect(() => {
    if (!chart) return undefined;
    let s = null;
    try {
      s = chart.addLineSeries({ priceScaleId: "right", color: "rgba(0,0,0,0)", lineVisible: false, lineWidth: 1,
        priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
      seriesRef.current = s;
    } catch (err) { console.error("[OurAbcOverlay] attach failed:", err); }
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
    } catch {}
  }, [barsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the tags on their candles while the chart scrolls / zooms.
  useEffect(() => {
    if (!chart) return undefined;
    let raf = 0, last = "";
    const place = () => {
      raf = 0;
      const s = seriesRef.current;
      if (!s) return;
      try {
        const ts = chart.timeScale();
        const width = ts.width();
        const tags = badges.map((b) => ({ b, x: ts.timeToCoordinate(b.time), y: s.priceToCoordinate(b.price) }))
          .filter((t) => Number.isFinite(t.x) && Number.isFinite(t.y) && t.x >= 0 && t.x <= width);
        const levels = lines.map((l) => {
          let x = ts.timeToCoordinate(l.from);
          if (!Number.isFinite(x)) x = 0;
          return { l, x: Math.max(0, x), y: s.priceToCoordinate(l.price) };
        }).filter((v) => Number.isFinite(v.y) && v.x < width);
        const key = JSON.stringify([width, tags.map((t) => [t.b.key, Math.round(t.x), Math.round(t.y)]), levels.map((v) => [v.l.key, Math.round(v.x), Math.round(v.y)])]);
        if (key !== last) { last = key; setLayout({ tags, levels, width }); }
      } catch {}
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(place); };
    kick();
    const ts = chart.timeScale();
    try { ts.subscribeVisibleLogicalRangeChange(kick); } catch {}
    const id = setInterval(kick, 250); // catches price-scale zoom and resizes
    return () => {
      clearInterval(id); if (raf) cancelAnimationFrame(raf);
      try { ts.unsubscribeVisibleLogicalRangeChange(kick); } catch {}
    };
  }, [chart, badges, lines]);

  const current = latestPerSize(setups);
  const statusText = status === "unreachable" ? "backend unreachable" : status === "loading" ? "loading…" : `${tf} candles${rules === "v2" ? " · rules v2 preview" : ""}`;
  return (
    <>
      {layout.levels.map((v) => <Level key={v.l.key} l={v.l} x={v.x} y={v.y} width={layout.width} />)}
      {layout.tags.map((t) => <Tag key={t.b.key} b={t.b} x={t.x} y={t.y} />)}
      <div data-testid="our-abc-legend" style={LEGEND}>
        <div style={{ color: "#e2e8f0", fontWeight: 800 }}>ABC Detector <span style={{ color: "#64748b", fontWeight: 400 }}>· evidence only · {statusText}</span></div>
        {current.map((s) => (
          <div key={s.id}><span style={{ color: OUR_ABC_COLORS[s.side] }}>■</span> {ourAbcStatusText(s)}</div>
        ))}
      </div>
    </>
  );
}

/** visible: ES chart only (decided by RowChart). */
export default function OurAbcOverlay({ visible = false, chart = null, chartReady = false, bars = [], timeframe = "10m" }) {
  if (!visible || !chartReady || !chart) return null;
  return <Active chart={chart} bars={bars} timeframe={timeframe} />;
}
