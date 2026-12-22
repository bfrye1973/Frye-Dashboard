import {
  activeMoveCard,
  selectEngine29PreviewView, fmtPrice, fmtPts, fmtTime, fmtHeaderTime, contractMonth, levelName, DATA_STALE_AFTER_MS, trapWarningLines, oneHourCard,
} from "./engine29PreviewViewModel";

// Synthetic fixtures copying only the SHAPE of the live vnext cards. No market data.
// 16:40 UTC = 9:40 AM Arizona (UTC-7, no daylight saving).
const NOW = Date.parse("2026-12-14T16:40:00.000Z");

const activeMove = {
  schema: "engine29.vnext.activeMove.v1",
  state: "DOWN",
  stale: false,
  staleReason: null,
  contract: "ESH7",
  freshness: { lastFinished30mBarTime: "2026-12-14T16:00:00.000Z" },
  move: {
    direction: "DOWN",
    establishedBarTime: "2026-12-14T17:00:00.000Z",
    startPrice: 7180,
    startBarTime: "2026-12-14T16:30:00.000Z",
    bestPrice: 7138,
    latestClose: 7150,
    latestBarTime: "2026-12-14T16:35:00.000Z",
    points: { startToBest: 42, startToLatest: 30, giveBackFromBest: 12 },
  },
  lastEnded: null,
  waitingAfterContractRoll: null,
};

const oneHour = {
  schema: "engine29.vnext.oneHour.v1",
  available: true,
  structure: "SELLERS",
  highs: "LOWER_HIGH",
  lows: "LOWER_LOW",
  lastSwingHigh: { price: 7200.25, at: "2026-12-14T14:00:00.000Z" },
  lastSwingLow: { price: 7120.5, at: "2026-12-14T15:00:00.000Z" },
  freshness: { lastFinishedBarTime: "2026-12-14T15:00:00.000Z", stale: false },
  agreement: "DISAGREE",
};

const liveTenMinute = {
  schema: "engine29.vnext.cards.liveTenMinute.v1",
  state: "PULLBACK",
  direction: "DOWN",
  relationToActiveMove: "WITH_ACTIVE_MOVE",
  lastFinished10mBarTime: "2026-12-14T16:50:00.000Z",
  directionSince: "2026-12-14T16:30:00.000Z",
  stale: false,
};

const squeezeAtRisk = {
  schema: "engine29.vnext.squeeze.v1",
  available: true,
  stale: false,
  freshness: { lastFinishedBarTime: "2026-12-14T16:35:00.000Z" },
  state: "AT_RISK",
  direction: "UP",
  current: {
    direction: "UP",
    state: "AT_RISK",
    startExtreme: 7240,
    best: { price: 7272.75 },
    runStartBarTime: "2026-12-14T16:10:00.000Z",
    lastHigherLow: { price: 7255.5 },
    atRisk: {
      reasons: [
        { reason: "LEVEL_REACHED", level: 7273, levelSources: ["h1_swing"] },
        { reason: "TRAP_AGAINST", level: 7273, levelSources: ["h1_swing"] },
      ],
    },
  },
  warnings: { LONG_RISK: true, SHORT_RISK: false, active: [] },
};

const trap = {
  id: "ESH7:7273.00:RES:2026-12-14T14:40:00.000Z",
  type: "BUYERS_TRAPPED",
  barTime: "2026-12-14T14:40:00.000Z",
  level: 7273,
  levelSources: ["h1_swing"],
  pastLevelPts: 0.5,
  engine18Proof: { available: true, linesAtLevel: [{ price: 7273 }] },
};
const rejection = {
  id: "ESH7:7200.00:RES:2026-12-14T15:00:00.000Z",
  type: "REJECTED",
  barTime: "2026-12-14T15:00:00.000Z",
  level: 7200,
  levelSources: ["SESSION_HIGH"],
};

const levelsTraps = {
  schema: "engine29.vnext.levelsTraps.v1",
  available: true,
  stale: false,
  contract: "ESH7",
  freshness: { lastFinishedBarTime: "2026-12-14T16:35:00.000Z" },
  sources: {
    submicro: { available: false, reason: "ENGINE22_CONTRACT_MISMATCH" },
    h1Swings: { available: true },
    priorSession: { available: true },
    engine18: { available: true },
  },
  currentLevels: [{ price: 7273, sources: ["h1_swing"] }, { price: 7169.75, sources: ["ZONE_MIDLINE"] }],
  warnings: {
    LONG_RISK: true, SHORT_RISK: false,
    active: [{ warning: "LONG_RISK", eventType: "BUYERS_TRAPPED", level: 7273, barsSince: 3, expiresAfterBars: 6 }],
  },
  newEvents: [],
  recentEvents: [trap, rejection],
};

