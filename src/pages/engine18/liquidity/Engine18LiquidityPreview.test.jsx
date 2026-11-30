import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { buildLineSpecs, collectAirPockets, bookBadge, levelCard, styleForState } from "./liquidityIndicatorModel";
import { CHECKPOINTS, buildIllustrativeCandles } from "./engine18LiquidityFixture";
import LiquidityLevelCard from "./LiquidityLevelCard";
import Engine18LiquidityPreviewPage from "./Engine18LiquidityPreviewPage";

jest.mock("lightweight-charts", () => ({
  createChart: () => {
    throw new Error("no canvas in test env");
  },
}));

const cp = (time) => CHECKPOINTS.find((c) => c.time === time);

test("renders exactly the snapshot lines (13:00: 7000 & 7150 buy, 7200 & 7211 sell), no re-picking", () => {
  const m = buildLineSpecs(cp("13:00"));
  expect(m.specs.map((s) => `${s.side} ${s.price}`)).toEqual(["BUY 7000", "BUY 7150", "SELL 7200", "SELL 7211"]);
  expect(m.ruleViolation).toBeNull();
  const s7200 = m.specs.find((s) => s.price === 7200);
  expect(s7200.strength).toBe(3);
  expect(s7200.width).toBeGreaterThan(m.specs.find((s) => s.price === 7211).width);
});

test("state styles: held solid, flipped dashed, broken hidden, last seen grey", () => {
  expect(styleForState("SWEPT_AND_HELD", "BUY").dash).toEqual([]);
  expect(styleForState("FLIPPED", "BUY").dash.length).toBeGreaterThan(0);
  expect(styleForState("BROKEN", "SELL").hidden).toBe(true);
  expect(styleForState("LAST_SEEN", "SELL").color).toMatch(/150, 150, 150/);
});

test("zero lines is valid; more than 2 per side is flagged, not silently trimmed", () => {
  expect(buildLineSpecs({ lines: [] }).empty).toBe(true);
  const many = { lines: [7000, 7010, 7020].map((p) => ({ side: "BUY", price: p, sources: ["A", "B"] })) };
  const m = buildLineSpecs(many);
  expect(m.specs).toHaveLength(3);
  expect(m.ruleViolation).toMatch(/max 2/);
});

test("air pockets are collected and de-duplicated; book badge only when book data exists", () => {
  expect(collectAirPockets(cp("10:30"))).toEqual([{ lo: 7075, hi: 7077.5 }, { lo: 7083.75, hi: 7088.75 }]);
  expect(bookBadge(cp("13:00"))).toBeNull();
  expect(bookBadge({ bookQuality: { label: "DIAGNOSTIC_NOT_VERIFIED", exactMatchPct: 0, overlapTolerantPct: 96 } }))
    .toBe("Order book: not verified · exact match 0% · overlap-tolerant 96%");
});

test("level card shows sources, defense history, zones and the full-body close invalidation", () => {
  const lvl = cp("13:00").lines.find((l) => l.price === 7211);
  const html = renderToStaticMarkup(<LiquidityLevelCard level={lvl} />);
  expect(html).toMatch(/SELL 7211/);
  expect(html).toMatch(/PROVEN \+ PROFILE/);
  expect(html).toMatch(/NEG 7190.25-7234.75/);
  expect(html).toMatch(/full-body candle close above 7211/);
  expect(levelCard(cp("11:00").lines.find((l) => l.price === 7100)).state).toMatch(/flipped \(was sweep reclaimed resistance\)/);
});

test("illustrative candles are deterministic and stop at each checkpoint (point-in-time)", () => {
  const a = buildIllustrativeCandles();
  const b = buildIllustrativeCandles();
  expect(a).toEqual(b);
  expect(a.length).toBe(450);
  expect(Math.min(...a.map((x) => x.low))).toBeLessThan(6990);
});

test("preview page renders checkpoint buttons and the line list; clicking a line opens its card", () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const div = document.createElement("div");
  document.body.appendChild(div);
  const root = createRoot(div);
  act(() => root.render(<Engine18LiquidityPreviewPage />));
  expect(div.textContent).toMatch(/not the LIVE chart/);
  const btn = (re) => [...div.querySelectorAll("button")].find((b) => re.test(b.textContent));
  act(() => btn(/^10:30$/).dispatchEvent(new MouseEvent("click", { bubbles: true })));
  expect(btn(/BUY 7059.5/)).toBeTruthy();
  act(() => btn(/BUY 7059.5/).dispatchEvent(new MouseEvent("click", { bubbles: true })));
  expect(div.querySelector('[data-testid="e18-level-card"]').textContent).toMatch(/flipped/);
  act(() => root.unmount());
  div.remove();
});
