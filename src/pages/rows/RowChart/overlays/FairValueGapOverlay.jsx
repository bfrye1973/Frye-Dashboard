// src/pages/rows/RowChart/overlays/FairValueGapOverlay.jsx
//
// Fair value gaps (owner Dec 27 2026): shades every fair value gap on the chart, on the timeframe shown.
// UP gaps blue, DOWN gaps orange. An open gap runs to the right edge and shrinks as price trades into it;
// a filled gap stops at the candle that filled it and is drawn faint. Display only; never a signal.
// Rules: ../fairValueGaps.js

import React, { useEffect, useMemo, useRef } from "react";
import { findFairValueGaps } from "../fairValueGaps";
import { barPosition, barTimes } from "../esMasterStrategyModel";

const COL = { UP: "#38bdf8", DOWN: "#fb923c" };

export default function FairValueGapOverlay({ visible = false, chart = null, priceSeries = null, chartReady = false, bars = [], showFilled = true }) {
  const canvas = useRef(null);
  const times = useMemo(() => barTimes(bars), [bars]);
  const gaps = useMemo(() => (visible ? findFairValueGaps(bars) : []), [visible, bars]);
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
      const from = Number(r.from), to = Number(r.to);
      const paneW = w - (chart.priceScale("right").width() || 0), paneH = h - (ts.height() || 0);
      g.save(); g.beginPath(); g.rect(0, 0, paneW, paneH); g.clip();
      g.font = "bold 10px sans-serif";
      for (const gap of gaps) {
        const end = gap.filledAt ?? Infinity;
        if (gap.t2 > to || end < from) continue;
        if (gap.filledAt && !showFilled) continue;
        const x0 = x(gap.t2); if (x0 == null) continue;
        const x1 = gap.filledAt ? (x(gap.filledAt) ?? x0 + 6) : paneW;
        const [lo, hi] = gap.left ?? [gap.bottom, gap.top];
        const yTop = y(hi), yBot = y(lo); if (yTop == null || yBot == null) continue;
        const c = COL[gap.side];
        g.globalAlpha = gap.filledAt ? 0.08 : 0.22; g.fillStyle = c; g.fillRect(x0, yTop, Math.max(4, x1 - x0), Math.max(2, yBot - yTop));
        g.globalAlpha = gap.filledAt ? 0.3 : 0.8; g.strokeStyle = c; g.lineWidth = 1; g.strokeRect(x0, yTop, Math.max(4, x1 - x0), Math.max(2, yBot - yTop));
        g.globalAlpha = gap.filledAt ? 0.45 : 1; g.fillStyle = c;
        g.fillText(`FVG ${gap.side === "UP" ? "▲" : "▼"} ${gap.size.toFixed(2)}`, x0 + 3, yTop - 3);
        g.globalAlpha = 1;
      }
      g.restore();
    };
    draw();
    ts.subscribeVisibleLogicalRangeChange(draw);
    const timer = setInterval(draw, 400);
    return () => { try { ts.unsubscribeVisibleLogicalRangeChange(draw); } catch {} clearInterval(timer); };
  }, [visible, chart, priceSeries, chartReady, times, stepSec, gaps, showFilled]);

  if (!visible) return null;
  const open = gaps.filter((g) => !g.filledAt).length;
  return (
    <>
      <canvas ref={canvas} data-fvg-overlay style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 4 }} />
      <div data-fvg-legend style={{ position: "absolute", right: 90, bottom: 36, zIndex: 5, pointerEvents: "none", background: "rgba(11,15,26,0.9)", border: "1px solid #38bdf8", borderRadius: 6, padding: "4px 8px", color: "#e5e7eb", fontSize: 11 }}>
        <b style={{ color: "#38bdf8" }}>Fair value gaps</b> · <span style={{ color: COL.UP }}>▲ up</span> <span style={{ color: COL.DOWN }}>▼ down</span> · {open} open, {gaps.length - open} filled (faint)
        <div style={{ color: "#9ca3af" }}>middle candle body ≥ 1× ATR(14), gap ≥ 1 pt · display only</div>
      </div>
    </>
  );
}