const foundations = {
  schema: "engine29.vnext.foundations.v1",
  es5m: { available: true, contract: "ESH7", freshness: { status: "OK", lastFinishedBarTime: "2026-12-14T16:35:00.000Z" } },
  submicroLevels: { available: false, reason: "ENGINE22_CONTRACT_MISMATCH", levelCount: 0 },
  zoneGate: { available: true, inZone: true, zones: [{ low: 7145.75, high: 7193.75 }] },
};

const build = (cards, extra = {}) => ({
  timestamp: "2026-12-14T16:38:00.000Z",
  marketCharacter: { vnext: { cards, foundations } },
  ...extra,
});

// The old (v2) ES Active Move card, now only on /engine29-preview (owner Dec 22 2026).
const oldAM = (d) => activeMoveCard(d?.marketCharacter?.vnext?.cards?.activeMove, NOW);

const full = build({ activeMove, oneHour, liveTenMinute, squeeze: squeezeAtRisk, levelsTraps });
const byKey = (v) => Object.fromEntries(v.cards.map((c) => [c.key, c]));

test("helpers: prices, points, AZ times, contract month, level names", () => {
  expect(fmtPrice(7180)).toBe("7,180");
  expect(fmtPrice(7169.75)).toBe("7,169.75");
  expect(fmtPrice(7052.5)).toBe("7,052.50");
  expect(fmtPts(42)).toBe("42 pts");
  expect(fmtPts(0.5)).toBe("0.5 pt");
  expect(fmtTime("2026-12-14T16:30:00.000Z", NOW)).toBe("9:30 AM");
  expect(fmtTime("2026-12-11T21:00:00.000Z", NOW)).toBe("Fri 2:00 PM");
  expect(contractMonth("ESH7")).toBe("March");
  expect(levelName(["PREMARKET_HIGH", "SESSION_HIGH"])).toBe("pre-market high / session high");
});

test("no data yet before the first build with the new cards", () => {
  const v = selectEngine29PreviewView({ marketCharacter: {} }, { now: NOW });
  expect(v.available).toBe(false);
  expect(v.reason).toMatch(/No data yet/);
  expect(v.cards).toHaveLength(5);
  v.cards.forEach((c) => expect(c.headline).toBe("NO DATA YET"));
});

test("ES Active Move: owner example wording", () => {
  const c = oldAM(full);
  expect(c.headline).toBe("DOWN MOVE — 42 pts");
  expect(c.sentence).toBe("Started 7,180 at 9:30 AM · best 7,138 · 12 pts back from best");
  expect(c.tone).toBe("bad");
});

test("ES Active Move: NONE, last ended move, contract roll and stale label", () => {
  const none = { ...activeMove, state: "NONE", move: null, stale: true, freshness: { lastFinished30mBarTime: "2026-12-11T21:30:00.000Z" },
    lastEnded: { direction: "UP", points: { startToBest: 25.5 }, endedBarTime: "2026-12-14T15:30:00.000Z", endReason: "GIVE_BACK" } };
  const c = oldAM(build({ activeMove: none }));
  expect(c.headline).toBe("NO ACTIVE MOVE");
  expect(c.sentence).toBe("Last move: UP 25.5 pts, ended 8:30 AM (gave back too much).");
  expect(c.stale).toBe(true);
  expect(c.staleText).toBe("Data stale — no new finished 30-minute candle since Fri 2:30 PM");

  const roll = { ...none, stale: false, waitingAfterContractRoll: { toContract: "ESH7" } };
  expect(oldAM(build({ activeMove: roll })).sentence)
    .toBe("Waiting for a new move on the March contract.");
});

