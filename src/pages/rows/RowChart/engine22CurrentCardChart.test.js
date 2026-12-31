// Owner 12/22/2026 08:18-08:24 AZ: chart draws ONLY the current strategy cards (Micro / Submicro), nodes labelled with the
// owner's price, fib lines = the card's levels, Node Reader flag line. Synthetic packets / bars only.
import {
  CURRENT_CARD_CHART_SCHEMA, currentCardWorkingNodes, withCurrentCardFibs, currentCardFibDegree,
  currentCardNodeText, currentCardReaderLines, chartReadNode,
} from "./engine22CurrentCardChart";
import { validatedEngine22WorkingNodeAnchors, currentEngine22DegreeAnchors } from "./engine22WorkingNodeReader";
import { normalizeEngine22FibPacket } from "./engine22FibDisplayPacket";

const reader = (status, extra = {}) => ({ status, barSource: "ES_10M_COMPLETED_OHLC", text: status === "ON_CANDLE" ? "on candle" : "not checked (no closed 10m bar)", ...extra });
const node = (label, price, az, kind, status = "ON_CANDLE", extra = {}) => ({
  nodeId: "card-node-" + label.replace(/\s/g, ""), degree: "submicro", label, price, kind,
  marketAtUtc: new Date(Date.parse(az.replace(" ", "T") + ":00-07:00")).toISOString(), ownerArizonaTime: az + " AZ",
  reader: reader(status), ...extra });
const SUB = [node("1 start", 7236, "2026-12-18 06:40", "BOTTOM"), node("1 end", 7292.75, "2026-12-18 07:50", "TOP"),
  node("2 end", 7268, "2026-12-18 08:00", "BOTTOM"), node("3 end", 7360, "2026-12-18 09:10", "TOP"),
  node("4 end", 7346.75, "2026-12-18 09:20", "BOTTOM"), node("5 end", 7434.5, "2026-12-21 07:30", "TOP"),
  node("A low so far", 7366.25, "2026-12-22 06:10", "BOTTOM", "ON_CANDLE", { running: true })];
const SUB_LEVELS = [[0.618, "0.618", 7380.25, "TOUCHED"], [0.786, "0.786", 7365.5], [1, "1.000", 7346.75], [1.272, "1.272", 7323], [1.618, "1.618", 7292.5]]
  .map(([ratio, label, price, status = "WATCH"]) => ({ key: String(ratio), ratio, label, price, status, displayOnly: true }));
const MICRO_LEVELS = [7313.5, 7238.75, 7178.5, 7118, 7031.75, 6922.25].map((price, i) => ({ key: "r" + i, price, status: "WATCH",
  label: i === 5 ? "1.000 — hard limit / must hold" : ["0.236", "0.382", "0.500", "0.618", "0.786"][i], isHardLimit: i === 5 }));
const card = (stage, nodes, levels, extra = {}) => ({ degree: extra.degree, state: "CURRENT_CARD", available: true,
  card: { stage, activeWave: "A", direction: "DOWN", levelsLabel: stage }, nodes, levels, nodeReader: {} });
const chart = (over = {}) => ({
  schema: CURRENT_CARD_CHART_SCHEMA, authority: "ENGINE22", available: true, symbol: "ES", readOnly: true, displayOnly: true,
  noExecution: true, fingerprint: "fp-1",
  degrees: {
    submicro: { ...card("SUBMICRO_A_DOWN_AFTER_W5_COMPLETE_1222", SUB, SUB_LEVELS), degree: "submicro" },
    micro: { ...card("MICRO_A_DOWN_AFTER_MINUTE_I_1222", [{ ...node("A start", 7434.5, "2026-12-21 07:30", "TOP"), degree: "micro" }], MICRO_LEVELS), degree: "micro" },
    ...over,
  } });
// Old feed: November research nodes for Micro / Submicro (what the chart showed before).
const nov = (degree, label, price, at) => ({ nodeId: "nov-" + degree + label, degree, label, price, marketAtUtc: at,
  sourceRevision: "r", sourcePath: "currentWavelength.degrees." + degree + ".ownerSubmicroW3Nov9InternalResearch",
  modelVersion: "engine22.ownerSubmicroW3Nov9InternalResearch.v1", approvalStatus: "RESEARCH", selectedForResearchDisplay: true,
  priceBasisStatus: "UNVERIFIED", presentationAllowed: true, plotAllowed: false, noExecution: true, waveCompletionConfirmed: false });
const OLD = { schema: "engine22.workingWaveNodes.v1", authority: "ENGINE22", available: true, symbol: "ES", readOnly: true,
  noExecution: true, ownerCountPromotion: false, fingerprint: "old",
  degrees: {
    submicro: { degree: "submicro", nodes: [nov("submicro", "W1 Low", 7390.25, "2026-11-09T08:00:00.000Z")] },
    micro: { degree: "micro", nodes: [nov("micro", "A starting high", 7614.75, "2026-11-15T23:40:00.000Z")] },
    minor: { degree: "minor", nodes: [] } } };

