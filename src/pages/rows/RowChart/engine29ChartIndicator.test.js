import {
  isEngine29ChartPreviewEnabled, candleStepSec, engine29MoveStateAt, buildEngine29MoveBand,
  placeEngine29Events, engine29TrapStyle, engine29SqueezeStyle, ENGINE29_CHART_COLORS,
  engine29V3StateAt, buildEngine29V3Band, ENGINE29_V3_COLORS,
} from "./engine29ChartIndicator";

// Synthetic only (made-up prices), real route SHAPE.
const T = (hhmm) => `2026-12-14T${hhmm}:00.000Z`;
const S = (hhmm) => Date.parse(T(hhmm)) / 1000;
const bars = (stepMin, fromHHMM, n, price = 1000) => Array.from({ length: n }, (_, i) => {
  const t = S(fromHHMM) + i * stepMin * 60;
  return { time: t, open: price, high: price + 2, low: price - 2, close: price };
});

const activeMove = {
  available: true,
  asOf: T("18:24"),
  knownFrom: T("15:30"),
  segments: [
    { direction: "UP", from: T("15:30"), until: T("16:00") },
    { direction: "DOWN", from: T("17:00"), until: null },
  ],
};

test("preview only with ?e29chart=1", () => {
  expect(isEngine29ChartPreviewEnabled("")).toBe(false);
  expect(isEngine29ChartPreviewEnabled("?symbol=ES&tf=10m")).toBe(false);
  expect(isEngine29ChartPreviewEnabled("?e29chart=0")).toBe(false);
  expect(isEngine29ChartPreviewEnabled("?symbol=ES&e29chart=1")).toBe(true);
});

test("candle step from the most common spacing", () => {
  expect(candleStepSec(bars(10, "15:00", 6))).toBe(600);
  expect(candleStepSec(bars(5, "15:00", 6).map((b) => ({ ...b, time: b.time * 1000 })))).toBe(300);
});

test("move state at a close time: segments, NONE after knownFrom, unknown before / after asOf", () => {
  expect(engine29MoveStateAt(activeMove, S("15:20"))).toBeNull(); // before knownFrom
  expect(engine29MoveStateAt(activeMove, S("15:30"))).toBe("UP");
  expect(engine29MoveStateAt(activeMove, S("16:00"))).toBe("NONE"); // until is exclusive
  expect(engine29MoveStateAt(activeMove, S("16:40"))).toBe("NONE");
  expect(engine29MoveStateAt(activeMove, S("17:00"))).toBe("DOWN");
  expect(engine29MoveStateAt(activeMove, S("18:30"))).toBeNull(); // after the last update
  expect(engine29MoveStateAt({ available: false }, S("17:00"))).toBeNull();
});

test("move band colors each finished candle by the state at its close; forming candle never colored", () => {
  const b = bars(10, "15:10", 20); // 15:10 .. 18:20
  const now = S("18:25"); // 18:20 candle is forming
  const band = buildEngine29MoveBand(b, activeMove, now);
  const at = (hhmm) => band.find((x) => x.time === S(hhmm));
  expect(at("15:10")).toBeUndefined(); // closes 15:20, before knownFrom
  expect(at("15:20").state).toBe("UP"); // closes 15:30
  expect(at("15:50").state).toBe("NONE"); // closes 16:00
  expect(at("16:50").state).toBe("DOWN"); // closes 17:00
  expect(at("16:50").color).toBe(ENGINE29_CHART_COLORS.DOWN);
  expect(at("18:10").state).toBe("DOWN"); // closes 18:20 <= asOf
  expect(at("18:20")).toBeUndefined(); // forming
});

test("events placed on the candle containing the end of their 5m bar; never early", () => {
  const ev = [
    { type: "SELLERS_TRAPPED", t: T("16:05"), tClose: T("16:10"), price: 999, relationToMove: "WITH_MOVE", inZone: true },
    { type: "SQUEEZE", state: "AT_RISK", direction: "DOWN", t: T("16:15"), tClose: T("16:20"), price: 1000 },
    { type: "SQUEEZE", state: "ENDED", direction: "DOWN", t: T("16:20"), tClose: T("16:25"), price: 1000 },
    { type: "REJECTED", t: T("16:20"), tClose: T("16:25"), price: 1001 },
    { type: "BUYERS_TRAPPED", t: T("18:15"), tClose: T("18:20"), price: 1001 }, // not finished at now
  ];
  const now = S("18:18");
  // 1m chart: the 5th minute of the 5m bar.
  const one = placeEngine29Events(bars(1, "16:00", 140), ev, now);
  expect(one.traps.map((e) => e.candleTime)).toEqual([S("16:09")]);
  expect(one.squeezes.map((e) => [e.state, e.candleTime])).toEqual([["AT_RISK", S("16:19")]]); // ENDED not drawn
  expect(one.rejections.map((e) => e.candleTime)).toEqual([S("16:24")]);
  // 10m chart: the 10m candle containing the 5m bar.
  const ten = placeEngine29Events(bars(10, "16:00", 14), ev, now);
  expect(ten.traps[0].candleTime).toBe(S("16:00"));
  expect(ten.squeezes[0].candleTime).toBe(S("16:10"));
  // 1h chart, the 16:00 hour still forming at 16:30 -> nothing yet.
  const hour = placeEngine29Events(bars(60, "15:00", 2), ev, S("16:30"));
  expect(hour.traps).toEqual([]);
  expect(hour.squeezes).toEqual([]);
});

