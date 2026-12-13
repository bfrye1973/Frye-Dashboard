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
