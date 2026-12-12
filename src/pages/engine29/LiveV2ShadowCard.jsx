// Engine 29 v2 SHADOW card: new 10m read + single squeeze verdict + ES health.
// Display only. Sits below the existing "10m Live Condition" card so both can
// be compared side by side. Reads only additive v2 fields (see view model).

import React from "react";
import { selectEngine29V2ShadowView } from "./engine29V2ShadowViewModel";

const C = {
  good: "#22c55e", warn: "#fbbf24", bad: "#ef4444", info: "#60a5fa", purple: "#c084fc",
  muted: "#94a3b8", text: "#e2e8f0", panel: "rgba(15,23,42,0.78)", line: "rgba(148,163,184,0.22)",
};

const pct = (n) => (typeof n === "number" && Number.isFinite(n) ? `${n >= 0 ? "+" : ""}${n.toFixed(3)}%` : "—");

function Row({ label, value, color }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline" }}>
      <span style={{ color: C.muted, fontSize: 13 }}>{label}</span>
      <strong style={{ color: color || C.text, fontSize: 13, textAlign: "right" }}>{value ?? "—"}</strong>
    </div>
  );
}

export default function LiveV2ShadowCard({ data }) {
  const v = selectEngine29V2ShadowView(data);
  const color = v.available ? (C[v.live.tone] || C.muted) : C.muted;

  return (
    <div
      data-testid="engine29-v2-shadow-card"
      style={{
        border: `1px dashed ${color}88`,
        borderRadius: 14,
        background: `linear-gradient(135deg, ${color}0D, ${C.panel})`,
        boxShadow: "0 8px 24px rgba(0,0,0,0.24)",
        padding: 15,
        minWidth: 0,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 9 }}>
        <div style={{ fontSize: 15, fontWeight: 900, color, letterSpacing: "0.04em", textTransform: "uppercase" }}>
          New 10m read (v2) — shadow
        </div>
        <span style={{ fontSize: 10, fontWeight: 900, color: C.info, border: `1px solid ${C.info}66`, borderRadius: 999, padding: "2px 8px" }}>
          SHADOW · COMPARE ONLY
        </span>
      </div>

      {!v.available ? (
        <div style={{ color: C.muted, fontSize: 13 }}>{v.reason}</div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1.2fr 1fr", gap: 16 }}>
          <div>
            <div style={{ color, fontSize: 24, fontWeight: 950 }}>{v.live.text}</div>
            <div style={{ marginTop: 6, color: C.muted, fontSize: 11.5 }}>
              Finished 10m bars only{v.live.latestBar ? ` · last bar ${new Date(v.live.latestBar).toLocaleTimeString("en-US", { timeZone: "America/Phoenix", hour: "numeric", minute: "2-digit" })} AZ` : ""}
            </div>
            {v.live.error ? <div style={{ marginTop: 6, color: C.bad, fontSize: 12 }}>Lane error: {v.live.error}</div> : null}
          </div>

          <div style={{ display: "grid", gap: 6 }}>
            <Row label="10m direction" value={v.live.direction || "none"} color={v.live.direction === "UP" ? C.good : v.live.direction === "DOWN" ? C.bad : C.muted} />
            <Row label="vs 30m move" value={v.live.relation} color={v.live.relationCode === "AGAINST_PARENT" ? C.warn : undefined} />
            <Row label="ES 10m / 20m" value={`${pct(v.live.es10m)} / ${pct(v.live.es20m)}`} color={v.live.material10m || v.live.material20m ? C.text : C.muted} />
            <Row label="Direction flips (2h)" value={v.live.flipsLast2h ?? "—"} />
          </div>

          <div style={{ display: "grid", gap: 6 }}>
            <Row label="Squeeze (v2 only)" value={v.squeeze.text + (v.squeeze.direction ? ` ${v.squeeze.direction}` : "")} color={v.squeeze.state === "NO_ACTIVE_SQUEEZE" ? C.muted : C.purple} />
            {v.squeeze.counterToParent ? <Row label="" value="counter to 30m move" color={C.warn} /> : null}
            {v.health ? (
              <Row
                label="ES data problem"
                value={v.health.esCriticalProblem ? "YES" : "NO"}
                color={v.health.esCriticalProblem ? C.bad : C.good}
              />
            ) : null}
            {v.health && v.health.problems.length ? (
              <div style={{ color: C.warn, fontSize: 11.5 }}>{v.health.problems.slice(0, 3).join(" · ")}</div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
