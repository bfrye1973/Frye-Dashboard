import React from "react";
import useTraderView from "../../../hooks/useTraderView";
import { buildMarketSummary } from "./marketSummaryModel";

// "Summary" panel on the chart: plain-English read of Engine 18 + Strategy 1 engines. Display only.
export default function MarketSummaryPanel({ snapshot, onClose }) {
  const tv = useTraderView("ES");
  const sum = buildMarketSummary(snapshot, tv.data);
  return (
    <div data-testid="e18-summary" style={{ position: "absolute", top: 120, left: 60, zIndex: 97, width: 440, maxWidth: "45vw",
      padding: "10px 12px", borderRadius: 10, background: "rgba(15,23,42,0.96)", border: "1px solid #475569", color: "#e2e8f0", fontSize: 13, lineHeight: 1.45 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
        <b style={{ fontSize: 14 }}>Market summary</b>
        <button type="button" onClick={onClose} aria-label="Close summary" style={{ background: "none", border: "none", color: "#94a3b8", cursor: "pointer", fontSize: 16 }}>×</button>
      </div>
      <div style={{ fontWeight: 700, marginBottom: 8 }}>{sum.headline}</div>
      {sum.lines.map((l) => (
        <div key={l.label} style={{ marginBottom: 6 }}><b style={{ color: "#93c5fd" }}>{l.label}:</b> {l.text}</div>
      ))}
      {sum.note ? <div style={{ marginTop: 8, color: "#64748b", fontSize: 11 }}>{sum.note}{sum.updatedAt ? ` · as of ${sum.updatedAt}` : ""}</div> : null}
    </div>
  );
}
