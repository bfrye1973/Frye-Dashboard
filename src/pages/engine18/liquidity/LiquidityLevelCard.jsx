// Level card for one Engine 18 liquidity line (confirmation only, never buy/sell).
import React from "react";
import { levelCard } from "./liquidityIndicatorModel";

const box = {
  background: "#0f1420",
  border: "1px solid #2a3245",
  borderRadius: 8,
  padding: "10px 12px",
  color: "#d8deea",
  fontSize: 13,
  lineHeight: 1.45,
  minWidth: 260,
};
const k = { color: "#8b95a8", marginRight: 6 };

export default function LiquidityLevelCard({ level, onClose }) {
  const c = levelCard(level);
  if (!c) return null;
  const color = level.side === "SELL" ? "#eb4646" : "#00c878";
  return (
    <div style={box} data-testid="e18-level-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <strong style={{ color, fontSize: 15 }}>{c.title}</strong>
        {onClose && (
          <button onClick={onClose} style={{ background: "none", border: 0, color: "#8b95a8", cursor: "pointer" }} aria-label="close">
            ✕
          </button>
        )}
      </div>
      <div><span style={k}>Sources</span>{c.sources}</div>
      {c.labels && <div><span style={k}>Evidence</span>{c.labels}</div>}
      <div><span style={k}>State</span>{c.state}</div>
      {c.zones && <div><span style={k}>Inside your zones</span>{c.zones}</div>}
      <div><span style={k}>Defense history</span>{c.defense.join(" · ")}</div>
      <div><span style={k}>Now</span>{c.flow}</div>
      <div style={{ marginTop: 6, color: "#f0b44c" }}>⚠ Watch: {c.invalidation}</div>
      <div style={{ marginTop: 6, color: "#6f7a8f", fontSize: 11 }}>Confirmation only. Evidence counts are descriptive, not probabilities.</div>
    </div>
  );
}
