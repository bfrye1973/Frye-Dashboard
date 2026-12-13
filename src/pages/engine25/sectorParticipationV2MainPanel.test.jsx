// Main dashboard 11-sector panel = v2 cards with old-card fallback (owner Dec 13). Synthetic data only.
import React from "react";
import fs from "fs";
import path from "path";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import {
  SECTOR_ORDER,
  buildPreviewModel,
  isWaitForSessionReason,
  nyseOpenAzText,
  oldCardsNote,
  tenMinuteFallbackText,
} from "./sectorParticipationV2Model";
import SectorParticipationV2Preview, { SectorPanelBody } from "./SectorParticipationV2Preview";

const DEC = Date.parse("2026-12-14T15:00:00Z");
const JUL = Date.parse("2027-07-12T15:00:00Z");

const oldData = {
  sectorBreadth: {
    tactical1h: {
      cards: SECTOR_ORDER.map((s, i) => ({ sector: i === 0 ? "tech" : s, breadth_pct: 30 + i * 4 })),
      groups: {
        available: true,
        complete: true,
        strong: ["Energy", "Utilities"],
        neutral: ["Materials"],
        weak: ["Information Technology"],
      },
    },
    regime4h: { cards: [], groups: {} },
  },
};

function v2Body() {
  return {
    ok: true,
    tf: "1h",
    candleStartUtc: "2026-12-14T16:30:00Z",
    candleEndUtc: "2026-12-14T17:30:00Z",
    status: "OK",
    sessionState: "OPEN",
    sectorCards: SECTOR_ORDER.map((s) => ({
      sector: s,
      breadth_pct: 60,
      outlook: "Bullish",
      v2: { status: "OK", metricStatus: { volumeBuyPct: "OK", breadthPct: "OK" }, volumeBuyPct: 58 },
    })),
  };
}

const body = (props) => renderToStaticMarkup(<SectorPanelBody v2Loaded legacy={oldData} nowMs={DEC} {...props} />);

test("NYSE open in Arizona follows US daylight time", () => {
  expect(nyseOpenAzText(DEC)).toBe("7:30 AM");
  expect(nyseOpenAzText(JUL)).toBe("6:30 AM");
});

test("10M fallback: fetch-failed / stale -> next regular session; other reasons in plain words", () => {
  expect(isWaitForSessionReason("V2_FETCH_FAILED")).toBe(true);
  expect(isWaitForSessionReason("V2_STALE")).toBe(true);
  expect(isWaitForSessionReason("V2_TOKEN_MISSING")).toBe(false);
  expect(tenMinuteFallbackText("V2_FETCH_FAILED", DEC)).toBe(
    "New 10-minute cards start with the next regular session (7:30 AM AZ)."
  );
  expect(tenMinuteFallbackText("V2_STALE", DEC)).toContain("next regular session");
  expect(tenMinuteFallbackText("V2_TOKEN_MISSING", DEC)).toBe(
    "New 10-minute cards not available: The server has no read token for the v2 cards yet."
  );
  const html = body({ tab: "10M", embedded: true, model: buildPreviewModel({ ok: false, reason: "V2_FETCH_FAILED" }) });
  expect(html).toContain("next regular session (7:30 AM AZ)");
  expect(html).not.toContain("PREVIEW");
});

test("1H fallback (embedded): old tactical1h cards, old grouping as Strong / Mixed / Weak, grey note", () => {
  const model = buildPreviewModel({ ok: false, reason: "V2_TOKEN_MISSING" });
  const html = body({ tab: "1H", embedded: true, model });
  expect(html).toContain('data-testid="v1-fallback-1h"');
  expect(html).toContain(oldCardsNote("V2_TOKEN_MISSING"));
  expect(html).toContain("Old cards — new cards not available yet (the server has no read token for the v2 cards yet)");
  expect(html).toContain("STRONG (2)");
  expect(html).toContain("MIXED (1)");
  expect(html).toContain("WEAK (1)");
  expect(html).not.toContain("NEUTRAL (");
  expect(html).toContain("Information Technology"); // "tech" -> canonical name, like the old panel
  expect(html).not.toContain("v2-bar-vol");
  // no answer at all (network) -> still the old cards
  const none = body({ tab: "1H", embedded: true, model: buildPreviewModel(null) });
  expect(none).toContain("Old cards — new cards not available yet (no answer from the server)");
});

test("1H with v2 available (embedded): new two-bar cards, no PREVIEW wording", () => {
  const html = body({ tab: "1H", embedded: true, model: buildPreviewModel(v2Body()) });
  expect((html.match(/data-testid="v2-bar-vol"/g) || []).length).toBe(11);
  expect(html).toContain("New index cards (v2)");
  expect(html).not.toContain("PREVIEW");
  expect(html).not.toContain("Old cards");
});

test("preview page (not embedded) keeps its own behavior: no old-card fallback", () => {
  const html = body({ tab: "1H", embedded: false, model: buildPreviewModel({ ok: false, reason: "V2_STALE" }) });
  expect(html).toContain("PREVIEW — new index cards (v2)");
  expect(html).toContain("New 1H cards not available");
  expect(html).not.toContain("Old cards");
});

test("4H / EOD unchanged in embedded mode (old NEUTRAL label)", () => {
  const data = {
    sectorBreadth: {
      regime4h: {
        cards: SECTOR_ORDER.map((s) => ({ sector: s, breadth_pct: 40 })),
        groups: { available: true, complete: true, strong: [], neutral: ["Energy"], weak: [] },
      },
    },
  };
  const html = renderToStaticMarkup(<SectorPanelBody tab="4H" embedded legacy={data} v2Loaded model={null} />);
  expect(html).toContain("NEUTRAL (1)");
});

test("embedded component: no banner or page wrapper, panel title kept, default tab 1H", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <SectorParticipationV2Preview embedded dashboardData={oldData} />
    </MemoryRouter>
  );
  expect(html).toContain('data-testid="sector-panel-embedded"');
  expect(html).toContain("PARTICIPATION");
  expect(html).not.toContain("INDEX SECTOR CARDS");
  expect(html).not.toContain("LIVE MARKET X-RAY");
  expect(html).toContain('data-tab="1H" data-active="1"');
  expect(html).toContain('data-tab="10M" data-active="0"');
  const page = renderToStaticMarkup(
    <MemoryRouter>
      <SectorParticipationV2Preview />
    </MemoryRouter>
  );
  expect(page).toContain("INDEX SECTOR CARDS");
  expect(page).toContain('data-tab="10M" data-active="1"');
});

test("main page uses the embedded v2 panel in place of the old 11-sector section", () => {
  const src = fs.readFileSync(path.join(__dirname, "Engine25MarketXrayPreview.jsx"), "utf8");
  expect(src).toContain("<SectorParticipationV2Preview embedded dashboardData={data} />");
  expect(src).not.toContain("canonical sector grouping is incomplete for {sectorTimeframe}");
  expect(src).toContain("OPEN ALL 11 SECTORS");
});
