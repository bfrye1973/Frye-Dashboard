// src/pages/rows/RowChart/overlays/EsMasterStrategyOverlay.jsx
//
// ES Master strategy trades (owner Dec 25 2026): draws the research backtest's entries, stops and exits
// over the ES chart so the owner can check them by eye. RESEARCH ONLY: a fixed file of past trades
// (esMasterStrategyTrades.json), not a signal, never trades. Dec 27 2026 rules (ES Master colour trades) on every timeframe; best on 10m.

import React, { useEffect, useMemo, useRef } from "react";
import data from "../esMasterStrategyTrades.json";
import { barPosition, barTimes, visibleTrades, versionFor, resultOf, dollars, tally, netPts, RESULT_COLORS, RESULT_WORDS } from "../esMasterStrategyModel";

// variant "30m" (owner Dec 27 2026): the 30-minute version as its own toggle, drawn so both can be on at once —
// dashed outline boxes, labels on the other side of the entry, legend above the 10-minute one.
export default function EsMasterStrategyOverlay({ visible = false, chart = null, priceSeries = null, chartReady = false, bars = [], timeframe = "1h", variant = null }) {
  const canvas = useRef(null);
  const version = variant || versionFor(timeframe);
  const alt = version === "30m";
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
        const x1 = Math.max(x(lastT) ?? x0 + 12, x0 + 12);
        // average exit price across the contracts that left
        const avgExit = tr.exits.reduce((sum, e) => sum + e[1], 0) / tr.exits.length;
        const y1 = y(avgExit) ?? y0;
        const res = resultOf(tr);
        const col = RESULT_COLORS[res];
        // shaded box: entry price to average exit, entry time to last exit
        const top = Math.min(y0, y1), hgt = Math.max(4, Math.abs(y1 - y0));
        if (!alt) { g.globalAlpha = 0.22; g.fillStyle = col; g.fillRect(x0, top, x1 - x0, hgt); g.globalAlpha = 1; }
        g.strokeStyle = col; g.lineWidth = 2; if (alt) g.setLineDash([6, 3]); g.strokeRect(x0, top, x1 - x0, hgt); g.setLineDash([]);
        // faint stop line for context
        const ys = y(tr.stop);
        if (ys != null) { g.strokeStyle = "#ef4444"; g.globalAlpha = 0.45; g.setLineDash([4, 4]); g.lineWidth = 1; g.beginPath(); g.moveTo(x0, ys); g.lineTo(x1, ys); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
        // entry arrow
        g.fillStyle = alt ? "#c084fc" : long ? "#60a5fa" : "#fb923c"; g.strokeStyle = "#ffffff"; g.lineWidth = 1;
        g.beginPath();
        if (long) { g.moveTo(x0, y0 + 2); g.lineTo(x0 - 8, y0 + 16); g.lineTo(x0 + 8, y0 + 16); }
        else { g.moveTo(x0, y0 - 2); g.lineTo(x0 - 8, y0 - 16); g.lineTo(x0 + 8, y0 - 16); }
        g.closePath(); g.fill(); g.stroke();
        // exit dots, no text
        tr.exits.forEach(([, p, t]) => { const xx = x(t - 60), yy = y(p); if (xx == null || yy == null) return; g.fillStyle = col; g.strokeStyle = "#fff"; g.lineWidth = 1; g.beginPath(); g.arc(xx, yy, 4, 0, Math.PI * 2); g.fill(); g.stroke(); });
        // one big label
        const txt = `${alt ? "30m " : ""}${RESULT_WORDS[res]} ${dollars(netPts(tr))}`;
        const sub = `${long ? "LONG" : "SHORT"}${tr.kind === "re" ? " re-entry" : ""} ${tr.entry.toFixed(2)} ×${tr.qty}`;
        g.font = "bold 13px sans-serif"; const w1 = g.measureText(txt).width;
        g.font = "11px sans-serif"; const w2 = g.measureText(sub).width;
        const bw = Math.max(w1, w2) + 12, bx = x0 - 6;
        const below = alt ? !long : long; // 30m labels go on the other side so both versions can show at once
        const by = below ? top + hgt + 22 : top - 22 - 30;
        g.fillStyle = col; g.fillRect(bx, by, bw, 32);
        if (alt) { g.strokeStyle = "#c084fc"; g.lineWidth = 2; g.strokeRect(bx, by, bw, 32); }
        g.fillStyle = res === "EVEN" ? "#111827" : "#ffffff";
        g.font = "bold 13px sans-serif"; g.fillText(txt, bx + 6, by + 14);
        g.font = "11px sans-serif"; g.fillText(sub, bx + 6, by + 27);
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
  const t = tally(set.trades);
  return (
    <>
      <canvas ref={canvas} data-es-master-strategy-overlay style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 4 }} />
      <div data-es-master-strategy-legend style={{ position: "absolute", left: 70, bottom: alt ? 100 : 36, zIndex: 5, pointerEvents: "none", background: "rgba(11,15,26,0.9)", border: `1px solid ${alt ? "#c084fc" : "#f59e0b"}`, borderRadius: 6, padding: "6px 10px", color: "#e5e7eb", fontSize: 12 }}>
        <b style={{ color: alt ? "#c084fc" : "#fbbf24" }}>ES Master trades · {version === "30m" ? "30-minute version" : "10-minute version"} · re-entry + lock · research replay, NOT VERIFIED</b>
        <div style={{ marginTop: 3 }}>
          <span style={{ background: RESULT_COLORS.WIN, color: "#fff", padding: "0 6px", borderRadius: 3 }}>WIN {t.win}</span>{" "}
          <span style={{ background: RESULT_COLORS.LOSS, color: "#fff", padding: "0 6px", borderRadius: 3 }}>LOSS {t.loss}</span>{" "}
          <span style={{ background: RESULT_COLORS.EVEN, color: "#111827", padding: "0 6px", borderRadius: 3 }}>EVEN {t.even}</span>{" "}
          · total {dollars(t.pts)} · PF {s.pf}
        </div>
        <div style={{ color: "#9ca3af" }}>{data.window?.from} → {data.window?.to} · {alt ? "dashed box, purple ▲▼" : "box"} = entry to exit · ▲ long ▼ short · red dashes = first stop · $ = MES 3 contracts, $5/pt, after 1 pt/contract costs</div>
      </div>
    </>
  );
}
