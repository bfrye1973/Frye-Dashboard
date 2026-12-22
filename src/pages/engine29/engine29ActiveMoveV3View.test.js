// ES Active Move v3 (shadow) card view — synthetic data only (backend #937).
import { activeMoveV3Card, V3_TONE } from "./engine29ActiveMoveV3View";

const NOW = Date.parse("2026-12-16T19:00:00.000Z"); // 12:00 PM AZ
const BOX = { low: 6988.5, high: 7008, formedAt: "2026-12-16T17:30:00.000Z", heldMinutes: 70, rejections: { high: 2, low: 1 }, roundNumbers: [{ level: 7000, inBox: true, ptsOutside: 0 }] };
const TRADE_WORDS = /\b(buy|sell|long|short|GO)\b/i;
const all = (v) => [v.headline, v.sentence, ...v.lines, ...v.notes].join(" | ");

test("sheet colours map to card tones", () => {
  expect(V3_TONE).toEqual({ green: "good", red: "bad", yellow: "warn", gray: "muted" });
});

test("NEGOTIATING is yellow with the box, how long it held, rejections and the round number", () => {
  const v = activeMoveV3Card({ available: true, state: "NEGOTIATING", colour: "yellow", box: BOX, lastFinished10mBar: "2026-12-16T18:40:00.000Z", lastClose: 6999.75 }, NOW);
  expect(v.tone).toBe("warn");
  expect(v.headline).toBe("NEGOTIATING — 6,988.50–7,008");
  expect(v.sentence).toBe("Box 6,988.50–7,008 since 10:30 AM · held 1h 10m · 7,000 round number in the box");
  expect(v.lines).toContain("Rejections: top 2 · bottom 1");
  expect(all(v)).not.toMatch(TRADE_WORDS);
});

test("BREAKOUT / TRENDING / FADING show the edge, best and points now", () => {
  const move = { direction: "UP", boxEdge: 7008, best: 7046.75, pointsFromEdgeToBest: 38.75, pointsNow: 38.5, halfGivebackLevel: 7027.5, confirmedBy30mAt: "2026-12-16T19:00:00.000Z" };
  const b = activeMoveV3Card({ available: true, state: "BREAKOUT_UP", colour: "green", box: BOX, move: { ...move, confirmedBy30mAt: null } }, NOW);
  expect(b.tone).toBe("good");
  expect(b.headline).toBe("BREAKOUT UP — closed above 7,008");
  expect(b.lines).toContain("Not confirmed by a 30m close yet");
  const t = activeMoveV3Card({ available: true, state: "TRENDING_UP", colour: "green", box: BOX, move }, NOW);
  expect(t.headline).toBe("TRENDING UP — best 7,046.75 (+38.75) · now +38.5");
  expect(t.lines).toContain("Confirmed by the 12:00 PM 30m close");
  const d = activeMoveV3Card({ available: true, state: "TRENDING_DOWN", colour: "red", box: BOX, move: { ...move, direction: "DOWN" } }, NOW);
  expect(d.tone).toBe("bad");
  const f = activeMoveV3Card({ available: true, state: "FADING", colour: "yellow", box: BOX, move }, NOW);
  expect(f.tone).toBe("warn");
  expect(f.lines).toContain("Gave back more than half (half line 7,027.50)");
});

test("FAILED BREAKOUT is yellow; gray for no box, closed, no data, missing card", () => {
  const fb = activeMoveV3Card({ available: true, state: "FAILED_BREAKOUT", colour: "yellow", box: BOX, failed: { direction: "UP", at: "2026-12-16T18:00:00.000Z" } }, NOW);
  expect(fb.tone).toBe("warn");
  expect(fb.headline).toBe("FAILED BREAKOUT");
  expect(fb.lines[0]).toBe("Up break closed back inside at 11:00 AM · shown 30 min");
  for (const state of ["NO_BOX_YET", "CLOSED", "NO_DATA"]) {
    expect(activeMoveV3Card({ available: true, state, colour: "gray" }, NOW).tone).toBe("muted");
  }
  expect(activeMoveV3Card(undefined, NOW).headline).toBe("NO DATA YET");
  expect(activeMoveV3Card({ available: false, unavailableReason: "LANE_BUILD_ERROR" }, NOW).unavailable).toBe(true);
});