test("ES Active Move: phase (backend #913) — yellow when stalled in range / inside range / fading, points now + best", () => {
  const up = {
    ...activeMove, state: "UP",
    move: { ...activeMove.move, direction: "UP", startPrice: 6935, bestPrice: 7017.75, latestClose: 7000, points: { startToBest: 82.75, startToLatest: 65, giveBackFromBest: 17.75 } },
    headline: { direction: "UP", pointsNow: 65, best: 82.75, bestPrice: 7017.75 },
  };
  const at = (fields) => oldAM(build({ activeMove: { ...up, ...fields } }));

  const stalled = at({ phase: "STALLED_IN_RANGE", phaseDetail: { range: { low: 6990, high: 7015 } } });
  expect(stalled.headline).toBe("UP — stalled in range 6,990–7,015 · +65 now (best +82.75)");
  expect(stalled.tone).toBe("warn");

  const inside = at({ phase: "INSIDE_RANGE", phaseDetail: { startRange: { low: 7080, high: 7125.5 } } });
  expect(inside.headline).toBe("UP — inside range 7,080–7,125.50 · +65 now (best +82.75)");
  expect(inside.tone).toBe("warn");

  const fading = at({ phase: "FADING", headline: { pointsNow: 12.25, best: 33.5 } });
  expect(fading.headline).toBe("UP — fading · +12.25 now (best +33.5)");
  expect(fading.tone).toBe("warn");

  const running = at({ phase: "RUNNING" });
  expect(running.headline).toBe("UP MOVE — +65 now (best +82.75)");
  expect(running.tone).toBe("good");

  const under = at({ phase: "FADING", headline: { pointsNow: -3, best: 20 } });
  expect(under.headline).toBe("UP — fading · -3 now (best +20)");
});

test("ES Active Move: NEGOTIATING (backend #931) — yellow box with since and the round number; gray only when closed / no data", () => {
  const none = { ...activeMove, state: "NONE", move: null,
    lastEnded: { direction: "DOWN", points: { startToBest: 42 }, endedBarTime: "2026-12-14T16:30:00.000Z", endReason: "GIVE_BACK" } };
  const at = (fields) => oldAM(build({ activeMove: { ...none, ...fields } }));

  const neg = at({ phase: "NEGOTIATING", negotiation: { high: 7015, low: 6981, since: "2026-12-14T16:30:00.000Z", source: "SINCE_LAST_MOVE_ENDED", roundNumber: 7000, roundNumberDetail: { level: 7000, inBox: true, distFromClose: 4 } } });
  expect(neg.headline).toBe("NEGOTIATING — 6,981–7,015 since 9:30 AM · price at 7,000 round number");
  expect(neg.tone).toBe("warn");
  expect(neg.sentence).toBe("Last move: DOWN 42 pts, ended 9:30 AM (gave back too much).");

  const far = at({ phase: "NEGOTIATING", negotiation: { high: 7015, low: 6960, since: null, roundNumber: 7000, roundNumberDetail: { inBox: true, distFromClose: -38 } } });
  expect(far.headline).toBe("NEGOTIATING — 6,960–7,015 · 7,000 round number in the box");

  const noRound = at({ phase: "NEGOTIATING", negotiation: { high: 7060, low: 7020, since: "2026-12-14T16:30:00.000Z", roundNumber: null } });
  expect(noRound.headline).toBe("NEGOTIATING — 7,020–7,060 since 9:30 AM");

  // market closed / no bars: the backend sends no phase -> gray NO ACTIVE MOVE
  const closed = at({ phase: null, negotiation: null });
  expect(closed.headline).toBe("NO ACTIVE MOVE");
  expect(closed.tone).toBe("muted");
});

test("1H Bigger Picture: two-sided structure and order agreement", () => {
  const c = byKey(selectEngine29PreviewView(full, { now: NOW })).oneHour;
  expect(c.headline).toBe("SELLERS IN CONTROL");
  expect(c.sentence).toBe("Lower highs and lower lows on the 1-hour · orders disagree");
  expect(c.lines).toContain("Last swing high 7,200.25 (7:00 AM)");

  const mixed = { ...oneHour, structure: "MIXED", highs: "HIGHER_HIGH", lows: "LOWER_LOW", agreement: "NO_FLOW" };
  const m = byKey(selectEngine29PreviewView(build({ oneHour: mixed }), { now: NOW })).oneHour;
  expect(m.headline).toBe("MIXED");
  expect(m.sentence).toBe("Higher highs but lower lows on the 1-hour · no order data yet");

  const buyers = { ...oneHour, structure: "BUYERS", highs: "HIGHER_HIGH", lows: "HIGHER_LOW", agreement: "AGREE" };
  expect(byKey(selectEngine29PreviewView(build({ oneHour: buyers }), { now: NOW })).oneHour.headline).toBe("BUYERS IN CONTROL");
});

