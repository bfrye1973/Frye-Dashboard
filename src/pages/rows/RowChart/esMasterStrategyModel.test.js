import { barPosition, visibleTrades, versionFor, EXIT_COLORS } from "./esMasterStrategyModel";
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
  expect(versionFor("30m")).toBe("30m");
  expect(versionFor("1h")).toBe("1h");
  expect(versionFor("10m")).toBe("1h");
  expect(data.label).toMatch(/NOT VERIFIED/);
  for (const v of ["1h", "30m"]) {
    expect(data.versions[v].trades.length).toBeGreaterThan(10);
    for (const t of data.versions[v].trades) for (const x of t.exits) expect(EXIT_COLORS[x[3]]).toBeTruthy();
  }
});
