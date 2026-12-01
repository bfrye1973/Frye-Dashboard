// Card for one Engine 2 Zone Finder proposal (AI, shadow). NOT an owner zone and NOT a trade signal.
import React from "react";

const box = { background: "#14110a", border: "1px solid #b45309", borderRadius: 8, padding: "10px 12px", color: "#e7e1d4",
  fontSize: 14, lineHeight: 1.5, minWidth: 300, maxWidth: 560, maxHeight: "70vh", overflowY: "auto" };
const k = { color: "#a8a08b", marginRight: 6 };
const MID_BASIS = {
  ABSORPTION_SELLERS_SESSION: "where aggressive sellers were absorbed today (price got bought up)",
  ABSORPTION_BUYERS_SESSION: "where aggressive buyers were absorbed today (price got sold down)",
  POC_IN_ZONE_MULTIDAY: "highest-volume price inside the zone (multi-day profile)",
  GEOMETRIC: "middle of the zone",
};
export default function ZoneFinderCard({ zone: p, onClose }) {
  if (!p) return null;
  return (
    <div style={box} data-testid="e2-zone-finder-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <b style={{ color: "#fbbf24" }}>AI zone {p.lo}–{p.hi} · mid {p.mid}</b>
        <button onClick={onClose} style={{ background: "none", border: 0, color: "#a8a08b", cursor: "pointer" }}>✕</button>
      </div>
      <div style={{ fontSize: 12, color: "#d97706" }}>Engine 2 Zone Finder · AI proposal (shadow) · not your zone · not a trade signal</div>
      <div><span style={k}>Type</span>{p.kind === "SUPPLY" ? "supply (above price)" : "demand (below price)"}{p.score != null ? ` · score ${p.score}` : ""}</div>
      <div><span style={k}>Midline</span>{MID_BASIS[p.midBasis] || p.midBasis || "–"}</div>
      <div><span style={k}>Your zones</span>{p.matchesOwner ? `matches your ${p.matchesOwner.owner} (midline ${p.matchesOwner.midGapPts} pts apart)` : "new — not one of your zones"}</div>
      {Array.isArray(p.evidence) && p.evidence.length ? (
        <div><span style={k}>Evidence</span>{p.evidence.join(" · ")}</div>) : null}
      {p.firstProposedAt ? <div style={{ fontSize: 12, color: "#a8a08b" }}>first proposed {p.firstProposedAt}</div> : null}
    </div>
  );
}
