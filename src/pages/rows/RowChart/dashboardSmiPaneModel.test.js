import { rawContractBars, syncTimeRange } from "./dashboardSmiPaneModel";

test("back-adjusted feed -> the contract's own price (ESZ6 minus 63.75), sorted, no duplicates", () => {
  const out = rawContractBars([
    { time: 200, open: 7400, high: 7410, low: 7390, close: 7405, adjustment: 0 },
    { time: 100, open: 7463.75, high: 7473.75, low: 7453.75, close: 7468.75, adjustment: 63.75 },
    { time: 100, open: 1, high: 1, low: 1, close: 1, adjustment: 0 },
  ]);
  expect(out).toEqual([
    { time: 100, open: 7400, high: 7410, low: 7390, close: 7405 },
    { time: 200, open: 7400, high: 7410, low: 7390, close: 7405 },
  ]);
});

test("the pane follows the main chart's visible time window and right-scale width", () => {
  const calls = {};
  const main = { timeScale: () => ({ getVisibleRange: () => ({ from: 10, to: 99 }) }), priceScale: () => ({ width: () => 64 }) };
  const pane = { timeScale: () => ({ setVisibleRange: (r) => { calls.range = r; } }), applyOptions: (o) => { calls.opts = o; } };
  expect(syncTimeRange(main, pane)).toBe(true);
  expect(calls.range).toEqual({ from: 10, to: 99 });
  expect(calls.opts.rightPriceScale.minimumWidth).toBe(64);
  expect(syncTimeRange(null, pane)).toBe(false);
});