test("Submicro / Micro nodes come only from the current card; November nodes are never drawn", () => {
  const p = currentCardWorkingNodes(OLD, chart());
  const sub = currentEngine22DegreeAnchors(p, "submicro"), mic = currentEngine22DegreeAnchors(p, "micro");
  expect(sub.map(n => [n.label, n.ownerPrice])).toEqual(SUB.map(n => [n.label, n.price]));
  expect(mic.map(n => [n.label, n.ownerPrice])).toEqual([["A start", 7434.5]]);
  expect([...sub, ...mic].some(n => [7390.25, 7614.75].includes(n.ownerPrice) || [7390.25, 7614.75].includes(n.price))).toBe(false);
  expect(sub.every(n => n.currentCard === true && n.reader?.status === "ON_CANDLE")).toBe(true);
  expect(p.degrees.minor.nodes).toEqual([]); // no current card for a degree: nothing drawn
});

test("no current card (or no packet) -> that degree draws nothing; never falls back to the old nodes", () => {
  const blank = chart({ micro: { degree: "micro", state: "NO_CURRENT_CARD", reason: "BLANK_CARD", nodes: [], levels: [] } });
  expect(validatedEngine22WorkingNodeAnchors(currentCardWorkingNodes(OLD, blank), "micro")).toEqual([]);
  const none = currentCardWorkingNodes(OLD, null);
  expect(validatedEngine22WorkingNodeAnchors(none, "submicro")).toEqual([]);
  expect(validatedEngine22WorkingNodeAnchors(none, "micro")).toEqual([]);
  expect(currentCardFibDegree(blank, "micro")).toMatchObject({ available: false, levels: [] });
});

test("a past card is not drawn after its replacement: the packet's card wins and the old card's nodes disappear", () => {
  const oldCard = chart({ submicro: { ...card("SUBMICRO_W5_UP_END_CANDIDATE_1218", SUB.slice(0, 5), [{ key: "w5", ratio: 1, label: "1.000", price: 7431.25, status: "WATCH" }]), degree: "submicro" } });
  const before = currentCardWorkingNodes(OLD, oldCard), after = currentCardWorkingNodes(OLD, { ...chart(), fingerprint: "fp-2" });
  expect(currentEngine22DegreeAnchors(before, "submicro")).toHaveLength(5);
  expect(currentEngine22DegreeAnchors(after, "submicro").every(n => n.modelVersion.endsWith("SUBMICRO_A_DOWN_AFTER_W5_COMPLETE_1222"))).toBe(true);
  expect(currentCardFibDegree({ ...chart(), fingerprint: "fp-2" }, "submicro").levels.map(l => l.price)).not.toContain(7431.25);
  expect(before.fingerprint).not.toBe(after.fingerprint);
});

test("fib lines = the card's levels exactly (prices, count, labels); the November fib source is replaced", () => {
  const authorized = { schema: "engine22.authorizedWorkingStructure.v1", mode: "READ_ONLY", noExecution: true, publicationRevision: 8,
    degrees: { submicro: { available: true, levels: [] }, micro: { available: true, levels: [] } } };
  const cw = { degrees: { submicro: { ownerSubmicroW3Nov9InternalResearch: { version: "engine22.ownerSubmicroW3Nov9InternalResearch.v1", degree: "submicro",
    selectionStatus: "RESEARCH_ONLY", anchors: { aHigh: 7600, aLow: 7507.25, bHigh: 7566 },
    cDownExtensionLevels: [0.618, 1, 1.272, 1.618, 2, 2.618].map((ratio, i) => ({ ratio, label: String(ratio), price: [7508.75, 7473.25, 7448, 7416, 7380.5, 7323.25][i],
      status: "WATCH", provisional: true, levelType: "SUBMICRO_C_DOWN_EXTENSION_RESEARCH" })) } } } };
  const oldPacket = normalizeEngine22FibPacket({ authorizedWorkingStructure: authorized, currentWavelength: cw });
  expect(oldPacket.degrees.submicro.levels.map(l => l.price)).toContain(7473.25); // what the chart used to draw
  const p = withCurrentCardFibs(oldPacket, chart());
  expect(p.degrees.submicro.levels.map(l => [l.ratio, l.price, l.status])).toEqual(SUB_LEVELS.map(l => [l.label, l.price, l.status]));
  expect(p.degrees.micro.levels.map(l => l.price)).toEqual(MICRO_LEVELS.map(l => l.price));
  expect(p.degrees.micro.levels[5]).toMatchObject({ ratio: "1.000 — hard limit / must hold", isHardLimit: true });
  for (const d of ["submicro", "micro"]) expect(p.degrees[d].levels.some(l => [7473.25, 7448, 7416, 7323.25].includes(l.price))).toBe(false);
});

