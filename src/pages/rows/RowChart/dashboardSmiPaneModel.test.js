import { chicagoOffsetHours, sessionFourHourBars, smiOnMainBars, syncLogicalRange, cleanBars } from "./dashboardSmiPaneModel";

const H = 3600;
const bar = (time, close) => ({ time, open: close, high: close + 1, low: close - 1, close });

test("Chicago daylight / standard time", () => {
  expect(chicagoOffsetHours(Date.UTC(2026, 9, 15) / 1000)).toBe(-5);
  expect(chicagoOffsetHours(Date.UTC(2026, 11, 15) / 1000)).toBe(-6);
  expect(chicagoOffsetHours(Date.UTC(2027, 2, 14, 9) / 1000)).toBe(-5);
});

test("4h candles start at the 5 pm CT open (23:00 UTC in winter)", () => {
  const open = Date.UTC(2026, 11, 20, 23) / 1000; // Sunday 5 pm CST
  const hours = Array.from({ length: 6 }, (_, i) => bar(open + i * H, 100 + i));
  const four = sessionFourHourBars(hours);
  expect(four.map((b) => b.time)).toEqual([open, open + 4 * H]);
  expect(four[0]).toMatchObject({ open: 100, close: 103, high: 104, low: 99 });
  expect(four[1]).toMatchObject({ open: 104, close: 105 });
});

test("back-adjusted prices are kept as-is", () => {
  expect(cleanBars([{ time: 10, open: 1, high: 2, low: 0, close: 1, adjustment: 63.75 }])[0].close).toBe(1);
});

test("SMI is placed on every main candle, blanks before the first value", () => {
  const main = [0, 1, 2, 3, 4, 5].map((i) => ({ time: 1000 + i * 600 }));
  const pts = [{ time: 1600, main: 10, signal: 5 }, { time: 3400, main: 20, signal: 15 }];
  const out = smiOnMainBars(main, pts);
  expect(out).toHaveLength(6);
  expect(out[0]).toEqual({ time: 1000 });
  expect(out[1]).toMatchObject({ main: 10 });
  expect(out[4]).toMatchObject({ main: 20 });
  expect(out[5]).toMatchObject({ main: 20 });
});

test("pane copies the main chart's logical range (keeps the empty space on the right)", () => {
  let set = null, opts = null;
  const main = { timeScale: () => ({ getVisibleLogicalRange: () => ({ from: 100.5, to: 260 }) }), priceScale: () => ({ width: () => 72 }) };
  const pane = { timeScale: () => ({ setVisibleLogicalRange: (r) => { set = r; } }), applyOptions: (o) => { opts = o; } };
  expect(syncLogicalRange(main, pane)).toBe(true);
  expect(set).toEqual({ from: 100.5, to: 260 });
  expect(opts.rightPriceScale.minimumWidth).toBe(72);
});
