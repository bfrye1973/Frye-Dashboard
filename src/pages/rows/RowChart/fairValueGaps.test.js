import { findFairValueGaps, atrSeries } from "./fairValueGaps";

// 20 quiet candles (range 2), then a strong push. Times in seconds, 10 minutes apart.
const quiet = Array.from({ length: 20 }, (_, i) => ({ time: 1000 + i * 600, open: 100, high: 101, low: 99, close: 100 }));
const t = (k) => 1000 + k * 600;

test("ATR is a simple mean of true range", () => {
  expect(atrSeries(quiet, 14)[13]).toBeCloseTo(2);
  expect(atrSeries(quiet, 14)[12]).toBeNull();
});

test("an UP gap: candle 1 high below candle 3 low, with a strong middle candle", () => {
  const bars = [...quiet,
    { time: t(20), open: 100, high: 101, low: 99, close: 100.5 },   // candle 1, high 101
    { time: t(21), open: 100.5, high: 108, low: 100.4, close: 107.5 }, // candle 2, body 7 >= 1 x ATR 2
    { time: t(22), open: 107.5, high: 110, low: 104, close: 109 },  // candle 3, low 104 -> gap 101..104
    { time: t(23), open: 109, high: 111, low: 105, close: 110 },    // no fill yet
    { time: t(24), open: 110, high: 110, low: 109, close: 109 }];  // last candle = forming, ignored
  const g = findFairValueGaps(bars);
  expect(g).toHaveLength(1);
  expect(g[0]).toMatchObject({ side: "UP", bottom: 101, top: 104, size: 3, t2: t(21), filledAt: null });
});

test("a gap shrinks as price trades into it and is filled at its far side", () => {
  const bars = [...quiet,
    { time: t(20), open: 100, high: 101, low: 99, close: 100.5 },
    { time: t(21), open: 100.5, high: 108, low: 100.4, close: 107.5 },
    { time: t(22), open: 107.5, high: 110, low: 104, close: 109 },
    { time: t(23), open: 109, high: 109, low: 102.5, close: 103 },  // into the gap: 101..102.5 left
    { time: t(24), open: 103, high: 103, low: 100.5, close: 101 },  // reaches 101 -> filled
    { time: t(25), open: 101, high: 101, low: 101, close: 101 }];
  const g = findFairValueGaps(bars);
  expect(g[0].filledAt).toBe(t(24));
  expect(g[0].left).toBeNull();
  const partial = findFairValueGaps(bars.slice(0, 25));
  expect(partial[0].left).toEqual([101, 102.5]);
});

test("a DOWN gap is the mirror; a weak middle candle or a tiny gap is ignored", () => {
  const down = [...quiet,
    { time: t(20), open: 100, high: 101, low: 99, close: 99.5 },
    { time: t(21), open: 99.5, high: 99.6, low: 92, close: 92.5 },
    { time: t(22), open: 92.5, high: 96, low: 90, close: 91 },
    { time: t(23), open: 91, high: 91, low: 90, close: 90 }];
  expect(findFairValueGaps(down)[0]).toMatchObject({ side: "DOWN", bottom: 96, top: 99, size: 3 });
  const weak = [...quiet,
    { time: t(20), open: 100, high: 101, low: 99, close: 100.5 },
    { time: t(21), open: 101.5, high: 103, low: 101.2, close: 102.5 }, // body 1 < ATR 2
    { time: t(22), open: 102.5, high: 104, low: 102, close: 103.5 },
    { time: t(23), open: 103, high: 103, low: 103, close: 103 }];
  expect(findFairValueGaps(weak)).toHaveLength(0);
});