test("Live 10m Read: state with / against the move and the last finished candle", () => {
  const c = byKey(selectEngine29PreviewView(full, { now: NOW })).liveTenMinute;
  expect(c.headline).toBe("PULLBACK (with the move)");
  expect(c.sentence).toBe("10-minute direction down since 9:30 AM · last finished 10m candle 9:50 AM");

  const stall = { ...liveTenMinute, state: "CONSOLIDATING", relationToActiveMove: "AGAINST_ACTIVE_MOVE" };
  expect(byKey(selectEngine29PreviewView(build({ liveTenMinute: stall }), { now: NOW })).liveTenMinute.headline)
    .toBe("STALLING (against the move)");

  const none = { ...liveTenMinute, state: "NO_MOVE", direction: null, relationToActiveMove: "NO_LIVE_DIRECTION" };
  expect(byKey(selectEngine29PreviewView(build({ liveTenMinute: none }), { now: NOW })).liveTenMinute.headline).toBe("NO MOVE");

  const range = { ...liveTenMinute, state: "RANGE", relationToActiveMove: "WITH_ACTIVE_MOVE", range: { low: 6990, high: 7015, text: "RANGE — chopping 6,990–7,015" } };
  const r = byKey(selectEngine29PreviewView(build({ liveTenMinute: range }), { now: NOW })).liveTenMinute;
  expect(r.headline).toBe("RANGE — chopping 6,990–7,015");
  expect(r.tone).toBe("warn");

  const unavailable = { ...liveTenMinute, state: "UNAVAILABLE", unavailableReason: "LANE_BUILD_ERROR" };
  const u = byKey(selectEngine29PreviewView(build({ liveTenMinute: unavailable }), { now: NOW })).liveTenMinute;
  expect(u.headline).toBe("NO DATA YET");
  expect(u.sentence).toBe("This card failed on the last build");
});

test("Squeeze: AT RISK with reasons in words, in-zone warning, NONE", () => {
  const c = byKey(selectEngine29PreviewView(full, { now: NOW })).squeeze;
  expect(c.headline).toBe("SQUEEZE UP — AT RISK");
  expect(c.sentence).toBe("Ran into the 1-hour swing 7,273 · buyers trapped at 7,273");
  expect(c.warning).toBe("In zone: long risk");
  expect(c.lines[0]).toBe("Fails on a 5m close below 7,255.50 (last higher low)");

  const none = { ...squeezeAtRisk, state: "NONE", direction: null, current: null, last: null, warnings: { LONG_RISK: false, SHORT_RISK: false } };
  const n = byKey(selectEngine29PreviewView(build({ squeeze: none }), { now: NOW })).squeeze;
  expect(n.headline).toBe("NO SQUEEZE");
  expect(n.warning).toBe(null);
});

test("Squeeze: FAILED on the latest bar reads the ended squeeze", () => {
  const failed = {
    ...squeezeAtRisk, state: "FAILED", direction: "DOWN", current: null,
    last: { direction: "DOWN", state: "FAILED", lastHigherLow: { price: 7160.25 }, endedBarTime: "2026-12-14T16:35:00.000Z", endReason: "CLOSED_PAST_LAST_LOWER_HIGH" },
    warnings: { LONG_RISK: false, SHORT_RISK: true },
  };
  const c = byKey(selectEngine29PreviewView(build({ squeeze: failed }), { now: NOW })).squeeze;
  expect(c.headline).toBe("SQUEEZE DOWN — FAILED");
  expect(c.sentence).toBe("5m close back above the last lower high 7,160.25 at 9:35 AM");
  expect(c.warning).toBe("In zone: short risk");
  expect(c.tone).toBe("bad");
});

