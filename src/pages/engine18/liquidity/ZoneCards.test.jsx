import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { buildZoneSpecs, zoneLabel } from "./liquidityIndicatorModel";
import ZoneCard from "./ZoneCard";

const card = (over = {}) => ({ id: "NEG:7420.25-7445.25", kind: "NEG", lo: 7420.25, hi: 7445.25, mid: 7432.75, position: "BELOW",
  sizeClass: "BIG", score: 3, evidence: [{ text: "POC inside", points: 1 }],
  edges: { low: { price: 7420.25, actsAs: "RESISTANCE", vote: "DEFENDED/DEFENSE_FAILING", voteWarnings: ["DEFENSE_FAILING"], sweepsCounted: 1, pokes: 0 },
    mid: { price: 7432.75, actsAs: "RESISTANCE", vote: "DEFENDED", sweepsCounted: 0, pokes: 0 }, high: null },
  tests: { minutes: 12, volume: 30000, xNormal: 1.6, buyPct: 58, sellPct: 42 },
  profile: { status: "OK", volume: 50000, xNormalPerBin: 1.4, buyPct: 55, pocInside: true },
  visits: [], flowReads: { defense: 2, noDefense: 0, last: [] }, restingOrders: { status: "NOT_LIVE" },
  invalidation: "low edge 7420.25 ...", summary: "Big zone.", spacingWarning: null, ...over });

test("zone label shows only real fields; ⚠ when spacing warning", () => {
  expect(zoneLabel(card())).toBe("NEG 7420.25–7445.25 · mid 7432.75 · BIG · DEFENDED · vol 1.6× · buyers 58%");
  expect(zoneLabel(card({ sizeClass: null, tests: null, edges: {} }))).toBe("NEG 7420.25–7445.25 · mid 7432.75");
  const w = card({ spacingWarning: [{ otherId: "x", otherMid: 7505, otherRange: "7490-7520", gapPts: 8.13, minGapPts: 40, suggestion: "merge", stronger: "NO_DIFFERENCE_YET" }] });
  expect(zoneLabel(w).startsWith("⚠ ")).toBe(true);
});
test("zone specs: one dashed midline per NEG card; none without zones", () => {
  const s = buildZoneSpecs({ zones: { neg: [card(), card({ id: "NEG:7002.75-7040", lo: 7002.75, hi: 7040, mid: 7021.38 })] } }, { mode: "ALL" });
  expect(s.length).toBe(6); // top, mid, bottom per zone
  const mid = s.find((x) => x.id === "Z:NEG:7420.25-7445.25");
  expect(mid.kind).toBe("ZONE"); expect(mid.price).toBe(7432.75); expect(mid.dash).toEqual([6, 4]);
  expect(mid.label).toBe("7432.75 mid · BIG · DEFENDED");
  expect(s.find((x) => x.id === "Z:NEG:7420.25-7445.25:top").label).toBe("7445.25 top");
  expect(s.find((x) => x.id === "Z:NEG:7420.25-7445.25:bottom").label).toBe("7420.25 bottom");
  expect(buildZoneSpecs({ lines: [] })).toEqual([]);
});
test("zone card renders votes, volume, spacing warning", () => {
  const div = document.createElement("div"); document.body.appendChild(div);
  const w = card({ spacingWarning: [{ otherId: "x", otherMid: 7505, otherRange: "7490-7520", gapPts: 8.13, minGapPts: 40, suggestion: "merge: keep the midline with stronger buyer absorption", stronger: "NO_DIFFERENCE_YET" }] });
  act(() => { createRoot(div).render(<ZoneCard zone={w} onClose={() => {}} />); });
  expect(div.textContent).toMatch(/DEFENDED/);
  expect(div.textContent).toMatch(/buyers 58%/);
  expect(div.querySelector('[data-testid="e18-zone-spacing"]').textContent).toMatch(/8.13 pts/);
});
