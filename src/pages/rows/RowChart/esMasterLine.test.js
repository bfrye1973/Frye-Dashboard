import { buildEsMasterLine, esMasterBand, esMasterBandsBuffered, ES_MASTER_COLORS } from "./esMasterLine";
import { isStockHours, dayOnlySessions } from "./esMasterLine";

const T0 = 1795392000; // Nov 23 2026 00:00 UTC
const bars = Array.from({ length: 60 }, (_, i) => ({ time: T0 + i * 600, open: 100 + i, high: 101 + i, low: 99 + i, close: 100 + i }));

test("bands (owner Dec 27 2026 18:28): red below 45, yellow 45 to 63, green above 63", () => {
  expect(esMasterBand(44.9)).toBe("RED");
  expect(esMasterBand(45)).toBe("YELLOW");
  expect(esMasterBand(63)).toBe("YELLOW");
  expect(esMasterBand(63.1)).toBe("GREEN");
});

test("each candle is colored by the last reading at or before its close", () => {
  const rows = [
    { time: T0 + 25 * 600, master: 40 }, // closes candle 24
    { time: T0 + 40 * 600, master: 55 }, // closes candle 39
    { time: T0 + 50 * 600, master: 70 }, // closes candle 49
  ];
  const line = buildEsMasterLine(bars, rows);
  const at = (i) => line.find((p) => p.time === T0 + i * 600);
  expect(at(23)).toBeUndefined(); // before the first reading: no line
  expect(at(24).color).toBe(ES_MASTER_COLORS.RED);
  expect(at(38).color).toBe(ES_MASTER_COLORS.RED);
  expect(at(39).color).toBe(ES_MASTER_COLORS.YELLOW);
  expect(at(49).color).toBe(ES_MASTER_COLORS.GREEN);
  expect(at(59).color).toBe(ES_MASTER_COLORS.GREEN); // forming/latest candle keeps the latest reading
});

test("works with millisecond times and returns nothing without readings", () => {
  const ms = bars.map((b) => ({ ...b, time: b.time * 1000 }));
  expect(buildEsMasterLine(ms, [{ time: T0, master: 60 }]).length).toBeGreaterThan(0);
  expect(buildEsMasterLine(bars, [])).toEqual([]);
});

test("buffer (owner Dec 27 2026 18:28): green above 63 holds down to 61; red below 45 holds up to 47", () => {
  expect(esMasterBandsBuffered([55, 63.5, 62.8, 63.4, 62.9, 61, 60.9])).toEqual(["YELLOW", "GREEN", "GREEN", "GREEN", "GREEN", "GREEN", "YELLOW"]);
  expect(esMasterBandsBuffered([50, 44.5, 45.6, 44.2, 46.1, 46.9, 47])).toEqual(["YELLOW", "RED", "RED", "RED", "RED", "RED", "YELLOW"]);
  expect(esMasterBandsBuffered([64, 44])).toEqual(["GREEN", "RED"]); // a big drop goes straight to red
  expect(esMasterBandsBuffered([44, 64])).toEqual(["RED", "GREEN"]);
});

test("sideways Dec 22 2026: reds of 45.6-48 and greens of 58-62.8 all stay yellow", () => {
  expect(esMasterBandsBuffered([53, 46.9, 47.9, 52, 47.8, 55, 61.5, 58.1, 62.3, 51, 45.6, 49.7])).toEqual(Array(12).fill("YELLOW"));
});

test("day-only line: blank outside 9:30-16:00 New York, Mon-Fri (owner Dec 29 2026)", () => {
  const t = (iso) => Date.parse(iso) / 1000;
  expect(isStockHours(t("2026-12-28T14:30:00Z"))).toBe(true);   // Mon 9:30 NY
  expect(isStockHours(t("2026-12-28T20:30:00Z"))).toBe(true);   // Mon 15:30 NY
  expect(isStockHours(t("2026-12-28T21:00:00Z"))).toBe(false);  // Mon 16:00 NY
  expect(isStockHours(t("2026-12-28T14:00:00Z"))).toBe(false);  // Mon 9:00 NY
  expect(isStockHours(t("2026-12-27T15:00:00Z"))).toBe(false);  // Sunday
  expect(isStockHours(t("2026-07-06T13:30:00Z"))).toBe(true);   // summer time: 9:30 NY
  const pt = (iso, v) => ({ time: t(iso), value: v, color: "g" });
  const out = dayOnlySessions([pt("2026-12-28T15:00:00Z", 1), pt("2026-12-28T15:30:00Z", 2), pt("2026-12-29T03:00:00Z", 3), pt("2026-12-29T15:00:00Z", 4)]);
  expect(out.length).toBe(2); // Monday's session, then Tuesday's: nothing drawn overnight
  expect(out[0].map((p) => p.value)).toEqual([1, 2]);
  expect(out[1].map((p) => p.value)).toEqual([4]);
});
