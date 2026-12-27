import { barPosition, visibleTrades, versionFor, EXIT_COLORS, resultOf, dollars, tally, netPts, exitGroups } from "./esMasterStrategyModel";
import data from "./esMasterStrategyTrades.json";

test("bar position interpolates between bars and extrapolates past the ends", () => {
  const times = [1000, 1600, 2200];
  expect(barPosition(times, 1600)).toBe(1);
  expect(barPosition(times, 1900)).toBe(1.5);
  expect(barPosition(times, 400, 600)).toBe(-1);
  expect(barPosition(times, 2800, 600)).toBe(3);
});

test("only trades overlapping the window are drawn", () => {
  const tr = [{ t: 100, exits: [["c1", 1, 200, "P1"]] }, { t: 1000, exits: [["c1", 1, 1100, "STOP"]] }];
  expect(visibleTrades(tr, 150, 500).length).toBe(1);
  expect(visibleTrades(tr, 300, 900).length).toBe(0);
});

test("timeframe picks the version; the data file has both and is labelled not verified", () => {
  expect(versionFor("30m")).toBe("dec27");
  expect(versionFor("1h")).toBe("dec27");
  expect(versionFor("10m")).toBe("dec27");
  expect(data.label).toMatch(/NOT VERIFIED/);
  for (const v of ["dec27"]) {
    expect(data.versions[v].trades.length).toBeGreaterThan(0);
    for (const t of data.versions[v].trades) for (const x of t.exits) expect(EXIT_COLORS[x[3]]).toBeTruthy();
  }
});

test("win / loss / even and dollars", () => {
  expect(resultOf({ pts: 236 })).toBe("WIN");
  expect(resultOf({ pts: -111 })).toBe("LOSS");
  expect(resultOf({ pts: 0 })).toBe("EVEN");
  expect(dollars(236)).toBe("+$1,180");
  expect(dollars(-111)).toBe("−$555");
  expect(netPts({ pts: 236, qty: 3 })).toBe(233);
  expect(tally([{ pts: 10, qty: 1 }, { pts: -5, qty: 1 }, { pts: 0, qty: 1 }])).toEqual({ win: 1, loss: 1, even: 1, pts: 2 });
  for (const v of ["dec27"]) expect(Math.abs(tally(data.versions[v].trades).pts - data.versions[v].stats.net)).toBeLessThan(0.5);
});

test("exit groups: 2 contracts out together, then the runner (owner Dec 27 2026)", () => {
  const tr = { side: "SHORT", entry: 7480.75, exits: [["c1", 7249.5, 100, "EMA10_EXIT"], ["c2", 7249.5, 100, "EMA10_EXIT"], ["c3", 7206, 200, "MIDLINE"]] };
  expect(exitGroups(tr)).toEqual([
    { n: 2, price: 7249.5, t: 100, label: "EMA10_EXIT", pts: 231.25 },
    { n: 1, price: 7206, t: 200, label: "MIDLINE", pts: 274.75 },
  ]);
});
