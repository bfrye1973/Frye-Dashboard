// Engine 22 contract roll ESZ6 -> ESH7 (owner approved 2026-12-13, +63.75). Display only.
// The backend keeps every owner price in its source contract (ESZ6) and, for the cards it translated
// (contractRoll.status === "TRANSLATED": Micro / Submicro / Subminute), adds displayPrice = price + coefficient.
// This shows those cards in the bar contract (ESH7): price -> displayPrice (original kept as sourcePrice),
// scalar levels from contractRoll.displayScalars, and ES prices written inside the card's text (6000.00-7999.75).
// Cards the backend did not translate are returned unchanged. Never mutates the input.
const PRICE_IN_TEXT = /\b([67]\d{3}\.\d{2})\b/g;
const tick = x => Math.round(x * 4) / 4;

function shiftText(s, k) {
  return s.replace(PRICE_IN_TEXT, m => tick(Number(m) + k).toFixed(2));
}

function mapCard(node, k, scalars, path) {
  if (Array.isArray(node)) return node.map((x, i) => mapCard(x, k, scalars, `${path}[${i}]`));
  if (typeof node === "string") return shiftText(node, k);
  if (!node || typeof node !== "object") return node;
  const out = {};
  for (const [key, v] of Object.entries(node)) {
    const p = path ? `${path}.${key}` : key;
    // "lanes" (two-lane cards, owner 12/22) already carries chart prices (displayPrice / display text): never shift it twice.
    if (key === "contractRoll" || key === "contractGuard" || key === "lanes") { out[key] = v; continue; }
    if (typeof v === "number" && Object.prototype.hasOwnProperty.call(scalars, p)) { out[key] = scalars[p]; continue; }
    out[key] = mapCard(v, k, scalars, p);
  }
  if (typeof node.price === "number" && typeof node.displayPrice === "number") {
    out.sourcePrice = node.price;
    out.price = node.displayPrice;
  }
  return out;
}

export function applyEngine22RollDisplay(currentWavelength) {
  const root = currentWavelength?.ownerNov29LowerDegree;
  if (!root || typeof root !== "object") return currentWavelength;
  let changed = false;
  const next = { ...root };
  for (const [degree, card] of Object.entries(root)) {
    const roll = card?.contractRoll;
    const k = Number(roll?.coefficient);
    if (!card || typeof card !== "object" || roll?.status !== "TRANSLATED" || !Number.isFinite(k)) continue;
    const scalars = roll.displayScalars && typeof roll.displayScalars === "object" ? roll.displayScalars : {};
    const shown = mapCard(card, k, scalars, "");
    const tag = `${roll.toContract || "ESH7"} prices (${roll.label || `translated by ${k}`})`;
    if (typeof shown.headline === "string") shown.headline = `${shown.headline} · ${tag}`;
    shown.rollDisplay = { applied: true, label: tag, coefficient: k };
    next[degree] = shown;
    changed = true;
  }
  return changed ? { ...currentWavelength, ownerNov29LowerDegree: next } : currentWavelength;
}
