/* eslint-disable testing-library/no-unnecessary-act -- plain react-dom act (no Testing Library here) */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import fs from "fs";
import path from "path";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import DailyTradeReviewPage, { DailyTradeReviewView, refusalText, reviewUrl, fmtPts, fmtMoney, zoneLabel } from "./DailyTradeReviewPage";
// Synthetic fixture, generated from the backend's synthetic test fixture (no market data).
import fixture from "./fixtures/synthetic-2099-03-03.dailyTradeReview.v1.json";

const clone = (x) => JSON.parse(JSON.stringify(x));
const markup = (data, extra = {}) => renderToStaticMarkup(<DailyTradeReviewView data={data} date={data?.date} {...extra} />);

test("summary tiles show trades, win/loss, actual/total points, MES $, approvals, not filled, flips", () => {
  const view = markup(fixture);
  expect(view).toContain('data-page="daily-trade-review"');
  expect(view).toMatch(/data-tile="trades".*?>1</);
  expect(view).toMatch(/data-tile="winloss".*?1 \/ 0/);
  expect(view).toContain("+69 / +194");
  expect(view).toContain("+$970");
  expect(view).toMatch(/data-tile="approvals".*?>3</);
  expect(view).toMatch(/data-tile="notfilled".*?>2</);
  expect(view).toMatch(/data-tile="flips".*?>2</);
  expect(view).toContain("PAPER · display only");
});

test("Trades Taken lists entry and each exit with the owner adjustment flag", () => {
  const view = markup(fixture);
  expect(view).toContain("2099-03-02 20:01");
  expect(view).toContain("3 MES @ 1,000.00");
  expect(view).toMatch(/data-exit="P1".*?1,069\.00.*?owner adjustment.*?\+69/);
  expect(view).toMatch(/data-exit="P2".*?1,062\.50.*?owner adjustment.*?\+62\.5/);
  expect(view).toMatch(/data-exit="P3".*?1,062\.50/);
  expect(view).toContain("WIN");
});

test("Missed section: one row per approval run, Engine 8 open-trade guard, zone, tracked refusal not listed twice", () => {
  const view = markup(fixture);
  expect(view).toMatch(/data-missed="08:16".*?08:16–08:19.*?SHORT.*?Approved \(2 cycles\).*?Engine 8 refused · Open trade guard \(LONG @ 1,000\.00 still open\)/);
  expect(view).toMatch(/data-missed="08:16".*?Tracked in the journal as MISSED-SYN-0816.*?in zone/);
  expect(view).not.toContain('data-tracked="MISSED-SYN-0816"');
  expect(view).toContain('data-tracked="MISSED-SYN-OTHER"');
  expect(view).toMatch(/data-missed="08:46".*?out of zone · 24 pts above top, band 6\.0.*?zone 990\.00–1,030\.00/);
  expect(view).not.toContain('data-missed="20:01"'); // filled approval is not "missed"
});

test("Engine 3 flips window and the timeline with flags", () => {
  const view = markup(fixture);
  expect(view).toContain('data-flip-window="08:10-08:31"');
  expect(view).toContain("08:10 L→S 08:16 · 08:22 S→L 08:31");
  expect(view).toMatch(/data-episode="08:16".*?APPROVED.*?Engine 8.*?not filled.*?E3 flip/);
  expect(view).toMatch(/data-episode="08:19".*?APPROVED.*?not filled/);
  expect(view).toMatch(/data-episode="20:01".*?filled/);
  expect(view).toContain("Lessons (Coach)");
  expect(view).toContain("Coming in phase 2");
});

test("empty states: no approvals, no Replay data, all filled, weekend, error", () => {
  const empty = clone(fixture);
  empty.tradesTaken = [];
  empty.approvals = [];
  empty.trackedNotExecuted = [];
  empty.episodes = [];
  empty.engine3Flips = { flips: [], windows: [], windowMinutes: 30 };
  let view = markup(empty);
  expect(view).toContain("No Strategy 1 PAPER trades opened or closed in this session.");
  expect(view).toContain("No Engine 6 approvals in this session.");
  expect(view).not.toContain("Every Engine 6 approval");
  expect(view).toContain("No Engine 3 flips.");
  empty.coverage.cyclesRead = 0;
  view = markup(empty);
  expect(view).toContain("No Replay data for this session.");
  const allFilled = clone(fixture);
  allFilled.approvals = allFilled.approvals.filter((a) => a.outcome === "FILLED");
  allFilled.trackedNotExecuted = [];
  expect(markup(allFilled)).toContain("Every Engine 6 approval in this session was filled.");
  const weekend = clone(empty);
  weekend.session.tradingDay = false;
  expect(markup(weekend)).toContain("No ES session on this date (weekend).");
  expect(markup(null, { error: "BAD_DATE" })).toContain("Could not load the review: BAD_DATE");
});

test("carried overnight trade shows no result for the day", () => {
  const d = clone(fixture);
  Object.assign(d.tradesTaken[0], { sessionStatus: "CARRIED", result: "CARRIED", totalPoints: null, actualPoints: null, dollars: null });
  Object.assign(d.summary, { closedTrades: 0, wins: 0, carriedTrades: 1, totalPoints: 0, actualPoints: 0, dollars: 0 });
  let view = markup(d);
  expect(view).toContain("Carried (open at close) · result counts on the closing day");
  expect(view).toContain("1 carried (open at close)");
  const closing = clone(fixture);
  Object.assign(closing.tradesTaken[0], { entry: { ...closing.tradesTaken[0].entry, inSession: false }, priorSessionExits: 1 });
  view = markup(closing);
  expect(view).toContain("opened in an earlier session");
  expect(view).toContain("+ 1 exit in an earlier session");
});

