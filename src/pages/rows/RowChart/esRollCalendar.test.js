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
  test("owner Dec 16 2026: back-adjusted to the live contract (TradingView B-ADJ style)", () => {
    const out = adjustHistoryPageForRoll(page, rowToBar, Date.parse("2026-12-13T23:05:00Z"));
    expect(out.bars[1].close).toBe(7082.75 + 63.75);           // ESZ2026
    expect(out.bars[0].close).toBe(6500 + 67.75 + 63.75);      // ESU2026: two rolls
    expect(page.bars[1].close).toBe(7082.75);                  // input untouched
  });
  test("before the Dec switch: ESZ2026 unchanged, ESU2026 +67.75 (one roll)", () => {
    const out = adjustHistoryPageForRoll(page, rowToBar, Date.parse("2026-12-13T22:59:00Z"));
    expect(out.bars[1].close).toBe(7082.75);
    expect(out.bars[0].close).toBe(6500 + 67.75);
  });
});

describe("latest roll for the chart roll line", () => {
  const { latestEsRoll } = require("./esRollCalendar");
  test("after Dec 13 2026 23:00Z: ESZ6 → ESH7 with the +63.75 record", () => {
    const r = latestEsRoll(Date.parse("2026-12-16T13:00:00Z"));
    expect(r.from).toBe("ESZ6"); expect(r.to).toBe("ESH7"); expect(r.gap).toBe(63.75);
    expect(r.switchSec).toBe(Date.parse("2026-12-13T23:00:00Z") / 1000);
  });
  test("just before it: the Sept roll ESU6 → ESZ6 (+67.75 on record)", () => {
    const r = latestEsRoll(Date.parse("2026-12-13T22:59:00Z"));
    expect(r.from).toBe("ESU6"); expect(r.to).toBe("ESZ6"); expect(r.gap).toBe(67.75);
  });
  test("after Mar 14 2027 22:00Z: ESH7 → ESM7", () => {
    expect(latestEsRoll(Date.parse("2027-03-15T00:00:00Z")).to).toBe("ESM7");
  });
});

describe("wave nodes follow the back-adjusted candles (owner Dec 16 2026)", () => {
  const { esContractAt, nodeDisplayPrice } = require("./esRollCalendar");
  const now = Date.parse("2026-12-16T15:00:00Z");
  test("contract at a time follows the roll calendar", () => {
    expect(esContractAt(Date.parse("2026-11-20T15:00:00Z") / 1000)).toBe("ESZ2026");
    expect(esContractAt(Date.parse("2026-12-13T22:59:00Z") / 1000)).toBe("ESZ2026");
    expect(esContractAt(Date.parse("2026-12-13T23:00:00Z") / 1000)).toBe("ESH2027");
    expect(esContractAt(Date.parse("2026-09-01T15:00:00Z") / 1000)).toBe("ESU2026");
  });
  test("node on a December candle +63.75; September +131.50; March unchanged", () => {
    expect(nodeDisplayPrice(6898, Date.parse("2026-11-20T15:00:00Z") / 1000, now)).toBe(6961.75);
    expect(nodeDisplayPrice(7700, Date.parse("2026-09-01T15:00:00Z") / 1000, now)).toBe(7831.5);
    expect(nodeDisplayPrice(6922.25, Date.parse("2026-12-16T01:40:00Z") / 1000, now)).toBe(6922.25);
  });
});
