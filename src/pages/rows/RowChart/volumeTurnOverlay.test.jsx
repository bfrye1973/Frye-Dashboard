// Engine 25 Volume Turn chart toggle (PREVIEW, shadow) — synthetic data only.
// Uses react-dom roots directly (no Testing Library), so its lint rules do not apply here.
/* eslint-disable testing-library/no-unnecessary-act, testing-library/render-result-naming-convention */
import React, { act } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createRoot } from "react-dom/client";
import fs from "fs";
import path from "path";
import { FORBIDDEN_WORDS } from "../../engine25/volumeTurnPreviewModel";
import {
  MAX_HISTORY_DATES,
  VOLUME_TURN_OVERLAY_LIVE,
  azDatesInRange,
  historyDatesToFetch,
  isFinishedMarker,
  mergeMarkers,
  overlayChartMarkers,
  overlayMarkerLines,
  overlayStatus,
  volumeTurnOverlayEnabled,
} from "./volumeTurnOverlayModel";
import Engine25VolumeTurnOverlay from "./overlays/Engine25VolumeTurnOverlay";
import IndicatorsToolbar from "./IndicatorsToolbar";

global.IS_REACT_ACT_ENVIRONMENT = true;

const NOW = Date.parse("2026-12-14T18:05:00Z"); // Mon 11:05 AM AZ
const sec = (iso) => Date.parse(iso) / 1000;

const MARKERS = [
  { type: "WEAKENING_START", key: "W", candleStartUtc: "2026-12-14T17:20:00Z", candleEndUtc: "2026-12-14T17:30:00Z", availableAtUtc: "2026-12-14T17:31:30Z", direction: "BUYERS_FADING",
    numbers: { metric: "stocksUpPct", from: 72, to: 60, pointsTowards50: 12, spanMinutes: 120 } },
  { type: "BURST", key: "B", candleStartUtc: "2026-12-14T17:50:00Z", candleEndUtc: "2026-12-14T18:00:00Z", availableAtUtc: "2026-12-14T18:01:30Z", direction: "TO_SELLERS",
    session: "REGULAR", source: "STOCK_CARDS_V2",
    numbers: { unusualVolume: 40, unusualVolumeX: 3.64, priorMedian: 11, flipMetrics: ["volumeBuyPct"] } },
  { type: "SEQUENCE_COMPLETE", key: "S", candleStartUtc: "2026-12-14T17:50:00Z", candleEndUtc: "2026-12-14T18:00:00Z", availableAtUtc: "2026-12-14T18:01:30Z", direction: "TO_SELLERS",
    numbers: { unusualVolumeX: 3.64, minutesAfterWeaken: 30 } },
  // Candle still forming at NOW (ends 18:10Z): must not be drawn.
  { type: "BURST", key: "OPEN", candleStartUtc: "2026-12-14T18:00:00Z", candleEndUtc: "2026-12-14T18:10:00Z", direction: "TO_BUYERS", numbers: {} },
];
const BARS = ["17:20", "17:30", "17:40", "17:50", "18:00"].map((hm) => ({ time: sec(`2026-12-14T${hm}:00Z`), open: 1, high: 2, low: 0, close: 1 }));

describe("feature flag", () => {
  test("off by default in production (no URL param, no env, live const false)", () => {
    expect(VOLUME_TURN_OVERLAY_LIVE).toBe(false);
    expect(volumeTurnOverlayEnabled({ search: "", env: undefined })).toBe(false);
    expect(volumeTurnOverlayEnabled({ search: "?symbol=ES&tf=10m", env: "" })).toBe(false);
    expect(volumeTurnOverlayEnabled({ search: "?volumeTurnOverlay=0" })).toBe(false);
  });
  test("on with ?volumeTurnOverlay=1, the env flag, or the live constant", () => {
    expect(volumeTurnOverlayEnabled({ search: "?symbol=ES&tf=10m&volumeTurnOverlay=1" })).toBe(true);
    expect(volumeTurnOverlayEnabled({ search: "", env: "1" })).toBe(true);
    expect(volumeTurnOverlayEnabled({ search: "", live: true })).toBe(true);
  });
});

