import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import fs from "fs";
import path from "path";
import { EngineLearningListView, EngineLearningDetailView, learningUrl, statusColor, fmtWhen, groupEngines } from "./EngineLearningPage";
import { parseBlocks } from "./MiniMarkdown";

// Synthetic data only.
const list = {
  engines: [
    { id: "engine1-learner", name: "Engine 1 Learner", role: "Daily zone lessons.", status: "OK", lastRunAt: "2099-03-04", latestSummary: "2099-03-04", openProposals: 2 },
    { id: "engine28-coach", name: "Engine 28 Coach", role: "Strategy learning.", status: "NOT LEARNING YET", reason: "Coach has not started.", lastRunAt: null, latestSummary: "Coach has not started.", openProposals: 0 },
    { id: "engine22-trade-learning", name: "Engine 22 Trade Learning", role: "Log.", status: "ERROR", reason: "bad JSON", lastRunAt: null, openProposals: 0 },
  ],
};

const detail = {
  engine: {
    id: "engine1-learner",
    name: "Engine 1 Learner",
    role: "Daily zone lessons.",
    doing: "Runs once a day after the ES close.",
    status: "OK",
    lastRunAt: "2099-03-04",
    lastRunBasis: "date of the latest entry",
    latest: { title: "2099-03-04", date: "2099-03-04", markdown: "## 2099-03-04\n- Midline error **1.5** pts\n\n| a | b |\n|---|---|\n| 1 | 2 |" },
    recent: [{ title: "2099-03-03", date: "2099-03-03", markdown: "## 2099-03-03\nquiet day" }],
    proposals: { label: "Auto lessons waiting for owner review", items: ["Lesson A1 [AUTO 2099-03-04, pending owner review] — edge too far"] },
    facts: [{ label: "Owner lessons on file", value: 7 }],
    source: { type: "githubDoc", path: "docs/engine1/LEARNING_LOG.md", from: "github-main" },
  },
};

const wrap = (el) => renderToStaticMarkup(<StaticRouter location="/engine-learning">{el}</StaticRouter>);

test("list: header, one bordered panel per engine, status colours and review count", () => {
  const view = wrap(<EngineLearningListView data={list} />);
  expect(view).toContain("ENGINE LEARNING");
  expect(view).toContain("What every engine learned, and what it&#x27;s doing now");
  expect(view).toContain('data-engine="engine1-learner"');
  expect(view).toContain('href="/engine-learning/engine28-coach"');
  expect(view).toContain("2 for review");
  expect(view).toContain("NOT LEARNING YET");
  expect(view).toContain("Coach has not started.");
  expect(view).toContain("1px solid #22c55e"); // OK = green
  expect(view).toContain("1px solid #f97316"); // not learning = orange
  expect(view).toContain("1px solid #ef4444"); // error = red
});

test("detail: doing now, last run, latest markdown, recent, proposals, facts", () => {
  const view = wrap(<EngineLearningDetailView data={detail} />);
  expect(view).toContain("Runs once a day after the ES close.");
  expect(view).toContain("Last run 2099-03-04");
  expect(view).toContain("<strong");
  expect(view).toContain("1.5");
  expect(view).toContain("<table");
  expect(view).toContain('data-entry="2099-03-03"');
  expect(view).toContain("Auto lessons waiting for owner review (1)");
  expect(view).toContain("Lesson A1");
  expect(view).toContain("Owner lessons on file:");
  expect(view).toContain("docs/engine1/LEARNING_LOG.md (github-main)");
});

test("detail: NO DATA YET shows the reason; error state", () => {
  const d = JSON.parse(JSON.stringify(detail));
  Object.assign(d.engine, { status: "NO DATA YET", reason: "No entries yet.", latest: null, recent: [], proposals: { label: "x", items: [] } });
  const view = wrap(<EngineLearningDetailView data={d} />);
  expect(view).toContain("Why NO DATA YET");
  expect(view).toContain("No entries yet.");
  expect(view).toContain("Nothing waiting.");
  expect(wrap(<EngineLearningDetailView data={null} error="HTTP 404" />)).toContain("Could not load this engine: HTTP 404");
});

test("markdown never injects raw HTML", () => {
  const view = wrap(<EngineLearningDetailView data={{ engine: { ...detail.engine, latest: { title: "x", markdown: "<script>alert(1)</script> **ok**" } } }} />);
  expect(view).not.toContain("<script>");
  expect(view).toContain("&lt;script&gt;");
  expect(parseBlocks("# h\n- a\n- b\n\ntext").map((b) => b.type)).toEqual(["heading", "list", "p"]);
});

