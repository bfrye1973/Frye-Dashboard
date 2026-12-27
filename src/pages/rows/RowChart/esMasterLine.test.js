import { buildEsMasterLine, esMasterBand, esMasterBandsBuffered, ES_MASTER_COLORS } from "./esMasterLine";

const T0 = 1795392000; // Nov 23 2026 00:00 UTC
const bars = Array.from({ length: 60 }, (_, i) => ({ time: T0 + i * 600, open: 100 + i, high: 101 + i, low: 99 + i, close: 100 + i }));

test("bands (owner Dec 26 2026): <50 red, 50 to under 60 yellow, 60+ green", () => {
  expect(esMasterBand(49.9)).toBe("RED");
  expect(esMasterBand(50)).toBe("YELLOW");
  expect(esMasterBand(59.9)).toBe("YELLOW");
  expect(esMasterBand(60)).toBe("GREEN");
  expect(esMasterBand(61.9)).toBe("GREEN");
});

test("each candle is colored by the last reading at or before its close", () => {
  const rows = [
    { time: T0 + 25 * 600, master: 45 }, // closes candle 24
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

test("2-point buffer (owner Dec 27 2026): green at 60 holds to 58; red under 48 holds to 52", () => {
  expect(esMasterBandsBuffered([55, 60, 58, 57.9])).toEqual(["YELLOW", "GREEN", "GREEN", "YELLOW"]);
  expect(esMasterBandsBuffered([55, 49, 48, 47.9])).toEqual(["YELLOW", "YELLOW", "YELLOW", "RED"]);
  expect(esMasterBandsBuffered([47, 51.9, 52])).toEqual(["RED", "RED", "YELLOW"]);
  expect(esMasterBandsBuffered([61, 47])).toEqual(["GREEN", "RED"]); // a big drop goes straight to red
  expect(esMasterBandsBuffered([47, 61])).toEqual(["RED", "GREEN"]);
});

test("Nov 26 2026 01:00-01:40 AZ readings stay yellow with the buffer", () => {
  expect(esMasterBandsBuffered([54.68, 51.72, 50.99, 48.39, 49.77, 53.7])).toEqual(Array(6).fill("YELLOW"));
});
