import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import IndexAlignmentStrip from "./IndexAlignmentStrip";

const now = Date.UTC(2026, 0, 6, 18, 2);
const iso = (minAgo) => new Date(now - minAgo * 60_000).toISOString();
const light = (symbol, ownTrend, marketSide, aligned) => ({ symbol, ownTrend, marketSide, aligned });
const data = {
  updatedAt: iso(0),
  prices: [
    { symbol: "SPY", inverse: false, price: 725.8, priceFresh: true, change: -2, changePct: -0.27 },
    { symbol: "VIX", inverse: true, price: 17.5, priceFresh: true, change: -0.4, changePct: -2.2 },
  ],
  frames: {
    "10m": { candleClose: iso(2), side: "BEAR", count: 1, total: 2, symbols: [light("SPY", "DOWN", "BEAR", true), light("VIX", "FLAT", "NEUTRAL", false)] },
    "30m": { candleClose: iso(2), side: "BEAR", count: 2, total: 2, symbols: [light("SPY", "DOWN", "BEAR", true), light("VIX", "UP", "BEAR", true)] },
  },
};
const html = (props) => renderToStaticMarkup(<IndexAlignmentStrip nowMs={now} {...props} />);
const count = (h, t) => h.split(t).length - 1;

test("10m and 30m each show who is aligned and who is not", () => {
  const h = html({ data });
  expect(h).toContain("1 OF 2 BEAR");
  expect(h).toContain("2 OF 2 BEAR");
  expect(count(h, "✓ ALIGNED")).toBe(3);
  expect(count(h, "✗ NOT")).toBe(1);
});
test("price and change since open; VIX falling is green", () => {
  const h = html({ data });
  expect(h).toContain("725.80");
  expect(h).toMatch(/#ef4444">-2\.00</);
  expect(h).toMatch(/#22c55e">-0\.40</);
});
test("old readings and old prices are never shown as live", () => {
  const h = html({ data, nowMs: now + 60 * 60_000 });
  expect(count(h, "OLD READING")).toBe(2);
  expect(h).not.toContain("✓ ALIGNED");
  expect(h).not.toContain("725.80");
});
test("no reading shows nothing", () => expect(html({ data: null })).toBe(""));
