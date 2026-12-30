// src/pages/rows/RowChart/missedGosModel.js
// Missed Engine 3 GOs (owner Dec 30 2026): pure helpers for the overlay. Display only.

export function goLabel(g) {
  const side = g?.side === "LONG" ? "LONG" : "SHORT";
  return `MISSED ${side} · E4`;
}

export function goSubLabel(g) {
  const e4 = Array.isArray(g?.engine4) && g.engine4.length ? g.engine4.join("/").toLowerCase().replace(/_/g, " ") : "—";
  const where = g?.inEntryArea ? "price in entry area" : "price already past entry area";
  return `${g?.az ?? ""} AZ · ${Number(g?.price).toFixed(2)} · E4 ${e4} · ${where}`;
}

/** GOs whose time is inside [from, to] (seconds), with a day of slack each side. */
export function visibleGos(gos = [], from, to) {
  return (Array.isArray(gos) ? gos : []).filter((g) => Number.isFinite(g?.t) && g.t >= from - 86400 && g.t <= to + 86400);
}
