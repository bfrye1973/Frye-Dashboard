// Engine 1 Zone Finder (SHADOW) — chart indicator model. Pure functions, no fetching.
// Owner request Dec 5 2026 09:44 AZ: "make an indicator in the chart section. I can turn these on and off so I can test them."
// Draws the Engine 1 Surveyor's derived levels only. Not the owner's zones, not trade signals, confirmation only.
// Colours must not clash: green = owner zones, blue/red = Engine 18 liquidity, purple = Engine 22, yellow = POC,
// amber = Engine 18 zone finder. Engine 1 = GREEN (owner, Dec 5 15:01 AZ; one constant).
export const E1_COLOR = "rgba(34, 197, 94, 1)"; // green (owner choice Dec 5 15:01 AZ: "turn level green")
export const E1_FILL = "rgba(34, 197, 94, 0.08)";
export const E1_WATCH_COLOR = "rgba(156, 163, 175, 0.85)"; // grey
export const E1_AIR_FILL = "rgba(156, 163, 175, 0.06)"; // faint grey shading

export const E1_REPLAY_FIRST = "2021-01";
export const E1_REPLAY_LAST = "2026-11";

/** Month list for the picker, newest first. */
export function e1ReplayMonths(first = E1_REPLAY_FIRST, last = E1_REPLAY_LAST) {
  const out = [];
  let [y, m] = first.split("-").map(Number);
  const [ly, lm] = last.split("-").map(Number);
  while (y < ly || (y === ly && m <= lm)) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1; if (m > 12) { m = 1; y += 1; }
  }
  return out.reverse();
}

const num = (x) => (Number.isFinite(Number(x)) ? Number(x) : null);
const fmt = (x) => { const n = Number(x); return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, ""); };

export function e1ZoneLabel(z, prefix = "E1") {
  return `${prefix} ${z.type || "ZONE"} ${z.tier || ""} mid ${fmt(z.mid)} [SHADOW]`.replace(/\s+/g, " ");
}

/**
 * Specs for one Engine 1 zones document (current or replay).
 * opts: showZones, showWatch, showAir, shift (points added, e.g. replay offsetToCurrent), prefix (label), fromTime (s).
 */
export function buildE1Specs(doc, { showZones = true, showWatch = false, showAir = false, shift = 0, prefix = "E1", fromTime = null } = {}) {
  const out = { bands: [], lines: [], airPockets: [] };
  if (!doc || typeof doc !== "object") return out;
  const k = num(shift) || 0;
  if (showZones) {
    for (const z of Array.isArray(doc.zones) ? doc.zones : []) {
      const lo = num(z.low), hi = num(z.high);
      if (lo === null || hi === null || hi <= lo) continue;
      const mid = (lo + hi) / 2; // ENGINE1.md rule 11 (owner, Dec 5): midline always dead center of the zone
      const id = `E1:${prefix}:${z.proposalId || mid}`;
      const level = { ...z, kind: "E1_ZONE" };
      out.bands.push({ id, lo: lo + k, hi: hi + k, fill: E1_FILL, fromTime });
      out.lines.push({ id: `${id}:top`, price: hi + k, color: E1_COLOR, width: 1, dash: [5, 4], alpha: 0.75, label: `${fmt(hi + k)} E1 top`, noLabel: true, fromTime, level });
      out.lines.push({ id, price: mid + k, color: E1_COLOR, width: 1.5, dash: [], alpha: 0.95, label: e1ZoneLabel({ ...z, mid: mid + k }, prefix), fromTime, level });
      out.lines.push({ id: `${id}:bottom`, price: lo + k, color: E1_COLOR, width: 1, dash: [5, 4], alpha: 0.75, label: `${fmt(lo + k)} E1 bottom`, noLabel: true, fromTime, level });
    }
  }
  if (showWatch) {
    for (const w of Array.isArray(doc.watchLines) ? doc.watchLines : []) {
      const p = num(w.price);
      if (p === null) continue;
      out.lines.push({ id: `E1:${prefix}:W:${p}`, price: p + k, color: E1_WATCH_COLOR, width: 1, dash: [2, 4], alpha: 0.85, label: `${prefix} WATCH ${fmt(p + k)} [SHADOW]`, fromTime, level: { ...w, kind: "E1_WATCH" } });
    }
  }
  if (showAir) {
    for (const a of Array.isArray(doc.airPockets) ? doc.airPockets : []) {
      const lo = num(a.low), hi = num(a.high);
      if (lo === null || hi === null || hi <= lo) continue;
      out.airPockets.push({ lo: lo + k, hi: hi + k, fill: E1_AIR_FILL, fromTime });
    }
  }
  return out;
}

/** Status line for the badge. */
export function e1StatusText({ current, replay, error }) {
  if (error) return "E1 zones unavailable";
  const parts = [];
  if (current) parts.push(`current ${Array.isArray(current.zones) ? current.zones.length : 0} zones${current.lastClosedBarEnd ? ` · bars to ${String(current.lastClosedBarEnd).slice(0, 16).replace("T", " ")} UTC` : ""}`);
  if (replay) parts.push(`replay ${replay.month} (${replay.contract || "?"}) ${Array.isArray(replay.zones) ? replay.zones.length : 0} zones`);
  return parts.length ? `E1 ${parts.join(" · ")}` : "E1 zones loading";
}
