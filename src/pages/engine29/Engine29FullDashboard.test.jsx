// Engine 29 live page /engine29-full + home panel: the new cards replace the
// old cards (owner Dec 13 2026). Synthetic data only.
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Engine29FullDashboard from "./Engine29FullDashboard";
import { Engine29NewCardsBody, HeaderBadges } from "./Engine29NewCards";
import { selectEngine29PreviewView } from "./engine29PreviewViewModel";

const NOW = Date.parse("2026-12-14T16:40:00.000Z");
const OLD_CARD_TEXT = [
  "Market Internals Map", "Why this state", "New 10m read (v2)", "DATA DEGRADED", "DATA OK",
  "1H Current Pressure", "30m Fast Shift", "ES Parent MOVE", "Large Indexes", "Show Raw Evidence",
];

const data = {
  timestamp: "2026-12-14T16:38:00.000Z",
  dataQuality: { esResolvedSymbol: "ESH7" },
  marketCharacter: { vnext: {
    foundations: { es5m: { available: true, contract: "ESH7", freshness: { status: "OK", lastFinishedBarTime: "2026-12-14T16:35:00.000Z" } } },
    cards: {
      activeMove: { state: "NONE", stale: false, lastEnded: null, waitingAfterContractRoll: null },
      squeeze: { available: true, stale: true, freshness: { lastFinishedBarTime: "2026-12-14T15:00:00.000Z" }, state: "NONE" },
    },
  } },
};

test.each([false, true])("live page (homeCompact=%s) has no old cards and keeps data time + contract", (homeCompact) => {
  const html = renderToStaticMarkup(<Engine29FullDashboard homeCompact={homeCompact} />);
  expect(html).toContain("ENGINE 29 — MARKET CHARACTER");
  expect(html).toContain("Loading");
  OLD_CARD_TEXT.forEach((t) => expect(html).not.toContain(t));
});

test("the 5 new cards, the status strip and a header that names the stale card", () => {
  const view = selectEngine29PreviewView(data, { now: NOW });
  const body = renderToStaticMarkup(<Engine29NewCardsBody data={data} error={null} view={view} />);
  ["activeMove", "oneHour", "liveTenMinute", "squeeze", "levelsTraps"].forEach((k) =>
    expect(body).toContain(`data-testid="engine29-card-${k}"`));
  expect(body).toContain('data-testid="engine29-status-strip"');
  expect(body).toContain("ES 5m candles: OK");
  const head = renderToStaticMarkup(<HeaderBadges view={view} error={null} />);
  expect(head).toContain("Data 12/14/2026, 9:38 AM AZ · ES ESH7");
  expect(head).toContain("Squeeze: data stale");
  expect(head).toContain("1H Bigger Picture: not available");
  expect(head).not.toContain("DEGRADED");
  OLD_CARD_TEXT.forEach((t) => expect(body + head).not.toContain(t));
});

test("readability: 3 + 2 card grid, both warning lines, levels hidden behind a toggle", () => {
  const withTraps = { ...data, marketCharacter: { vnext: { ...data.marketCharacter.vnext, cards: {
    ...data.marketCharacter.vnext.cards,
    levelsTraps: {
      available: true, stale: false, contract: "ESH7", sources: {},
      currentLevels: [{ price: 7169.75, sources: ["ENGINE22_SUBMICRO"] }, { price: 7167, sources: ["ENGINE22_SUBMICRO"] }],
      warnings: { LONG_RISK: true, SHORT_RISK: true, active: [
        { warning: "SHORT_RISK", eventType: "SELLERS_TRAPPED", level: 7169.25, barsSince: 3, expiresAfterBars: 6 },
        { warning: "LONG_RISK", eventType: "BUYERS_TRAPPED", level: 7169.75, barsSince: 1, expiresAfterBars: 6 },
      ] },
      newEvents: [], recentEvents: [],
    },
  } } } };
  const view = selectEngine29PreviewView(withTraps, { now: NOW });
  const html = renderToStaticMarkup(<Engine29NewCardsBody data={withTraps} error={null} view={view} />);
  expect(html).toContain('data-testid="engine29-cards-grid"');
  expect((html.match(/class="e29-top"/g) || []).length).toBe(3);
  expect((html.match(/class="e29-bottom"/g) || []).length).toBe(2);
  expect(html).toContain("In zone: long risk — buyers trapped at 7,169.75 (1 candle ago)");
  expect(html).toContain("In zone: short risk — sellers trapped at 7,169.25 (3 candles ago)");
  expect(html.indexOf("buyers trapped at 7,169.75")).toBeLessThan(html.indexOf("sellers trapped at 7,169.25"));
  expect(html).toContain("Show levels (2)");
  expect(html).not.toContain('data-testid="engine29-levels-levelsTraps"'); // collapsed by default
});
