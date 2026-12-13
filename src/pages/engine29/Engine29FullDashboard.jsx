// src/pages/engine29/Engine29FullDashboard.jsx
// Engine 29 — live page /engine29-full and the home page "Engine 29" panel
// (homeCompact). Owner decision Dec 13 2026: the 5 new cards (plain wording)
// replace the old cards, the 8 index tiles, "Why this state", the shadow 10m
// card and the Market Internals Map. The old page stays at the hidden route
// /engine29-old (Engine29OldDashboard.jsx) for a few days as a rollback.
// Read only. Evidence only: no trade words.

import React from "react";
import { C, FONT, Engine29NewCardsBody, HeaderBadges, useEngine29NewCards } from "./Engine29NewCards";

export default function Engine29FullDashboard({ homeCompact = false }) {
  const { data, error, view } = useEngine29NewCards();

  if (homeCompact) {
    return (
      <div data-testid="engine29-home-compact" style={{ display: "grid", gap: 12, color: "#e5e7eb", fontFamily: FONT }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <div>
            <div style={{ color: "#f8fafc", fontSize: 17, fontWeight: 1000, letterSpacing: ".04em" }}>
              ENGINE 29 — MARKET CHARACTER
            </div>
            <div style={{ color: C.muted, fontSize: 12, marginTop: 2 }}>
              What ES price is doing right now · times are Arizona
            </div>
          </div>
          <HeaderBadges view={view} error={error} />
        </div>
        <Engine29NewCardsBody data={data} error={error} view={view} compact />
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "#020617", color: "#e5e7eb", padding: "18px 24px 32px", fontFamily: FONT, overflowX: "auto" }}>
      <div style={{ width: "96vw", maxWidth: 2350, margin: "0 auto", display: "grid", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 18, alignItems: "center", borderBottom: `1px solid ${C.line}`, paddingBottom: 10 }}>
          <div>
            <div style={{ fontSize: 30, lineHeight: 1.1, fontWeight: 900, color: "#f8fafc" }}>ENGINE 29 — MARKET CHARACTER</div>
            <div style={{ marginTop: 4, color: C.muted, fontSize: 14 }}>What ES price is doing right now · times are Arizona</div>
            <div style={{ marginTop: 6 }}>
              <HeaderBadges view={view} error={error} />
            </div>
          </div>
          <button
            onClick={() => window.close()}
            style={{ background: "#0f172a", border: "1px solid rgba(148,163,184,0.38)", color: "#e5e7eb", borderRadius: 9, padding: "9px 14px", fontSize: 14, fontWeight: 850, cursor: "pointer" }}
          >
            Close
          </button>
        </div>

        <Engine29NewCardsBody data={data} error={error} view={view} />
      </div>
    </div>
  );
}
