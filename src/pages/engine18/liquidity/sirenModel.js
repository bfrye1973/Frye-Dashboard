// Engine 18 two-stage liquidity siren (Dec 3, 2026): banner + chart marker from the live worker's zoneFeed.
// Confirmation only: Engine 18 never places trades; Engine 6 keeps permission. Pure functions.
const ICON = { FORMING: "🟡", GO: "🔴", APLUSPLUS: "🔴🔴" };
const WORD = { FORMING: "SIREN FORMING", GO: "SIREN GO", APLUSPLUS: "A++" };
const COLOR = { FORMING: "#facc15", GO: "#ef4444", APLUSPLUS: "#dc2626" };
const hm = (ms) => (Number.isFinite(ms) ? new Date(ms - 7 * 3600e3).toISOString().slice(11, 16) : "");

function stageOf(siren) {
  if (!siren) return null;
  if (siren.aPlusPlus || /^APLUSPLUS/.test(siren.kind || "")) return "APLUSPLUS";
  if (siren.stage === "GO") return "GO";
  if (siren.stage === "FORMING") return "FORMING";
  return null;
}

// Active sirens from a live snapshot (only zones with a FORMING / GO siren).
export function activeSirens(snapshot) {
  const zones = Array.isArray(snapshot?.zoneFeed?.zones) ? snapshot.zoneFeed.zones : [];
  return zones
    .map((z) => ({ z, stage: stageOf(z.siren) }))
    .filter((x) => x.stage)
    .map(({ z, stage }) => ({
      zoneId: z.zoneId, stage, side: z.siren.side, level: z.siren.level, levelPrice: z.siren.levelPrice,
      sweepExtreme: z.siren.sweepExtreme, formedAtMs: z.siren.formedAtMs, goAtMs: z.siren.goAtMs ?? null,
      midline: z.zone?.midline ?? null, icon: ICON[stage], color: COLOR[stage],
    }));
}

export function sirenBannerText(x) {
  const at = x.stage === "FORMING" ? hm(x.formedAtMs) : hm(x.goAtMs);
  const where = x.stage === "FORMING" ? `${x.level === "MIDLINE" ? "midline" : x.level === "TOP" ? "top edge" : "bottom edge"} ${x.levelPrice} reclaimed (sweep ${x.sweepExtreme})`
    : `midline ${x.midline} defended + 2nd candle`;
  return `${x.icon} ${WORD[x.stage]} ${x.side} · ${where} · ${at} AZ`;
}

// Chart markers: one at the swept level (FORMING) or the midline (GO / A++).
export function sirenMarkers(snapshot) {
  return activeSirens(snapshot).map((x) => ({
    id: `S:${x.zoneId}`, price: x.stage === "FORMING" ? x.levelPrice : x.midline ?? x.levelPrice,
    color: x.color, label: `${x.icon} ${WORD[x.stage]} ${x.side}`,
  }));
}