test("Levels & Traps: latest trap headline, event list, warning, missing source", () => {
  const c = byKey(selectEngine29PreviewView(full, { now: NOW })).levelsTraps;
  expect(c.headline).toBe("BUYERS TRAPPED at 7,273");
  expect(c.sentence).toBe("Broke 0.5 pt above, closed back below on the 7:40 AM 5m candle");
  expect(c.events).toEqual([
    "Rejected at 7,200 (session high) · 8:00 AM",
    "Buyers trapped at 7,273 (1-hour swing) · 7:40 AM",
  ]);
  expect(c.warning).toBe("In zone: long risk — buyers trapped at 7,273 (3 candles ago)");
  expect(c.warnings).toEqual(["In zone: long risk — buyers trapped at 7,273 (3 candles ago)"]);
  expect(c.notes).toEqual(["Engine 22 levels not on the March contract yet"]);
  expect(c.lines).toEqual(["Liquidity lines at the level: 1"]);
  expect(c.levels[1]).toEqual({ price: "7,169.75", name: "zone midline" });
});

// Live payload, Dec 13 8:28 PM AZ: both warnings active. Before this fix the
// card read "In zone: long risk — sellers trapped at 7,169.25" (wrong pair).
const liveBothWarnings = {
  LONG_RISK: true, SHORT_RISK: true,
  active: [
    { warning: "SHORT_RISK", eventType: "SELLERS_TRAPPED", level: 7169.25, barsSince: 3, expiresAfterBars: 6 },
    { warning: "SHORT_RISK", eventType: "SELLERS_TRAPPED", level: 7167, barsSince: 5, expiresAfterBars: 6 },
    { warning: "LONG_RISK", eventType: "BUYERS_TRAPPED", level: 7169.75, barsSince: 1, expiresAfterBars: 6 },
  ],
};

test("Levels & Traps: both warnings active — each label paired with its own trap, newest first", () => {
  const c = byKey(selectEngine29PreviewView(build({ levelsTraps: { ...levelsTraps, warnings: liveBothWarnings } }), { now: NOW })).levelsTraps;
  expect(c.warnings).toEqual([
    "In zone: long risk — buyers trapped at 7,169.75 (1 candle ago)",
    "In zone: short risk — sellers trapped at 7,169.25 (3 candles ago)",
  ]);
  expect(c.warnings.join("\n")).not.toMatch(/long risk — sellers|short risk — buyers/);
  expect(c.warning).toBe("In zone: long risk — buyers trapped at 7,169.75 (1 candle ago)");
});

test("Levels & Traps: warning helper edge cases", () => {
  expect(trapWarningLines(null)).toEqual([]);
  expect(trapWarningLines({ LONG_RISK: false, SHORT_RISK: false, active: [] })).toEqual([]);
  expect(trapWarningLines({ SHORT_RISK: true, active: [] })).toEqual(["In zone: short risk"]);
  expect(trapWarningLines({ LONG_RISK: true, active: [{ warning: "LONG_RISK", level: 7180, barsSince: 0 }] }))
    .toEqual(["In zone: long risk — buyers trapped at 7,180 (this candle)"]);
});

test("Levels & Traps: shows the last 3 events only", () => {
  const ev = [1, 2, 3, 4, 5].map((i) => ({
    id: `e${i}`, type: "REJECTED", level: 7200 + i, levelSources: ["SESSION_HIGH"],
    barTime: `2026-12-14T15:${String(i * 5).padStart(2, "0")}:00.000Z`,
  }));
  const c = byKey(selectEngine29PreviewView(build({ levelsTraps: { ...levelsTraps, recentEvents: ev } }), { now: NOW })).levelsTraps;
  expect(c.events).toHaveLength(3);
  expect(c.events[0]).toBe("Rejected at 7,205 (session high) · 8:25 AM");
});

test("Levels & Traps: no events yet", () => {
  const empty = { ...levelsTraps, recentEvents: [], warnings: { LONG_RISK: false, SHORT_RISK: false, active: [] } };
  const c = byKey(selectEngine29PreviewView(build({ levelsTraps: empty }), { now: NOW })).levelsTraps;
  expect(c.headline).toBe("NO TRAPS YET");
  expect(c.warning).toBe(null);
});

