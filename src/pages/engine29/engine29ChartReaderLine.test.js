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

test("owner Dec 16: card changed since the AI read -> says so instead of an old agree / disagree", () => {
  const vnext = {
    chartReader: { available: true, trend: "TRENDING_DOWN", move: "FRESH", range: null, freshness: { status: "FRESH", readAt: "2026-12-16T15:00:00.000Z" } },
    cards: { activeMove: { state: "DOWN", chartReaderAgrees: { value: "NO", why: "card still says UP", cardAtRead: "UP" } } },
  };
  const line = chartReaderLine(vnext, "activeMove");
  expect(line.text).toContain("disagreed with the earlier up card; card has since changed to down");
  expect(line.text).not.toContain("card still says UP");
  expect(line.tone).toBe("muted");
  // Same card value: normal disagree text.
  vnext.cards.activeMove.state = "UP";
  expect(chartReaderLine(vnext, "activeMove").text).toContain("disagrees: card still says UP");
});

test("owner Dec 16: round number shown when the AI fills it", () => {
  const v = { chartReader: { available: true, trend: "RANGING", range: { high: 7011, low: 6988 }, roundNumber: { level: 7000, read: "HOLDING_ABOVE" }, move: "TIRING", freshness: { status: "FRESH", readAt: "2026-12-16T17:20:00.000Z" } }, cards: { activeMove: {} } };
  expect(chartReaderLine(v, "activeMove").text).toContain("ranging 6,988–7,011 · 7,000: holding above · move tiring");
});