test("helpers", () => {
  expect(reviewUrl("2099-03-03", "https://x")).toBe("https://x/api/v1/daily-trade-review?date=2099-03-03");
  expect(reviewUrl("", "https://x")).toBe("https://x/api/v1/daily-trade-review");
  expect(fmtPts(-12.5)).toBe("-12.5");
  expect(fmtMoney(-60)).toBe("-$60");
  expect(refusalText({ refusedBy: "engine7", refusalRootCause: "ENGINE7_SIZE_ZERO", engine8Blockers: [] })).toBe("Engine 7 refused · engine7 size zero");
  expect(refusalText({ refusedBy: null, engine8Status: "READY_TO_CREATE_PAPER_ORDER", engine8Blockers: [] })).toBe("Engine 8 was ready to create paper order but no fill is in the journal");
  expect(refusalText({})).toBe("No refusal recorded and no fill in the journal");
  expect(zoneLabel({ zone: "UNKNOWN" })).toBe("zone unknown");
  expect(zoneLabel({ zone: "IN_ZONE", zoneCheck: { side: "INSIDE", distancePoints: 0, band: 7.99 } })).toBe("in zone");
  expect(zoneLabel({ zone: "NEAR_ZONE", zoneCheck: { side: "ABOVE", distancePoints: 4.25, band: 7.99 } })).toBe("near zone (counts as in zone) · 4.25 pts above top, band 7.99");
  expect(zoneLabel({ zone: "OUT_OF_ZONE", zoneCheck: { side: "ABOVE", distancePoints: 27.75, band: 7.99 } })).toBe("out of zone · 27.75 pts above top, band 7.99");
  expect(zoneLabel({ zone: "OUT_OF_ZONE", zoneCheck: { side: "BELOW", distancePoints: 3, band: 6 } })).toBe("out of zone · 3 pts below bottom, band 6.00");
  expect(zoneLabel({ zone: "MIXED", zoneCheck: { side: "ABOVE", distancePoints: 10, band: 6 } })).toBe("mixed zone · farthest 10 pts above top, band 6.00");
});

test("sidebar puts Daily Trade Review right after Journal and App routes it", () => {
  const shell = fs.readFileSync(path.join(__dirname, "../../components/RedlineAppShell.jsx"), "utf8");
  const j = shell.indexOf('label: "Journal", href: "/journal-full"');
  const r = shell.indexOf('label: "Daily Trade Review", href: "/daily-trade-review"');
  expect(j).toBeGreaterThan(0);
  expect(r).toBeGreaterThan(j);
  expect(shell.slice(j, r).split("\n").length).toBe(2); // next line
  const app = fs.readFileSync(path.join(__dirname, "../../App.js"), "utf8");
  expect(app).toContain('path="/daily-trade-review"');
  expect(app).toContain('import("./pages/dailyTradeReview/DailyTradeReviewPage")');
});

function deferred() {
  let resolve;
  const promise = new Promise((r) => (resolve = r));
  return { promise, resolve };
}
const reply = (body) => ({ ok: true, status: 200, json: async () => body });

test("first load: one fetch, default date filled from the backend, no second fetch", async () => {
  const calls = [];
  const fetchImpl = jest.fn(async (url) => {
    calls.push(url);
    return reply(fixture);
  });
  const el = document.createElement("div");
  const root = createRoot(el);
  await act(async () => {
    root.render(<DailyTradeReviewPage fetchImpl={fetchImpl} />);
  });
  await act(async () => {});
  expect(calls).toHaveLength(1);
  expect(calls[0]).toMatch(/daily-trade-review$/);
  expect(el.querySelector('input[type="date"]').value).toBe("2099-03-03");
  expect(el.innerHTML).toContain("+$970");
  act(() => root.unmount());
});

test("changing the date clears old data and ignores a late reply for the old date", async () => {
  const pending = {};
  const fetchImpl = jest.fn((url, opts) => {
    const d = deferred();
    pending[url.split("date=")[1] || "default"] = { ...d, opts };
    return d.promise;
  });
  window.history.replaceState({}, "", "/daily-trade-review?date=2099-03-02");
  const el = document.createElement("div");
  const root = createRoot(el);
  await act(async () => {
    root.render(<DailyTradeReviewPage fetchImpl={fetchImpl} />);
  });
  const input = el.querySelector('input[type="date"]');
  // pick a new date before the first reply arrives
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
    setter.call(input, "2099-03-03");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect(pending["2099-03-02"].opts.signal.aborted).toBe(true);
  const old = clone(fixture);
  old.summary.dollars = 12345;
  await act(async () => {
    pending["2099-03-02"].resolve(reply(old));
  });
  expect(el.innerHTML).not.toContain("12,345");
  expect(el.innerHTML).toContain("Loading");
  await act(async () => {
    pending["2099-03-03"].resolve(reply(fixture));
  });
  expect(el.innerHTML).toContain("+$970");
  act(() => root.unmount());
  window.history.replaceState({}, "", "/");
});
