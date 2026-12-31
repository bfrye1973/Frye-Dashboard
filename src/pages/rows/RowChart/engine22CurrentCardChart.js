// Engine 22 chart = CURRENT strategy cards only (owner 12/22/2026 08:18-08:24 AZ). Rule sheet (backend):
// docs/engine22/CHART_NODES_RULE_SHEET.md. Read-only adapter for engine22WaveStrategy.currentCardChart:
// nodes = the current card's wave points, fib lines = the current card's levels, Node Reader status per node (FLAG ONLY:
// a dot always stays at the owner's price). Switched degrees never fall back to November research / workingWaveNodes.
import { nodeDisplayPrice } from "./esRollCalendar";
import { shortWaveLabel } from "./waveNodePresentation";

export const CURRENT_CARD_CHART_SCHEMA = "engine22.currentCardChart.v1";
// Every degree the backend sends a current card for (owner 12/22; Minute, Minor and Subminute since owner 12/31: "so i can see the
// nodes on chart make sure u always do this"). A card with a count always shows its own nodes and fibs, never an older source.
export const CURRENT_CARD_DEGREES = Object.freeze(["minor", "minute", "subminute", "micro", "submicro"]);
const ON_CANDLE_TOLERANCE = 0.25, ROLL_GAP = 63.75, BAR_SEC = 600, TIME_SEARCH_BARS = 6;
const esTick = v => typeof v === "number" && Number.isFinite(v) && v > 0 && Math.abs(v * 4 - Math.round(v * 4)) < 1e-8;
const q = v => Math.round(v * 4) / 4;
const f2 = v => Number(v).toFixed(2);
const NAMES = { micro: "Micro", submicro: "Submicro", minute: "Minute", minor: "Minor", subminute: "Subminute" };

export function validCurrentCardChart(p) {
  return Boolean(p && p.schema === CURRENT_CARD_CHART_SCHEMA && p.authority === "ENGINE22" && p.available === true &&
    p.symbol === "ES" && p.readOnly === true && p.noExecution === true && p.displayOnly === true &&
    typeof p.fingerprint === "string" && p.fingerprint && p.degrees && typeof p.degrees === "object");
}
function section(p, degree) {
  if (!validCurrentCardChart(p)) return null;
  const s = p.degrees[degree];
  return s && s.degree === degree ? s : null;
}

// Node price for the overlay, which back-adjusts every node by its contract (nodeDisplayPrice). The card already gives
// the owner's price in the bar contract, so the overlay gets the matching source price and draws exactly the owner's price.
function overlayPrice(price, timeSec) {
  const adj = nodeDisplayPrice(price, timeSec) - price;
  return Number.isFinite(adj) ? q(price - adj) : price;
}

/** workingWaveNodes-shaped packet: switched degrees come ONLY from the current card (nothing if there is none). */
export function currentCardWorkingNodes(workingWaveNodes, currentCardChart) {
  const base = workingWaveNodes && workingWaveNodes.schema === "engine22.workingWaveNodes.v1" ? workingWaveNodes : null;
  const ok = validCurrentCardChart(currentCardChart);
  if (!base && !ok) return null;
  const degrees = { ...(base?.degrees || {}) };
  for (const degree of CURRENT_CARD_DEGREES) {
    const s = ok ? section(currentCardChart, degree) : null;
    const live = s && s.state === "CURRENT_CARD" ? s : null;
    const nodes = (live?.nodes || []).filter(n => esTick(n?.price) && typeof n.marketAtUtc === "string").map(n => {
      const timeSec = Math.floor(Date.parse(n.marketAtUtc) / 1000);
      return {
        nodeId: String(n.nodeId), degree, label: String(n.label), price: overlayPrice(n.price, timeSec), ownerPrice: n.price,
        marketAtUtc: n.marketAtUtc, ownerArizonaTime: n.ownerArizonaTime ?? null,
        sourcePath: "currentWavelength.ownerNov29LowerDegree." + degree,
        modelVersion: CURRENT_CARD_CHART_SCHEMA + "." + String(live.card?.stage ?? ""),
        sourceRevision: String(n.nodeId) + ":" + String(n.reader?.status ?? ""),
        approvalStatus: "RESEARCH", selectedForResearchDisplay: true, priceBasisStatus: "CURRENT_CARD",
        presentationAllowed: true, plotAllowed: false, noExecution: true, waveCompletionConfirmed: false,
        currentCard: true, running: n.running === true, kind: n.kind, reader: n.reader ?? null,
      };
    });
    degrees[degree] = { degree, available: nodes.length > 0, nodes, nodeCount: nodes.length, models: [],
      coverageStatus: live ? "CURRENT_CARD" : "NO_CURRENT_CARD" };
  }
  return {
    ...(base || {}),
    schema: "engine22.workingWaveNodes.v1", authority: "ENGINE22", available: true, symbol: "ES", readOnly: true,
    noExecution: true, ownerCountPromotion: false,
    fingerprint: String(base?.fingerprint ?? "none") + "|" + (ok ? currentCardChart.fingerprint : "no-current-cards"),
    degrees,
  };
}

/** Fib lines for a switched degree = exactly the current card's levels (null = not a switched degree). */
export function currentCardFibDegree(currentCardChart, degree) {
  if (!CURRENT_CARD_DEGREES.includes(degree)) return null;
  const s = section(currentCardChart, degree);
  const live = s && s.state === "CURRENT_CARD" ? s : null;
  const levels = (live?.levels || []).filter(l => esTick(l?.price)).map(l => ({
    ratio: String(l.label ?? l.ratio ?? l.key), price: l.price, status: l.status === "TOUCHED" ? "TOUCHED" : "WATCH",
    ...(l.isHardLimit ? { color: "#ef4444", isHardLimit: true } : {}),
  }));
  return { degree, available: levels.length > 0, sourcePath: "currentCardChart.degrees." + degree + ".levels",
    modelVersion: live ? CURRENT_CARD_CHART_SCHEMA + "." + String(live.card?.stage ?? "") : null,
    activeWave: live?.card?.activeWave ?? null, direction: live?.card?.direction ?? null,
    label: live?.card?.levelsLabel ?? null, levels };
}

