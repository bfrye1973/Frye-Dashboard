// Engine 29 new vs old cards compare page — synthetic data only.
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

test("a weak trap (against the move) renders tagged and muted; a trap with the move keeps its color", () => {
  const v = selectEngine29PreviewView({
    timestamp: "2026-12-14T16:38:00.000Z",
    marketCharacter: { vnext: { cards: {
      levelsTraps: {
        available: true, stale: false, contract: "ESH7", sources: {}, currentLevels: [],
        warnings: { LONG_RISK: false, SHORT_RISK: false, active: [] },
        recentEvents: [
          { id: "w", type: "SELLERS_TRAPPED", barTime: "2026-12-14T16:35:00.000Z", level: 7138, levelSources: [], pastLevelPts: 1, relationToMove: "AGAINST_MOVE", strength: "WEAK" },
          { id: "n", type: "BUYERS_TRAPPED", barTime: "2026-12-14T16:20:00.000Z", level: 7150, levelSources: [], pastLevelPts: 1, relationToMove: "WITH_MOVE", strength: "NORMAL" },
        ],
      },
    } } },
  }, { now: NOW });
  const html = renderToStaticMarkup(<NewCard card={v.cards[4]} />);
  expect(html).toContain("SELLERS TRAPPED at 7,138 (against the move — weak)");
  expect(html).toMatch(/data-weak="true"[^>]*>Sellers trapped at 7,138 \(against the move — weak\)/);
  expect(html).toContain("Buyers trapped at 7,150 (with the move)");
  expect(html).not.toMatch(/data-weak="true"[^>]*>Buyers trapped/);
});

test("the compare page renders the new side and the old side before data arrives", () => {
  const html = renderToStaticMarkup(<Engine29PreviewPage />);
  expect(html).toContain("ENGINE 29 — NEW VS OLD CARDS");
  expect(html).toContain("NEW CARDS (LIVE)");
  expect(html).toContain("OLD CARDS");
  expect(html).toContain("Loading");
});

test("the v3 (shadow) card renders on its own next to the current card", () => {
  const { activeMoveV3Card } = require("./engine29ActiveMoveV3View");
  const html = renderToStaticMarkup(<NewCard card={activeMoveV3Card({ available: true, state: "NEGOTIATING", colour: "yellow", box: { low: 6990, high: 7018, formedAt: "2026-12-16T17:00:00.000Z", heldMinutes: 100, rejections: { high: 1, low: 0 }, roundNumbers: [] } }, NOW)} />);
  expect(html).toContain("ES Active Move v3 (shadow)");
  expect(html).toContain("NEGOTIATING — 6,990–7,018");
  expect(html).toContain('data-testid="engine29-card-activeMoveV3"');
});
