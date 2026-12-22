import React, { act } from "react";
import { createRoot } from "react-dom/client";
import Engine29ChartIndicatorOverlay from "./Engine29ChartIndicatorOverlay";

global.IS_REACT_ACT_ENVIRONMENT = true;

let host;
let root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  delete global.fetch;
});

const flush = async () => { await act(async () => { await Promise.resolve(); await Promise.resolve(); }); };

test("hidden: renders nothing and fetches nothing", async () => {
  global.fetch = jest.fn();
  await act(async () => root.render(<Engine29ChartIndicatorOverlay visible={false} />));
  expect(host.innerHTML).toBe("");
  expect(global.fetch).not.toHaveBeenCalled();
});

test("backend route not live yet: small note, nothing drawn", async () => {
  global.fetch = jest.fn().mockResolvedValue({ status: 404, ok: false, json: async () => ({}) });
  await act(async () => root.render(<Engine29ChartIndicatorOverlay visible bars={[]} />));
  await flush();
  expect(global.fetch.mock.calls[0][0]).toMatch(/\/api\/v1\/engine29\/chart-events$/);
  expect(host.querySelector("[data-testid=engine29-chart-note]").textContent).toMatch(/not live yet/);
});

test("legend shows counts from the route (synthetic)", async () => {
  const data = {
    contract: "ESH7",
    activeMove: { available: true, asOf: "2026-12-14T18:24:00.000Z", knownFrom: "2026-12-14T15:30:00.000Z", segments: [] },
    events: [
      { type: "BUYERS_TRAPPED", t: "2026-12-14T16:00:00.000Z", tClose: "2026-12-14T16:05:00.000Z", price: 1000 },
      { type: "SQUEEZE", state: "WATCH", direction: "UP", t: "2026-12-14T16:00:00.000Z", tClose: "2026-12-14T16:05:00.000Z", price: 1000 },
    ],
  };
  global.fetch = jest.fn().mockResolvedValue({ status: 200, ok: true, json: async () => ({ ok: true, data }) });
  const bars = Array.from({ length: 6 }, (_, i) => ({ time: Date.parse("2026-12-14T15:50:00.000Z") / 1000 + i * 300, open: 1000, high: 1002, low: 998, close: 1000 }));
  await act(async () => root.render(<Engine29ChartIndicatorOverlay visible bars={bars} />));
  await flush();
  const legend = host.querySelector("[data-testid=engine29-chart-legend]").textContent;
  expect(legend).toMatch(/ENGINE 29 · PREVIEW/);
  expect(legend).toMatch(/ESH7/);
  expect(legend).toMatch(/buyers trapped \(1\)/);
  expect(legend).toMatch(/1 squeeze markers/);
  expect(legend).not.toMatch(/\b(BUY|SELL|LONG|SHORT)\b/);
});
