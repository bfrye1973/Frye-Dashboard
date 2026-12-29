// src/pages/rows/RowChart/overlays/DistributionPaneOverlay.jsx
//
// Distribution v2 card: Oct 28 - Dec 29 2026 rebuilt by Engine 25 from saved 4h snapshots, then recorded live (owner Dec 29 2026: "start recording the real data now plus a dashboard indicator
// that draws it under your chart"). Reads /api/v1/engine25/distribution-history (one row per 10 minutes since
// recording started) and draws the card number (4h structural selling pressure, 0-100 %) in a band under the candles,
// with a dashed line at 40. Display only; never a signal, never trades. Off by default.
import React, { useEffect, useMemo, useRef, useState } from "react";

const ROUTE = "/api/v1/engine25/distribution-history";
const SCALE_ID = "distribution-v2";
export const DISTRIBUTION_REF_LEVEL = 40; // the owner's test number (Dec 29 2026)

const RAW_API_BASE =
  (typeof window !== "undefined" && (window.__API_BASE__ || "")) ||
  process.env.REACT_APP_API_BASE ||
  process.env.REACT_APP_API_URL ||
  "https://frye-market-backend-1.onrender.com";

const API_ROOT = RAW_API_BASE.replace(/\/+$/, "").replace(/\/api$/, "");
const toSec = (t) => { const n = Number(t); return n > 1e11 ? Math.floor(n / 1000) : n; };

/** For each chart candle, the last recorded card value at or before that candle's close. */
export function alignToBars(rows = [], bars = []) {
  const r = rows.filter((x) => Number.isFinite(Number(x?.card))).map((x) => ({ t: toSec(x.t), v: Number(x.card) })).sort((a, b) => a.t - b.t);
  const b = bars.map((x) => toSec(x.time)).filter(Number.isFinite).sort((p, q) => p - q);
  if (!r.length || b.length < 2) return [];
  const gaps = b.slice(1).map((t, i) => t - b[i]).filter((g) => g > 0).sort((p, q) => p - q);
  const tf = gaps[Math.floor(gaps.length / 2)] || 600;
  const out = []; let j = -1;
  for (const t of b) {
    const close = t + tf;
    while (j + 1 < r.length && r[j + 1].t <= close) j += 1;
    if (j >= 0 && r[j].t >= t - 6 * 3600) out.push({ time: t, value: r[j].v }); // no stretching a value over a long gap
  }
  return out;
}

