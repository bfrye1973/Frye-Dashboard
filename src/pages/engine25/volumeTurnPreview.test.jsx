// Engine 25 Volume Turn preview — synthetic data only (no market data in this repo).
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import fs from "fs";
import path from "path";
import {
  FORBIDDEN_WORDS,
  azTime,
  barsForAzDate,
  buildTurnWatch,
  markerLines,
  markersAt,
  toChartMarkers,
} from "./volumeTurnPreviewModel";
import { TurnWatchStrip, ShadowLabel, MarkerLegend } from "./VolumeTurnPreview";

const NOW = Date.parse("2026-12-14T18:05:00Z"); // 11:05 AM AZ

// Shape of GET /live/engine25-volume-turn (synthetic numbers).
function body(status, extra = {}) {
  return { ok: true, shadowOnly: true, evidenceOnly: true, date: "2026-12-14", state: { status, v2: { status: "OK" }, ...extra }, markers: [] };
}
const SEQ_STATUS = {
  read: "NONE",
  v2Status: "OK",
  sourceTimestamp: "2026-12-14T18:00:00Z",
  freshness: "FRESH",
  oneHourWeakening: { active: true, direction: "BUYERS_FADING", side: "TOP", sinceCandleUtc: "2026-12-14T17:20:00Z", pointsTowards50: 12, metric: "stocksUpPct", from: 72, to: 60 },
  tenMinBurst: { active: true, candleUtc: "2026-12-14T17:50:00Z", unusualVolumeX: 3.64, flipDirection: "TO_SELLERS", flipMetric: "volumeBuyPct", flipMetrics: ["rvolDirectionalPct", "volumeBuyPct"] },
  sequence: { state: "BURST_AFTER_WEAKENING", wrongOrder: false },
};
const MARKERS = [
  { type: "WEAKENING_START", key: "W", candleStartUtc: "2026-12-14T17:20:00Z", candleEndUtc: "2026-12-14T17:30:00Z", availableAtUtc: "2026-12-14T17:31:30Z", direction: "BUYERS_FADING", side: "TOP",
    numbers: { metric: "stocksUpPct", from: 72, to: 60, pointsTowards50: 12, spanMinutes: 120 } },
  { type: "BURST", key: "B", candleStartUtc: "2026-12-14T17:50:00Z", candleEndUtc: "2026-12-14T18:00:00Z", availableAtUtc: "2026-12-14T18:01:30Z", direction: "TO_SELLERS", side: "TOP",
    numbers: { unusualVolume: 40, unusualVolumeX: 3.64, priorMedian: 11, flipMetrics: ["volumeBuyPct"] } },
  { type: "SEQUENCE_COMPLETE", key: "S", candleStartUtc: "2026-12-14T17:50:00Z", candleEndUtc: "2026-12-14T18:00:00Z", availableAtUtc: "2026-12-14T18:01:30Z", direction: "TO_SELLERS", side: "TOP",
    numbers: { unusualVolumeX: 3.64, minutesAfterWeaken: 30 } },
];

test("Arizona times", () => {
  expect(azTime("2026-12-14T17:20:00Z")).toBe("10:20 AM");
  expect(azTime(null)).toBe("—");
});

test("Turn Watch: sequence complete in plain language", () => {
  const m = buildTurnWatch(body(SEQ_STATUS), NOW);
  expect(m.tone).toBe("alert");
  expect(m.weakening.text).toBe("1H buyers fading since 10:20 AM AZ");
  expect(m.weakening.detail).toBe("12.0 pts toward 50 (stocks up 72.0% → 60.0%)");
  expect(m.burst.text).toBe("10M burst at 10:50 AM AZ — unusual volume 3.6x normal");
  expect(m.burst.detail).toContain("sellers' side");
  expect(m.sequence.text).toBe("Sequence complete: 1H weakened first, then the 10M burst");
  expect(m.freshness).toBe("10M candle ending 11:00 AM AZ");
  expect(JSON.stringify(m)).not.toMatch(FORBIDDEN_WORDS);
});