test("labels carry the owner's price in the degree notation", () => {
  expect(currentCardNodeText("submicro", { label: "5 end", ownerPrice: 7434.5 })).toBe("Submicro (5) 7434.50");
  expect(currentCardNodeText("submicro", { label: "1 start", ownerPrice: 7236 })).toBe("Submicro (0) 7236.00");
  expect(currentCardNodeText("submicro", { label: "A low so far", ownerPrice: 7366.25 })).toBe("Submicro A so far 7366.25");
  expect(currentCardNodeText("micro", { label: "A start", ownerPrice: 7434.5 })).toBe("Micro A start 7434.50");
});

test("panel line: all on candle -> 'Submicro 7/7 on candle ✓'; an off node is named with its gap", () => {
  expect(currentCardReaderLines(chart())).toMatchObject({ micro: "Micro 1/1 on candle ✓", submicro: "Submicro 7/7 on candle ✓" });
  const off = SUB.map(n => n.label === "5 end" ? { ...n, reader: { status: "OFF_CANDLE", gapPts: 2.5, reason: "TIME",
    text: "off by +2.50 (time: that wick is on the 07:40 AZ bar (+10 min))" } } : n);
  const lines = currentCardReaderLines(chart({ submicro: { ...card("S", off, SUB_LEVELS), degree: "submicro" } }));
  expect(lines.submicro).toBe("Submicro 6/7 on candle — 5 end 7434.50 off by +2.50 (time: that wick is on the 07:40 AZ bar (+10 min))");
  expect(currentCardReaderLines(null).submicro).toMatch(/unavailable — nothing drawn/);
});

test("backend NO_BAR nodes are re-checked on the chart's loaded 10m candles (same rule)", () => {
  const nb = SUB.map((n, i) => i < 5 ? { ...n, reader: reader("NO_BAR", { reason: "OLDER_THAN_LOADED_WINDOW" }) } : n);
  const c = chart({ submicro: { ...card("S", nb, SUB_LEVELS), degree: "submicro" } });
  expect(currentCardReaderLines(c).submicro).toBe("Submicro 2/2 on candle ✓ · 5 not checked (no closed 10m bar)");
  const t = s => Date.parse(s.replace(" ", "T") + ":00-07:00") / 1000;
  const bars = [["2026-12-18 06:40", 7240, 7236], ["2026-12-18 07:50", 7292.75, 7285], ["2026-12-18 08:00", 7275, 7268],
    ["2026-12-18 09:10", 7361.5, 7350], ["2026-12-18 09:20", 7352, 7346.75]].map(([w, high, low]) => ({ time: t(w), open: low, close: high, high, low }));
  const now = t("2026-12-22 08:00");
  expect(currentCardReaderLines(c, { bars10m: bars, nowSec: now }).submicro)
    .toBe("Submicro 6/7 on candle — 3 end 7360.00 off by -1.50 (inside the candle, not at the high; chart 10m bars)");
  expect(chartReadNode(SUB[1], bars, t("2026-12-18 07:55")).status).toBe("NO_BAR"); // bar still open: no lookahead
});

test("every degree the backend sends a card for is drawn: Minor and Minute nodes and fibs too (owner 12/31)", () => {
  const n = (label, price, az, kind, extra) => ({ ...node(label, price, az, kind, "NO_BAR", extra), nodeId: "n-" + label + price });
  const p = chart({
    minute: { ...card("MINUTE_W4_DOWN_RUNNING", [n("1 start", 6948.75, "2026-12-16 09:10", "BOTTOM"), n("1 end", 7276.75, "2026-12-17 14:00", "TOP"),
      n("2 end", 7218.5, "2026-12-17 19:40", "BOTTOM"), n("3 end", 7499.75, "2026-12-24 10:20", "TOP"), n("4 low so far", 7346.25, "2026-12-31 06:00", "BOTTOM", { running: true })],
      [{ key: "r618", ratio: 0.618, label: "0.618", price: 7326, status: "WATCH" }]), degree: "minute" },
    minor: { ...card("MINOR_1_UP", [n("1 start", 6948.75, "2026-12-16 09:10", "BOTTOM")], [{ key: "minor1.r618", ratio: 0.618, label: "0.618", price: 7549, status: "WATCH" }]), degree: "minor" } });
  const w = currentCardWorkingNodes(OLD, p), f = withCurrentCardFibs(null, p);
  expect(currentEngine22DegreeAnchors(w, "minute").map(x => x.ownerPrice)).toEqual([6948.75, 7276.75, 7218.5, 7499.75, 7346.25]);
  expect(currentEngine22DegreeAnchors(w, "minor").map(x => x.ownerPrice)).toEqual([6948.75]);
  expect(f.degrees.minute.levels.map(l => l.price)).toEqual([7326]); expect(f.degrees.minor.levels.map(l => l.price)).toEqual([7549]);
  for (const d of Object.keys(p.degrees)) { expect(currentEngine22DegreeAnchors(w, d).length).toBeGreaterThan(0); expect(f.degrees[d].available).toBe(true); }
});
