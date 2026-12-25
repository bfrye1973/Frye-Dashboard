// src/pages/rows/RowChart/overlays/EsMasterStrategyOverlay.jsx
//
// ES Master strategy trades (owner Dec 25 2026): draws the research backtest's entries, stops and exits
// over the ES chart so the owner can check them by eye. RESEARCH ONLY: a fixed file of past trades
// (esMasterStrategyTrades.json), not a signal, never trades. 30m chart -> the 30m version; any other -> 1h.

import React, { useEffect, useMemo, useRef } from "react";
import data from "../esMasterStrategyTrades.json";
import { barPosition, barTimes, visibleTrades, versionFor, EXIT_COLORS, EXIT_LABELS } from "../esMasterStrategyModel";

export default function EsMasterStrategyOverlay({ visible = false, chart = null, priceSeries = null, chartReady = false, bars = [], timeframe = "1h" }) {
  const canvas = useRef(null);
  const version = versionFor(timeframe);
  const set = data.versions?.[version] ?? { trades: [], stats: {} };
  const times = useMemo(() => barTimes(bars), [bars]);
  const stepSec = useMemo(() => {
    const g = new Map();
    for (let i = 1; i < times.length; i += 1) { const d = times[i] - times[i - 1]; if (d > 0) g.set(d, (g.get(d) || 0) + 1); }
    return [...g.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || 3600;
  }, [times]);

  useEffect(() => {
    const cv = canvas.current;
    if (!visible || !chartReady || !chart || !priceSeries || !cv || !times.length) return undefined;
    const ts = chart.timeScale();
    // lightweight-charts returns 0 for a fractional logical index, so interpolate between whole bars ourselves.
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
      g.font = "11px sans-serif";
      visibleTrades(set.trades, Number(r.from) - 86400, Number(r.to) + 86400).forEach((tr) => {
        const long = tr.side === "LONG";
        const x0 = x(tr.t), y0 = y(tr.entry);
        if (x0 == null || y0 == null) return;
        const lastT = Math.max(...tr.exits.map((e) => e[2]));
        const x1 = x(lastT) ?? x0 + 40;
        // stop, P1, P2 lines for the life of the trade; labels sit left of the entry so they never cover exits
        const xEnd = Math.max(x1, x0 + 30);
        [[tr.stop, "#ef4444", "stop"], [tr.p1, "#22c55e", "P1"], [tr.p2, "#4ade80", "P2"]].forEach(([p, c, lab]) => {
          const yy = y(p); if (yy == null) return;
          g.strokeStyle = c; g.globalAlpha = 0.75; g.setLineDash([5, 4]); g.lineWidth = 1.2;
          g.beginPath(); g.moveTo(x0, yy); g.lineTo(xEnd, yy); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
          const txt = `${lab} ${p.toFixed(2)}`;
          g.fillStyle = c; g.fillText(txt, x0 - 4 - g.measureText(txt).width, yy + 4);
        });
        // entry arrow
        g.fillStyle = long ? "#60a5fa" : "#fb923c"; g.strokeStyle = "#ffffff"; g.lineWidth = 1;
        g.beginPath();
        if (long) { g.moveTo(x0, y0 - 2); g.lineTo(x0 - 8, y0 + 12); g.lineTo(x0 + 8, y0 + 12); }
        else { g.moveTo(x0, y0 + 2); g.lineTo(x0 - 8, y0 - 12); g.lineTo(x0 + 8, y0 - 12); }
        g.closePath(); g.fill(); g.stroke();
        g.fillStyle = "#e5e7eb"; g.fillText(`${tr.side} ${tr.entry.toFixed(2)} x${tr.qty}  ${tr.pts >= 0 ? "+" : ""}${tr.pts.toFixed(1)} pts`, x0 + 10, long ? y0 + 24 : y0 - 16);
        // exits: contracts leaving at the same time and price share one dot ("C2+C3 stop")
        const groups = new Map();
        tr.exits.forEach(([c, p, t, why]) => {
          const k = `${t}|${p}|${why}`;
          const gr = groups.get(k) || { p, t, why, cs: [] }; gr.cs.push(c.toUpperCase()); groups.set(k, gr);
        });
        [...groups.values()].forEach(({ p, t, why, cs }, i) => {
          const xx = x(t - 60), yy = y(p); if (xx == null || yy == null) return;
          const col = EXIT_COLORS[why] || "#ffffff";
          g.fillStyle = col; g.strokeStyle = "#ffffff"; g.lineWidth = 1.5;
          g.beginPath(); g.arc(xx, yy, 6, 0, Math.PI * 2); g.fill(); g.stroke();
          const txt = `${cs.join("+")} ${EXIT_LABELS[why] || why} ${p.toFixed(2)}`;
          const ty = yy + (long ? -10 : 18) + (long ? -12 : 12) * i;
          g.fillStyle = "rgba(11,15,26,0.8)"; g.fillRect(xx + 6, ty - 10, g.measureText(txt).width + 6, 13);
          g.fillStyle = col; g.fillText(txt, xx + 9, ty);
        });
      });
      g.restore();
    };
    draw();
    ts.subscribeVisibleLogicalRangeChange(draw);
    const timer = setInterval(draw, 400); // vertical zoom and resizes fire no time-range event
    return () => { try { ts.unsubscribeVisibleLogicalRangeChange(draw); } catch {} clearInterval(timer); };
  }, [visible, chart, priceSeries, chartReady, times, stepSec, set]);

  if (!visible) return null;
  const s = set.stats || {};
  return (
    <>
      <canvas ref={canvas} data-es-master-strategy-overlay style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 4 }} />
      <div data-es-master-strategy-legend style={{ position: "absolute", left: 70, bottom: 36, zIndex: 5, pointerEvents: "none", background: "rgba(11,15,26,0.85)", border: "1px solid #f59e0b", borderRadius: 6, padding: "4px 8px", color: "#e5e7eb", fontSize: 11, maxWidth: 460 }}>
        <b style={{ color: "#fbbf24" }}>ES Master strategy trades · {version} · research backtest, NOT VERIFIED</b>
        <div>{data.window?.from} → {data.window?.to} · {s.n} trades · win {s.win}% · {s.net} pts after costs · PF {s.pf}</div>
        <div>▲ long ▼ short · dots: <span style={{ color: EXIT_COLORS.P1 }}>P1/P2</span> · <span style={{ color: EXIT_COLORS.STOP }}>stop</span> · <span style={{ color: EXIT_COLORS.BAND_EXIT }}>line color</span> · <span style={{ color: EXIT_COLORS.EMA20_EXIT }}>EMA</span> · 30m chart shows the 30m version, others the 1h version</div>
      </div>
    </>
  );
}
