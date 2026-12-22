// Engine 29 — new vs old cards COMPARE page. Hidden route /engine29-preview,
// not in the nav. Since Dec 13 2026 (owner decision) the new cards are the
// live cards on /engine29-full and the home page; this page stays as a
// side-by-side check for a few days.
//
// Left: the 5 new cards (same components as the live page).
// Right: the old cards (Engine29OldDashboard, also at /engine29-old).
// Top (Dec 16 2026, backend #937): ES Active Move v3 (shadow) next to the
// current ES Active Move card. This page only; the live pages are unchanged.
// Read only. Evidence only: no trade words.

import React from "react";
import Engine29OldDashboard from "./Engine29OldDashboard";
import { C, FONT, Badge, NewCard, Engine29NewCardsBody, HeaderBadges, useEngine29NewCards } from "./Engine29NewCards";
import { activeMoveV3Card } from "./engine29ActiveMoveV3View";
import { activeMoveCard } from "./engine29PreviewViewModel";

export { NewCard, Badge };

export default function Engine29PreviewPage() {
  const { data, error, view } = useEngine29NewCards();

  return (
    <div style={{ minHeight: "100vh", background: "#020617", color: "#e5e7eb", padding: "18px 24px 32px", fontFamily: FONT, overflowX: "auto" }}>
      <div style={{ width: "96vw", maxWidth: 2350, margin: "0 auto", display: "grid", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 18, alignItems: "center", borderBottom: `1px solid ${C.line}`, paddingBottom: 10 }}>
          <div>
            <div style={{ fontSize: 28, lineHeight: 1.1, fontWeight: 900, color: "#f8fafc" }}>ENGINE 29 — NEW VS OLD CARDS</div>
            <div style={{ marginTop: 4, color: C.muted, fontSize: 13.5 }}>
              New cards (left, now live) next to the old cards (right, kept for a few days) · times are Arizona
            </div>
          </div>
          <HeaderBadges view={view} error={error} />
        </div>

        {data ? (
          <div data-testid="engine29-active-move-v3-compare" style={{ display: "grid", gap: 8 }}>
            <div style={{ fontSize: 15, fontWeight: 900, color: C.purple, letterSpacing: "0.04em" }}>ES ACTIVE MOVE — OLD VS V3 (V3 IS THE MAIN CARD SINCE DEC 22)</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
              <NewCard card={{ ...activeMoveCard(data?.marketCharacter?.vnext?.cards?.activeMove, Date.now()), title: "ES Active Move (old, retired from main page Dec 22)" }} />
              <NewCard card={activeMoveV3Card(data?.marketCharacter?.vnext?.cards?.activeMoveV3)} />
            </div>
          </div>
        ) : null}

        <div style={{ display: "grid", gridTemplateColumns: "minmax(440px, 0.8fr) minmax(0, 1.2fr)", gap: 16, alignItems: "start" }}>
          <div style={{ display: "grid", gap: 12, minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 900, color: C.purple, letterSpacing: "0.04em" }}>NEW CARDS (LIVE)</div>
            <Engine29NewCardsBody data={data} error={error} view={view} />
          </div>

          <div style={{ display: "grid", gap: 12, minWidth: 0, overflowX: "auto" }}>
            <div style={{ fontSize: 15, fontWeight: 900, color: C.muted, letterSpacing: "0.04em" }}>OLD CARDS</div>
            <Engine29OldDashboard homeCompact />
          </div>
        </div>
      </div>
    </div>
  );
}
