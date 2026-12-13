// #837 Index Sector Cards v2 preview — synthetic data only (no market data in this repo).
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  SECTOR_ORDER,
  BAR_COLORS,
  barColor,
  buildPreviewModel,
  candleRangeAz,
  metricReading,
  sectorGroup,
} from "./sectorParticipationV2Model";
import { V2Bars, LegacyBars } from "./SectorParticipationV2Preview";

const ms = (o = {}) => ({
  stocksUpPct: "OK",
  volumeBuyPct: "OK",
  breadthPct: "OK",
  ...o,
});

function card(sector, o = {}) {
  return {
    sector,
    breadth_pct: 60,
    momentum_pct: 52,
    stocksScanned: 100,
    stocksWithVolume: 80,
    outlook: "Neutral",
    ...o,
    v2: {
      status: "OK",
      statusReasons: [],
      metricStatus: ms(),
      stocksUpPct: 52,
      volumeBuyPct: 50,
      unusualVolume: 7,
      coveragePct: 80,
      ...(o.v2 || {}),
    },
  };
}

function body(overrides = {}) {
  return {
    ok: true,
    tf: "10m",
    asOfUtc: "2026-12-14T17:31:00Z",
    candleStartUtc: "2026-12-14T17:20:00Z",
    candleEndUtc: "2026-12-14T17:30:00Z",
    status: "OK",
    sessionState: "OPEN",
    sectorCards: SECTOR_ORDER.map((s) => card(s, overrides[s] || {})),
  };
}

test("bar colors: green >= 55, red <= 45, yellow between, grey for null", () => {
  expect(barColor(55)).toBe(BAR_COLORS.green);
  expect(barColor(54.4)).toBe(BAR_COLORS.yellow);
  expect(barColor(45.5)).toBe(BAR_COLORS.yellow);
  expect(barColor(45)).toBe(BAR_COLORS.red);
  expect(barColor(0)).toBe(BAR_COLORS.red);
  expect(barColor(null)).toBe(BAR_COLORS.grey);
  expect(barColor(undefined)).toBe(BAR_COLORS.grey);
  expect(barColor("")).toBe(BAR_COLORS.grey);
});

test("F1: bar color uses the same rounded value the label shows", () => {
  expect(barColor(54.6)).toBe(BAR_COLORS.green);
  expect(barColor(54.4)).toBe(BAR_COLORS.yellow);
  expect(barColor(45.4)).toBe(BAR_COLORS.red);
  expect(barColor(45.6)).toBe(BAR_COLORS.yellow);
  const m = buildPreviewModel(body({ Energy: { breadth_pct: 45.4, v2: { volumeBuyPct: 54.6 } } }));
  const e = m.sectors.find((s) => s.name === "Energy");
  expect(e.label).toBe("VOL 55% · H/L 45%");
  expect(barColor(e.vol.value)).toBe(BAR_COLORS.green);
  expect(barColor(e.hl.value)).toBe(BAR_COLORS.red);
});

test("F2: DEGRADED sector -> thin / degraded list with grey name; OK Neutral with a THIN metric stays mixed", () => {
  expect(sectorGroup(card("X", { outlook: "Bullish", v2: { status: "DEGRADED" } }))).toBe("thin");
  const m = buildPreviewModel(
    body({
      Energy: { outlook: "Bearish", v2: { status: "DEGRADED", statusReasons: ["LOW_COVERAGE"] } },
      Utilities: { outlook: "Neutral", v2: { metricStatus: ms({ stocksUpPct: "THIN", breadthPct: "NO_EVENTS" }) } },
    })
  );
  expect(m.groups.thin).toEqual(["Energy"]);
  expect(m.groups.weak).toEqual([]);
  expect(m.groups.mixed).toContain("Utilities");
  const energy = m.sectors.find((s) => s.name === "Energy");
  expect(energy.nameColor).toBe(BAR_COLORS.grey);
  const html = renderToStaticMarkup(<V2Bars model={m} />);
  expect(html).toContain("THIN / DEGRADED DATA (1)");
});

test("VOL = v2.volumeBuyPct, H/L = breadth_pct; NO_EVENTS / UNAVAILABLE are null, never 50 or 0", () => {
  const m = buildPreviewModel(
    body({
      Materials: { breadth_pct: 50, v2: { metricStatus: ms({ breadthPct: "NO_EVENTS" }), volumeBuyPct: 67 } },
      Energy: { breadth_pct: null, v2: { status: "UNAVAILABLE", volumeBuyPct: null } },
      Utilities: { breadth_pct: 0, v2: { volumeBuyPct: 0 } },
    })
  );
  expect(m.ok).toBe(true);
  const by = Object.fromEntries(m.sectors.map((s) => [s.name, s]));
  expect(by["Information Technology"].label).toBe("VOL 50% · H/L 60%");
  expect(by.Materials.vol.value).toBe(67);
  expect(by.Materials.hl.value).toBeNull();
  expect(by.Materials.hl.note).toBe("no events");
  expect(by.Materials.label).toBe("VOL 67% · H/L —");
  expect(by.Materials.noEvents).toEqual(["breadthPct"]);
  expect(by.Energy.vol.value).toBeNull();
  expect(by.Energy.hl.value).toBeNull();
  // A real 0 % stays 0 %.
  expect(by.Utilities.vol.value).toBe(0);
  expect(by.Utilities.label).toBe("VOL 0% · H/L 0%");
});

