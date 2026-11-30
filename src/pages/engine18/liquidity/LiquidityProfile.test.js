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
