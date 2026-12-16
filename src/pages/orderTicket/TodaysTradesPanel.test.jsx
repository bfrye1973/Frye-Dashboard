/* eslint-disable testing-library/no-unnecessary-act -- plain react-dom act (no Testing Library here) */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import fs from "fs";
import path from "path";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import TodaysTradesPanel, { TodaysTradesView, closedText, summaryText } from "./TodaysTradesPanel";
// Synthetic fixture built by the backend's ownerTrades.js from synthetic fills (no real fills).
import fixture from "./fixtures/synthetic-2099-03-04.ownerFills.json";

global.IS_REACT_ACT_ENVIRONMENT = true;
const clone = (x) => JSON.parse(JSON.stringify(x));
const markup = (data, extra = {}) => renderToStaticMarkup(<TodaysTradesView data={data} account="LIVE" {...extra} />);

test("summary line: trades, W/L, net points and net $", () => {
  expect(summaryText(fixture.summary)).toBe("3 trades · 1W 2L · +0.25 pts · +$1.25 · 1 still open");
  expect(summaryText({ trades: 3, wins: 1, losses: 2, flat: 0, netPoints: -6.5, netUsd: -32.5, openQty: 0 })).toBe("3 trades · 1W 2L · −6.5 pts · −$32.50");
});

test("how it closed: stop, target, market, other, open", () => {
  expect(closedText({ closedBy: "STOP", exitPrice: 6986.5 })).toBe("Stopped out at 6,986.50");
  expect(closedText({ closedBy: "TARGET", exitPrice: 7010 })).toBe("Target hit at 7,010.00");
  expect(closedText({ closedBy: "MANUAL_CLOSE", exitPrice: 7000.25 })).toBe("Closed at market at 7,000.25");
  expect(closedText({ closedBy: "OTHER", exitPrice: 7000 })).toBe("Closed at 7,000.00");
  expect(closedText({ open: true })).toBe("Still open");
});

test("table: one row per round trip, coloured by result; raw fills collapsed", () => {
  const view = markup(fixture);
  expect(view).toContain('data-panel="todays-trades"');
  expect((view.match(/data-trade="/g) || []).length).toBe(4);
  expect(view).toMatch(/data-trade="LOSS".*?Stopped out at 996\.50.*?−\$17\.50/);
  expect(view).toMatch(/data-trade="WIN".*?Target hit at 1,004\.00.*?\+\$30\.00/);
  expect(view).toMatch(/data-trade="OPEN".*?Still open/);
  expect(view).toContain("Show raw fills (6)");
  expect(view).not.toContain("data-fills");
  expect(view).not.toContain("data-warn");
});

test("recorded-only answer shows a warning with the reason", () => {
  const d = clone(fixture); d.source = "RECORDED_ONLY"; d.reason = "IRONBEAM_TIMEOUT";
  expect(markup(d)).toMatch(/data-warn="recorded-only".*?IRONBEAM_TIMEOUT/);
});

test("no order buttons in this panel (read-only)", () => {
  const src = fs.readFileSync(path.join(__dirname, "TodaysTradesPanel.jsx"), "utf8");
  expect(src).not.toMatch(/method:\s*"(POST|PUT|DELETE)"/);
  expect(src).not.toMatch(/\/(order|cancel|close-position|move-stop|edit-order|protect-position)/);
  const view = markup(fixture);
  expect(view).not.toMatch(/Cancel|CLOSE POSITION|Move|SEND/);
});

test("panel reads GET /fills for LIVE first, then DEMO on toggle, and refreshes every 15 s", async () => {
  jest.useFakeTimers();
  const calls = [];
  const call = jest.fn(async (p) => { calls.push(p); return fixture; });
  const el = document.createElement("div");
  document.body.appendChild(el);
  const root = createRoot(el);
  await act(async () => { root.render(<TodaysTradesPanel call={call} />); });
  expect(calls[0]).toBe("/fills?account=LIVE");
  expect(el.textContent).toContain("Today's trades — LIVE");
  expect(el.textContent).toContain("3 trades · 1W 2L");
  await act(async () => { jest.advanceTimersByTime(15000); });
  expect(calls.filter((c) => c === "/fills?account=LIVE").length).toBe(2);
  const demo = [...el.querySelectorAll("button")].find((b) => b.textContent === "DEMO");
  await act(async () => { demo.click(); });
  expect(calls[calls.length - 1]).toBe("/fills?account=DEMO");
  await act(async () => { root.unmount(); });
  jest.useRealTimers();
});
