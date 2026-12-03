import { buildProfileSpec, profileBinAt, mapLineNumbers, watchedActionParts } from "./liquidityIndicatorModel";

const snap = {
  profile: {
    binPts: 1, poc: 7352, vah: 7356, val: 7349, approxShare: 0.4,
    bins: [
      { price: 7349, volume: 100, buyAtAsk: 40, sellAtBid: 60 },
      { price: 7352, volume: 900, buyAtAsk: 500, sellAtBid: 400 },
      { price: 7353, volume: 0, buyAtAsk: 0, sellAtBid: 0 },
    ],
    airPockets: [{ lo: 7357, hi: 7361 }],
  },
};

test("profile spec is built exactly from the snapshot (no recomputation)", () => {
  const p = buildProfileSpec(snap);
  expect(p.maxVol).toBe(900);
  expect(p.poc).toBe(7352);
  expect(p.vah).toBe(7356);
  expect(p.val).toBe(7349);
  expect(p.bins).toHaveLength(3);
  expect(p.bins[1]).toEqual({ price: 7352, volume: 900, buy: 500, sell: 400 });
  expect(p.airPockets).toEqual([{ lo: 7357, hi: 7361 }]);
});

test("no profile -> null (fails closed)", () => {
  expect(buildProfileSpec({})).toBeNull();
  expect(buildProfileSpec({ profile: { bins: [] } })).toBeNull();
  expect(buildProfileSpec({ profile: { bins: [{ price: 1, volume: 0 }] } })).toBeNull();
});

test("hover finds the bin under a price", () => {
  const p = buildProfileSpec(snap);
  expect(profileBinAt(p, 7352.75).price).toBe(7352);
  expect(profileBinAt(p, 7300)).toBeNull();
});

test("map line shows counted sweeps and pokes from the backend", () => {
  expect(mapLineNumbers({ sweepsCounted: 3, pokes: 11, defenseHistory: [] })).toEqual(["swept 3× (+11 pokes)"]);
  expect(mapLineNumbers({ sweepsCounted: 0, pokes: 4, defenseHistory: [] })).toEqual(["4 pokes"]);
});

test("watched level shows counted sweeps plus pokes", () => {
  expect(watchedActionParts({ side: "RESISTANCE", sweepCount: 1, pokeCount: 1, sweeps: [] })[0]).toBe("swept 1× (+1 pokes)");
});

// Dec 3: 3-day profile option, WATCH lines, prior-session label.
test("profile window: 3-day uses profile3d; session stays default", () => {
  const { buildProfileSpec } = require("./liquidityIndicatorModel");
  const snap = { profile: { binPts: 1, poc: 7330, vah: 7340, val: 7320, bins: [{ price: 7330, volume: 5 }] },
    profile3d: { binPts: 1, poc: 7389, vah: 7424, val: 7361, sessionsIncluded: 3, bins: [{ price: 7389, volume: 9 }] } };
  expect(buildProfileSpec(snap).poc).toBe(7330);
  const p3 = buildProfileSpec(snap, { window: "3D" });
  expect(p3.poc).toBe(7389); expect(p3.label).toBe("3-day");
});
test("WATCH lines: thin dotted, labelled untested, no card", () => {
  const { buildWatchLineSpecs } = require("./liquidityIndicatorModel");
  const specs = buildWatchLineSpecs({ watchLines: [{ kind: "WATCH", side: "BUY", price: 7205.75, label: "WATCH 7205.75 · zone top · untested" }] });
  expect(specs).toHaveLength(1); expect(specs[0].label).toBe("WATCH 7205.75 · zone top · untested");
  expect(specs[0].level).toBeNull(); expect(specs[0].width).toBe(1);
});
test("prior-session map line gets a label suffix", () => {
  const { buildLineSpecs } = require("./liquidityIndicatorModel");
  const { specs } = buildLineSpecs({ lines: [{ id: "L1", side: "SELL", price: 7400, strength: 2, sources: ["PROVEN", "REFERENCE"], state: "SWEPT_AND_HELD", priorSession: true }] });
  expect(specs[0].label).toMatch(/prior session$/);
});
