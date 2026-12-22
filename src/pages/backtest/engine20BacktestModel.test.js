import { toRawBar, barTimeOf, tradeMarkers, tradeLevels, tradeWindow, zoneBoxes } from "./engine20BacktestModel";

const trade = {
  tradeId: "T1", side: "LONG", contracts: 3, entryPrice: 7781, entryTimeUtc: "2026-10-20T14:50:00.000Z", stop: 7744.5, p1: 7820.75, p2: 7831,
  zone: { low: 7764, high: 7792.75, midline: 7778.375 }, targetZone: { low: 7820.75, high: 7841 },
  exits: [{ timeUtc: "2026-10-20T16:05:00.000Z", qty: 1, price: 7820.75, reason: "TARGET_EXIT", blockId: "BLOCK_1" },
          { timeUtc: "2026-10-20T17:20:00.000Z", qty: 2, price: 7781, reason: "STOP_EXIT", stopReason: "BREAKEVEN_STOP", blockId: null }],
};

test("back-adjusted bar -> the contract's own price (Oct 20 ESZ6 = feed - 63.75)", () => {
  expect(toRawBar({ time: 1, open: 7844.75, high: 7851.25, low: 7841, close: 7844.75, adjustment: 63.75, sourceContract: "ESZ2026" }))
    .toEqual({ time: 1, open: 7781, high: 7787.5, low: 7777.25, close: 7781, contract: "ESZ2026" });
});

test("a fill at a 10m close is marked on the bar it happened in", () => {
  expect(new Date(barTimeOf("2026-10-20T14:50:00.000Z") * 1000).toISOString()).toBe("2026-10-20T14:40:00.000Z");
});

test("markers: one entry arrow + one dot per exit, sorted, with plain labels", () => {
  const m = tradeMarkers([trade], "T1");
  expect(m).toHaveLength(3);
  expect(m[0]).toMatchObject({ shape: "arrowUp", text: "#1 BUY 3@7781", size: 2 });
  expect(m[1].text).toBe("#1 P1 1@7820.75 (+39.75)");
  expect(m[2].text).toBe("#1 BE 2@7781 (+0)");
  expect(m.map((x) => x.time)).toEqual([...m.map((x) => x.time)].sort((a, b) => a - b));
});

test("levels and window for the selected trade", () => {
  expect(tradeLevels(trade).map((l) => l.title).slice(0, 4)).toEqual(["ENTRY 7781", "STOP 7744.5", "P1 7820.75", "P2 7831"]);
  expect(tradeLevels(null)).toEqual([]);
  const w = tradeWindow(trade);
  expect(w.to - w.from).toBeGreaterThan(8 * 3600);
});

test("zone boxes: each version only for the time it was in effect, cut to the view, trade zones tagged", () => {
  const versions = [
    { fromMs: 1000e3, toMs: 2000e3, zones: [{ low: 10, high: 20 }, { low: 30, high: 40 }] },
    { fromMs: 2000e3, toMs: null, zones: [{ low: 10, high: 20 }] },
  ];
  const b = zoneBoxes(versions, 1500, 3000, { zone: { low: 10, high: 20 }, targetZone: { low: 30, high: 40 } });
  expect(b).toEqual([
    { from: 1500, to: 2000, low: 10, high: 20, kind: "ENTRY" },
    { from: 1500, to: 2000, low: 30, high: 40, kind: "TARGET" },
    { from: 2000, to: 3000, low: 10, high: 20, kind: "ENTRY" },
  ]);
  expect(zoneBoxes(versions, 0, 900)).toEqual([]);
});