export default function DistributionPaneOverlay({ visible = false, symbol = "ES", chart = null, chartReady = false, bars = [] }) {
  const isES = String(symbol || "").toUpperCase().replace(/[^A-Z]/g, "").startsWith("ES");
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState(null);
  const [hover, setHover] = useState(null); // { time, value } under the mouse (owner Dec 29: "i hover over line but doesnt give me number")

  useEffect(() => {
    if (!visible || !isES) return undefined;
    let dead = false;
    const load = async () => {
      try {
        const res = await fetch(`${API_ROOT}${ROUTE}`, { cache: "no-store" });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.ok) throw new Error(json?.error || `HTTP ${res.status}`);
        if (!dead) { setRows(Array.isArray(json.rows) ? json.rows : []); setMeta({ first: json.firstTime, count: json.count }); setError(null); }
      } catch (err) {
        if (!dead) setError(String(err?.message || err));
      }
    };
    load();
    const id = setInterval(load, 5 * 60 * 1000);
    return () => { dead = true; clearInterval(id); };
  }, [visible, isES]);

  const line = useMemo(() => alignToBars(rows, bars), [rows, bars]);
  const latest = rows.length ? Number(rows[rows.length - 1].card) : null;

  useEffect(() => {
    if (!visible || !isES || !chartReady || !chart || !line.length) return undefined;
    const made = [];
    try {
      const fixed = () => ({ priceRange: { minValue: 0, maxValue: 100 } });
      const s = chart.addLineSeries({ priceScaleId: SCALE_ID, color: "#ef4444", lineWidth: 2, priceLineVisible: false, lastValueVisible: true, title: "Distribution", autoscaleInfoProvider: fixed });
      s.setData(line); made.push(s);
      const ref = chart.addLineSeries({ priceScaleId: SCALE_ID, color: "rgba(148,163,184,0.6)", lineWidth: 1, lineStyle: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, title: `${DISTRIBUTION_REF_LEVEL}`, autoscaleInfoProvider: fixed });
      ref.setData(line.map((p) => ({ time: p.time, value: DISTRIBUTION_REF_LEVEL }))); made.push(ref);
      chart.priceScale(SCALE_ID).applyOptions({ visible: false, borderVisible: false, scaleMargins: { top: 0.62, bottom: 0.22 } });
    } catch (err) {
      console.error("[DistributionPaneOverlay] attach failed:", err);
    }
    return () => { made.forEach((s) => { try { chart.removeSeries(s); } catch {} }); };
  }, [visible, isES, chartReady, chart, line]);

  // Hover: subscribe once per chart and read the latest line from a ref, so live data updates (which redraw the
  // line every few seconds) do not wipe the number under the mouse. Looks the value up by the time under the mouse.
  const lineRef = useRef(line);
  lineRef.current = line;
  useEffect(() => {
    if (!visible || !isES || !chartReady || !chart) return undefined;
    const onMove = (param) => {
      const L = lineRef.current || [];
      let t = typeof param?.time === "number" ? param.time : null;
      if (t === null && param?.point) { try { const c = chart.timeScale().coordinateToTime(param.point.x); t = typeof c === "number" ? c : null; } catch {} }
      if (t === null || !L.length) { setHover(null); return; }
      let lo = 0, hi = L.length - 1, k = -1;
      while (lo <= hi) { const m = (lo + hi) >> 1; if (L[m].time <= t) { k = m; lo = m + 1; } else hi = m - 1; }
      setHover(k >= 0 ? { time: L[k].time, value: L[k].value } : null);
    };
    try { chart.subscribeCrosshairMove(onMove); } catch {}
    return () => { try { chart.unsubscribeCrosshairMove(onMove); } catch {} setHover(null); };
  }, [visible, isES, chartReady, chart]);

  if (!visible || !isES) return null;
  const since = meta?.first ? new Date(meta.first).toLocaleString("en-US", { timeZone: "America/Phoenix", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : null;
  return (
    <div style={{ position: "absolute", left: 14, bottom: 120, zIndex: 116, pointerEvents: "none", padding: "4px 8px", borderRadius: 8,
      border: "1px solid rgba(239,68,68,0.45)", background: "rgba(7,10,18,0.82)", color: "#e5e7eb", fontSize: 11 }}
      title="Distribution v2 card (4h structural selling pressure), recorded every 10 minutes. Display only.">
      <strong style={{ letterSpacing: 0.4 }}>DISTRIBUTION</strong>{" "}
      {hover ? (
        <span style={{ marginRight: 8 }}>
          <span style={{ opacity: 0.7 }}>at {new Date(hover.time * 1000).toLocaleString("en-US", { timeZone: "America/Phoenix", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} AZ:</span>{" "}
          <span style={{ color: hover.value >= DISTRIBUTION_REF_LEVEL ? "#ef4444" : "#22c55e", fontWeight: 800 }}>{hover.value.toFixed(0)}%</span>
          <span style={{ opacity: 0.7 }}> · now</span>
        </span>
      ) : null}
      <span style={{ color: Number.isFinite(latest) && latest >= DISTRIBUTION_REF_LEVEL ? "#ef4444" : "#22c55e", fontWeight: 800 }}>
        {Number.isFinite(latest) ? `${latest.toFixed(0)}%` : "—"}
      </span>{" "}
      <span style={{ opacity: 0.7 }}>
        {error ? "history unavailable" : rows.length ? `4h selling pressure · dashed = ${DISTRIBUTION_REF_LEVEL} · since ${since} AZ (rebuilt to Dec 29, then live)` : "recording started — no readings yet"}
      </span>
    </div>
  );
}
