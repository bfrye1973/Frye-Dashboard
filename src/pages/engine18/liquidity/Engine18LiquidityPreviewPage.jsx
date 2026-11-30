// Engine 18 Liquidity Map indicator — PREVIEW page (hidden route, not in nav, NOT the LIVE chart).
// Candles are illustrative (built from documented Nov 25 key prices); lines are the documented
// point-in-time replay results. Nothing here connects to live data.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createChart } from "lightweight-charts";
import VolumeProfileOverlay from "../../rows/RowChart/overlays/VolumeProfileOverlay";
import LiquidityLinesOverlay from "./LiquidityLinesOverlay";
import LiquidityLevelCard from "./LiquidityLevelCard";
import { buildLineSpecs, collectAirPockets, bookBadge } from "./liquidityIndicatorModel";
import { buildIllustrativeCandles, CHECKPOINTS, OWNER_ZONES } from "./engine18LiquidityFixture";

const page = { background: "#0a0e16", minHeight: "100vh", color: "#d8deea", padding: 16, fontFamily: "system-ui, sans-serif" };

export default function Engine18LiquidityPreviewPage({ checkpoints = CHECKPOINTS, candles: candlesProp, zones = OWNER_ZONES }) {
  const allCandles = useMemo(() => candlesProp || buildIllustrativeCandles(), [candlesProp]);
  const [idx, setIdx] = useState(checkpoints.length - 2 >= 0 ? checkpoints.length - 2 : 0);
  const [selected, setSelected] = useState(null);
  const [showProfile, setShowProfile] = useState(true);
  const snap = checkpoints[idx];
  const model = useMemo(() => buildLineSpecs(snap), [snap]);
  const airPockets = useMemo(() => collectAirPockets(snap), [snap]);
  const badge = bookBadge(snap);
  const candles = useMemo(() => allCandles.filter((b) => b.time < (snap?.t ?? Infinity)), [allCandles, snap]);

  const wrapRef = useRef(null);
  const chartRef = useRef(null);
  const seriesRef = useRef(null);
  const linesRef = useRef(null);
  const vpRef = useRef(null);
  const barsRef = useRef(candles);
  barsRef.current = candles;

  // Create chart once.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    let chart;
    try {
      chart = createChart(el, {
        width: el.clientWidth || 900,
        height: 560,
        layout: { background: { color: "#0a0e16" }, textColor: "#aab3c5" },
        grid: { vertLines: { color: "#141a26" }, horzLines: { color: "#141a26" } },
        timeScale: { timeVisible: true, secondsVisible: false },
        rightPriceScale: { borderColor: "#2a3245" },
      });
    } catch (e) {
      return undefined; // e.g. no canvas in test env
    }
    const series = chart.addCandlestickSeries({
      upColor: "#00c878", downColor: "#eb4646", borderVisible: false, wickUpColor: "#00c878", wickDownColor: "#eb4646",
    });
    chartRef.current = chart;
    seriesRef.current = series;
    linesRef.current = LiquidityLinesOverlay({ chart, priceSeries: series, container: el });
    const onResize = () => chart.applyOptions({ width: el.clientWidth || 900 });
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      vpRef.current?.destroy();
      linesRef.current?.destroy();
      chart.remove();
      chartRef.current = null;
    };
  }, []);

  // Volume profile toggle.
  useEffect(() => {
    const chart = chartRef.current;
    const series = seriesRef.current;
    if (!chart || !series) return undefined;
    vpRef.current?.destroy();
    vpRef.current = null;
    if (showProfile) {
      vpRef.current = VolumeProfileOverlay({
        chart, priceSeries: series, chartContainer: wrapRef.current, getBars: () => barsRef.current, mode: "lookback", lookback: 2000,
      });
      vpRef.current.seed?.();
    }
    return undefined;
  }, [showProfile]);

  // Data for the selected checkpoint (point-in-time: candles up to the checkpoint only).
  useEffect(() => {
    const series = seriesRef.current;
    if (!series) return;
    series.setData(candles);
    chartRef.current?.timeScale().fitContent();
    vpRef.current?.update?.();
    linesRef.current?.setData({ specs: model.specs, airPockets, zones, selectedId: selected?.id || null });
  }, [candles, model, airPockets, zones, selected]);

  const onClick = (e) => {
    const el = wrapRef.current;
    if (!el || !linesRef.current) return;
    const r = el.getBoundingClientRect();
    const hit = linesRef.current.hitTest(e.clientY - r.top);
    setSelected(hit || null);
  };

  return (
    <div style={page} data-testid="e18-liquidity-preview">
      <div style={{ display: "flex", gap: 12, alignItems: "baseline", flexWrap: "wrap" }}>
        <h2 style={{ margin: 0, fontSize: 18 }}>Engine 18 · Liquidity Map (preview)</h2>
        <span style={{ color: "#f0b44c", fontSize: 12 }}>
          PREVIEW · Nov 25 replay lines · candles illustrative (not market data) · not the LIVE chart
        </span>
      </div>
      <div style={{ display: "flex", gap: 8, margin: "10px 0", flexWrap: "wrap", alignItems: "center" }}>
        <span style={{ color: "#8b95a8", fontSize: 13 }}>Time:</span>
        {checkpoints.map((c, i) => (
          <button
            key={c.time}
            onClick={() => { setIdx(i); setSelected(null); }}
            style={{
              background: i === idx ? "#24314d" : "#141a26", color: "#d8deea", border: "1px solid #2a3245",
              borderRadius: 6, padding: "4px 10px", cursor: "pointer",
            }}
          >
            {c.time}
          </button>
        ))}
        <label style={{ marginLeft: 12, fontSize: 13 }}>
          <input type="checkbox" checked={showProfile} onChange={(e) => setShowProfile(e.target.checked)} /> Volume profile
        </label>
      </div>
      <div style={{ fontSize: 13, marginBottom: 8 }}>
        Price at {snap?.time} MST: <strong>{snap?.price}</strong>
        {" · "}
        {model.empty ? "No qualifying liquidity lines (zero is valid)" : `${model.specs.length} line(s)`}
        {badge && <span style={{ marginLeft: 10, color: "#f0b44c" }}>{badge}</span>}
        {model.ruleViolation && <span style={{ marginLeft: 10, color: "#eb4646" }}>⚠ {model.ruleViolation}</span>}
      </div>
      <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
        <div ref={wrapRef} onClick={onClick} style={{ position: "relative", flex: 1, minWidth: 0, height: 560, cursor: "pointer" }} />
        <div style={{ width: 300, display: "flex", flexDirection: "column", gap: 8 }}>
          {selected ? (
            <LiquidityLevelCard level={selected.level} onClose={() => setSelected(null)} />
          ) : (
            <div style={{ color: "#8b95a8", fontSize: 13 }}>Click a line to see its level card.</div>
          )}
          <div style={{ fontSize: 12, color: "#8b95a8", lineHeight: 1.5 }}>
            <div><span style={{ color: "#00c878" }}>━</span> BUY · <span style={{ color: "#eb4646" }}>━</span> SELL · thicker = more sources agree</div>
            <div>solid = swept & held / defended · dashed = flipped · faint dotted = broken earlier</div>
            <div>light shading = air pocket (fast travel) · yellow/green bands = your zones (read-only)</div>
            <div>Max 2 buy + 2 sell. Confirmation only, never buy/sell.</div>
          </div>
          {model.specs.map((s) => (
            <button
              key={s.id}
              onClick={() => setSelected(s)}
              style={{ textAlign: "left", background: "#141a26", color: s.color, border: "1px solid #2a3245", borderRadius: 6, padding: "4px 8px", cursor: "pointer", fontSize: 12 }}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
