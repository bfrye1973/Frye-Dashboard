// Plain-English market summary for the chart "Summary" button (owner request Dec 8 2026).
// DISPLAY ONLY, confirmation only: describes what Engine 18 and the Strategy 1 engines already report.
// Never says buy or sell. Order-book sizes appear only when the owner view supplied them (Plan B estimate, "est.").
import { restingSizeByPrice } from "./liquidityIndicatorModel";

const fmt = (p) => (Number.isFinite(Number(p)) ? Number(p).toFixed(2).replace(/\.00$/, "").replace(/(\.\d)0$/, "$1") : "—");
const pts = (x) => `${Math.round(Math.abs(x) * 100) / 100} pts`;
const WINDOW = 40;

// Direction from the last 15 one-minute bars (price change, net delta, rising/falling lows and highs).
export function describeTape(s) {
  const l15 = s?.last15 || {};
  const ch = Number(l15.changePts), d = Number(l15.delta);
  const lows = s?.trend?.lows, highs = s?.trend?.highs;
  let move = "Moving sideways";
  if (Number.isFinite(ch)) {
    if (ch >= 6) move = "Moving up firmly";
    else if (ch >= 2) move = "Drifting up";
    else if (ch <= -6) move = "Moving down firmly";
    else if (ch <= -2) move = "Drifting down";
  }
  let who = "neither side in control";
  if (Number.isFinite(d)) {
    if (d >= 300) who = "buyers clearly ahead";
    else if (d >= 75) who = "buyers slightly ahead";
    else if (d <= -300) who = "sellers clearly ahead";
    else if (d <= -75) who = "sellers slightly ahead";
  }
  const shape = lows === "RISING" && highs === "RISING" ? "higher highs and higher lows"
    : lows === "FALLING" && highs === "FALLING" ? "lower highs and lower lows"
    : lows === "RISING" ? "lows are rising" : highs === "FALLING" ? "highs are falling" : null;
  const vr = Number(s?.volumeVsNormal?.ratio);
  const vol = Number.isFinite(vr) ? (vr >= 1.5 ? "busy (volume well above normal)" : vr >= 1.15 ? "a bit busier than normal" : vr <= 0.7 ? "quiet (volume below normal)" : "normal volume") : null;
  return { move, who, shape, vol, changePts: Number.isFinite(ch) ? ch : null };
}

// Every level near price with a name, side and optional resting size.
export function nearbyLevels(s) {
  const price = Number(s?.price);
  if (!Number.isFinite(price)) return [];
  const sizes = restingSizeByPrice(s);
  const out = [];
  const add = (p, name, kind) => {
    const v = Number(p);
    if (!Number.isFinite(v) || Math.abs(v - price) > WINDOW) return;
    const prev = out.find((x) => x.price === v);
    if (prev) { if (!prev.names.includes(name)) prev.names.push(name); return; }
    out.push({ price: v, names: [name], kind, size: sizes.get(v) || null });
  };
  for (const l of Array.isArray(s?.lines) ? s.lines : []) if (!/BROKEN/.test(String(l?.state || ""))) add(l.price, l.side === "SELL" ? "seller line" : "buyer line", "MAP");
  for (const z of Array.isArray(s?.zones?.neg) ? s.zones.neg : []) { add(z.hi, "zone top", "ZONE"); add(z.mid, "zone midline", "ZONE"); add(z.lo, "zone bottom", "ZONE"); }
  for (const w of Array.isArray(s?.watchedLevels) ? s.watchedLevels : []) if (w?.state !== "EXPIRED" && w?.state !== "BROKEN_FLIP") add(w.price, "Engine 22 level", "WATCH");
  return out.sort((a, b) => a.price - b.price);
}

const sizeWords = (z) => {
  if (!z) return null;
  const side = z.side === "ASK" ? "sellers" : z.side === "BID" ? "buyers" : "orders";
  return `${z.qty} contracts of ${side} waiting (est.)${z.huge ? " — HUGE, well above normal" : ""}`;
};
function levelSentence(l, price) {
  const where = `${fmt(l.price)} (${l.names.join(" + ")}, ${pts(l.price - price)} away)`;
  const sz = sizeWords(l.size);
  return sz ? `${where}: ${sz}.` : `${where}.`;
}
// Pick the most important level on one side: a HUGE size first, else the largest size, else the nearest.
function keyLevel(list, price) {
  if (!list.length) return null;
  const huge = list.filter((l) => l.size?.huge).sort((a, b) => Math.abs(a.price - price) - Math.abs(b.price - price))[0];
  if (huge) return huge;
  const sized = list.filter((l) => l.size).sort((a, b) => b.size.qty - a.size.qty)[0];
  const nearest = [...list].sort((a, b) => Math.abs(a.price - price) - Math.abs(b.price - price))[0];
  return sized && sized.size.qty >= 2 * (nearest.size?.qty || 0) ? sized : nearest;
}

