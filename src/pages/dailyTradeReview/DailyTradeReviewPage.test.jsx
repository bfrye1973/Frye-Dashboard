import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import fs from "fs";
import path from "path";
import { DailyTradeReviewView, refusalText, reviewUrl, fmtPts, fmtMoney } from "./DailyTradeReviewPage";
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

test("Missed section shows Engine 8 refusal with the open-trade guard, out-of-zone flag and tracked trades", () => {
  const view = markup(fixture);
  expect(view).toMatch(/data-missed="08:16".*?SHORT.*?Engine 8 refused · Open trade guard \(LONG @ 1,000\.00 still open\)/);
  expect(view).toMatch(/data-missed="08:16".*?in zone/);
  expect(view).toMatch(/data-missed="08:46".*?out of zone · location detected/);
  expect(view).toContain('data-tracked="MISSED-SYN-1"');
  expect(view).not.toContain('data-missed="20:01"'); // filled approval is not "missed"
});

test("Engine 3 flips window and the timeline with flags", () => {
  const view = markup(fixture);
  expect(view).toContain('data-flip-window="08:10-08:31"');
  expect(view).toContain("08:10 L→S 08:16 · 08:19 S→L 08:31");
  expect(view).toMatch(/data-episode="08:16".*?APPROVED.*?Engine 8.*?not filled.*?E3 flip/);
  expect(view).toMatch(/data-episode="20:01".*?filled/);
  expect(view).toContain("Lessons (Coach)");
  expect(view).toContain("Coming in phase 2");
});

test("empty, weekend and error states", () => {
  const empty = clone(fixture);
  empty.tradesTaken = [];
  empty.approvals = [];
  empty.trackedNotExecuted = [];
  empty.episodes = [];
  empty.engine3Flips = { flips: [], windows: [], windowMinutes: 30 };
  const view = markup(empty);
  expect(view).toContain("No Strategy 1 PAPER trades opened or closed in this session.");
  expect(view).toContain("Every Engine 6 approval in this session was filled.");
  expect(view).toContain("No Engine 3 flips.");
  const weekend = clone(empty);
  weekend.session.tradingDay = false;
  expect(markup(weekend)).toContain("No ES session on this date (weekend).");
  expect(markup(null, { error: "BAD_DATE" })).toContain("Could not load the review: BAD_DATE");
});

test("helpers", () => {
  expect(reviewUrl("2099-03-03", "https://x")).toBe("https://x/api/v1/daily-trade-review?date=2099-03-03");
  expect(reviewUrl("", "https://x")).toBe("https://x/api/v1/daily-trade-review");
  expect(fmtPts(-12.5)).toBe("-12.5");
  expect(fmtMoney(-60)).toBe("-$60");
  expect(refusalText({ refusedBy: "engine7", refusalRootCause: "ENGINE7_SIZE_ZERO", engine8Blockers: [] })).toBe("Engine 7: engine7 size zero");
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
