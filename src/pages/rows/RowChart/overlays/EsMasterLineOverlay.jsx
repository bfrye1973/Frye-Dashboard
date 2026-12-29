// src/pages/rows/RowChart/overlays/EsMasterLineOverlay.jsx
//
// ES Master line (owner Dec 12 2026): a 20 EMA over the candles, colored by ES Master at each candle —
// red below 45, yellow 45 to 63, green above 63, with a 2-point buffer (owner Dec 27 2026 18:28). Display only; off by default.
// noVolume (owner Dec 29 2026): a separate copy read from ?variant=novolume (same meter, volume part left out).
// dayOnly (owner Dec 29 2026): a separate copy drawn only in stock hours (9:30–16:00 New York); blank after hours.

import React, { useEffect, useMemo, useState } from "react";
import { buildEsMasterLine, dayOnlySessions, ES_MASTER_COLORS, ES_MASTER_LINE_PERIOD } from "../esMasterLine";

const RAW_API_BASE =
  (typeof window !== "undefined" && (window.__API_BASE__ || "")) ||
  process.env.REACT_APP_API_BASE ||
  process.env.REACT_APP_API_URL ||
  "https://frye-market-backend-1.onrender.com";

const API_ROOT = RAW_API_BASE.replace(/\/+$/, "").replace(/\/api$/, "");
const HISTORY_ROUTE = `${API_ROOT}/api/v1/futures/es-master-history`;

export default function EsMasterLineOverlay({ visible = false, symbol = "ES", chart = null, chartReady = false, bars = [], dayOnly = false, noVolume = false }) {
  const [rows, setRows] = useState([]);
  const [fromIso, setFromIso] = useState(null);
  const [error, setError] = useState(null);
  const isES = String(symbol || "").toUpperCase() === "ES";

  useEffect(() => {
    if (!visible || !isES) return undefined;
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(noVolume ? `${HISTORY_ROUTE}?variant=novolume` : HISTORY_ROUTE, { cache: "no-store" });
        const json = await res.json();
        if (!res.ok || json?.ok === false) throw new Error(json?.error || `HTTP ${res.status}`);
        // Until the backend serves the no-volume copy it answers with the normal one: never draw that as "no volume".
        if (noVolume && json?.variant !== "novolume") throw new Error("NO_VOLUME_NOT_AVAILABLE");
        if (!cancelled) { setRows(Array.isArray(json.rows) ? json.rows : []); setFromIso(json.from || null); setError(null); }
      } catch (err) {
        if (!cancelled) setError(err?.message || String(err));
      }
    }
    load();
    const timer = setInterval(load, 60_000);
    return () => { cancelled = true; clearInterval(timer); };
  }, [visible, isES, noVolume]);

  const line = useMemo(() => buildEsMasterLine(bars, rows), [bars, rows]);

  useEffect(() => {
    if (!visible || !isES || !chartReady || !chart || !line.length) return undefined;
    const made = [];
    const opts = (title) => ({ priceScaleId: "right", lineWidth: 4, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: true, title });
    try {
      if (dayOnly) {
        const sessions = dayOnlySessions(line);
        sessions.forEach((pts, i) => {
          const s = chart.addLineSeries(opts(i === sessions.length - 1 ? "ES Master (day)" : ""));
          s.setData(pts); made.push(s);
        });
      } else {
        const s = chart.addLineSeries({ ...opts(noVolume ? "ES Master (no vol)" : "ES Master"), ...(noVolume ? { lineWidth: 3, lineStyle: 2 } : {}) });
        s.setData(line.map(({ time, value, color }) => ({ time, value, color }))); made.push(s);
      }
    } catch (err) {
      console.error("[EsMasterLineOverlay] attach failed:", err);
    }
    return () => { made.forEach((s) => { try { chart.removeSeries(s); } catch {} }); };
  }, [visible, isES, chartReady, chart, line, dayOnly]);

  if (!visible || !isES) return null;

  const last = rows.length ? rows[rows.length - 1] : null;
  const lastScore = Number(last?.master);
  const band = line.length ? line[line.length - 1].band : null; // same buffered colour as the line

  return (
    <div
      style={{
        position: "absolute", right: 70, top: noVolume ? 70 : dayOnly ? 40 : 10, zIndex: 116, padding: "5px 9px",
        border: "1px solid rgba(148,163,184,0.35)", borderRadius: 8, background: "rgba(7,10,18,0.82)",
        color: "#e5e7eb", fontSize: 11, pointerEvents: "none", display: "flex", gap: 8, alignItems: "center",
      }}
      title="ES Master line: 20 EMA colored by ES Master (red below 45, yellow 45–63, green above 63; 2-pt buffer: green holds down to 61, red holds up to 47). Display only."
    >
      <strong style={{ letterSpacing: 0.4 }}>{noVolume ? "ES MASTER · NO VOLUME" : dayOnly ? "ES MASTER · DAY ONLY" : "ES MASTER"}</strong>
      <span style={{ fontSize: 16, fontWeight: 900, color: band ? ES_MASTER_COLORS[band] : "#e5e7eb" }}>
        {Number.isFinite(lastScore) ? lastScore.toFixed(1) : "—"}
      </span>
      <span style={{ color: "#94a3b8" }}>
        {error ? "history unavailable" : noVolume ? "same meter, volume left out · dashed" : dayOnly ? "blank after hours (9:30–4:00 New York)" : `${ES_MASTER_LINE_PERIOD} EMA · since ${fromIso ? new Date(fromIso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) : "—"}`}
      </span>
    </div>
  );
}