export function describeZone(s) {
  const price = Number(s?.price);
  const zones = (Array.isArray(s?.zones?.neg) ? s.zones.neg : []).map((z) => ({ lo: Number(z?.lo), hi: Number(z?.hi), mid: Number(z?.mid) })).filter((z) => Number.isFinite(z.lo) && Number.isFinite(z.hi));
  if (!Number.isFinite(price) || !zones.length) return null;
  const inside = zones.find((z) => z.lo <= price && price <= z.hi);
  if (inside) {
    const mid = Number(inside.mid);
    const side = Number.isFinite(mid) ? (price >= mid ? `${pts(price - mid)} above the midline` : `${pts(mid - price)} below the midline`) : "";
    return `Price is inside your ${fmt(inside.lo)}–${fmt(inside.hi)} zone${side ? `, ${side}` : ""}.`;
  }
  const below = zones.filter((z) => z.hi < price).sort((a, b) => b.hi - a.hi)[0];
  const above = zones.filter((z) => z.lo > price).sort((a, b) => a.lo - b.lo)[0];
  const parts = [];
  if (below) parts.push(`${pts(price - below.hi)} above your ${fmt(below.lo)}–${fmt(below.hi)} zone`);
  if (above) parts.push(`${pts(above.lo - price)} below your ${fmt(above.lo)}–${fmt(above.hi)} zone`);
  return parts.length ? `Price is ${parts.join(" and ")}.` : null;
}

const STATUS_WORD = { READY: "ready", WAITING: "waiting", BLOCKED: "blocked", PASS: "ready", FAIL: "blocked" };
const PIPE_WORD = { location: "location", reaction: "reaction", participation: "volume", permission: "permission" };
export function describeEngines(tv) {
  if (!tv) return null;
  const pipe = Array.isArray(tv.pipeline) ? tv.pipeline : [];
  const steps = pipe.map((p) => `${PIPE_WORD[p.key] || p.key} ${STATUS_WORD[String(p.status || "").toUpperCase()] || String(p.status || "?").toLowerCase()}`);
  const reaction = tv.sections?.reaction?.label;
  const verdict = tv.verdict?.state === "NO_TRADE" ? "No trade setup yet." : tv.verdict?.label ? `${tv.verdict.label}.` : null;
  return { line: steps.join(" · "), reaction: reaction || null, verdict };
}

// Main entry: returns {headline, lines:[{label,text}], updatedAt}. Pure.
export function buildMarketSummary(s, tv = null) {
  const price = Number(s?.price);
  if (!s || !Number.isFinite(price)) return { headline: "Waiting for live Engine 18 data.", lines: [] };
  const tape = describeTape(s);
  const lines = [];
  const lv = nearbyLevels(s);
  const above = keyLevel(lv.filter((l) => l.price > price), price);
  const below = keyLevel(lv.filter((l) => l.price < price), price);
  lines.push({ label: "Above you", text: above ? levelSentence(above, price) + (above.size?.huge ? " This is the first place price could stall or turn." : "") : "No marked level within 40 pts." });
  lines.push({ label: "Below you", text: below ? levelSentence(below, price) + (below.size?.huge ? " Heavy support." : "") : "No marked level within 40 pts." });
  const z = describeZone(s);
  if (z) lines.push({ label: "Your zone", text: z });
  const flow = s?.currentRead;
  if (flow?.line && flow.tone && flow.tone !== "NEUTRAL") lines.push({ label: "Order flow", text: flow.line });
  const e = describeEngines(tv);
  if (e) lines.push({ label: "Engines", text: [e.line ? `${e.line}.` : null, e.reaction ? `Reaction: ${e.reaction}.` : null, e.verdict].filter(Boolean).join(" ") });
  const change = [];
  if (above) change.push(`a clean break and hold above ${fmt(above.price)}${above.size ? " (that size gets absorbed)" : ""}`);
  if (below) change.push(`a 10-minute close below ${fmt(below.price)}`);
  if (change.length) lines.push({ label: "What would change it", text: change.join(", or ") + "." });
  const anySize = lv.some((l) => l.size);
  const headline = `Price ${fmt(price)}. ${tape.move}, ${tape.who}${tape.shape ? ` (${tape.shape})` : ""}${tape.vol ? `; ${tape.vol}` : ""}.`;
  return { headline, lines, note: anySize ? "Order-book sizes are estimates (est.) — your view only. Confirmation only, not a trade signal." : "Confirmation only, not a trade signal.", updatedAt: s.time || null };
}
