// Engine 22 two-lane cards FE (owner 12/22/2026 ~10:00 AZ "update these strategy cards every 10 minutes with 2 different lanes"; 09:54 AZ
// Micro + Submicro first). The BOT — UNVERIFIED block sits under the owner content; the owner content is unchanged. Fixture = backend
// buildDegreeLanesV1 on synthetic 10m bars (no market data). Display only.
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import Engine22BotLaneBlock, {botLaneOf} from "./Engine22BotLaneBlock";
import Engine22MarketStructureCard from "./Engine22MarketStructureCard";
import fx from "./Engine22BotLaneBlockFE.fixture.json";

const block = lanes => renderToStaticMarkup(<Engine22BotLaneBlock lanes={lanes} />);

test("agreeing bot lane: label, expected next with zone, status, wrong-if, six boxes, age, AGREES", () => {
  const h = block(fx.agree);
  expect(h).toContain("BOT — UNVERIFIED");
  expect(h).toContain("AGREES WITH OWNER");
  expect(h).toContain("A DOWN from 7434.50, low so far 7355.50 (RUNNING)");
  expect(h).toContain("B UP ~7395.00 (7385.75–7404.25)");
  expect(h).toContain("10m close above 7434.50 = A DOWN count wrong");
  expect((h.match(/font-weight:900">\d{4}\.\d{2}</g) || []).length).toBe(6);
  expect(h).toContain("Last bar checked 2026-12-22 08:40 AZ");
  expect(h).not.toContain("DISAGREES");
});

test("disagreeing bot lane: BOT DISAGREES line + DISAGREES badge", () => {
  const h = block(fx.disagree);
  expect(h).toContain("DISAGREES");
  expect(h).toContain("BOT DISAGREES: A DOWN 7434.50 → 7355.50 (CANDIDATE end); B UP from 7355.50");
  expect(h).toContain("NEAR END (approach)");
});

test("stale card: status UNKNOWN for readers, stale note", () => {
  const h = block(fx.stale);
  expect(h).toContain("UNKNOWN (stale)");
  expect(h).toContain("STALE = UNKNOWN for readers");
});

test("no lanes (Minor / Minute today, or a card without lanes) = nothing drawn", () => {
  expect(botLaneOf({degree: "minute"})).toBe(null);
  expect(botLaneOf({lanes: {schema: "other"}})).toBe(null);
  expect(block(null)).toBe("");
});

test("strategy card: the block renders under the owner content of the Submicro card only when the card has lanes", () => {
  const order = ["micro", "submicro"];
  const render = lanes => renderToStaticMarkup(<Engine22MarketStructureCard
    engine22Display={{version: "engine22Display.v1", degreeOrder: order, degrees: Object.fromEntries(order.map(d => [d, {label: d, headline: "OWNER " + d.toUpperCase(), levels: [], rows: []}]))}}
    currentWavelength={{ownerNov29LowerDegree: {schema: "engine22.ownerNov29LowerDegreeResearch.v1", noExecution: true,
      submicro: {degree: "submicro", ...(lanes ? {lanes} : {})}, micro: {degree: "micro"}}, degrees: {}, currentPrice: 7366}} />);
  const withLanes = render(fx.disagree), without = render(null);
  expect(withLanes).toContain("data-testid=\"engine22-bot-lane\"");
  expect((withLanes.match(/engine22-bot-lane/g) || []).length).toBe(1);
  expect(without).not.toContain("engine22-bot-lane");
  expect(withLanes.indexOf("OWNER SUBMICRO")).toBeLessThan(withLanes.indexOf("engine22-bot-lane"));
});
