// src/pages/rows/RowChart/overlays/EsMasterLineOverlay.jsx
//
// ES Master line (owner Dec 12 2026): a 20 EMA over the candles, colored by ES Master at each candle —
// red under 50, yellow 50 to under 60 (consolidating), green 60 and up, with a 2-point buffer (owner Dec 27 2026). Display only; off by default.

import React, { useEffect, useMemo, useState } from "react";
import { buildEsMasterLine, ES_MASTER_COLORS, ES_MASTER_LINE_PERIOD } from "../esMasterLine";

const RAW_API_BASE =
  (typeof window !== "undefined" && (window.__API_BASE__ || "")) ||
  process.env.REACT_APP_API_BASE ||
  process.env.REACT_APP_API_URL ||
  "https://frye-market-backend-1.onrender.com";

const API_ROOT = RAW_API_BASE.replace(/\/+$/, "").replace(/\/api$/, "");
const HISTORY_ROUTE = `${API_ROOT}/api/v1/futures/es-master-history`;

export default function EsMasterLineOverlay({ visible = false, symbol = "ES", chart = null, chartReady = false, bars = [] }) {
  const [rows, setRows] = useState([]);
  const [fromIso, setFromIso] = useState(null);
  const [error, setError] = useState(null);
  const isES = String(symbol || "").toUpperCase() === "ES";

  useEffect(() => {
    if (!visible || !isES) return undefined;
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(HISTORY_ROUTE, { cache: "no-store" });
        const json = await res.json();
        if (!res.ok || json?.ok === false) throw new Error(json?.error || `HTTP ${res.status}`);
        if (!cancelled) { setRows(Array.isArray(json.rows) ? json.rows : []); setFromIso(json.from || null); setError(null); }
      } catch (err) {
        if (!cancelled) setError(err?.message || String(err));
      }
    }
    load();
    const timer = setInterval(load, 60_000);
    return () => { cancelled = true; clearInterval(timer); };
  }, [visible, isES]);

  const line = useMemo(() => buildEsMasterLine(bars, rows), [bars, rows]);

  useEffect(() => {
    if (!visible || !isES || !chartReady || !chart || !line.length) return undefined;
    let series = null;
    try {
      series = chart.addLineSeries({
        priceScaleId: "right",
        lineWidth: 4,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: true,
        title: "ES Master",
      });
      series.setData(line.map(({ time, value, color }) => ({ time, value, color })));
    } catch (err) {
      console.error("[EsMasterLineOverlay] attach failed:", err);
    }
    return () => { try { if (series) chart.removeSeries(series); } catch {} };
  }, [visible, isES, chartReady, chart, line]);

  if (!visible || !isES) return null;

  const last = rows.length ? rows[rows.length - 1] : null;
  const lastScore = Number(last?.master);
  const band = line.length ? line[line.length - 1].band : null; // same buffered colour as the line

  return (
    <div
      style={{
        position: "absolute", right: 70, top: 10, zIndex: 116, padding: "5px 9px",
        border: "1px solid rgba(148,163,184,0.35)", borderRadius: 8, background: "rgba(7,10,18,0.82)",
        color: "#e5e7eb", fontSize: 11, pointerEvents: "none", display: "flex", gap: 8, alignItems: "center",
      }}
      title="ES Master line: 20 EMA colored by ES Master (red < 50, yellow 50–60, green 60+; 2-pt buffer: green holds to 58, red only under 48 and holds to 52). Display only."
    >
      <strong style={{ letterSpacing: 0.4 }}>ES MASTER</strong>
      <span style={{ fontSize: 16, fontWeight: 900, color: band ? ES_MASTER_COLORS[band] : "#e5e7eb" }}>
        {Number.isFinite(lastScore) ? lastScore.toFixed(1) : "—"}
      </span>
      <span style={{ color: "#94a3b8" }}>
        {error ? "history unavailable" : `${ES_MASTER_LINE_PERIOD} EMA · since ${fromIso ? new Date(fromIso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) : "—"}`}
      </span>
    </div>
  );
}
