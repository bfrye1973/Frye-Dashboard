import { ourAbcMarkers, ourAbcLines, ourAbcTf, snapToBar } from "./ourAbcModel";

const t = (iso) => Math.floor(Date.parse(iso) / 1000);
const bars = ["2026-01-05T15:00:00Z", "2026-01-05T15:10:00Z", "2026-01-05T15:20:00Z", "2026-01-05T15:30:00Z"].map((x) => ({ time: t(x), close: 5000 }));
const upAbc = {
  swingPts: 18, side: "BEARISH", status: "SETUP_ACTIVE", mid50C: 5062.75, inv: 5048.5,
  points: { zero: { price: 5000, barStartUtc: "2026-01-05T15:00:00Z" }, a: { price: 5069, barStartUtc: "2026-01-05T15:10:00Z" },
    b: { price: 5048.5, barStartUtc: "2026-01-05T15:20:00Z" }, c: { price: 5077.25, barStartUtc: "2026-01-05T15:30:00Z", provisional: true } },
};

test("letters 0/A/B/C sit on their candles; highs above, lows below; provisional C gets ?", () => {
  const m = ourAbcMarkers([upAbc], bars);
  expect(m.map((x) => x.text)).toEqual(["0 5000", "A 5069", "B 5048.5", "C? 5077.25"]);
  expect(m.map((x) => x.position)).toEqual(["belowBar", "aboveBar", "belowBar", "aboveBar"]);
});

test("5-pt swings use lower case; points before the loaded candles are skipped", () => {
  const small = { ...upAbc, swingPts: 5, points: { ...upAbc.points, zero: { price: 4990, barStartUtc: "2026-01-04T15:00:00Z" } } };
  expect(ourAbcMarkers([small], bars).map((x) => x.text)).toEqual(["a 5069", "b 5048.5", "c? 5077.25"]);
});

test("50% of C and Inv lines only for the latest open setup; closed setups draw no lines", () => {
  expect(ourAbcLines([upAbc]).map((l) => [l.title, l.price])).toEqual([["ABC 50% C", 5062.75], ["ABC Inv", 5048.5]]);
  expect(ourAbcLines([{ ...upAbc, status: "INVALID" }])).toEqual([]);
});

test("timeframe and snapping", () => {
  expect(ourAbcTf("5m")).toBe("5m");
  expect(ourAbcTf("1h")).toBe("10m");
  expect(snapToBar(t("2026-01-05T15:25:00Z"), bars.map((b) => b.time))).toBe(t("2026-01-05T15:20:00Z"));
});
