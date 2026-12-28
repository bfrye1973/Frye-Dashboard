import { ourAbcBadges, ourAbcLines, ourAbcTf, ourAbcRules, snapToBar, latestPerSize } from "./ourAbcModel";

const t = (iso) => Math.floor(Date.parse(iso) / 1000);
const bars = ["2026-01-05T15:00:00Z", "2026-01-05T15:10:00Z", "2026-01-05T15:20:00Z", "2026-01-05T15:30:00Z"].map((x) => ({ time: t(x), close: 5000 }));
const upAbc = {
  id: "u1", swingPts: 18, side: "BEARISH", status: "SETUP_ACTIVE", mid50C: 5062.75, inv: 5048.5,
  points: { zero: { price: 5000, barStartUtc: "2026-01-05T15:00:00Z" }, a: { price: 5069, barStartUtc: "2026-01-05T15:10:00Z" },
    b: { price: 5048.5, barStartUtc: "2026-01-05T15:20:00Z" }, c: { price: 5077.25, barStartUtc: "2026-01-05T15:30:00Z", provisional: true } },
};

test("letter tags; highs above, lows below; C still forming shows C?, a finished C shows its price", () => {
  const m = ourAbcBadges([upAbc], bars);
  expect(m.map((x) => x.letter)).toEqual(["0 5000", "A", "B", "C?"]);
  const done = { ...upAbc, status: "TRIGGERED", points: { ...upAbc.points, c: { ...upAbc.points.c, provisional: false } } };
  expect(ourAbcBadges([done], bars).map((x) => x.letter)).toEqual(["0 5000", "A", "B", "C 5077.25"]);
  expect(m.map((x) => x.above)).toEqual([false, true, false, true]);
  expect(m[1].hint).toContain("5069");
});

test("big ABCs keep their history (older ones lighter); small abc only the newest; a C that is the next 0 shows once as C", () => {
  const older = { ...upAbc, id: "u0", status: "INVALID", points: { zero: { price: 4990, barStartUtc: "2026-01-05T15:00:00Z" },
    a: { price: 5010, barStartUtc: "2026-01-05T15:00:00Z" }, b: { price: 4995, barStartUtc: "2026-01-05T15:00:00Z" },
    c: { price: 5000, barStartUtc: "2026-01-05T15:00:00Z", provisional: false } } };
  const newer = { ...upAbc, points: { ...upAbc.points, b: { ...upAbc.points.b } } };
  const small0 = { ...upAbc, id: "s0", swingPts: 5, points: { ...upAbc.points, b: { ...upAbc.points.b, barStartUtc: "2026-01-05T15:10:00Z" } } };
  const small1 = { ...upAbc, id: "s1", swingPts: 5 };
  expect(latestPerSize([older, newer, small0, small1]).map((s) => s.id)).toEqual(["u1", "s1"]);
  const tags = ourAbcBadges([older, newer, small0, small1], bars);
  expect(tags.some((t) => t.key.startsWith("s0:"))).toBe(false);
  expect(tags.filter((t) => t.key.startsWith("u0:")).every((t) => t.done)).toBe(true);
  const at5000 = tags.filter((t) => t.big && t.price === 5000);
  expect(at5000.map((t) => t.letter)).toEqual(["C 5000"]);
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

test("v2 preview: a C that ended in an owner zone shows (zone); ?abcRules=v2 turns the preview on", () => {
  const z = { ...upAbc, status: "TRIGGERED", zoneEnd: { ok: true, c: 5077.25 }, points: { ...upAbc.points, c: { ...upAbc.points.c, provisional: false } } };
  expect(ourAbcBadges([z], bars).pop().letter).toBe("C 5077.25 (zone)");
  expect(ourAbcRules("?abcRules=v2")).toBe("v2");
  expect(ourAbcRules("")).toBe("v2"); // default from 12/18
  expect(ourAbcRules("?abcRules=v1")).toBe("v1");
});
