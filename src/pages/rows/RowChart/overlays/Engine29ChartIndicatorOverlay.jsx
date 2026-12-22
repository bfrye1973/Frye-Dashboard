// src/pages/rows/RowChart/overlays/Engine29ChartIndicatorOverlay.jsx
//
// Engine 29 chart indicator — PREVIEW ONLY (backend issue #861). Shown only with ?e29chart=1 and the
// "Engine 29" toggle. Display only, evidence only: no buy / sell words.
//
// Draws on its own transparent canvas over the existing chart (like the Engine 16 research overlay):
// it never calls setMarkers / setData on the price series, never adds a series, never moves the
// time scale. So every other overlay and marker on the chart stays exactly as it is.
//   1. Active Move strip: a thin colored strip along the bottom of the price pane, one block per
//      finished candle — green UP, red DOWN, yellow no move. (A strip instead of a candle background
//      tint: it never hides the candles, zones or other overlays.)
//   2. Squeeze markers on the candle: SQ? (watch), SQ (active), SQ! (at risk), SQx (failed);
//      triangle under the candle for an up squeeze, over it for a down squeeze.
//   3. Trap markers at the level: BT (buyers trapped) / ST (sellers trapped) with a short line at the
//      level from the event candle; faded when against the Active Move (weak); white ring when in an
//      owner zone. Rejections: hidden by default (there are many); a legend box shows them as tiny dots.

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ENGINE29_CHART_COLORS, ENGINE29_MUTED_ALPHA,
  buildEngine29MoveBand, placeEngine29Events, engine29TrapStyle, engine29SqueezeStyle,
  buildEngine29V3Band, ENGINE29_V3_COLORS,
} from "../engine29ChartIndicator";

const RAW_API_BASE =
  (typeof window !== "undefined" && (window.__API_BASE__ || "")) ||
  process.env.REACT_APP_API_BASE ||
  process.env.REACT_APP_API_URL ||
  "https://frye-market-backend-1.onrender.com";
const API_ROOT = RAW_API_BASE.replace(/\/+$/, "").replace(/\/api$/, "");
export const ENGINE29_CHART_EVENTS_ROUTE = `${API_ROOT}/api/v1/engine29/chart-events`;

const POLL_MS = 60_000;
const STRIP_HEIGHT = 3; // old (v2) Active Move strip, thin, just above the v3 strip
const V3_STRIP_HEIGHT = 8; // Active Move v3 strip at the very bottom
const TRAP_LINE_PX = 34;

