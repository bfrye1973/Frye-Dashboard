import { buildE1Specs, e1ReplayMonths, e1ZoneLabel, e1StatusText, E1_COLOR, E1_WATCH_COLOR, E1_AIR_FILL } from "./engine1ZonesModel";
import { e1Urls, e1HoverText } from "../rows/RowChart/overlays/Engine1ZonesOverlay";

// Synthetic document (no market data).
const doc = {
  month: "2023-06", contract: "ESM3", offsetToCurrent: 50, surveyTime: "2023-05-31T22:00:00.000Z",
  zones: [{ proposalId: "E1S-T-1100", type: "TIME", tier: "MAJOR", low: 1080, high: 1115, mid: 1100, width: 35, lookLeft: 8.1, matchedOwnerZone: null }],
  watchLines: [{ price: 1200, status: "WATCH" }],
  airPockets: [{ low: 1115, high: 1190, gapVolumeRel: 0.1 }],
};

test("month picker covers 2021-01 to 2026-11, newest first", () => {
  const m = e1ReplayMonths();
  expect(m.length).toBe(71);
  expect(m[0]).toBe("2026-11");
  expect(m[m.length - 1]).toBe("2021-01");
});

test("zone = green band with dashed top/bottom and solid mid; label says SHADOW", () => {
  const s = buildE1Specs(doc, { showZones: true });
  expect(s.bands).toHaveLength(1);
  const mid = s.lines.find((l) => l.price === 1097.5);
  const top = s.lines.find((l) => l.price === 1115);
  expect(mid.color).toBe(E1_COLOR);
  expect(mid.dash).toEqual([]);
  expect(top.dash.length).toBeGreaterThan(0);
  expect(mid.label).toBe("E1 TIME MAJOR mid 1097.5 [SHADOW]");
  expect(s.airPockets).toHaveLength(0);
  expect(s.lines.some((l) => l.color === E1_WATCH_COLOR)).toBe(false);
});

test("watch lines grey, air pockets faint grey, shift moves every level", () => {
  const s = buildE1Specs(doc, { showZones: false, showWatch: true, showAir: true, shift: 50 });
  expect(s.bands).toHaveLength(0);
  expect(s.lines).toHaveLength(1);
  expect(s.lines[0].color).toBe(E1_WATCH_COLOR);
  expect(s.lines[0].price).toBe(1250);
  expect(s.airPockets[0]).toMatchObject({ lo: 1165, hi: 1240, fill: E1_AIR_FILL });
});

test("fails soft on bad documents", () => {
  expect(buildE1Specs(null)).toEqual({ bands: [], lines: [], airPockets: [] });
  expect(buildE1Specs({ zones: [{ low: 5, high: 1, mid: 3 }] }).bands).toHaveLength(0);
  expect(e1StatusText({ error: "http 404" })).toBe("E1 zones unavailable");
});

test("no buy/sell wording; urls", () => {
  const text = [e1ZoneLabel(doc.zones[0]), e1HoverText({ ...doc.zones[0], kind: "E1_ZONE" }), e1HoverText({ price: 1200, kind: "E1_WATCH" })].join(" ").toLowerCase();
  expect(text).not.toMatch(/\bbuy\b|\bsell\b|\blong\b|\bshort\b/);
  expect(e1Urls("https://x/", "2023-06")).toEqual({ current: "https://x/api/v1/engine1/zones", replay: "https://x/api/v1/engine1/zones/replay?month=2023-06" });
});

test("midline is always dead center (rule 11), even if the doc mid is off-center", () => {
  const s = buildE1Specs({ zones: [{ low: 7390, high: 7428, mid: 7420 }] });
  expect(s.lines.find((l) => !l.noLabel).price).toBe(7409);
});
