import { chartReaderLine } from "./engine29ChartReaderLine";

// Synthetic shape of backend vnext.chartReader (#914). No market data.
const vnext = (over = {}, agrees = { value: "NO", why: "price has been boxed for hours" }) => ({
  chartReader: {
    available: true, trend: "RANGING", range: { high: 7015, low: 6990, since: "21:00" }, move: "TIRING",
    freshness: { status: "FRESH", readAt: "2026-12-16T14:00:00.000Z" }, ...over,
  },
  cards: { activeMove: { chartReaderAgrees: agrees }, liveTenMinute: { chartReaderAgrees: { value: "YES" } } },
});

test("line under Active Move: read, box, phase, disagreement, AZ time", () => {
  const l = chartReaderLine(vnext(), "activeMove");
  expect(l.text).toBe("AI chart read: ranging 6,990–7,015 · move tiring · disagrees: price has been boxed for hours (7:00 AM AZ)");
  expect(l.tone).toBe("warn");
  expect(chartReaderLine(vnext(), "liveTenMinute").text).toContain("· agrees");
});

test("stale, rejected, missing and other cards", () => {
  expect(chartReaderLine(vnext({ freshness: { status: "STALE", readAt: "2026-12-16T14:00:00.000Z" } }), "activeMove").text).toMatch(/^AI chart read \(STALE\)/);
  expect(chartReaderLine(vnext({ available: false }), "activeMove").text).toBe("AI chart read: no valid read (7:00 AM AZ)");
  expect(chartReaderLine({ cards: {} }, "activeMove")).toBeNull();
  expect(chartReaderLine(vnext(), "squeeze")).toBeNull();
  expect(chartReaderLine(vnext({ available: false, freshness: { status: "NONE" } }), "activeMove")).toBeNull();
});

test("no trade words", () => {
  const t = chartReaderLine(vnext(), "activeMove").text;
  expect(t).not.toMatch(/\b(buy|sell|long|short|GO)\b/i);
});
