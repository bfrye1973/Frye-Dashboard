// Engine 20 BACKTEST tab — Strategy 1 backtest results with every entry and exit on the ES 10m chart.
// Read only: it shows saved runs from GET /api/v1/engine20/backtest/runs. Nothing here trades or changes a setting.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createChart } from "lightweight-charts";
import { toRawBar, tradeMarkers, tradeLevels, tradeWindow, zoneBoxes, azTime, fmt } from "./engine20BacktestModel";

const API = (process.env.REACT_APP_API_BASE || "https://frye-market-backend-1.onrender.com").replace(/\/+$/, "");
// Owner Dec 20: one set of results for the whole window (no test / hold-out split on screen).
const RULE_LABEL = { CODE: "Code GO (live)", AI: "AI call", BOTH: "Both agree" };
const box = { background: "#0b1220", border: "1px solid #334155", borderRadius: 8, padding: 10 };
const btn = (on) => ({ background: on ? "#1d4ed8" : "#1e293b", color: "white", border: "1px solid #64748b", borderRadius: 6, padding: "5px 10px", cursor: "pointer", fontSize: 12 });

function Card({ label, value, tone }) {
  return (
    <div style={{ ...box, minWidth: 110, padding: "8px 10px" }}>
      <div style={{ fontSize: 11, color: "#94a3b8" }}>{label}</div>
      <div style={{ fontSize: 18, fontWeight: 700, color: tone === "good" ? "#4ade80" : tone === "bad" ? "#f87171" : "#e2e8f0" }}>{value}</div>
    </div>
  );
}