describe("marker mapping", () => {
  test("finished candles only; markers sit at the candle start time", () => {
    expect(isFinishedMarker(MARKERS[0], NOW)).toBe(true);
    expect(isFinishedMarker(MARKERS[3], NOW)).toBe(false);
    expect(isFinishedMarker({ ...MARKERS[0], availableAtUtc: "2026-12-14T18:30:00Z" }, NOW)).toBe(false);
    const out = overlayChartMarkers(MARKERS, BARS, NOW);
    expect(out.map((m) => m.time)).toEqual([sec("2026-12-14T17:20:00Z"), sec("2026-12-14T17:50:00Z"), sec("2026-12-14T17:50:00Z")]);
    expect(out[0]).toMatchObject({ shape: "circle", color: "#9ca3af", position: "aboveBar" });
    expect(out.find((m) => m.shape === "arrowDown")).toMatchObject({ color: "#ef4444", position: "aboveBar" });
    expect(out.find((m) => m.shape === "square")).toMatchObject({ text: "SEQ", color: "#fbbf24" });
  });
  test("markers without a candle on the chart are dropped; ms bar times tolerated", () => {
    expect(overlayChartMarkers(MARKERS, BARS.slice(0, 2), NOW)).toHaveLength(1);
    const msBars = BARS.map((b) => ({ ...b, time: b.time * 1000 }));
    expect(overlayChartMarkers(MARKERS, msBars, NOW)).toHaveLength(3);
    expect(overlayChartMarkers(null, BARS, NOW)).toEqual([]);
  });
  test("merge counts each marker once", () => {
    expect(mergeMarkers(MARKERS, MARKERS.slice(0, 2), [null, { type: "BURST" }])).toHaveLength(4);
  });
  test("hover shows session / source when present and tolerates absence", () => {
    const withExtra = overlayMarkerLines(MARKERS[1]);
    expect(withExtra[withExtra.length - 1]).toBe("Session: regular session · Source: stock cards v2");
    const plain = overlayMarkerLines(MARKERS[0]);
    expect(plain.join(" ")).not.toMatch(/Session|Source/);
    expect(overlayMarkerLines({ ...MARKERS[0], session: "OVERNIGHT", source: "INDEX_FUTURES" }).pop())
      .toBe("Session: overnight · Source: index futures");
    expect(withExtra[1]).toMatch(/10:50 AM–11:00 AM AZ/);
  });
});

describe("visible days (bounded history fetch)", () => {
  test("dates in range, newest first", () => {
    expect(azDatesInRange(sec("2026-12-10T15:00:00Z"), sec("2026-12-12T20:00:00Z"))).toEqual(["2026-12-12", "2026-12-11", "2026-12-10"]);
    expect(azDatesInRange(5, 1)).toEqual([]);
  });
  test("excludes today and Saturdays, at most MAX_HISTORY_DATES", () => {
    const d = historyDatesToFetch(sec("2026-12-01T15:00:00Z"), sec("2026-12-14T18:00:00Z"), NOW);
    expect(d).not.toContain("2026-12-14");
    expect(d).not.toContain("2026-12-12"); // Saturday
    expect(d.length).toBeLessThanOrEqual(MAX_HISTORY_DATES);
    expect(d[0]).toBe("2026-12-13");
  });
});

describe("status: never 'no turn' when unknown", () => {
  const ok = (status, extra = {}) => ({ ok: true, status: "OK", state: { status }, markers: [], ...extra });
  test.each([
    ["STALE body", ok({ read: "NONE", sourceTimestamp: "2026-12-14T18:00:00Z" }, { status: "STALE" })],
    ["SESSION_CLOSED", ok({ read: "SESSION_CLOSED" })],
    ["V2_UNAVAILABLE", ok({ read: "V2_UNAVAILABLE" })],
    ["sequence UNAVAILABLE", ok({ read: "NONE", sourceTimestamp: "2026-12-14T18:00:00Z", sequenceStatus: { status: "UNAVAILABLE", reason: "ES_BARS_STALE" } })],
    ["old reading", ok({ read: "NONE", sourceTimestamp: "2026-12-14T17:00:00Z" })],
    ["fetch failed", { ok: false, reason: "BACKEND_UNREACHABLE" }],
    ["loading", null],
  ])("%s -> unknown", (_n, body) => {
    const s = overlayStatus(body, NOW);
    expect(s.known).toBe(false);
    expect(s.text).toMatch(/unknown/);
    expect(s.text).not.toMatch(/no turn/i);
    expect(s.text).not.toMatch(FORBIDDEN_WORDS);
  });
  test("fresh reading -> known, Arizona time", () => {
    const s = overlayStatus(ok({ read: "NONE", sourceTimestamp: "2026-12-14T18:00:00Z", freshness: "FRESH" }), NOW);
    expect(s).toEqual({ known: true, text: "Today: updated to the 10M candle ending 11:00 AM AZ" });
  });
});