// Backend #856 (Dec 14 live case, synthetic shape): during a DOWN move,
// SELLERS_TRAPPED at 7,138 is against the move (weak); BUYERS_TRAPPED is with it.
const weakSellers = {
  id: "ESH7:7138.00:SUP:2026-12-14T16:35:00.000Z", type: "SELLERS_TRAPPED", barTime: "2026-12-14T16:35:00.000Z",
  level: 7138, levelSources: ["ENGINE22_SUBMICRO"], pastLevelPts: 1.25,
  relationToMove: "AGAINST_MOVE", strength: "WEAK", warning: null, warningSuppressed: "AGAINST_MOVE",
};
const withBuyers = { ...trap, relationToMove: "WITH_MOVE", strength: "NORMAL" };
const noMoveTrap = { ...trap, id: "nm", barTime: "2026-12-14T14:30:00.000Z", relationToMove: "NO_ACTIVE_MOVE", strength: "NORMAL" };
const moveCards = { ...levelsTraps, warnings: { LONG_RISK: false, SHORT_RISK: false, active: [] }, recentEvents: [noMoveTrap, withBuyers, rejection, weakSellers] };

test("Levels & Traps: weak trap against the move — tagged and muted", () => {
  const c = byKey(selectEngine29PreviewView(build({ levelsTraps: moveCards }), { now: NOW })).levelsTraps;
  expect(c.headline).toBe("SELLERS TRAPPED at 7,138 (against the move — weak)");
  expect(c.tone).toBe("muted");
  expect(c.events).toEqual([
    "Sellers trapped at 7,138 (Submicro level) (against the move — weak) · 9:35 AM",
    "Rejected at 7,200 (session high) · 8:00 AM",
    "Buyers trapped at 7,273 (1-hour swing) (with the move) · 7:40 AM",
  ]);
  expect(c.eventTones).toEqual(["muted", "text", "text"]);
});

test("Levels & Traps: trap with the move — tagged, normal color; no active move / unknown — no tag", () => {
  const c = byKey(selectEngine29PreviewView(build({ levelsTraps: { ...moveCards, recentEvents: [withBuyers, noMoveTrap] } }), { now: NOW })).levelsTraps;
  expect(c.headline).toBe("BUYERS TRAPPED at 7,273 (with the move)");
  expect(c.tone).toBe("warn");
  expect(c.events[1]).toBe("Buyers trapped at 7,273 (1-hour swing) · 7:30 AM");
  const unknown = { ...trap, relationToMove: "MOVE_UNKNOWN", strength: "NORMAL" };
  const u = byKey(selectEngine29PreviewView(build({ levelsTraps: { ...moveCards, recentEvents: [unknown] } }), { now: NOW })).levelsTraps;
  expect(u.headline).toBe("BUYERS TRAPPED at 7,273");
  expect(u.tone).toBe("warn");
});

test("Levels & Traps: old backend (no relationToMove) keeps today's wording and colors", () => {
  const c = byKey(selectEngine29PreviewView(full, { now: NOW })).levelsTraps;
  expect(c.headline).toBe("BUYERS TRAPPED at 7,273");
  expect(c.tone).toBe("warn");
  expect(c.events.join("\n")).not.toMatch(/the move/);
  expect(c.eventTones).toEqual(["text", "text"]);
});

test("foundations strip and page-level stale label", () => {
  const v = selectEngine29PreviewView(full, { now: NOW });
  expect(v.dataStale).toBe(false);
  expect(v.foundations.map((f) => f.text)).toEqual([
    "OK · last 9:35 AM · March contract",
    "Price in zone 7,145.75–7,193.75",
    "Engine 22 levels not on the March contract yet",
  ]);
  const old = selectEngine29PreviewView(full, { now: Date.parse(full.timestamp) + DATA_STALE_AFTER_MS + 1 });
  expect(old.dataStale).toBe(true);
  const skipped = selectEngine29PreviewView(build({}, {}), { now: NOW });
  expect(skipped.foundations).toHaveLength(3);
  const off = { ...full, marketCharacter: { vnext: { cards: {}, foundations: { zoneGate: { available: false, reason: "ENGINE26_LOCATION_STALE", inZone: null } } } } };
  expect(selectEngine29PreviewView(off, { now: NOW }).foundations[0].text).toBe("Data stale — zone reading is old");
  expect(old.dataStaleText).toMatch(/^Data stale — last update/);
});

