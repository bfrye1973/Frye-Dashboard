import React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { pickNearZones, buildZoneSpecs, buildZoneFinderSpecs, zoneFinderLabel } from "./liquidityIndicatorModel";
import ZoneFinderCard from "./ZoneFinderCard";

const z = (lo, hi, extra = {}) => ({ id: `NEG:${lo}-${hi}`, lo, hi, mid: (lo + hi) / 2, ...extra });
const zones = [z(7002.75, 7040), z(7159.25, 7205.75), z(7325.25, 7378.5), z(7420.25, 7445.25), z(7490, 7520), z(7501.25, 7525)];

test("near price: zone price is in + nearest above + nearest below (max 3)", () => {
  expect(pickNearZones(zones, 7413).map((x) => x.lo)).toEqual([7420.25, 7325.25]);
  expect(pickNearZones(zones, 7430).map((x) => x.lo)).toEqual([7420.25, 7490, 7325.25]);
  expect(pickNearZones(zones, 7430, "ALL").length).toBe(6);
});

test("zone specs near price by default; ⚠40 tag only on the midline label", () => {
  const snap = { price: 7413, zones: { neg: zones.map((c) => (c.lo === 7420.25 ? { ...c, sizeClass: "BIG", spacingWarning: [{ gapPts: 8 }] } : c)) } };
  const s = buildZoneSpecs(snap);
  expect(s.length).toBe(6);
  expect(s.find((x) => x.label.startsWith("7432.75 mid")).label).toBe("7432.75 mid · BIG · ⚠40");
  expect(s.filter((x) => /top|bottom/.test(x.label)).every((x) => !x.label.includes("⚠"))).toBe(true);
});

test("zone finder: amber specs, near price default, labelled as AI proposals; card says not your zone", () => {
  const props = [{ id: "ZF1", lo: 7395, hi: 7420, mid: 7408, kind: "DEMAND", score: 5, matchesOwner: null, evidence: ["5D:HVN"], midBasis: "ABSORPTION_SELLERS_SESSION" },
    { id: "ZF2", lo: 7300, hi: 7330, mid: 7318, kind: "DEMAND", score: 4, matchesOwner: { owner: "7325.25-7378.5", midGapPts: 8 } },
    { id: "ZF3", lo: 7600, hi: 7620, mid: 7610, kind: "SUPPLY", score: 3 }];
  const s = buildZoneFinderSpecs({ price: 7425, zoneFinder: { proposals: props } });
  expect(s.length).toBe(6); // nearest below (7395-7420) + nearest above (7600-7620); 7300 is not nearest
  expect(s.find((x) => x.id === "F:ZF1").label).toBe("AI zone 7395–7420 · mid 7408 · new · score 5");
  expect(zoneFinderLabel(props[1])).toMatch(/✓ your zone/);
  expect(buildZoneFinderSpecs({ price: 7425 })).toEqual([]);
  const div = document.createElement("div"); document.body.appendChild(div);
  act(() => { createRoot(div).render(<ZoneFinderCard zone={props[0]} onClose={() => {}} />); });
  expect(div.textContent).toMatch(/not your zone · not a trade signal/);
  expect(div.textContent).toMatch(/got bought up/);
});