test("groups from the card's own outlook; THIN / UNAVAILABLE -> thin data", () => {
  expect(sectorGroup(card("X", { outlook: "Bullish" }))).toBe("strong");
  expect(sectorGroup(card("X", { outlook: "Bearish" }))).toBe("weak");
  expect(sectorGroup(card("X", { outlook: "Neutral" }))).toBe("mixed");
  expect(sectorGroup(card("X", { outlook: "Bullish", v2: { status: "THIN" } }))).toBe("thin");
  expect(sectorGroup(card("X", { outlook: "Bearish", v2: { status: "UNAVAILABLE" } }))).toBe("thin");
  expect(sectorGroup({ sector: "X", outlook: "Bullish" })).toBe("thin");
  const m = buildPreviewModel(
    body({
      Energy: { outlook: "Bullish" },
      Utilities: { outlook: "Bearish" },
      Financials: { outlook: "Bullish", v2: { status: "THIN" } },
    })
  );
  expect(m.groups.strong).toEqual(["Energy"]);
  expect(m.groups.weak).toEqual(["Utilities"]);
  expect(m.groups.thin).toEqual(["Financials"]);
  expect(m.groups.mixed).toHaveLength(8);
});

test("1h names are canonical and in the live panel's order", () => {
  const b = body();
  b.sectorCards = [...b.sectorCards].reverse();
  b.sectorCards.find((c) => c.sector === "Information Technology").sector = "tech";
  b.sectorCards.find((c) => c.sector === "Health Care").sector = "Healthcare";
  const m = buildPreviewModel(b);
  expect(m.sectors.map((s) => s.name)).toEqual([...SECTOR_ORDER]);
  expect(m.sectors.every((s) => s.present)).toBe(true);
});

test("ok:false shows the reason in plain words; no response is not a reading", () => {
  const a = buildPreviewModel({ ok: false, tf: "10m", reason: "V2_TOKEN_MISSING" });
  expect(a.ok).toBe(false);
  expect(a.reason).toBe("V2_TOKEN_MISSING");
  expect(a.reasonText).toMatch(/read token/);
  expect(buildPreviewModel(null).reason).toBe("NO_RESPONSE");
  expect(buildPreviewModel({ ok: false, reason: "SOMETHING_NEW" }).reasonText).toMatch(/not available/);
  expect(buildPreviewModel({ ok: false, reason: "HTTP_404" }).reasonText).toMatch(/not deployed/);
  expect(buildPreviewModel({ ok: false, reason: "HTTP_502" }).reasonText).toMatch(/502/);
});

test("candle time in Arizona", () => {
  expect(candleRangeAz("2026-12-11T17:20:00Z", "2026-12-11T17:30:00Z")).toBe("12/11 10:20–10:30 AM AZ");
  expect(candleRangeAz("2026-12-11T16:30:00Z", "2026-12-11T17:30:00Z")).toBe("12/11 9:30–10:30 AM AZ");
  expect(candleRangeAz("2026-12-11T18:30:00Z", "2026-12-11T19:30:00Z")).toBe("12/11 11:30 AM–12:30 PM AZ");
  expect(candleRangeAz(null, null)).toBe("—");
  // F3: no start -> end time only, no broken date
  expect(candleRangeAz(null, "2026-12-11T17:00:00Z")).toBe("to 10:00 AM AZ");
  expect(candleRangeAz("junk", "2026-12-11T17:00:00Z")).toBe("to 10:00 AM AZ");
  expect(candleRangeAz("2026-12-11T16:50:00Z", null)).toBe("—");
});

test("metricReading without metricStatus uses the value", () => {
  expect(metricReading({ v2: { status: "OK" }, breadth_pct: 61 }, (c) => c.breadth_pct, "breadthPct").value).toBe(61);
});

test("V2Bars renders two bars per sector, header and the four lists", () => {
  const m = buildPreviewModel(body({ Energy: { outlook: "Bullish", v2: { volumeBuyPct: 67 }, breadth_pct: 56 } }));
  const html = renderToStaticMarkup(<V2Bars model={m} />);
  expect(html).toContain("PREVIEW — new index cards (v2)");
  expect(html).toContain("12/14 10:20–10:30 AM AZ");
  expect(html).toContain("OPEN");
  expect((html.match(/data-testid="v2-bar-vol"/g) || []).length).toBe(11);
  expect((html.match(/data-testid="v2-bar-hl"/g) || []).length).toBe(11);
  expect(html).toContain('title="Energy: VOL 67% · H/L 56%"');
  for (const label of ["STRONG (1)", "MIXED (10)", "WEAK (0)", "THIN / DEGRADED DATA (0)"]) expect(html).toContain(label);
  for (const word of [/\bbuy\b/i, /\bsell\b/i, /\blong\b/i, /\bshort\b/i, /\bGO\b/]) expect(html).not.toMatch(word);
});

test("LegacyBars (4H / EOD) shows existing data like the live panel", () => {
  const data = {
    sectorBreadth: {
      regime4h: {
        cards: SECTOR_ORDER.map((s) => ({ sector: s, breadth_pct: 40 })),
        groups: { available: true, complete: true, strong: ["Energy"], neutral: [], weak: ["Utilities"] },
      },
    },
    participationArtifact: { participation: { sectorParticipation: { eod: { cards: [] } } } },
  };
  const h4 = renderToStaticMarkup(<LegacyBars data={data} tf="4H" />);
  expect(h4).toContain("STRONG (1)");
  expect(h4).toContain("NEUTRAL (0)");
  expect(h4).toContain("WEAK (1)");
  const eod = renderToStaticMarkup(<LegacyBars data={data} tf="EOD" />);
  expect(eod).toContain("UNAVAILABLE");
});
