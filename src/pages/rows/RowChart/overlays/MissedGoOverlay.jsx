// src/pages/rows/RowChart/overlays/MissedGoOverlay.jsx
//
// Missed Engine 3 GOs (owner Dec 30 2026): every Engine 3 v8 GO since the 12/22 trade that Engine 6 stood down
// because Engine 4 had not confirmed volume. A fixed file (missedGosEngine4.json) built from the Engine 3 v8 day log
// and the saved replay snapshots. DISPLAY ONLY: never a signal, never trades.

import React, { useEffect, useMemo, useRef } from "react";
import data from "../missedGosEngine4.json";
import { barPosition, barTimes } from "../esMasterStrategyModel";
import { goLabel, goSubLabel, visibleGos } from "../missedGosModel";

const COL = { LONG: "#38bdf8", SHORT: "#f472b6" };

export default function MissedGoOverlay({ visible = false, chart = null, priceSeries = null, chartReady = false, bars = [] }) {
  const canvas = useRef(null);
  const times = useMemo(() => barTimes(bars), [bars]);
  const stepSec = useMemo(() => {
    const g = new Map();
    for (let i = 1; i < times.length; i += 1) { const d = times[i] - times[i - 1]; if (d > 0) g.set(d, (g.get(d) || 0) + 1); }
    return [...g.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || 600;
  }, [times]);

  useEffect(() => {
    const cv = canvas.current;
    if (!visible || !chartReady || !chart || !priceSeries || !cv || !times.length) return undefined;
    const ts = chart.timeScale();
    const x = (t) => {
      const p = barPosition(times, t, stepSec); if (p == null) return null;
      const i = Math.floor(p), a = ts.logicalToCoordinate(i), b = ts.logicalToCoordinate(i + 1);
      if (a == null || b == null) return null;
      return a + (b - a) * (p - i);
    };
    const y = (p) => priceSeries.priceToCoordinate(p);
    const draw = () => {
      const w = cv.clientWidth, h = cv.clientHeight, dpr = window.devicePixelRatio || 1;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
      const r = ts.getVisibleRange(); if (!r) return;
      const paneW = w - (chart.priceScale("right").width() || 0), paneH = h - (ts.height() || 0);
      g.save(); g.beginPath(); g.rect(0, 0, paneW, paneH); g.clip();
      visibleGos(data.gos, Number(r.from), Number(r.to)).forEach((go) => {
        const long = go.side === "LONG", col = COL[go.side];
        const x0 = x(go.t), y0 = y(go.price);
        if (x0 == null || y0 == null) return;
        // the zone it was in, faint, one hour wide
        const x1 = x(go.t + 3600) ?? x0 + 40, yl = y(go.zoneLow), yh = y(go.zoneHigh);
        if (yl != null && yh != null) { g.globalAlpha = 0.12; g.fillStyle = col; g.fillRect(x0, Math.min(yl, yh), Math.max(8, x1 - x0), Math.abs(yl - yh)); g.globalAlpha = 1; }
        // hollow arrow = a GO that never became a trade
        g.strokeStyle = col; g.lineWidth = 2; g.beginPath();
        if (long) { g.moveTo(x0, y0 + 2); g.lineTo(x0 - 8, y0 + 16); g.lineTo(x0 + 8, y0 + 16); }
        else { g.moveTo(x0, y0 - 2); g.lineTo(x0 - 8, y0 - 16); g.lineTo(x0 + 8, y0 - 16); }
        g.closePath(); g.stroke();
        // label
        const t1 = goLabel(go), t2 = goSubLabel(go);
        g.font = "bold 12px sans-serif"; const w1 = g.measureText(t1).width;
        g.font = "11px sans-serif"; const w2 = g.measureText(t2).width;
        const bw = Math.max(w1, w2) + 12, bx = x0 - 6, by = long ? y0 + 22 : y0 - 22 - 30;
        g.fillStyle = "rgba(11,15,26,0.9)"; g.fillRect(bx, by, bw, 32);
        g.strokeStyle = col; g.lineWidth = 1; g.strokeRect(bx, by, bw, 32);
        g.fillStyle = col; g.font = "bold 12px sans-serif"; g.fillText(t1, bx + 6, by + 14);
        g.fillStyle = "#e5e7eb"; g.font = "11px sans-serif"; g.fillText(t2, bx + 6, by + 27);
      });
      g.restore();
    };
    draw();
    ts.subscribeVisibleLogicalRangeChange(draw);
    const timer = setInterval(draw, 400);
    return () => { try { ts.unsubscribeVisibleLogicalRangeChange(draw); } catch {} clearInterval(timer); };
  }, [visible, chart, priceSeries, chartReady, times, stepSec]);

  if (!visible) return null;
  return (
    <>
      <canvas ref={canvas} data-missed-go-overlay style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 4 }} />
      <div data-missed-go-legend style={{ position: "absolute", left: 70, bottom: 80, zIndex: 5, pointerEvents: "none", background: "rgba(11,15,26,0.9)", border: "1px solid #38bdf8", borderRadius: 6, padding: "6px 10px", color: "#e5e7eb", fontSize: 12 }}>
        <b style={{ color: "#38bdf8" }}>Missed Engine 3 GOs · stopped because Engine 4 never confirmed · {data.gos.length} since the 12/22 trade</b>
        <div style={{ color: "#9ca3af" }}>hollow ▲ long / ▼ short at the GO price · faint box = the zone · record only, never a signal</div>
      </div>
    </>
  );
}