export default function Engine29ChartIndicatorOverlay({ visible = false, chart = null, priceSeries = null, bars = [] }) {
  const [payload, setPayload] = useState(null);
  const [status, setStatus] = useState("LOADING"); // LOADING | OK | ROUTE_NOT_LIVE | ERROR
  const [showRejections, setShowRejections] = useState(false);
  const drawRef = useRef(null);
  const dataRef = useRef({ band: [], placed: null, showRejections: false });

  useEffect(() => {
    if (!visible) return undefined;
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(ENGINE29_CHART_EVENTS_ROUTE, { cache: "no-store" });
        if (res.status === 404) { if (!cancelled) setStatus("ROUTE_NOT_LIVE"); return; }
        const json = await res.json();
        if (!res.ok || json?.ok === false || !json?.data) throw new Error(json?.error || `HTTP ${res.status}`);
        if (!cancelled) { setPayload(json.data); setStatus("OK"); }
      } catch {
        if (!cancelled) setStatus((s) => (s === "OK" ? "OK" : "ERROR")); // keep the last good list
      }
    }
    load();
    const timer = setInterval(load, POLL_MS);
    return () => { cancelled = true; clearInterval(timer); };
  }, [visible]);

  const band = useMemo(
    () => (visible && payload ? buildEngine29MoveBand(bars, payload.activeMove) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visible, payload, bars],
  );
  const bandV3 = useMemo(
    () => (visible && payload ? buildEngine29V3Band(bars, payload.activeMoveV3) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visible, payload, bars],
  );
  const placed = useMemo(
    () => (visible && payload ? placeEngine29Events(bars, payload.events) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visible, payload, bars],
  );
  dataRef.current = { band, bandV3, placed, showRejections };

  useEffect(() => {
    if (!visible || !chart || !priceSeries) return undefined;
    const host = chart.chartElement?.()?.parentElement;
    if (!host) return undefined;
    const canvas = document.createElement("canvas");
    canvas.dataset.engine29ChartIndicator = "preview";
    Object.assign(canvas.style, { position: "absolute", inset: "0", width: "100%", height: "100%", pointerEvents: "none", zIndex: "49" });
    host.appendChild(canvas);
    let disposed = false;
    let frame = 0;

    const draw = () => {
      frame = 0;
      if (disposed) return;
      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, rect.width, rect.height);
      const { band: b, bandV3: b3, placed: p, showRejections: rej } = dataRef.current;
      const ts = chart.timeScale();
      let plotW = rect.width;
      let plotH = rect.height;
      try { plotW = rect.width - (chart.priceScale("right").width() || 0); } catch {}
      try { plotH = rect.height - (ts.height() || 0); } catch {}
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, plotW, plotH);
      ctx.clip();

      // Bar spacing in pixels (for the strip blocks).
      let spacing = 6;
      try { spacing = Math.max(1, ts.options().barSpacing || 6); } catch {}
      const xOf = (t) => ts.timeToCoordinate(t);
      const yOf = (price) => priceSeries.priceToCoordinate(price);

      // 0) Active Move v3 strip (shadow) at the very bottom.
      const v3Y = plotH - V3_STRIP_HEIGHT - 2;
      for (const s of b3 || []) {
        const x = xOf(s.time);
        if (!Number.isFinite(x)) continue;
        ctx.fillStyle = s.color;
        ctx.globalAlpha = 0.95;
        ctx.fillRect(x - spacing / 2, v3Y, spacing, V3_STRIP_HEIGHT);
      }
      ctx.globalAlpha = 1;

      // 1) Old (v2) Active Move strip, thin, just above.
      const stripY = v3Y - STRIP_HEIGHT - 2;
      for (const s of b || []) {
        const x = xOf(s.time);
        if (!Number.isFinite(x)) continue;
        ctx.fillStyle = s.color;
        ctx.globalAlpha = 0.9;
        ctx.fillRect(x - spacing / 2, stripY, spacing, STRIP_HEIGHT);
      }
      ctx.globalAlpha = 1;

      if (p && p.priceMatch.ok) {
        // 3a) Rejections (optional): tiny dots at the level.
        if (rej) {
          ctx.fillStyle = ENGINE29_CHART_COLORS.REJECTED;
          for (const e of p.rejections) {
            const x = xOf(e.candleTime); const y = yOf(Number(e.price));
            if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
            ctx.globalAlpha = e.relationToMove === "AGAINST_MOVE" ? ENGINE29_MUTED_ALPHA : 0.8;
            ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
          }
          ctx.globalAlpha = 1;
        }

        // 3b) Traps: short line at the level + BT / ST label (one label per candle / type / 8 px).
        ctx.font = "bold 10px system-ui";
        ctx.textBaseline = "middle";
        const labelled = [];
        for (const e of p.traps) {
          const x = xOf(e.candleTime); const y = yOf(Number(e.price));
          if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
          const st = engine29TrapStyle(e);
          ctx.globalAlpha = st.muted ? ENGINE29_MUTED_ALPHA : 1;
          ctx.strokeStyle = st.color; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x + TRAP_LINE_PX, y); ctx.stroke();
          const key = `${e.candleTime}|${e.type}`;
          if (labelled.some((l) => l.key === key && Math.abs(l.y - y) < 8)) { ctx.globalAlpha = 1; continue; }
          labelled.push({ key, y });
          const lx = x + TRAP_LINE_PX + 3;
          ctx.fillStyle = "rgba(7,10,18,0.85)";
          ctx.fillRect(lx, y - 6, 16, 12);
          ctx.fillStyle = st.color; ctx.textAlign = "left";
          ctx.fillText(st.label, lx + 2, y);
          if (st.ring) {
            ctx.strokeStyle = ENGINE29_CHART_COLORS.IN_ZONE_RING; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.arc(lx + 8, y, 10, 0, Math.PI * 2); ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
      }

      // 2) Squeeze markers (price-independent of the level check: they sit on the candle).
      if (p) {
        ctx.font = "bold 10px system-ui";
        ctx.textAlign = "center";
        const stack = new Map();
        for (const e of p.squeezes) {
          const x = xOf(e.candleTime);
          const st = engine29SqueezeStyle(e);
          const edge = st.above ? e.candleHigh : e.candleLow;
          const y0 = yOf(Number(edge));
          if (!Number.isFinite(x) || !Number.isFinite(y0)) continue;
          const k = `${e.candleTime}|${st.above}`;
          const n = stack.get(k) || 0; stack.set(k, n + 1);
          const off = 8 + n * 22;
          const y = st.above ? y0 - off : y0 + off;
          ctx.fillStyle = st.color;
          ctx.beginPath();
          if (st.pointsUp) { ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 7); ctx.lineTo(x + 5, y + 7); }
          else { ctx.moveTo(x, y); ctx.lineTo(x - 5, y - 7); ctx.lineTo(x + 5, y - 7); }
          ctx.closePath(); ctx.fill();
          ctx.textBaseline = st.pointsUp ? "top" : "bottom";
          ctx.fillText(st.label, x, st.pointsUp ? y + 8 : y - 8);
        }
      }
      ctx.restore();
    };

    const schedule = () => { if (!disposed && !frame) frame = requestAnimationFrame(draw); };
    drawRef.current = schedule;
    const ts = chart.timeScale();
    ts.subscribeVisibleTimeRangeChange(schedule);
    ts.subscribeVisibleLogicalRangeChange(schedule);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : null;
    ro?.observe(host);
    // Price-axis drags do not fire a time-range event: redraw on a light timer too.
    const tick = setInterval(schedule, 1000);
    schedule();
    return () => {
      disposed = true;
      if (frame) cancelAnimationFrame(frame);
      clearInterval(tick);
      try { ts.unsubscribeVisibleTimeRangeChange(schedule); ts.unsubscribeVisibleLogicalRangeChange(schedule); } catch {}
      ro?.disconnect();
      canvas.remove();
      if (drawRef.current === schedule) drawRef.current = null;
    };
  }, [visible, chart, priceSeries]);

  useEffect(() => { drawRef.current?.(); }, [band, bandV3, placed, showRejections]);

  if (!visible) return null;

  const counts = {
    BT: placed?.traps.filter((e) => e.type === "BUYERS_TRAPPED").length || 0,
    ST: placed?.traps.filter((e) => e.type === "SELLERS_TRAPPED").length || 0,
    SQ: placed?.squeezes.length || 0,
    REJ: placed?.rejections.length || 0,
  };
  const am = payload?.activeMove;
  const v3 = payload?.activeMoveV3;
  const note = status === "ROUTE_NOT_LIVE" ? "events route not live yet (backend PR) — nothing drawn"
    : status === "ERROR" ? "events unavailable — nothing drawn"
      : status === "LOADING" ? "loading…"
        : placed && !placed.priceMatch.ok ? `chart prices differ from ${payload?.contract || "Engine 29"} — level markers hidden`
          : am && am.available === false ? "Active Move unavailable"
            : am?.stale ? "Active Move data stale" : null;
  const sw = (c) => <span style={{ display: "inline-block", width: 10, height: 6, background: c, marginRight: 3, verticalAlign: "middle" }} />;

  return (
    <div
      data-testid="engine29-chart-legend"
      style={{
        position: "absolute", left: 10, bottom: 40, zIndex: 117, padding: "5px 8px", maxWidth: 360,
        border: "1px solid rgba(148,163,184,0.35)", borderRadius: 8, background: "rgba(7,10,18,0.85)",
        color: "#e5e7eb", fontSize: 11, lineHeight: 1.45,
      }}
    >
      <div style={{ fontWeight: 800, letterSpacing: 0.4 }}>
        ENGINE 29 · PREVIEW <span style={{ color: "#94a3b8", fontWeight: 600 }}>{payload?.contract || ""} · evidence only</span>
      </div>
      <div data-testid="engine29-v3-legend">
        <b>Active Move v3</b> (bottom strip): {sw(ENGINE29_V3_COLORS.TRENDING_UP)}up {sw(ENGINE29_V3_COLORS.BREAKOUT_UP)}breakout up{" "}
        {sw(ENGINE29_V3_COLORS.TRENDING_DOWN)}down {sw(ENGINE29_V3_COLORS.BREAKOUT_DOWN)}breakout down{" "}
        {sw(ENGINE29_V3_COLORS.NEGOTIATING)}negotiating {sw(ENGINE29_V3_COLORS.FADING)}fading {sw(ENGINE29_V3_COLORS.FAILED_BREAKOUT)}failed breakout
        {v3 && v3.available === false ? <span style={{ color: "#fbbf24" }}> · v3 not live yet</span> : v3?.stale ? <span style={{ color: "#fbbf24" }}> · v3 stale</span> : null}
      </div>
      <div style={{ color: "#94a3b8" }}>
        old card (thin strip above): {sw(ENGINE29_CHART_COLORS.UP)}up {sw(ENGINE29_CHART_COLORS.DOWN)}down {sw(ENGINE29_CHART_COLORS.NONE)}no move
      </div>
      <div>
        <b style={{ color: ENGINE29_CHART_COLORS.BUYERS_TRAPPED }}>BT</b> buyers trapped ({counts.BT}) ·{" "}
        <b style={{ color: ENGINE29_CHART_COLORS.SELLERS_TRAPPED }}>ST</b> sellers trapped ({counts.ST}) · faded = against the move · ring = in zone
      </div>
      <div>SQ? watch · SQ active · <span style={{ color: ENGINE29_CHART_COLORS.SQUEEZE_AT_RISK }}>SQ! at risk</span> · <span style={{ color: ENGINE29_CHART_COLORS.SQUEEZE_FAILED }}>SQx failed</span> · {counts.SQ} squeeze markers</div>
      <label style={{ display: "flex", alignItems: "center", gap: 5, cursor: "pointer", color: "#cbd5e1" }}>
        <input type="checkbox" checked={showRejections} onChange={(e) => setShowRejections(e.target.checked)} />
        show rejections as dots ({counts.REJ})
      </label>
      {note ? <div data-testid="engine29-chart-note" style={{ color: "#fbbf24" }}>{note}</div> : null}
    </div>
  );
}