test("Turn Watch: waiting, wrong order, stale, v2 unavailable, closed, missing", () => {
  const waiting = buildTurnWatch(body({ ...SEQ_STATUS, tenMinBurst: { active: false }, sequence: { state: "WEAKENING", wrongOrder: false } }), NOW);
  expect(waiting.sequence.text).toBe("1H weakening — waiting for a 10M burst");
  expect(waiting.tone).toBe("watch");
  const wrong = buildTurnWatch(body({ ...SEQ_STATUS, tenMinBurst: { active: false }, sequence: { state: "WEAKENING", wrongOrder: true } }), NOW);
  expect(wrong.sequence.text).toContain("wrong order");
  const stale = buildTurnWatch(body({ ...SEQ_STATUS, sourceTimestamp: "2026-12-14T17:00:00Z" }), NOW);
  expect(stale.freshness).toContain("STALE");
  const un = buildTurnWatch(body({ read: "V2_UNAVAILABLE", reason: "V2_TOKEN_MISSING" }), NOW);
  expect(un.tone).toBe("warn");
  expect(un.headline).toContain("v2 cards unavailable");
  expect(un.headline).toContain("old cards");
  expect(buildTurnWatch(body({ read: "SESSION_CLOSED" }), NOW).headline).toContain("closed");
  expect(buildTurnWatch({ ok: false, reason: "STATE_NOT_FOUND" }, NOW).headline).toContain("state not found");
  expect(buildTurnWatch(null, NOW).tone).toBe("muted");
  for (const m of [waiting, wrong, stale, un]) expect(JSON.stringify(m)).not.toMatch(FORBIDDEN_WORDS);
});

test("chart markers: gray dot, arrow, distinct sequence mark; only on known candles", () => {
  const t1720 = Date.parse("2026-12-14T17:20:00Z") / 1000;
  const t1750 = Date.parse("2026-12-14T17:50:00Z") / 1000;
  const cm = toChartMarkers(MARKERS);
  expect(cm.map((m) => m.shape)).toEqual(["circle", "arrowDown", "square"]);
  expect(cm[0]).toMatchObject({ time: t1720, color: "#9ca3af" });
  expect(cm[1]).toMatchObject({ time: t1750, position: "aboveBar" });
  expect(cm[2].text).toBe("SEQ");
  const up = toChartMarkers([{ ...MARKERS[1], direction: "TO_BUYERS" }]);
  expect(up[0]).toMatchObject({ shape: "arrowUp", position: "belowBar" });
  expect(toChartMarkers(MARKERS, new Set([t1720]))).toHaveLength(1);
  expect(toChartMarkers([{ type: "OTHER", candleStartUtc: "2026-12-14T17:20:00Z" }])).toHaveLength(0);
});

test("hover lines carry the numbers in Arizona time", () => {
  const t1750 = Date.parse("2026-12-14T17:50:00Z") / 1000;
  const at = markersAt(MARKERS, t1750);
  expect(at.map((m) => m.type)).toEqual(["BURST", "SEQUENCE_COMPLETE"]);
  const b = markerLines(at[0]);
  expect(b[1]).toBe("Candle 10:50 AM–11:00 AM AZ, known at 11:01 AM AZ");
  expect(b[2]).toContain("3.6x normal");
  expect(markerLines(MARKERS[0])[2]).toContain("72.0% → 60.0%");
  expect(markerLines(at[1])[2]).toContain("30 min after");
  expect(JSON.stringify(MARKERS.map(markerLines))).not.toMatch(FORBIDDEN_WORDS);
});

test("day view keeps only candles of that Arizona date", () => {
  const bars = [
    { time: Date.parse("2026-12-14T06:50:00Z") / 1000 }, // Dec 13 11:50 PM AZ
    { time: Date.parse("2026-12-14T07:00:00Z") / 1000 }, // Dec 14 0:00 AZ
    { time: Date.parse("2026-12-14T17:50:00Z") / 1000 },
  ];
  expect(barsForAzDate(bars, "2026-12-14")).toHaveLength(2);
});

