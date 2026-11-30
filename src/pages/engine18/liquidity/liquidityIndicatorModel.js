// Engine 18 Liquidity Map indicator — pure display model (no DOM).
//
// Turns an Engine 18 live-worker snapshot (engine18.live.v1, backend PR #416)
// into draw specs. It renders EXACTLY what the snapshot says:
//  - no client-side re-picking, re-ranking or moving of lines;
//  - max 2 BUY + 2 SELL is enforced by the engine; if a snapshot ever
//    breaks that rule we flag it instead of silently picking;
//  - zero lines is a valid answer.
// Confirmation only. Never a buy/sell instruction.

export const COLORS = {
  BUY: "rgba(0, 200, 120, 1)",
  SELL: "rgba(235, 70, 70, 1)",
  LAST_SEEN: "rgba(150, 150, 150, 1)",
  AIR_POCKET: "rgba(255, 255, 255, 0.06)",
  OWNER_PARENT: "rgba(255, 210, 0, 0.07)",
  OWNER_PARENT_EDGE: "rgba(255, 210, 0, 0.55)",
  OWNER_NEG: "rgba(0, 200, 120, 0.12)",
  OWNER_NEG_EDGE: "rgba(0, 200, 120, 0.6)",
};

// Line styles by level state (master plan §6d display rules).
// dash: [] = solid; numbers = canvas setLineDash pattern.
export function styleForState(state, side) {
  const base = side === "SELL" ? COLORS.SELL : COLORS.BUY;
  switch (state) {
    case "SWEPT_AND_HELD":
    case "DEFENDED":
      return { color: base, dash: [], alpha: 1, hidden: false };
    case "FLIPPED":
      return { color: base, dash: [8, 6], alpha: 0.9, hidden: false };
    case "BROKEN_FLIP":
      return { color: base, dash: [3, 5], alpha: 0.45, hidden: false };
    case "BROKEN":
      return { color: base, dash: [2, 6], alpha: 0, hidden: true };
    case "LAST_SEEN":
    case "STALE":
      return { color: COLORS.LAST_SEEN, dash: [2, 4], alpha: 0.8, hidden: false };
    default:
      return { color: base, dash: [], alpha: 0.85, hidden: false };
  }
}

const SHORT_SOURCE = {
  PROVEN: "proven",
  REFERENCE: "ref",
  PROFILE: "profile",
  OWNER_ZONE: "your zone",
  BOOK: "orders",
};

export function lineWidthForStrength(strength) {
  const s = Number(strength) || 0;
  return Math.max(1, Math.min(5, 1 + (s - 1) * 1.5));
}

export function buildLineSpecs(snapshot) {
  const lines = Array.isArray(snapshot?.lines) ? snapshot.lines : [];
  const specs = [];
  for (const l of lines) {
    const price = Number(l?.price);
    if (!Number.isFinite(price) || (l.side !== "BUY" && l.side !== "SELL")) continue;
    const st = styleForState(l.state, l.side);
    const sources = Array.isArray(l.sources) ? l.sources : [];
    specs.push({
      id: l.id || `L${price}`,
      side: l.side,
      price,
      strength: Number(l.strength) || sources.length,
      width: lineWidthForStrength(Number(l.strength) || sources.length),
      label: `${l.side} ${price} · ${sources.map((s) => SHORT_SOURCE[s] || s.toLowerCase()).join(" + ")}${l.state ? ` · ${humanState(l.state)}` : ""}`,
      ...st,
      level: l,
    });
  }
  const buys = specs.filter((s) => s.side === "BUY").length;
  const sells = specs.filter((s) => s.side === "SELL").length;
  return {
    specs,
    ruleViolation: buys > 2 || sells > 2 ? `Snapshot has ${buys} BUY / ${sells} SELL lines (rule is max 2 + 2)` : null,
    empty: specs.length === 0,
  };
}

export function humanState(state) {
  return (
    {
      SWEPT_AND_HELD: "swept & held",
      DEFENDED: "defended",
      FLIPPED: "flipped",
      BROKEN_FLIP: "broken earlier",
      BROKEN: "broken",
      LAST_SEEN: "last seen",
      STALE: "last seen",
    }[state] || String(state || "").toLowerCase()
  );
}

// Air pockets between price and each drawn line, de-duplicated.
export function collectAirPockets(snapshot) {
  const seen = new Set();
  const out = [];
  for (const l of snapshot?.lines || []) {
    for (const a of l?.airPocketsBetween || []) {
      const lo = Number(a?.lo);
      const hi = Number(a?.hi);
      if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi <= lo) continue;
      const k = `${lo}-${hi}`;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({ lo, hi });
    }
  }
  return out;
}

// Order-book quality badge. Shown only when the snapshot carries book data.
export function bookBadge(snapshot) {
  const q = snapshot?.bookQuality;
  if (!q) return null;
  const label = q.label === "EMPIRICALLY_RECONCILED_UNVERIFIED" ? "reconciled, not verified" : "not verified";
  const pct = Number.isFinite(Number(q.exactMatchPct)) ? ` · exact match ${Math.round(Number(q.exactMatchPct))}%` : "";
  const tol = Number.isFinite(Number(q.overlapTolerantPct)) ? ` · overlap-tolerant ${Math.round(Number(q.overlapTolerantPct))}%` : "";
  return `Order book: ${label}${pct}${tol}`;
}

// Level card text for a clicked/hovered line (from the snapshot's own fields).
export function levelCard(level) {
  if (!level) return null;
  const sources = (level.sources || []).join(" + ");
  const defense = (level.defenseHistory || []).map(
    (d) => `${d.time} ${String(d.type || "").replace(/_/g, " ").toLowerCase()}${d.penetrationPts != null ? ` (${d.penetrationPts} pts through)` : ""}`,
  );
  return {
    title: `${level.side} ${level.price}`,
    sources: sources || "—",
    labels: (level.labels || []).join(", "),
    state: humanState(level.state) + (level.flippedFrom?.length ? ` (was ${level.flippedFrom.join(", ").replace(/_/g, " ").toLowerCase()})` : ""),
    zones: (level.insideOwnerZones || []).join(" · ") || null,
    defense: defense.length ? defense : ["none recorded"],
    flow: level.currentFlowRead?.read || level.currentFlowNote || "—",
    invalidation:
      level.invalidation ||
      `Defense fails on a full-body candle close ${level.side === "BUY" ? "below" : "above"} ${level.price} (open and close beyond)`,
  };
}