export default function Engine20BacktestView({ fullScreen }) {
  const [runs, setRuns] = useState([]);
  const [runId, setRunId] = useState(null);
  const [run, setRun] = useState(null);
  const [rule, setRule] = useState("CODE");
  const [bars, setBars] = useState(null);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState(null);
  const [zoneVersions, setZoneVersions] = useState([]);
  const [showZones, setShowZones] = useState(true);
  const zonesCanvas = useRef(null);
  const chartEl = useRef(null), chartRef = useRef(null), seriesRef = useRef(null), linesRef = useRef([]);

  useEffect(() => {
    fetch(`${API}/api/v1/engine20/backtest/runs`).then((r) => r.json()).then((j) => {
      setRuns(j.runs ?? []); if (j.runs?.length) setRunId(j.runs[0].runId);
    }).catch((e) => setError(`runs: ${e.message}`));
    fetch(`${API}/api/v1/futures/ohlc?symbol=ES&timeframe=10m&continuous=back_adjusted&limit=10000`).then((r) => r.json())
      .then((a) => setBars((Array.isArray(a) ? a : []).map(toRawBar).sort((x, y) => x.time - y.time))).catch((e) => setError(`bars: ${e.message}`));
    fetch(`${API}/api/v1/engine20/backtest/zones`).then((r) => r.json()).then((j) => setZoneVersions(j.versions ?? [])).catch(() => setZoneVersions([]));
  }, []);
  useEffect(() => {
    if (!runId) return;
    setRun(null); setSelected(null);
    fetch(`${API}/api/v1/engine20/backtest/runs/${encodeURIComponent(runId)}`).then((r) => r.json()).then((j) => setRun(j.run ?? null)).catch((e) => setError(`run: ${e.message}`));
  }, [runId]);

  const result = run?.rules?.[rule] ?? null;
  const trades = useMemo(() => result?.trades ?? [], [result]);
  const summary = result?.summary?.all ?? null;
  const sel = trades.find((t) => t.tradeId === selected) ?? null;

  // ---- chart ----
  useEffect(() => {
    if (!chartEl.current || chartRef.current) return;
    const c = createChart(chartEl.current, { height: chartEl.current.clientHeight || 460, layout: { background: { color: "#090e17" }, textColor: "#cbd5e1" },
      grid: { vertLines: { color: "#1e293b" }, horzLines: { color: "#1e293b" } }, timeScale: { timeVisible: true, secondsVisible: false, tickMarkFormatter: (t, type) => new Date(t * 1000).toLocaleString("en-US", type < 3 ? { timeZone: "America/Phoenix", month: "short", day: "numeric" } : { timeZone: "America/Phoenix", hour: "2-digit", minute: "2-digit", hour12: false }) },
      localization: { timeFormatter: (t) => new Date(t * 1000).toLocaleString("en-US", { timeZone: "America/Phoenix", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }) } });
    seriesRef.current = c.addCandlestickSeries({ upColor: "#26a69a", downColor: "#ef5350", wickUpColor: "#26a69a", wickDownColor: "#ef5350", borderVisible: false });
    chartRef.current = c;
    const ro = new ResizeObserver(() => c.applyOptions({ width: chartEl.current?.clientWidth || 800 }));
    ro.observe(chartEl.current);
    return () => { ro.disconnect(); c.remove(); chartRef.current = null; seriesRef.current = null; };
  }, []);
  useEffect(() => { if (seriesRef.current && bars) seriesRef.current.setData(bars.map(({ time, open, high, low, close }) => ({ time, open, high, low, close }))); }, [bars]);
  useEffect(() => {
    const s = seriesRef.current; if (!s || !bars) return;
    s.setMarkers(tradeMarkers(trades, selected));
    for (const l of linesRef.current) s.removePriceLine(l);
    linesRef.current = tradeLevels(sel).map((l) => s.createPriceLine({ price: l.price, color: l.color, lineWidth: 1, lineStyle: l.style, axisLabelVisible: true, title: l.title }));
    if (sel) { const w = tradeWindow(sel); chartRef.current.timeScale().setVisibleRange({ from: w.from, to: w.to }); }
  }, [trades, selected, sel, bars]);

  // ---- owner zones, as they were on each day (boxes drawn over the candles) ----
  useEffect(() => {
    const c = chartRef.current, s = seriesRef.current, cv = zonesCanvas.current;
    if (!c || !s || !cv || !bars?.length) return undefined;
    const times = bars.map((b) => b.time);
    const xOf = (t) => { // time -> x, between bars too (binary search on bar times, then the bar's logical position)
      let lo = 0, hi = times.length - 1;
      if (t <= times[0]) return c.timeScale().logicalToCoordinate(0 - (times[0] - t) / 600);
      if (t >= times[hi]) return c.timeScale().logicalToCoordinate(hi + (t - times[hi]) / 600);
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (times[m] <= t) lo = m; else hi = m; }
      return c.timeScale().logicalToCoordinate(lo + (t - times[lo]) / Math.max(1, times[hi] - times[lo]));
    };
    const draw = () => {
      const w = cv.clientWidth, h = cv.clientHeight, dpr = window.devicePixelRatio || 1;
      if (cv.width !== w * dpr || cv.height !== h * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
      const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
      if (!showZones) return;
      const r = c.timeScale().getVisibleRange(); if (!r) return;
      const paneW = w - (c.priceScale("right").width() || 0);
      const paneH = h - (c.timeScale().height() || 0);
      g.save(); g.beginPath(); g.rect(0, 0, paneW, paneH); g.clip(); // never over the price or time axis
      const span = 86400 * 2;
      for (const z of zoneBoxes(zoneVersions, r.from - span, r.to + span, sel)) {
        let x1 = xOf(z.from), x2 = xOf(z.to);
        const y1 = s.priceToCoordinate(z.high), y2 = s.priceToCoordinate(z.low);
        if (x1 == null || x2 == null || y1 == null || y2 == null) continue;
        x1 = Math.max(0, x1); x2 = Math.min(paneW, x2); if (x2 <= x1) continue;
        const col = z.kind === "ENTRY" ? "20,184,166" : z.kind === "TARGET" ? "167,139,250" : "148,163,184";
        g.fillStyle = `rgba(${col},${z.kind === "ZONE" ? 0.10 : 0.20})`; g.fillRect(x1, y1, x2 - x1, Math.max(1, y2 - y1));
        g.strokeStyle = `rgba(${col},0.55)`; g.lineWidth = 1; g.strokeRect(x1 + 0.5, y1 + 0.5, x2 - x1 - 1, Math.max(1, y2 - y1 - 1));
        g.setLineDash([4, 4]); g.beginPath(); const ym = (y1 + y2) / 2; g.moveTo(x1, ym); g.lineTo(x2, ym); g.stroke(); g.setLineDash([]);
        if (x2 - x1 > 70) { g.fillStyle = `rgba(${col},0.9)`; g.font = "10px sans-serif"; g.fillText(`${z.low}–${z.high}`, x1 + 4, y1 + 11); }
      }
      g.restore();
    };
    draw();
    c.timeScale().subscribeVisibleLogicalRangeChange(draw);
    const t = setInterval(draw, 400); // price-axis zoom / resize do not fire a time-range event
    return () => { try { c.timeScale().unsubscribeVisibleLogicalRangeChange(draw); } catch {} clearInterval(t); };
  }, [bars, zoneVersions, showZones, sel]);

  const tone = (x) => (x > 0 ? "good" : x < 0 ? "bad" : undefined);
  return (
    <div data-engine20-backtest style={{ display: "flex", flexDirection: "column", gap: 8, color: "#e2e8f0", ...(fullScreen ? { height: "100%", minHeight: 0 } : {}) }}>
      <div style={{ ...box, display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
        <strong>STRATEGY 1 BACKTEST</strong>
        <select value={runId ?? ""} onChange={(e) => setRunId(e.target.value)} style={{ background: "#1e293b", color: "white", border: "1px solid #64748b", borderRadius: 6, padding: 4 }}>
          {runs.map((r) => <option key={r.runId} value={r.runId}>{r.validity?.status && r.validity.status !== "VALID" ? `[${r.validity.status}] ` : ""}{r.runId}{r.label ? ` · ${r.label}` : ""} ({r.window?.from} → {r.window?.to})</option>)}
        </select>
        {["CODE", "AI", "BOTH"].map((k) => <button key={k} type="button" style={btn(rule === k)} onClick={() => { setRule(k); setSelected(null); }}>{RULE_LABEL[k]}</button>)}
        <span style={{ fontSize: 11, color: "#fbbf24" }}>{run ? `${run.window?.from} → ${run.window?.to} · ` : ""}Replay, not live · hindsight wave labels · read only</span>
      </div>
      {error && <div style={{ ...box, color: "#f87171" }}>Could not load {error}</div>}
      {(() => { // Gate 0 (Dec 21): every run shows whether it passed the Engine 20 gates. Unknown = not verified.
        const v = runs.find((r) => r.runId === runId)?.validity ?? { status: "NOT_VERIFIED", reason: "No validity status from the server." };
        if (v.status === "VALID") return null;
        const red = v.status === "INVALID";
        return (
          <div data-engine20-validity={v.status} style={{ ...box, border: `2px solid ${red ? "#ef4444" : "#f59e0b"}`, color: red ? "#fecaca" : "#fde68a", fontWeight: 600 }}>
            {red ? "INVALID RUN — do not use these numbers." : "NOT VERIFIED — made before the Engine 20 checks passed. Do not use for decisions."}
            <div style={{ fontWeight: 400, fontSize: 12, marginTop: 2 }}>{v.reason}</div>
          </div>
        );
      })()}
      {summary && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          <Card label="Net $ (MES, gross)" value={`$${fmt(summary.dollars)}`} tone={tone(summary.dollars)} />
          <Card label="Points" value={fmt(summary.points)} tone={tone(summary.points)} />
          <Card label="Trades" value={summary.trades} />
          <Card label="Win %" value={summary.winPct ?? "—"} />
          <Card label="Expectancy / trade" value={`${fmt(summary.expectancyPoints)} pts`} tone={tone(summary.expectancyPoints)} />
          <Card label="Profit factor" value={summary.profitFactor ?? "—"} />
          <Card label="Max drawdown" value={`${fmt(summary.maxDrawdownPoints)} pts`} />
          <Card label="Longest losing streak" value={summary.longestLosingStreak} />
          <Card label="Sample size" value={String(summary.sampleSize ?? "").split(" (")[0].replace(/_/g, " ")} />
        </div>
      )}
      <div style={{ ...box, padding: 4 }}>
        <div style={{ fontSize: 11, color: "#94a3b8", padding: "2px 6px" }}>
          ES 10m at each contract's own prices (ESZ6 before Dec 13, ESH7 after). Arrows = entries, dots = exits (P1, P2, BE = breakeven, LOCK = 50% lock, STOP). Click a trade below to zoom in.
          {" "}Gray boxes = your zones as they were that day (dashed = middle of the box); teal = the trade's entry zone, purple = its target zone.
          <label style={{ marginLeft: 8, color: "#e2e8f0" }}><input type="checkbox" checked={showZones} onChange={(e) => setShowZones(e.target.checked)} /> Show zones</label>
        </div>
        <div style={{ position: "relative" }}>
          <div ref={chartEl} style={{ width: "100%", height: fullScreen ? "calc(100vh - 520px)" : 460, minHeight: 360 }} />
          <canvas ref={zonesCanvas} data-engine20-zones style={{ position: "absolute", left: 0, top: 0, width: "100%", height: "100%", pointerEvents: "none", zIndex: 3 }} />
        </div>
      </div>
      <div style={{ ...box, overflowX: "auto" }}>
        <table style={{ width: "100%", fontSize: 12, borderCollapse: "collapse" }}>
          <thead><tr style={{ color: "#94a3b8", textAlign: "left" }}>
            {["#", "Entry (AZ)", "Side", "Zone → target", "Entry", "Stop", "P1 / P2", "Qty", "Exits", "Points", "$", "R", "AI at GO", "Flags"].map((h) => <th key={h} style={{ padding: "4px 6px" }}>{h}</th>)}
          </tr></thead>
          <tbody>
            {trades.map((t, i) => (
              <tr key={t.tradeId} onClick={() => setSelected(t.tradeId === selected ? null : t.tradeId)}
                style={{ cursor: "pointer", background: t.tradeId === selected ? "#1e3a8a" : i % 2 ? "#0f172a" : "transparent" }}>
                <td style={{ padding: "4px 6px" }}>{i + 1}</td>
                <td style={{ padding: "4px 6px", whiteSpace: "nowrap" }}>{azTime(t.entryTimeUtc)}</td>
                <td style={{ padding: "4px 6px", color: t.side === "LONG" ? "#4ade80" : "#f87171" }}>{t.side}</td>
                <td style={{ padding: "4px 6px", whiteSpace: "nowrap" }}>{t.zone.low}–{t.zone.high} → {t.targetZone.low}–{t.targetZone.high}</td>
                <td style={{ padding: "4px 6px" }}>{t.entryPrice}</td>
                <td style={{ padding: "4px 6px" }}>{t.stop}</td>
                <td style={{ padding: "4px 6px", whiteSpace: "nowrap" }}>{t.p1} / {t.p2}</td>
                <td style={{ padding: "4px 6px" }}>{t.contracts}</td>
                <td style={{ padding: "4px 6px", whiteSpace: "nowrap" }}>{(t.exits ?? []).map((x) => `${x.qty}@${x.price}`).join(", ")}</td>
                <td style={{ padding: "4px 6px", color: t.points > 0 ? "#4ade80" : t.points < 0 ? "#f87171" : undefined }}>{fmt(t.points)}</td>
                <td style={{ padding: "4px 6px" }}>{fmt(t.dollars)}</td>
                <td style={{ padding: "4px 6px" }}>{fmt(t.r)}</td>
                <td style={{ padding: "4px 6px" }}>{t.aiAtCodeGo ?? t.aiSide ?? "—"}</td>
                <td style={{ padding: "4px 6px", color: "#94a3b8" }}>{[t.mgmtBars === "5m" ? "5m bars" : null, ...(t.flags ?? []).filter((f) => f !== "BREAKEVEN_ARMED")].filter(Boolean).join(" · ")}</td>
              </tr>
            ))}
            {!trades.length && <tr><td colSpan={14} style={{ padding: 8, color: "#94a3b8" }}>{run ? "No trades in this view." : "Loading…"}</td></tr>}
          </tbody>
        </table>
      </div>
      {summary?.noTradeByEngine && (
        <div style={{ ...box, fontSize: 12 }}>
          <strong>Zone visits with no trade: {summary.visitsNoTrade}</strong>{" — "}
          {Object.entries(summary.noTradeByEngine).map(([k, v]) => `${k}: ${v}`).join(" · ")}
        </div>
      )}
      {run && (
        <div style={{ ...box, fontSize: 11, color: "#94a3b8" }}>
          <div><strong>Limits:</strong> {(run.limits ?? []).join(" ")}</div>
          <div style={{ marginTop: 4 }}>Run {run.runId} · git {String(run.gitSha ?? "").slice(0, 8)} · Engine 22 file {String(run.data?.engine22Source?.sha256 ?? "").slice(0, 10)} · AI answers saved {run.data?.aiAnswersSaved ?? 0}</div>
        </div>
      )}
    </div>
  );
}
