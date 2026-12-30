import { goLabel, goSubLabel, visibleGos } from "./missedGosModel";
import data from "./missedGosEngine4.json";

test("data: 13 missed GOs, all stood down for Engine 4, in time order", () => {
  expect(data.gos).toHaveLength(13);
  data.gos.forEach((g, i) => {
    expect(["LONG", "SHORT"]).toContain(g.side);
    expect(g.codes[0]).toMatch(/^ENGINE4_/);
    if (i) expect(g.t).toBeGreaterThan(data.gos[i - 1].t);
  });
});

test("labels", () => {
  const g = { side: "LONG", az: "12-28 11:35", price: 7473, engine4: ["BUYERS_DEVELOPING"], inEntryArea: true };
  expect(goLabel(g)).toBe("MISSED LONG · E4");
  expect(goSubLabel(g)).toBe("12-28 11:35 AZ · 7473.00 · E4 buyers developing · price in entry area");
  expect(goSubLabel({ ...g, inEntryArea: false })).toMatch(/already past/);
});

test("visibleGos keeps a day of slack", () => {
  const gos = [{ t: 1000000 }, { t: 2000000 }];
  expect(visibleGos(gos, 1990000, 2010000)).toEqual([{ t: 2000000 }]);
  expect(visibleGos(gos, 1050000, 1060000)).toEqual([{ t: 1000000 }]);
});
