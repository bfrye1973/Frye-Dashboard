import { alignToBars } from "./DistributionPaneOverlay";

test("each candle gets the last recorded reading at or before its close (owner Dec 29 2026)", () => {
  const T = 1798560000; // a 30m boundary
  const bars = [0, 1800, 3600].map((d) => ({ time: T + d }));
  const rows = [{ t: (T + 600) * 1000, card: 80 }, { t: (T + 1800) * 1000, card: 70 }, { t: (T + 3000) * 1000, card: 60 }];
  expect(alignToBars(rows, bars)).toEqual([
    { time: T, value: 70 },        // candle T..T+1800: last reading at its close is the T+1800 one
    { time: T + 1800, value: 60 },
    { time: T + 3600, value: 60 },
  ]);
  expect(alignToBars([], bars)).toEqual([]);
});
