import { esRollInfo, expectedLiveContract } from "./esRollCalendar";

describe("ES roll calendar (chart)", () => {
  test("ESZ2026 switches to ESH7 at Sun Dec 13 2026 17:00 CT (23:00Z)", () => {
    const i = esRollInfo("ESZ2026");
    expect(i.code).toBe("ESZ6");
    expect(i.nextCode).toBe("ESH7");
    expect(new Date(i.switchOutMs).toISOString()).toBe("2026-12-13T23:00:00.000Z");
  });
  test("ESH2027 switches to ESM7 at Sun Mar 14 2027 17:00 CDT (22:00Z)", () => {
    const i = esRollInfo("ESH2027");
    expect(i.nextCode).toBe("ESM7");
    expect(new Date(i.switchOutMs).toISOString()).toBe("2027-03-14T22:00:00.000Z");
  });
  test("before the switch the history contract is expected; after it the next one", () => {
    const before = expectedLiveContract("ESZ2026", Date.parse("2026-12-13T22:59:59Z"));
    expect(before).toEqual({ code: "ESZ6", rolled: false, switchSec: null });
    const after = expectedLiveContract("ESZ2026", Date.parse("2026-12-13T23:00:00Z"));
    expect(after.code).toBe("ESH7");
    expect(after.rolled).toBe(true);
    expect(after.switchSec).toBe(Date.parse("2026-12-13T23:00:00Z") / 1000);
  });
  test("unknown contract -> nothing expected (chart stays on HOLD)", () => {
    expect(expectedLiveContract("", Date.now()).code).toBe("");
    expect(expectedLiveContract("NQZ2026", Date.now()).code).toBe("");
  });
});

describe("roll display adjustment (option A)", () => {
  const { adjustHistoryPageForRoll } = require("./esRollCalendar");
  const rowToBar = (r) => ({ time: Date.parse(r.timestampUtc) / 1000 });
  const mk = (iso, contract, close) => ({ row: { timestampUtc: iso, sourceContract: contract }, bar: { time: Date.parse(iso) / 1000, open: close, high: close, low: close, close } });
  const a = mk("2026-12-11T21:55:00Z", "ESZ2026", 7082.75);
  const b = mk("2026-09-10T15:00:00Z", "ESU2026", 6500);
  const page = { page: { rows: [b.row, a.row] }, bars: [b.bar, a.bar] };
  test("after the switch: ESZ2026 candles +63.75, older contracts unchanged", () => {
    const out = adjustHistoryPageForRoll(page, rowToBar, Date.parse("2026-12-13T23:05:00Z"));
    expect(out.bars[1].close).toBe(7146.5);
    expect(out.bars[0].close).toBe(6500);
    expect(out.rollDisplayAdjustedBars).toBe(1);
    expect(page.bars[1].close).toBe(7082.75); // input untouched
  });
  test("before the switch: nothing changes", () => {
    expect(adjustHistoryPageForRoll(page, rowToBar, Date.parse("2026-12-13T22:59:00Z"))).toBe(page);
  });
});