test("strip renders with the SHADOW label and no trade words", () => {
  const html = renderToStaticMarkup(<TurnWatchStrip model={buildTurnWatch(body(SEQ_STATUS), NOW)} />);
  expect(html).toContain("TURN WATCH");
  expect(html).toContain("SHADOW — evidence only");
  expect(html).toContain("Sequence complete");
  expect(html.replace(/<[^>]+>/g, " ")).not.toMatch(FORBIDDEN_WORDS);
  expect(renderToStaticMarkup(<ShadowLabel />)).toContain("SHADOW — evidence only");
  expect(renderToStaticMarkup(<MarkerLegend />)).toContain("1H weakening start");
});

test("preview only: own route, live main page and live chart untouched", () => {
  const app = fs.readFileSync(path.join(__dirname, "../../App.js"), "utf8");
  expect(app).toContain('path="/engine25-volume-turn-preview"');
  const live = fs.readFileSync(path.join(__dirname, "../rows/RowChart/index.jsx"), "utf8");
  // Live chart: Volume Turn appears only behind the preview flag (owner Dec 14 2026, preview first).
  const gated = live.match(/<Engine25VolumeTurnOverlay[\s\S]*?\/>/g) || [];
  expect(gated).toHaveLength(1);
  expect(gated[0]).toMatch(/visible=\{\s*volumeTurnOverlayFlag &&/);
  const model = fs.readFileSync(path.join(__dirname, "../rows/RowChart/volumeTurnOverlayModel.js"), "utf8");
  expect(model).toContain("export const VOLUME_TURN_OVERLAY_LIVE = false;");
  const xray = fs.readFileSync(path.join(__dirname, "Engine25MarketXrayPreview.jsx"), "utf8");
  expect(xray).not.toContain("VolumeTurn");
});

// ---------------------------------------------------------------- review fixes
import { markersForAzDate, sequenceReasonText } from "./volumeTurnPreviewModel";

test("sequence unavailable shows the reason, not 'No 1H weakening'", () => {
  const m = buildTurnWatch(body({ ...SEQ_STATUS, sequenceStatus: { status: "UNAVAILABLE", reason: "ES_BARS_MISSING" },
    oneHourWeakening: null, tenMinBurst: null, sequence: null }), NOW);
  expect(m.weakening.text).toBe("Sequence unavailable (ES candles missing)");
  expect(m.sequence.text).toBe("Sequence unavailable (ES candles missing)");
  expect(JSON.stringify(m)).not.toContain("No 1H weakening");
  expect(m.tone).toBe("stale");
  expect(sequenceReasonText("ES_BARS_STALE")).toBe("ES candles not updating");
  const ok = buildTurnWatch(body({ ...SEQ_STATUS, sequenceStatus: { status: "OK" } }), NOW);
  expect(ok.sequence.active).toBe(true);
});

test("stale greys out the alert colours, not only the text", () => {
  const routeStale = { ...body(SEQ_STATUS), status: "STALE" };
  const m = buildTurnWatch(routeStale, NOW);
  expect(m.stale).toBe(true);
  expect(m.tone).toBe("stale");
  expect(m.freshness).toContain("STALE");
  const html = renderToStaticMarkup(<TurnWatchStrip model={m} />);
  expect(html).toContain('data-stale="true"');
  expect(html).toContain("grayscale(1)");
  expect(html).not.toContain("3px solid #fbbf24"); // no gold alert border when stale
  expect(html).not.toContain("3px solid #f97316");
  const fresh = renderToStaticMarkup(<TurnWatchStrip model={buildTurnWatch(body(SEQ_STATUS), NOW)} />);
  expect(fresh).toContain('data-stale="false"');
  expect(fresh).toContain("3px solid #fbbf24");
});

test("marker count only counts markers of the selected date", () => {
  const other = { ...MARKERS[0], key: "Y", candleStartUtc: "2026-12-11T17:20:00Z" };
  expect(markersForAzDate([...MARKERS, other], "2026-12-14")).toHaveLength(3);
  expect(markersForAzDate([...MARKERS, other], "2026-12-11")).toHaveLength(1);
  const src = fs.readFileSync(path.join(__dirname, "VolumeTurnPreview.jsx"), "utf8");
  expect(src).toContain("markersForAzDate(");
});
