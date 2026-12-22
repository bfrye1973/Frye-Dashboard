import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import fs from "fs";
import path from "path";
import { TraderViewView } from "./TraderViewPage";
import live from "./fixtures/live-2026-11-24T0018Z.traderView.v1.json";
import v7Preview from "./fixtures/preview-engine3v7-live.synthetic.traderView.v1.json";

const clone = (x) => JSON.parse(JSON.stringify(x));
const markup = (data, extra = {}) => renderToStaticMarkup(<TraderViewView data={data} {...extra} />);

test("live sample renders NO_TRADE from Engine 6 and the pipeline as given", () => {
  const view = markup(live);
  expect(view).toContain('data-verdict="NO_TRADE"');
  expect(view).toContain("NO TRADE — WAITING");
  expect(view).toContain("Engine 6: stand down.");
  // pipeline statuses are copied from the contract, in order
  const pipe = [...view.matchAll(/data-pipe="(\w+)".*?data-status="(\w+)"/g)].map((m) => `${m[1]}:${m[2]}`);
  expect(pipe).toEqual(["location:READY", "reaction:WAITING", "participation:WAITING", "permission:BLOCKED"]);
  // market direction chip replaces the old Bias chip
  expect(view).toContain("Market direction");
  expect(view).toContain("N · Neutral · 58.52");
  expect(view).not.toContain("Short watch");
  expect(view).toContain("SHORT (watch only)");
});

test("Engine 3 shows canonical answer with timeframes as evidence only", () => {
  const view = markup(live);
  expect(view).toContain("No reaction yet");
  expect(view).toContain("Timeframe evidence only");
  expect(view).toContain("Pushing higher");
});

test("Engine 4 shadow number is tagged Shadow; legacy ratio only in details", () => {
  const view = markup(live);
  expect(view).toMatch(/5-min vs normal<span class="tv-chip tv-chip--SHADOW"/);
  expect(view).toContain("Legacy bar-to-bar ratio (details only)");
});

test("Engine 22 far-level warning and market card titled groups", () => {
  const view = markup(live);
  expect(view).toContain("more than 5% from price");
  expect(view).toContain("ES price trend (ES Master lights)");
  expect(view).toContain("Market breadth (whole-market internals)");
});

test("PAPER_ALLOWED renders the allowed verdict from the contract", () => {
  const d = clone(live);
  d.verdict = { state: "PAPER_ALLOWED", label: "PAPER ALLOWED", plainEnglish: "Engine 6: paper allowed.", source: "Engine 6" };
  d.pipeline[3].status = "READY";
  const view = markup(d);
  expect(view).toContain('data-verdict="PAPER_ALLOWED"');
  expect(view).toContain("tv-verdict--allowed");
  expect(view).toContain("PAPER ALLOWED");
});

test("STALE shows the warning banner and STALE badge", () => {
  const d = clone(live);
  d.freshness.status = "STALE";
  const view = markup(d);
  expect(view).toContain('role="alert"');
  expect(view).toContain("tv-chip--STALE");
});

test("missing engines render UNAVAILABLE cards without crashing", () => {
  const d = clone(live);
  delete d.sections.reaction;
  d.sections.structure = null;
  // backend contract shape for a missing engine
  d.sections.permission = { ...d.sections.permission, status: "INFO", state: "UNAVAILABLE", label: "Unavailable", facts: [] };
  d.marketDirection = { state: "UNAVAILABLE" };
  const view = markup(d);
  const unavailable = view.match(/data-status="UNAVAILABLE"/g) || [];
  expect(unavailable.length).toBeGreaterThanOrEqual(3);
  expect(view).toContain("Unavailable — this engine");
});

test("no data: loading and unavailable states", () => {
  expect(markup(null, { loading: true })).toContain("Loading Trader View");
  expect(markup(null, { err: "HTTP 410" })).toContain("Trader View unavailable: HTTP 410");
});

test("last-good data stays visible when a refresh fails", () => {
  const view = markup(live, { err: "HTTP 502" });
  expect(view).toContain("Showing the last good reading");
  expect(view).toContain("NO TRADE — WAITING");
});

test("phone layout rules exist at the shell breakpoints", () => {
  const css = fs.readFileSync(path.join(__dirname, "traderView.css"), "utf8");
  expect(css).toMatch(/@media \(max-width: 720px\)[\s\S]*\.tv-cards \{ grid-template-columns: 1fr; \}/);
  expect(css).toMatch(/@media \(max-width: 980px\)/);
  expect(css).toMatch(/min-height: 44px/);
});

