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
