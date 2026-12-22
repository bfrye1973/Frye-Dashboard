import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import IndexAlignmentStrip from "./IndexAlignmentStrip";

const close = Date.UTC(2026, 0, 6, 18, 0);
const data = {
  candleClose: new Date(close).toISOString(), side: "BEAR", count: 1, total: 2,
  symbols: [
    { symbol: "SPY", inverse: false, ownTrend: "DOWN", marketSide: "BEAR", aligned: true },
    { symbol: "VIX", inverse: true, ownTrend: "FLAT", marketSide: "NEUTRAL", aligned: false },
  ],
};
const html = (props) => renderToStaticMarkup(<IndexAlignmentStrip {...props} />);

test("shows who is aligned and who is not", () => {
  const h = html({ data, nowMs: close + 60_000 });
  expect(h).toContain("1 OF 2 BEAR");
  expect(h).toContain("✓ ALIGNED");
  expect(h).toContain("VIX (inverse)");
  expect(h).toContain("✗ NOT");
});
test("an old reading never shows as aligned", () => {
  const h = html({ data, nowMs: close + 60 * 60_000 });
  expect(h).toContain("OLD READING");
  expect(h).not.toContain("ALIGNED<");
});
test("no reading shows nothing", () => expect(html({ data: null })).toBe(""));
