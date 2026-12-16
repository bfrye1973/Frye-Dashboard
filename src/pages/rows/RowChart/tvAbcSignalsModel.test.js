import { tvAbcOverlayEnabled, abcDirection, abcChartMarkers } from "./tvAbcSignalsModel";

const T0 = 4070908800; // 2099-01-01 00:00 UTC (synthetic)
const bars = Array.from({ length: 6 }, (_, i) => ({ time: T0 + i * 600, open: 1, high: 2, low: 0.5, close: 1.5 }));
const iso = (s) => new Date(s * 1000).toISOString();

test("off unless ?abcOverlay=1", () => {
  expect(tvAbcOverlayEnabled({ search: "" , live: false })).toBe(false);
  expect(tvAbcOverlayEnabled({ search: "?abcOverlay=1", live: false })).toBe(true);
});

test("direction from the message text", () => {
  expect(abcDirection("Bullish ABC — Entry: iFVG Triggered")).toBe("BULL");
  expect(abcDirection("Bearish ABC")).toBe("BEAR");
  expect(abcDirection("ABC Model alert")).toBe(null);
});

test("each signal lands on the candle open when it arrived; outside the candles = skipped", () => {
  const m = abcChartMarkers([
    { receivedAtUtc: iso(T0 + 1250), message: "Bullish ABC" },
    { receivedAtUtc: iso(T0 + 3000), message: "Bearish ABC" },
    { receivedAtUtc: iso(T0 - 100), message: "Bullish ABC" },
    { receivedAtUtc: iso(T0 + 99999), message: "Bullish ABC" },
  ], bars);
  expect(m.map((x) => [x.time, x.shape, x.position])).toEqual([[T0 + 1200, "arrowUp", "belowBar"], [T0 + 3000, "arrowDown", "aboveBar"]]);
});
