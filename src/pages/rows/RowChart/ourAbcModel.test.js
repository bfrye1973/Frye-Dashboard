import { ourAbcBadges, ourAbcLines, ourAbcTf, snapToBar, latestPerSize } from "./ourAbcModel";

const t = (iso) => Math.floor(Date.parse(iso) / 1000);
const bars = ["2026-01-05T15:00:00Z", "2026-01-05T15:10:00Z", "2026-01-05T15:20:00Z", "2026-01-05T15:30:00Z"].map((x) => ({ time: t(x), close: 5000 }));
const upAbc = {
  id: "u1", swingPts: 18, side: "BEARISH", status: "SETUP_ACTIVE", mid50C: 5062.75, inv: 5048.5,
  points: { zero: { price: 5000, barStartUtc: "2026-01-05T15:00:00Z" }, a: { price: 5069, barStartUtc: "2026-01-05T15:10:00Z" },
    b: { price: 5048.5, barStartUtc: "2026-01-05T15:20:00Z" }, c: { price: 5077.25, barStartUtc: "2026-01-05T15:30:00Z", provisional: true } },
};

test("letter tags only (no prices); highs above, lows below; provisional C shows C?", () => {
  const m = ourAbcBadges([upAbc], bars);
  expect(m.map((x) => x.letter)).toEqual(["0", "A", "B", "C?"]);
  expect(m.map((x) => x.above)).toEqual([false, true, false, true]);
  expect(m[1].hint).toContain("5069");
});

test("only the newest ABC of each swing size is drawn", () => {
  const older = { ...upAbc, id: "u0", points: { ...upAbc.points, b: { ...upAbc.points.b, barStartUtc: "2026-01-05T15:10:00Z" } } };
  const small = { ...upAbc, id: "s1", swingPts: 5 };
  expect(latestPerSize([older, upAbc, small]).map((s) => s.id)).toEqual(["u1", "s1"]);
  expect(ourAbcBadges([older, upAbc], bars).every((b) => b.key.startsWith("u1:"))).toBe(true);
});

test("50% of C and Inv of C lines start at C, only while open", () => {
  const L = ourAbcLines([upAbc], bars);
  expect(L.map((l) => l.label)).toEqual(["50% of C (5062.75)", "Inv of C (5048.5)"]);
  expect(L[0].from).toBe(t("2026-01-05T15:30:00Z"));
  expect(ourAbcLines([{ ...upAbc, status: "INVALID" }], bars)).toEqual([]);
});

test("timeframe and snapping", () => {
  expect(ourAbcTf("5m")).toBe("5m");
  expect(ourAbcTf("1h")).toBe("10m");
  expect(snapToBar(t("2026-01-05T15:25:00Z"), bars.map((b) => b.time))).toBe(t("2026-01-05T15:20:00Z"));
});
