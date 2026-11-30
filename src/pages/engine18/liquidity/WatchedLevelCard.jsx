// Card for one Engine 22 / owner WATCHED level (Engine 18 watched-levels channel). Confirmation only.
import React from "react";
import { watchedStateText } from "./liquidityIndicatorModel";

const box = {
  background: "#0f1420",
  border: "1px solid #6b4fa0",
  borderRadius: 8,
  padding: "10px 12px",
  color: "#d8deea",
  fontSize: 13,
  lineHeight: 1.45,
  minWidth: 280,
  maxWidth: 420,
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

export default function WatchedLevelCard({ level, onClose }) {
  if (!level) return null;
  const sweeps = Array.isArray(level.sweeps) ? level.sweeps : [];
  const ownerReadings = sweeps.map((s) => s.ownerRule?.reading).filter(Boolean);
  const huge = level.restingOrders?.hugeOrderLevel;
  return (
    <div style={box} data-testid="e18-watched-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <strong style={{ color: "#c084fc", fontSize: 15 }}>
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
      <div><span style={k}>History</span>{sweeps.length ? sweeps.map(sweepLine).join(" · ") : "No touch yet"}</div>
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