test("chart showing other prices (another contract): level check fails", () => {
  const ev = [
    { type: "SELLERS_TRAPPED", t: T("16:05"), tClose: T("16:10"), price: 1063.75 },
    { type: "BUYERS_TRAPPED", t: T("16:10"), tClose: T("16:15"), price: 1065 },
  ];
  const p = placeEngine29Events(bars(5, "16:00", 10), ev, S("18:00"));
  expect(p.priceMatch).toEqual({ checked: 2, matched: 0, ok: false });
  const ok = placeEngine29Events(bars(5, "16:00", 10, 1060), ev, S("18:00"));
  expect(ok.priceMatch.ok).toBe(true);
});

test("styles: BT / ST, muted against the move, ring in zone; squeeze shapes", () => {
  expect(engine29TrapStyle({ type: "BUYERS_TRAPPED", relationToMove: "AGAINST_MOVE", inZone: true }))
    .toEqual({ label: "BT", color: ENGINE29_CHART_COLORS.BUYERS_TRAPPED, muted: true, ring: true });
  expect(engine29TrapStyle({ type: "SELLERS_TRAPPED", relationToMove: null, inZone: null }))
    .toEqual({ label: "ST", color: ENGINE29_CHART_COLORS.SELLERS_TRAPPED, muted: false, ring: false });
  expect(engine29SqueezeStyle({ state: "ACTIVE", direction: "UP" }))
    .toEqual({ label: "SQ", color: ENGINE29_CHART_COLORS.SQUEEZE_UP, above: false, pointsUp: true });
  expect(engine29SqueezeStyle({ state: "FAILED", direction: "DOWN" }))
    .toEqual({ label: "SQx", color: ENGINE29_CHART_COLORS.SQUEEZE_FAILED, above: true, pointsUp: false });
  expect(engine29SqueezeStyle({ state: "AT_RISK", direction: "DOWN" }).label).toBe("SQ!");
  expect(engine29SqueezeStyle({ state: "WATCH", direction: "UP" }).label).toBe("SQ?");
});

describe("Active Move v3 strip (owner Dec 22 2026)", () => {
  const v3 = {
    available: true, sessionStart: "2026-12-21T23:00:00Z", savedAt: "2026-12-22T15:31:00Z",
    current: { state: "TRENDING_UP" },
    transitions: [
      { at: "2026-12-22T14:10:00Z", from: "NEGOTIATING", to: "BREAKOUT_UP" },
      { at: "2026-12-22T15:10:00Z", from: "FADING", to: "BREAKOUT_DOWN" },
    ],
  };
  const sec = (iso) => Date.parse(iso) / 1000;
  it("state before the first change is that change's from-state; after, the latest to-state", () => {
    expect(engine29V3StateAt(v3, sec("2026-12-22T14:00:00Z"))).toBe("NEGOTIATING");
    expect(engine29V3StateAt(v3, sec("2026-12-22T14:10:00Z"))).toBe("BREAKOUT_UP");
    expect(engine29V3StateAt(v3, sec("2026-12-22T15:20:00Z"))).toBe("BREAKOUT_DOWN");
    expect(engine29V3StateAt(v3, sec("2026-12-21T22:00:00Z"))).toBe(null); // before the session
    expect(engine29V3StateAt(v3, sec("2026-12-22T15:40:00Z"))).toBe(null); // after the last save
  });
  it("colors finished 10m candles only", () => {
    const bars = [0, 1, 2].map((i) => ({ time: sec("2026-12-22T15:00:00Z") + i * 600, open: 1, high: 1, low: 1, close: 1 }));
    const band = buildEngine29V3Band(bars, v3, sec("2026-12-22T15:25:00Z"));
    expect(band.map((b) => b.state)).toEqual(["BREAKOUT_DOWN", "BREAKOUT_DOWN"]);
    expect(band[0].color).toBe(ENGINE29_V3_COLORS.BREAKOUT_DOWN);
    expect(buildEngine29V3Band(bars, { available: false })).toEqual([]);
  });
});