/** Replace the switched degrees of a normalized fib packet with the current card's levels. */
export function withCurrentCardFibs(fibPacket, currentCardChart) {
  const degrees = { ...(fibPacket?.degrees || {}) };
  for (const d of CURRENT_CARD_DEGREES) degrees[d] = currentCardFibDegree(currentCardChart, d);
  return { ...(fibPacket || { schema: "engine2f.fibDisplay.v1", publicationRevision: null }), degrees };
}

/** Chart label: degree + wave in its notation + the owner's price, e.g. "Submicro (5) 7434.50", "Micro A start 7434.50". */
export function currentCardNodeText(degree, node) {
  const raw = String(node?.label ?? "");
  let t = shortWaveLabel(degree, raw);
  if (/^[A-E] start$/.test(raw)) t += " start";
  if (/so far$/.test(raw)) t += " so far";
  const p = Number.isFinite(node?.ownerPrice) ? node.ownerPrice : node?.price;
  return Number.isFinite(p) ? `${t} ${f2(p)}` : t;
}

const hi = b => Number(b?.high ?? b?.h), lo = b => Number(b?.low ?? b?.l);
const barSec = b => { const v = Number(b?.time); return v > 1e11 ? Math.floor(v / 1000) : v; };
/** Same Node Reader rule on the chart's loaded 10m candles, for a node the backend could not check (NO_BAR). */
export function chartReadNode(node, bars10m, nowSec = Math.floor(Date.now() / 1000)) {
  const t = Math.floor(Date.parse(node.marketAtUtc) / 1000), start = t - (t % BAR_SEC);
  const map = new Map();
  for (const b of Array.isArray(bars10m) ? bars10m : []) {
    const s = barSec(b);
    if (Number.isFinite(s) && s + BAR_SEC <= nowSec && Number.isFinite(hi(b)) && Number.isFinite(lo(b))) map.set(s, b);
  }
  const bar = map.get(start);
  if (!bar) return { status: "NO_BAR", source: "CHART_10M_BARS", text: "not checked (no closed 10m bar)" };
  const top = node.kind === "TOP", price = node.ownerPrice ?? node.price;
  const gap = Math.round((price - (top ? hi(bar) : lo(bar))) * 100) / 100;
  if (Math.abs(gap) <= ON_CANDLE_TOLERANCE) return { status: "ON_CANDLE", source: "CHART_10M_BARS", gapPts: gap, text: "on candle" };
  const off = (reason, why) => ({ status: "OFF_CANDLE", source: "CHART_10M_BARS", gapPts: gap, reason,
    text: `off by ${gap > 0 ? "+" : ""}${f2(gap)} (${why}; chart 10m bars)` });
  if (t % BAR_SEC) return off("TIMEFRAME", "timeframe: not a 10m bar start");
  if (Math.abs(Math.abs(gap) - ROLL_GAP) <= ON_CANDLE_TOLERANCE) return off("CONTRACT", "contract: the gap is 63.75");
  for (let i = 1; i <= TIME_SEARCH_BARS; i++) for (const s of [start - i * BAR_SEC, start + i * BAR_SEC]) {
    const b = map.get(s);
    if (b && Math.abs(price - (top ? hi(b) : lo(b))) <= ON_CANDLE_TOLERANCE) return off("TIME", `time: that wick is ${(s - start) / 60 > 0 ? "+" : ""}${(s - start) / 60} min away`);
  }
  if (price <= hi(bar) && price >= lo(bar)) return off("INSIDE_CANDLE", `inside the candle, not at the ${top ? "high" : "low"}`);
  return off("UNKNOWN", "reason unknown");
}

/** Panel line per switched degree: backend reader first; NO_BAR nodes re-checked on the chart's 10m candles when given. */
export function currentCardReaderLines(currentCardChart, { bars10m = null, nowSec } = {}) {
  const out = {};
  for (const degree of CURRENT_CARD_DEGREES) {
    const s = section(currentCardChart, degree), name = NAMES[degree];
    if (!s) { out[degree] = `${name}: Engine 22 current card unavailable — nothing drawn`; continue; }
    if (s.state !== "CURRENT_CARD") { out[degree] = `${name}: no current card — nothing drawn`; continue; }
    const nodes = (s.nodes || []).map(n => {
      const r = n.reader?.status === "NO_BAR" && Array.isArray(bars10m) ? chartReadNode({ ...n, ownerPrice: n.price }, bars10m, nowSec) : n.reader;
      return { ...n, r: r || { status: "NO_BAR", text: "not checked" } };
    });
    const checked = nodes.filter(n => n.r.status !== "NO_BAR"), offs = checked.filter(n => n.r.status === "OFF_CANDLE");
    const noBar = nodes.length - checked.length, tail = noBar ? ` · ${noBar} not checked (no closed 10m bar)` : "";
    if (!nodes.length) out[degree] = `${name}: no nodes on the current card`;
    else if (!checked.length) out[degree] = `${name}: ${noBar}/${nodes.length} not checked (no closed 10m bar)`;
    else if (!offs.length) out[degree] = `${name} ${checked.length}/${checked.length} on candle ✓${tail}`;
    else out[degree] = `${name} ${checked.length - offs.length}/${checked.length} on candle — ` +
      offs.map(n => `${n.label} ${f2(n.price)} ${n.r.text}`).join("; ") + tail;
  }
  return out;
}