test("header: data time in Arizona and contract; warns only for a stale / missing new card", () => {
  const v = selectEngine29PreviewView({ ...full, dataQuality: { esResolvedSymbol: "ESH7" } }, { now: NOW });
  expect(v.header.text).toBe("Data 12/14/2026, 9:38 AM AZ · ES ESH7");
  expect(v.header.problems).toEqual([]);
  expect(fmtHeaderTime("2026-12-13T23:39:00.000Z")).toBe("12/13/2026, 4:39 PM AZ");

  // contract falls back to the ES 5m foundation
  expect(selectEngine29PreviewView(full, { now: NOW }).header.text).toBe("Data 12/14/2026, 9:38 AM AZ · ES ESH7");

  const staleSq = build({ activeMove, oneHour, liveTenMinute, squeeze: { ...squeezeAtRisk, stale: true }, levelsTraps });
  expect(selectEngine29PreviewView(staleSq, { now: NOW }).header.problems).toEqual(["Squeeze: data stale"]);

  const missing = build({ activeMove, oneHour: { available: false, unavailableReason: "H1_NO_FINISHED_BARS" }, liveTenMinute, squeeze: squeezeAtRisk, levelsTraps });
  expect(selectEngine29PreviewView(missing, { now: NOW }).header.problems).toEqual(["1H Bigger Picture: not available"]);

  const old = selectEngine29PreviewView(full, { now: Date.parse(full.timestamp) + DATA_STALE_AFTER_MS + 1 });
  expect(old.header.problems[0]).toMatch(/^Data stale — last update/);

  expect(selectEngine29PreviewView({ timestamp: full.timestamp, marketCharacter: {} }, { now: NOW }).header.problems)
    .toEqual(["New cards: no data yet"]);
  expect(selectEngine29PreviewView(null, { now: NOW }).header).toEqual({ text: null, problems: [] });
});

test("wording rules: no trade words or internal labels anywhere on the page", () => {
  const variants = [
    full,
    build({ squeeze: { ...squeezeAtRisk, state: "ACTIVE", current: { ...squeezeAtRisk.current, state: "ACTIVE", atRisk: null } } }),
    build({ activeMove: { ...activeMove, state: "UP", move: { ...activeMove.move, direction: "UP" } } }),
    { marketCharacter: {} },
    { ...full, dataQuality: { esResolvedSymbol: "ESH7" }, timestamp: "2026-12-14T15:00:00.000Z" },
    build({ activeMove: { ...activeMove, stale: true }, oneHour: { available: false, unavailableReason: "H1_NO_FINISHED_BARS" } }),
    build({ levelsTraps: { ...levelsTraps, warnings: liveBothWarnings } }),
    build({ levelsTraps: moveCards }),
  ];
  const strings = [];
  const walk = (x) => {
    if (typeof x === "string") strings.push(x);
    else if (Array.isArray(x)) x.forEach(walk);
    else if (x && typeof x === "object") Object.entries(x).forEach(([k, v]) => k !== "key" && k !== "tone" && walk(v));
  };
  variants.forEach((d) => walk(selectEngine29PreviewView(d, { now: NOW })));
  const text = strings.join("\n").replace(/In zone: (long|short) risk/g, "");
  expect(text).not.toMatch(/\b(buy|sell|long|short|go|authority|canonical|diagnostic|vote)\b/i);
  expect(text).not.toMatch(/[A-Z]+_[A-Z_]+/); // no raw codes like BUYERS_TRAPPED
});

test("1H Bigger Picture: headline uses the #888 control verdict and summary when present", () => {
  const base = { available: true, structure: "BUYERS", highs: "HIGHER_HIGH", lows: "HIGHER_LOW", agreement: "NO_FLOW" };
  const withControl = oneHourCard({ ...base, control: "MIXED", controlBasis: "STRUCTURE_ONLY", summary: "Mixed: bounce in a downtrend" }, Date.now());
  expect(withControl.headline).toBe("MIXED");
  expect(withControl.sentence).toBe("Mixed: bounce in a downtrend");
  const old = oneHourCard(base, Date.now());
  expect(old.headline).toBe("BUYERS IN CONTROL");
});

test("main ES Active Move card is v3 since Dec 22 2026 (owner)", () => {
  const v3 = { schema: "engine29.vnext.activeMoveV3.v1", available: true, state: "BREAKOUT_DOWN", colour: "red",
    box: { low: 7355.5, high: 7371.75 }, transitions: [] };
  const d = build({ activeMove });
  d.marketCharacter.vnext.cards.activeMoveV3 = v3;
  const c = selectEngine29PreviewView(d, { now: NOW }).cards[0];
  expect(c.key).toBe("activeMove");
  expect(c.title).toBe("ES Active Move");
  expect(c.headline).toMatch(/BREAKOUT DOWN/);
});
