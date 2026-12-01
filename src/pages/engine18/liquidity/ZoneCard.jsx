// Card for one owner NEG zone from the Engine 18 Zone Watcher. Confirmation only; zones are read-only.
import React from "react";
import { fmtK } from "./liquidityIndicatorModel";

const box = { background: "#0f1420", border: "1px solid #2b6c8f", borderRadius: 8, padding: "10px 12px", color: "#d8deea",
  fontSize: 14, lineHeight: 1.5, minWidth: 320, maxWidth: 580, maxHeight: "70vh", overflowY: "auto" };
const k = { color: "#8b95a8", marginRight: 6 };
const vv = (x) => (x == null ? "–" : x);
function edgeText(name, e) {
  if (!e) return `${name}: not armed yet`;
  const w = e.voteWarnings?.length ? ` (${e.voteWarnings.join(", ").replace(/_/g, " ").toLowerCase()})` : "";
  return `${name} ${e.price} (${String(e.actsAs || "").toLowerCase()}): ${vv(e.vote)}${w} · sweeps ${vv(e.sweepsCounted)} (+${vv(e.pokes)} pokes)`;
}
export default function ZoneCard({ zone: c, onClose }) {
  if (!c) return null;
  return (
    <div style={box} data-testid="e18-zone-card">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <b style={{ color: "#7dd3fc" }}>NEG {c.lo}–{c.hi} · mid {c.mid}</b>
        <button onClick={onClose} style={{ background: "none", border: 0, color: "#8b95a8", cursor: "pointer" }}>✕</button>
      </div>
      <div><span style={k}>Size</span>{vv(c.sizeClass)}{c.score != null ? ` (score ${c.score})` : ""}</div>
      {Array.isArray(c.evidence) && c.evidence.length ? (
        <ul style={{ margin: "2px 0 4px 18px", padding: 0, fontSize: 13 }}>
          {c.evidence.map((e, i) => <li key={i}>{e.text}</li>)}
        </ul>) : null}
      <div><span style={k}>Edges / midline</span></div>
      <div style={{ fontSize: 13 }}>{edgeText("Low", c.edges?.low)}</div>
      <div style={{ fontSize: 13 }}>{edgeText("Mid", c.edges?.mid)}</div>
      <div style={{ fontSize: 13 }}>{edgeText("High", c.edges?.high)}</div>
      {c.profile?.status === "OK" ? (
        <div><span style={k}>Volume inside</span>{fmtK(c.profile.volume)}
          {c.profile.xNormalPerBin != null ? ` · ${c.profile.xNormalPerBin}× normal per bin` : ""}
          {c.profile.buyPct != null ? ` · buyers ${c.profile.buyPct}%` : ""}
          {c.profile.pocInside ? " · POC inside" : ""}{c.profile.hvnInside ? " · HVN inside" : ""}</div>) : null}
      {c.tests ? (
        <div><span style={k}>In-zone trading</span>{c.tests.minutes} min · vol {fmtK(c.tests.volume)}
          {c.tests.xNormal != null ? ` · ${c.tests.xNormal}× normal` : ""} · buyers {vv(c.tests.buyPct)}% / sellers {vv(c.tests.sellPct)}%</div>) : null}
      {Array.isArray(c.visits) && c.visits.length ? (
        <div><span style={k}>Visits</span>{c.visits.map((v) => `${v.start}–${v.end} (${v.minutes}m${v.xNormal != null ? `, ${v.xNormal}×` : ""}${v.dominant ? `, ${v.dominant.side} ${v.dominant.pct}%` : ""})`).join(" · ")}</div>) : null}
      {c.flowReads ? (
        <div><span style={k}>Flow reads</span>defense {c.flowReads.defense} · no defense {c.flowReads.noDefense}
          {c.flowReads.last?.length ? ` · last: ${c.flowReads.last.map((r) => `${r.time} ${String(r.type).replace(/_/g, " ").toLowerCase()}`).join(", ")}` : ""}</div>) : null}
      <div><span style={k}>Resting orders</span>{c.restingOrders?.status === "LIVE" ? `${vv(c.restingOrders.qty)} contracts · ${String(c.restingOrders.qualityLabel || "not verified")}` : "waiting for order book (not live yet)"}</div>
      {Array.isArray(c.spacingWarning) && c.spacingWarning.length ? (
        <div style={{ color: "#fbbf24", marginTop: 4 }} data-testid="e18-zone-spacing">
          {c.spacingWarning.map((w, i) => (
            <div key={i}>⚠ Midline only {w.gapPts} pts from NEG {w.otherRange} (mid {w.otherMid}); rule is {w.minGapPts}+ pts. {w.suggestion}.
              {w.stronger && w.stronger !== "NO_DIFFERENCE_YET" ? ` Stronger absorption so far: ${w.stronger === c.id ? "this zone" : "the other zone"}.` : " No absorption difference yet."}</div>))}
        </div>) : null}
      {c.invalidation ? <div style={{ marginTop: 4 }}><span style={k}>What breaks it</span>{c.invalidation}</div> : null}
      {c.summary ? <div style={{ marginTop: 4, color: "#cbd5e1" }}>{c.summary}</div> : null}
      <div style={{ fontSize: 11, color: "#64748b", marginTop: 4 }}>Confirmation only. Evidence counts are descriptive, not probabilities.</div>
    </div>
  );
}