test("frontend never calls any endpoint but trader-view and has no inline colors", () => {
  const dir = __dirname;
  const src = ["TraderViewPage.jsx", "TraderComponents.jsx"].map((f) => fs.readFileSync(path.join(dir, f), "utf8")).join("\n");
  const hook = fs.readFileSync(path.join(dir, "../../hooks/useTraderView.js"), "utf8");
  expect(src).not.toMatch(/fetch\(/);
  expect(hook).toMatch(/\/api\/v1\/trader-view\?symbol=/);
  expect(hook).not.toMatch(/dashboard-snapshot|market-meter/);
  expect(src).not.toMatch(/#[0-9a-fA-F]{3,6}\b/);
});

test("mock mode labels the badge SAMPLE, never LIVE", () => {
  const view = markup(live, { mock: true });
  expect(view).toContain("tv-chip--SAMPLE");
  expect(view).not.toContain("tv-chip--LIVE");
  expect(markup(live)).toContain("tv-chip--LIVE");
});

test("Engine 22 research facts get a Research tag, authorized facts do not", () => {
  const d = clone(live);
  d.sections.structure = {
    ...d.sections.structure,
    state: "RECONCILIATION_PENDING",
    label: "Authorized count and owner research disagree — reconciliation pending",
    facts: [
      { label: "Authorized Micro", value: "C DOWN" },
      { label: "Micro (research)", value: "W1 UP candidate (unconfirmed)" },
      { label: "Count status", value: "RECONCILIATION_PENDING" },
    ],
  };
  const view = markup(d);
  expect(view).toMatch(/Micro<span class="tv-chip tv-chip--RESEARCH"/);
  expect(view).not.toMatch(/Authorized Micro<span class="tv-chip tv-chip--RESEARCH"/);
  expect(view).toContain("Reconciliation pending");
});

test("compact mode (docked on the Chart) adds tv--compact", () => {
  expect(markup(live, { compact: true })).toContain('class="tv tv--compact"');
  expect(markup(live)).not.toContain("tv--compact");
});

test("Chart page: Trader View panel is an Indicators toggle (default on), centered, under the dropdown", () => {
  const chart = fs.readFileSync(path.join(__dirname, "../rows/RowChart/index.jsx"), "utf8");
  expect(chart).toMatch(/visible=\{showAdvancedPanels && state\.engine17Timeline/);
  expect(chart).toMatch(/<Engine26ImbalanceWatchCard\s+visible=\{\s+showAdvancedPanels &&/);
  expect(chart).toMatch(/<Engine23BehaviorCard\s+visible=\{\s+showAdvancedPanels &&/);
  expect(chart).toMatch(/visible=\{showAdvancedPanels && state\.engine17Badges/);
  expect(chart).toMatch(/<TraderViewChartPanel\s+visible=\{!showAdvancedPanels/);
  expect(chart).toMatch(/const showAdvancedPanels = !state\.traderViewPanel;/);
  // must be declared after the chart state exists (a TDZ crash took the Chart page down on the preview)
  expect(chart.indexOf("const showAdvancedPanels")).toBeGreaterThan(chart.indexOf("const [state, setState] = useState("));
  expect((chart.match(/traderViewPanel: true/g) || []).length).toBe(2); // default + reset
  expect(chart).not.toMatch(/aria-label="Engine panels"/); // old top-right switch removed
  const toolbar = fs.readFileSync(path.join(__dirname, "../rows/RowChart/IndicatorsToolbar.jsx"), "utf8");
  expect(toolbar).toMatch(/checked=\{!!traderViewPanel\}/);
  expect(toolbar).toMatch(/zIndex: 300/);
  const panel = fs.readFileSync(path.join(__dirname, "../rows/RowChart/overlays/TraderViewChartPanel.jsx"), "utf8");
  expect(panel).toMatch(/left: "50%"/);
  expect(panel).toMatch(/translateX\(-50%\)/);
});


test("open trade: TRADE TAKEN headline, trade checklist, STAND DOWN chips", () => {
  const data = JSON.parse(JSON.stringify(live));
  data.verdict = { state: "IN_TRADE", label: "TRADE TAKEN — LONG 3 MES", plainEnglish: "Nov 30 8:01 PM AZ · from 7,352.00", source: "Engine 6" };
  data.checklistTitle = "Trade in progress";
  data.checklist = [{ step: 1, label: "Trade taken: LONG 3 MES @ 7,352.00", done: true, source: "Engine 8" }];
  data.sections.reaction = { ...data.sections.reaction, status: "STAND_DOWN", label: "Stand down — in trade" };
  data.pipeline = data.pipeline.map((p) => (p.key === "reaction" ? { ...p, status: "STAND_DOWN" } : p));
  const html = renderToStaticMarkup(<TraderViewView data={data} />);
  expect(html).toContain("TRADE TAKEN — LONG 3 MES");
  expect(html).toContain("tv-verdict--intrade");
  expect(html).toContain("Trade in progress");
  expect(html).toContain("STAND DOWN");
  expect(html).toContain("Stand down — in trade");
});

/* ---------- Engine 3 v7 live preview (synthetic contract from backend buildTraderView) ---------- */

test("Engine 3 v7 live: v7 / v8 / v7-gate cards in plain words; old Engine 3 and 4 behind a toggle", () => {
  const view = markup(v7Preview, { mock: true });
  expect(view).toContain("Engine 3 v7 (live) · Price reaction");
  expect(view).toContain("Engine 4 v8 (live) · Volume");
  expect(view).toContain("Engine 6 · Permission (v7 gate)");
  expect(view).toContain("Sellers hold the midline (3 10m defenses) — SHORT, grade A, entry OK, waiting for volume.");
  expect(view).toContain("Sellers&#x27; volume on 1 bar (1.4× normal)");
  expect(view).toContain("Stand down — Engine 4 not confirmed.");
  expect(view).toContain("Show old Engine 3 (v5)");
  expect(view).toContain("Show old Engine 4");
  expect(view).toContain("Reaction confirms: Engine 3 v7 (SHORT A, entry OK)");
  expect(view).not.toContain("Timeframe evidence only");
  expect(view).toContain("Preview: SYNTHETIC preview");
  // top bar: v7's zone and v7's price
  expect(view).toMatch(/Active zone<\/div><div class="tv-value tv-mono">7,360.00–7,400.00</);
  expect(view).toContain('<div class="tv-price tv-mono">7,384.50</div>');
});

test("v5 contract (v7 off) keeps the original card titles", () => {
  const view = markup(live);
  expect(view).toContain("Engine 3 · Price reaction");
  expect(view).not.toContain("Engine 3 v7 (live)");
  expect(view).not.toContain("Show old Engine 3");
});

test("New Engine 3 line shows when the backend sends it, and not otherwise", () => {
  const withNext = { ...live, engine3Next: { role: "SHADOW", state: "GO_LONG", text: "New Engine 3 (shadow): GO LONG — held break since 10:35 AZ · entry OK" } };
  const html = renderToStaticMarkup(<TraderViewView data={withNext} />);
  expect(html).toContain("New Engine 3 (shadow): GO LONG");
  expect(renderToStaticMarkup(<TraderViewView data={live} />)).not.toContain("New Engine 3");
});

/* ---------- New Engine 3 live (owner Dec 11): the Engine 3 card is the new engine ---------- */

test("New Engine 3 live: card title, plain words, old v5 behind a toggle, Engine 6 without the v7 label", () => {
  const data = JSON.parse(JSON.stringify(v7Preview));
  data.sections.reaction = { ...data.sections.reaction, engine3Version: "next", sourceEngine: "Engine 3 (new)", status: "WAITING",
    label: "Neutral: negotiation at the midline", plainEnglish: "Negotiation at the midline: a big move is likely soon. Price is 0.50 pts above the midline 7011.00.",
    facts: [{ label: "Who is winning", value: "Nobody (NEUTRAL)" }, { label: "Engine 22", value: "0.786 at 7010.25, 0.75 pts from the midline" }],
    details: { zone: "6988.00–7034.00, midline 7011.00, buffer 6.90 (ABOVE side)" } };
  data.sections.permission = { ...data.sections.permission, sourceEngine: "Engine 6" };
  const view = markup(data, { mock: true });
  expect(view).toContain("Engine 3 (new, live) · Who is winning the midline");
  expect(view).toContain("Neutral: negotiation at the midline");
  expect(view).toContain("0.786 at 7010.25, 0.75 pts from the midline");
  expect(view).toContain("Show old Engine 3 (v5)");
  expect(view).toContain("Engine 6 · Permission");
  expect(view).not.toContain("Engine 6 · Permission (v7 gate)");
  expect(view).not.toContain("Timeframe evidence only");
});

test("Engine 3 chip shows the GO words when sent (owner Dec 11 12:19)", () => {
  const data = JSON.parse(JSON.stringify(v7Preview));
  data.sections.reaction = { ...data.sections.reaction, engine3Version: "next", status: "WAITING", chipText: "GO SHORT · entry waits" };
  data.pipeline = data.pipeline.map((p) => (p.key === "reaction" ? { ...p, status: "WAITING", chipText: "GO SHORT · entry waits" } : p));
  const view = markup(data, { mock: true });
  expect(view.split("GO SHORT · entry waits").length - 1).toBe(2);
});

// Engine 3 v8 card (owner Dec 19): the AI's reason runs across the whole card; the cage draws as a checklist.
describe("Engine 3 v8 card layout", () => {
  const { isWideFact, TraderCage } = require("./TraderComponents");
  test("a long fact or wide:true spans the card", () => {
    expect(isWideFact({ label: "AI says", value: "x".repeat(120) })).toBe(true);
    expect(isWideFact({ label: "Call", value: "WAIT" })).toBe(false);
    expect(isWideFact({ label: "AI says", value: "short", wide: true })).toBe(true);
  });
  test("cage rows show the mark, the lock and the side it blocks", () => {
    const html = renderToStaticMarkup(<TraderCage rows={[{ lock: "Not against the running move", mark: "\u00bd", blocks: "blocks SHORT" }, { lock: "Fresh data", mark: "\u2713", blocks: "ok" }]} />);
    expect(html).toContain('data-testid="tv-cage"');
    expect(html).toContain("blocks SHORT");
    expect(html).toContain("tv-cage-mark--ok");
  });
});