describe("OFF state", () => {
  let fetchSpy;
  beforeEach(() => {
    fetchSpy = jest.fn(() => Promise.resolve({ json: () => Promise.resolve({ ok: true, markers: [] }) }));
    global.fetch = fetchSpy;
  });

  test("overlay OFF renders nothing, fetches nothing, draws nothing", () => {
    const series = { setMarkers: jest.fn() };
    const chart = { subscribeCrosshairMove: jest.fn(), timeScale: jest.fn() };
    const el = document.createElement("div");
    const root = createRoot(el);
    act(() => {
      root.render(<Engine25VolumeTurnOverlay visible={false} timeframe="10m" chart={chart} priceSeries={series} chartReady bars={BARS} />);
    });
    expect(el.innerHTML).toBe("");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(series.setMarkers).not.toHaveBeenCalled();
    expect(chart.subscribeCrosshairMove).not.toHaveBeenCalled();
    expect(chart.timeScale).not.toHaveBeenCalled();
    act(() => root.unmount());
  });

  test("menu: no Volume Turn toggle unless the preview flag is on", () => {
    const off = renderToStaticMarkup(<IndicatorsToolbar onChange={() => {}} />);
    expect(off).not.toMatch(/Volume Turn/);
    expect(off).toMatch(/Market Health Timeline/);
    const on = renderToStaticMarkup(<IndicatorsToolbar volumeTurnOverlayFlag onChange={() => {}} />);
    expect(on).toMatch(/Volume Turn \(shadow\)/);
    // OFF by default even when the flag shows the toggle.
    expect(on).toMatch(/<input type="checkbox"\/> Volume Turn \(shadow\)/);
  });

  test("RowChart draws the overlay only with flag AND toggle AND ES; default state OFF", () => {
    const src = fs.readFileSync(path.join(__dirname, "index.jsx"), "utf8");
    expect(src).toMatch(/volumeTurnOverlayFlag &&\s*!!state\.engine25VolumeTurn &&\s*normalizeSymbol\(state\.symbol\) === "ES"/);
    expect(src).toMatch(/engine25VolumeTurn: false,/); // reset
  });
});

describe("ON (preview)", () => {
  test("draws finished markers on the price series and clears them when turned OFF", async () => {
    const current = { ok: true, status: "OK", state: { status: { read: "NONE", sourceTimestamp: "2026-12-14T18:00:00Z", freshness: "FRESH" } }, markers: MARKERS.slice(0, 3) };
    global.fetch = jest.fn(() => Promise.resolve({ json: () => Promise.resolve(current) }));
    const nowSpy = jest.spyOn(Date, "now").mockReturnValue(NOW);
    const series = { setMarkers: jest.fn() };
    const ts = {
      getVisibleRange: () => ({ from: BARS[0].time, to: BARS[4].time }),
      subscribeVisibleTimeRangeChange: jest.fn(),
      unsubscribeVisibleTimeRangeChange: jest.fn(),
    };
    const chart = { timeScale: () => ts, subscribeCrosshairMove: jest.fn(), unsubscribeCrosshairMove: jest.fn() };
    const el = document.createElement("div");
    const root = createRoot(el);
    const render = (visible) => root.render(
      <Engine25VolumeTurnOverlay visible={visible} timeframe="10m" chart={chart} priceSeries={series} chartReady bars={BARS} />
    );
    await act(async () => { render(true); });
    await act(async () => {});
    const last = series.setMarkers.mock.calls[series.setMarkers.mock.calls.length - 1][0];
    expect(last).toHaveLength(3);
    expect(el.textContent).toMatch(/SHADOW, evidence only/);
    expect(el.textContent).toMatch(/3 markers on finished candles/);
    expect(el.textContent).not.toMatch(FORBIDDEN_WORDS);
    // Only the current route (today) + bounded history days.
    const urls = global.fetch.mock.calls.map((c) => c[0]);
    expect(urls.some((u) => /\/live\/engine25-volume-turn$/.test(u))).toBe(true);
    expect(urls.length).toBeLessThanOrEqual(1 + MAX_HISTORY_DATES);
    await act(async () => { render(false); });
    expect(series.setMarkers).toHaveBeenLastCalledWith([]);
    expect(el.innerHTML).toBe("");
    act(() => root.unmount());
    nowSpy.mockRestore();
  });
});

test("no buy / sell / long / short / GO words in the new UI text", () => {
  for (const f of ["overlays/Engine25VolumeTurnOverlay.jsx", "volumeTurnOverlayModel.js"]) {
    const src = fs.readFileSync(path.join(__dirname, f), "utf8");
    const strings = src.match(/"[^"\n]*"|`[^`\n]*`/g) || [];
    for (const s of strings) expect(s).not.toMatch(FORBIDDEN_WORDS);
  }
});