test("helpers", () => {
  expect(learningUrl("", "https://x/")).toBe("https://x/api/v1/learning/engines");
  expect(learningUrl("engine1-learner", "https://x")).toBe("https://x/api/v1/learning/engines/engine1-learner");
  expect(statusColor("OK")).toBe("#22c55e");
  expect(statusColor("STALE")).toBe("#f97316");
  expect(statusColor("ERROR")).toBe("#ef4444");
  expect(fmtWhen("2099-03-04")).toBe("2099-03-04");
  expect(fmtWhen(null)).toBe("—");
});

test("sidebar puts LEARNING right after Review and App routes it", () => {
  const shell = fs.readFileSync(path.join(__dirname, "../../components/RedlineAppShell.jsx"), "utf8");
  const r = shell.indexOf('label: "Daily Trade Review", href: "/daily-trade-review"');
  const l = shell.indexOf('label: "Engine Learning", href: "/engine-learning"');
  expect(r).toBeGreaterThan(0);
  expect(l).toBeGreaterThan(r);
  expect(shell.slice(r, l).split("\n").length).toBe(2);
  expect(shell).toContain('short: "Learning"');
  expect(shell).toContain('type === "learning"');
  const app = fs.readFileSync(path.join(__dirname, "../../App.js"), "utf8");
  expect(app).toContain('path="/engine-learning"');
  expect(app).toContain('path="/engine-learning/:engineId"');
  expect(app).toContain('import("./pages/learning/EngineLearningPage")');
});

const grouped = {
  groups: [
    { id: "zones", label: "Zones (Engines 1, 2, 18)" },
    { id: "priceAction", label: "Price action (Engine 3)" },
    { id: "volume", label: "Volume (Engine 4)" },
    { id: "waves", label: "Waves (Engine 22)" },
    { id: "strategy", label: "Strategy & trades (Engines 6, 28, AMD)" },
  ],
  engines: [
    { id: "engine28-backtester", group: "strategy", name: "Engine 28 Backtester", role: "Backtests.", status: "OK", lastRunAt: "2099-03-04", latestSummary: "row", openProposals: 0 },
    { id: "engine1-learner", group: "zones", name: "Engine 1 Learner", role: "Zones.", status: "OK", lastRunAt: "2099-03-04", openProposals: 0 },
    { id: "engine1-analyst", group: "zones", name: "Engine 1 Analyst", role: "Keeper.", status: "NOT LEARNING YET", reason: "No log file of its own yet.", openProposals: 0 },
    { id: "mystery", group: "nope", name: "Mystery bot", role: "?", status: "NOT LEARNING YET", reason: "x", openProposals: 0 },
  ],
};

test("groups: headings in backend order, empty groups dropped, unknown group under Other", () => {
  const g = groupEngines(grouped.engines, grouped.groups);
  expect(g.map((x) => x.id)).toEqual(["zones", "strategy", "other"]);
  expect(g[0].engines.map((e) => e.id)).toEqual(["engine1-learner", "engine1-analyst"]);
  const view = wrap(<EngineLearningListView data={grouped} />);
  expect(view).toContain('data-group="zones"');
  expect(view).toContain("Zones (Engines 1, 2, 18)");
  expect(view).toContain("Strategy &amp; trades (Engines 6, 28, AMD)");
  expect(view).toContain("Other");
  expect(view).not.toContain('data-group="volume"');
  expect(view.indexOf('data-engine="engine1-analyst"')).toBeLessThan(view.indexOf('data-engine="engine28-backtester"'));
  expect(view).toContain("No log file of its own yet.");
});

test("groups: no groups from the backend -> one flat grid, no headings (as before)", () => {
  const g = groupEngines(list.engines, undefined);
  expect(g).toHaveLength(1);
  expect(g[0].label).toBe(null);
  const view = wrap(<EngineLearningListView data={list} />);
  expect(view).toContain('data-group="all"');
  expect(view).not.toContain("Other");
});

test("markdown: lone table rows (backtest index entry) render as a table with no head and never hang", () => {
  const row = "| 2099-03-04 | Question? | Answer in plain words. | #1 |";
  expect(parseBlocks(row)).toEqual([{ type: "table", head: null, rows: [["2099-03-04", "Question?", "Answer in plain words.", "#1"]] }]);
  expect(parseBlocks(`${row}\n| 2099-03-03 | Q2 | A2 | #2 |`)[0].rows).toHaveLength(2);
  const view = wrap(<EngineLearningDetailView data={{ engine: { ...detail.engine, latest: { title: row, date: "2099-03-04", markdown: row } } }} />);
  expect(view).toContain("Answer in plain words.");
  expect(view).toContain("<table");
});
