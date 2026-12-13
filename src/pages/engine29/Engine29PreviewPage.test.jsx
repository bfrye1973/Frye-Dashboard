// #320 Engine 29 new cards preview page — synthetic data only.
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Engine29PreviewPage, { NewCard } from "./Engine29PreviewPage";
import { selectEngine29PreviewView } from "./engine29PreviewViewModel";

const NOW = Date.parse("2026-12-14T16:40:00.000Z");

test("a new card renders headline, sentence, warning, stale label and notes", () => {
  const v = selectEngine29PreviewView({
    timestamp: "2026-12-14T16:38:00.000Z",
    marketCharacter: { vnext: { cards: {
      levelsTraps: {
        available: true, stale: true, contract: "ESH7",
        freshness: { lastFinishedBarTime: "2026-12-14T15:00:00.000Z" },
        sources: { submicro: { available: false, reason: "ENGINE22_CONTRACT_MISMATCH" } },
        currentLevels: [{ price: 7273, sources: ["h1_swing"] }],
        warnings: { LONG_RISK: true, SHORT_RISK: false, active: [] },
        recentEvents: [{ id: "a", type: "BUYERS_TRAPPED", barTime: "2026-12-14T14:40:00.000Z", level: 7273, levelSources: ["h1_swing"], pastLevelPts: 0.5 }],
      },
    } } },
  }, { now: NOW });
  const html = renderToStaticMarkup(<NewCard card={v.cards[4]} />);
  expect(html).toContain("BUYERS TRAPPED at 7,273");
  expect(html).toContain("Broke 0.5 pt above, closed back below on the 7:40 AM 5m candle");
  expect(html).toContain("In zone: long risk");
  expect(html).toContain("DATA STALE");
  expect(html).toContain("Engine 22 levels not on the March contract yet");
  expect(html).toContain("Recent events");
});

test("the page renders the new side and today's cards side before data arrives", () => {
  const html = renderToStaticMarkup(<Engine29PreviewPage />);
  expect(html).toContain("ENGINE 29 — NEW CARDS PREVIEW");
  expect(html).toContain("NEW CARDS");
  expect(html).toContain("TODAY&#x27;S CARDS (UNCHANGED)");
  expect(html).toContain("Loading");
});
