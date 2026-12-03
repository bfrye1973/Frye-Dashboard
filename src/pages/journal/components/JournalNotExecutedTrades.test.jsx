import { filledStrategy1Trades, buildDetailedPerformance, actualPoints } from "./JournalNotExecutedTrades.jsx";

const filled = {
  tradeId: "TRD-F1", accountMode: "PAPER", strategyId: "intraday_scalp@10m", status: "CLOSED", direction: "LONG",
  entry: { time: "2026-12-01T03:01:04Z", price: 7352 }, openingPlan: { officialStopPrice: 7306.75 }, riskBasis: { dollarsPerPoint: 5 },
  summary: { realizedPoints: 194, realizedPnL: 970 },
  events: [
    { eventType: "ENTRY_FILLED", fillQuantity: 3 },
    { eventType: "BLOCK_1_EXIT", qtyClosed: 1, price: 7421, ts: "2026-12-01T18:51:18Z", eventRealizedPoints: 69, exitReason: "OWNER_ADJUSTMENT" },
    { eventType: "BLOCK_2_EXIT", qtyClosed: 1, price: 7414.5, ts: "2026-12-01T20:58:25Z", eventRealizedPoints: 62.5, exitReason: "OWNER_ADJUSTMENT" },
    { eventType: "FINAL_EXIT", qtyClosed: 1, price: 7414.5, ts: "2026-12-01T20:58:36Z", eventRealizedPoints: 62.5, exitReason: "OWNER_ADJUSTMENT" },
    { eventType: "TRADE_CLOSED", qtyClosed: 0 },
  ],
};

test("filled Strategy 1 PAPER trades become table rows with one leg per contract", () => {
  const rows = filledStrategy1Trades([filled, { ...filled, tradeId: "REAL", accountMode: "REAL" }, { ...filled, tradeId: "X", strategyId: "other" }]);
  expect(rows).toHaveLength(1);
  const r = rows[0];
  expect(r.source).toBe("FILLED");
  expect(r.ownerAdjusted).toBe(true);
  expect(r.realizedDollars).toBe(970);
  expect(r.legs.map((l) => [l.leg, l.exitPrice, l.pointsPerContract])).toEqual([["C1", 7421, 69], ["C2", 7414.5, 62.5], ["C3", 7414.5, 62.5]]);
});

test("a FINAL_EXIT of 2 contracts splits into 2 legs with per-contract points", () => {
  const t = { ...filled, events: [{ eventType: "BLOCK_1_EXIT", qtyClosed: 1, price: 7381.5, eventRealizedPoints: 66.25 }, { eventType: "FINAL_EXIT", qtyClosed: 2, price: 7349.5, eventRealizedPoints: 68.5, stopReason: "PROFIT_LOCK_STOP" }] };
  const legs = filledStrategy1Trades([t])[0].legs;
  expect(legs.map((l) => l.pointsPerContract)).toEqual([66.25, 34.25, 34.25]);
  expect(legs[2].exitReason).toBe("PROFIT_LOCK_STOP");
});

test("Detailed Performance counts tracked + filled trades together", () => {
  const tracked = { tradeId: "T1", status: "CLOSED", approvalTime: "2026-11-25T15:01:00Z", entryPrice: 7021.5, stopPrice: 6985, realizedPoints: 435.5, realizedDollars: 2177.5, legs: [{ pointsPerContract: 124.5 }, { pointsPerContract: 155.5 }, { pointsPerContract: 155.5 }] };
  const p = buildDetailedPerformance([tracked, ...filledStrategy1Trades([filled])]);
  expect(p.closedCount).toBe(2);
  expect(p.totalUsd).toBe(3147.5);
  expect(p.contractsClosed).toBe(6);
});

test("actual points = best per-contract move; total = all contracts", () => {
  expect(actualPoints({ legs: [{ pointsPerContract: 88 }, { pointsPerContract: 46.25 }, { pointsPerContract: 46.25 }] })).toBe(88);
  expect(actualPoints(filledStrategy1Trades([filled])[0])).toBe(69);
  expect(actualPoints({ legs: [] })).toBe(null);
});

test("tracked closed trades add up for the PAPER summary tiles", () => {
  const { trackedRealizedTotal } = require("./JournalNotExecutedTrades.jsx");
  const rows = [
    { status: "CLOSED", realizedDollars: 2177.5, legs: [{ exitTime: "2026-11-25T18:20:00Z" }] },
    { status: "CLOSED", realizedDollars: 2015, legs: [{ exitTime: "2026-11-27T03:50:00Z" }] },
    { status: "CLOSED", realizedDollars: 902.5, legs: [{ exitTime: "2026-11-27T18:00:00Z" }] },
    { status: "OPEN", realizedDollars: 100 },
  ];
  expect(trackedRealizedTotal(rows)).toBe(5095);
  expect(trackedRealizedTotal(rows, { todayOnly: true, todayKey: "2026-11-27" })).toBe(902.5);
  expect(trackedRealizedTotal(rows, { todayOnly: true, todayKey: "2026-12-02" })).toBe(0);
});

test("per-day stats: trading days, avg $ and trades per day since the first trade", () => {
  const { tradingDaysBetween, buildPerDayStats } = require("./JournalNotExecutedTrades.jsx");
  expect(tradingDaysBetween("2026-11-25", "2026-12-02")).toBe(6);
  const s = buildPerDayStats({ entryTimes: ["2026-11-25T15:01:00Z", "2026-12-02T15:26:00Z"], closedPnl: 6738.75, totalTrades: 6, nowIso: "2026-12-03T00:15:00Z" });
  expect(s.firstDay).toBe("2026-11-25");
  expect(s.tradingDays).toBe(6);
  expect(s.avgDollarsPerDay).toBe(1123.13);
  expect(s.avgTradesPerDay).toBe(1);
});

test("realized dollars counted by the AZ day of each exit event", () => {
  const { paperRealizedOnDay } = require("./JournalNotExecutedTrades.jsx");
  const trades = [{ events: [
    { eventType: "BLOCK_1_EXIT", ts: "2026-12-02T23:57:14Z", eventRealizedPnL: 271.25 },
    { eventType: "ENTRY_FILLED", ts: "2026-12-02T15:26:11Z", eventRealizedPnL: null },
  ] }, { events: [{ eventType: "FINAL_EXIT", ts: "2026-12-01T20:58:36Z", eventRealizedPnL: 312.5 }] }];
  expect(paperRealizedOnDay(trades, "2026-12-02")).toBe(271.25);
  expect(paperRealizedOnDay(trades, "2026-12-01")).toBe(312.5);
});
