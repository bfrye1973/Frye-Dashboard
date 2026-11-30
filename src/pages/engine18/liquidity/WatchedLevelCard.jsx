// Card for one Engine 22 / owner WATCHED level (Engine 18 watched-levels channel). Confirmation only.
import React from "react";
import { watchedStateText, fmtK, watchedActionParts, tierStyle } from "./liquidityIndicatorModel";

const box = {
  background: "#0f1420",
  border: "1px solid #6b4fa0",
  borderRadius: 8,
  padding: "10px 12px",
  color: "#d8deea",
  fontSize: 14,
  lineHeight: 1.5,
  minWidth: 320,
  maxWidth: 560,
};
const k = { color: "#8b95a8", marginRight: 6 };

export function restingOrdersText(level) {
  const r = level?.restingOrders;
  if (!r) return "Waiting for order book (not live yet)";
  const q = r.quality?.label ? ` · ${String(r.quality.label).replace(/_/g, " ").toLowerCase()}` : "";
  const rel = r.relativeSize != null ? ` · ${r.relativeSize}× normal at this distance` : "";
  return `${r.qty} contracts / ${r.orders} orders in ${r.band?.lo}–${r.band?.hi}${rel}${q}`;
}
export function sweepLine(s) {
  if (!s) return "";
  const what = s.classification === "SWEEP_RECLAIMED" ? "swept & reclaimed" : s.classification === "ACCEPTED_BEYOND" ? "accepted beyond" : String(s.state || "").toLowerCase();
  const flow = s.flowWhileBeyond ? ` · flow beyond Δ ${s.flowWhileBeyond.delta > 0 ? "+" : ""}${s.flowWhileBeyond.delta}` : "";
  return `${s.penetratedAt || s.approachedAt || "?"}${s.resolvedAt ? `–${s.resolvedAt}` : ""} ${what}${s.extreme != null ? ` (extreme ${s.extreme})` : ""}${flow}`;
}

const th = { textAlign: "right", color: "#8b95a8", fontWeight: 500, padding: "2px 6px", fontSize: 12 };
const td = { textAlign: "right", padding: "2px 6px", fontVariantNumeric: "tabular-nums" };
function sweepWhat(s) {
  return s.classification === "SWEEP_RECLAIMED" ? "swept & reclaimed" : s.classification === "ACCEPTED_BEYOND" ? "accepted beyond" : String(s.state || "").replace(/_/g, " ").toLowerCase();
}
export function SweepTable({ sweeps }) {
  const v = (x) => (x == null || !Number.isFinite(Number(x)) ? "–" : x);
  return (
    <table style={{ borderCollapse: "collapse", margin: "6px 0", width: "100%" }} data-testid="e18-sweep-table">
      <thead>
        <tr>
          <th style={{ ...th, textAlign: "left" }}>Time</th><th style={{ ...th, textAlign: "left" }}>What</th><th style={th}>Extreme</th>
          <th style={th}>Sec beyond</th><th style={th}>Volume</th><th style={th}>Buy</th><th style={th}>Sell</th><th style={th}>Δ</th><th style={th}>×normal</th><th style={th}>Side</th>
        </tr>
      </thead>
      <tbody>
        {sweeps.map((s, i) => {
          const f = s.flowWhileBeyond || {};
          const d = Number(f.delta);
          return (
            <tr key={i}>
              <td style={{ ...td, textAlign: "left" }}>{s.penetratedAt || s.approachedAt || "?"}{s.resolvedAt ? `–${s.resolvedAt}` : ""}</td>
              <td style={{ ...td, textAlign: "left" }}>{sweepWhat(s)}</td>
              <td style={td}>{v(s.extreme)}</td>
              <td style={td}>{v(s.secondsBeyond)}</td>
              <td style={td}>{fmtK(f.volume) ?? "–"}</td>
              <td style={td}>{fmtK(f.buyAtAsk) ?? "–"}</td>
              <td style={td}>{fmtK(f.sellAtBid) ?? "–"}</td>
              <td style={{ ...td, color: d > 0 ? "#34d399" : d < 0 ? "#f87171" : undefined }}>{Number.isFinite(d) ? `${d > 0 ? "+" : ""}${d}` : "–"}</td>
              <td style={{ ...td, ...tierStyle(s.relative?.tier) }}>
                {s.relative?.xNormal != null ? `${s.relative.xNormal}×${s.relative.tier && s.relative.tier !== "NORMAL" ? ` ${s.relative.tier}` : ""}` : "–"}
              </td>
              <td style={td}>
                {s.relative?.dominant?.side ? `${s.relative.dominant.side} ${s.relative.dominant.pct}%` : "–"}
                {s.relative?.absorbed ? " · absorbed" : ""}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export default function WatchedLevelCard({ level, onClose }) {
  if (!level) return null;
  const sweeps = Array.isArray(level.sweeps) ? level.sweeps : [];
  const ownerReadings = sweeps.map((s) => s.ownerRule?.reading).filter(Boolean);
  const huge = level.restingOrders?.hugeOrderLevel;
  return (
    <div style={box} data-testid="e18-watched-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <strong style={{ color: "#c084fc", fontSize: 17 }}>
          {level.label || level.id} {level.price} · {watchedStateText(level.state)}
        </strong>
        {onClose && (
          <button onClick={onClose} style={{ background: "none", border: 0, color: "#8b95a8", cursor: "pointer" }} aria-label="close">
            ✕
          </button>
        )}
      </div>
      <div><span style={k}>From</span>{level.source}{level.degree ? ` · ${level.degree}` : ""} · {level.side === "RESISTANCE" ? "resistance" : "support"} · watched since {level.armedAt}</div>
      {level.sweepExtreme != null && <div><span style={k}>Sweep extreme</span>{level.sweepExtreme} ({level.sweepCount} sweep{level.sweepCount === 1 ? "" : "s"})</div>}
      {watchedActionParts(level).length > 0 && (
        <div style={{ fontSize: 15, fontWeight: 600, margin: "4px 0" }} data-testid="e18-watched-totals">
          {watchedActionParts(level).join(" · ")}
        </div>
      )}
      {sweeps.length ? <SweepTable sweeps={sweeps} /> : <div><span style={k}>History</span>No touch yet</div>}
      {level.actionSummary?.baseline && (
        <div style={{ fontSize: 12, color: "#8b95a8" }} data-testid="e18-baseline">
          Normal = {level.actionSummary.baseline.volMedPerMin != null ? `${fmtK(level.actionSummary.baseline.volMedPerMin)}/min, ` : ""}
          {level.actionSummary.baseline.basis === "NOT_ENOUGH_SESSION_MINUTES" ? "not enough session minutes yet" : level.actionSummary.baseline.basis}.
          HEAVY ≥ 1.5×, EXTREME ≥ 3×. One-sided = |Δ| ≥ 20% of volume. "Absorbed" = heavy volume with little price progress. Descriptive only.
        </div>
      )}
      {ownerReadings.length > 0 && <div><span style={k}>Your full-body rule</span>{ownerReadings.join(" · ")}</div>}
      <div>
        <span style={k}>Resting orders</span>
        {huge ? <strong style={{ color: "#f0b44c" }}>HUGE ORDER LEVEL · </strong> : null}
        {restingOrdersText(level)}
      </div>
      <div style={{ marginTop: 6, color: "#f0b44c" }}>⚠ Watch: {level.invalidation}</div>
      <div style={{ marginTop: 6, color: "#6f7a8f", fontSize: 11 }}>Confirmation only. Never a buy/sell instruction.</div>
    </div>
  );
}
