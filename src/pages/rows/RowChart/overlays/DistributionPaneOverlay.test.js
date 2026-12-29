import { alignToBars } from "./DistributionPaneOverlay";

test("each candle gets the last recorded reading at or before its close (owner Dec 29 2026)", () => {
  const T = 1798560000; // a 30m boundary
  const bars = [0, 1800, 3600].map((d) => ({ time: T + d }));
  const rows = [{ t: (T + 600) * 1000, card: 80 }, { t: (T + 1800) * 1000, card: 70 }, { t: (T + 3000) * 1000, card: 60 }];
  expect(alignToBars(rows, bars)).toEqual([
    { time: T, value: 70 },        // candle T..T+1800: last reading at its close is the T+1800 one
    { time: T + 1800, value: 60 },
    { time: T + 3600, value: 60 },
  ]);
  expect(alignToBars([], bars)).toEqual([]);
});

test("hover shows the reading under the mouse and survives live redraws", async () => {
  const React = require("react");
  const { act } = React;
  const { createRoot } = require("react-dom/client");
  global.IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("div"); document.body.appendChild(host);
  const root = createRoot(host);
  const DistributionPaneOverlay = require("./DistributionPaneOverlay").default;
  const T = 1798560000;
  const handlers = new Set();
  const series = () => ({ setData: jest.fn() });
  const chart = {
    addLineSeries: jest.fn(series), removeSeries: jest.fn(),
    priceScale: () => ({ applyOptions: jest.fn() }),
    timeScale: () => ({ coordinateToTime: () => null }),
    subscribeCrosshairMove: (h) => handlers.add(h), unsubscribeCrosshairMove: (h) => handlers.delete(h),
  };
  global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ ok: true, count: 2, firstTime: new Date(T * 1000).toISOString(),
    rows: [{ t: (T + 300) * 1000, card: 66 }, { t: (T + 2400) * 1000, card: 30 }] }) }));
  const bars = [0, 1800].map((d) => ({ time: T + d }));
  await act(async () => { root.render(React.createElement(DistributionPaneOverlay, { visible: true, symbol: "ES", chart, chartReady: true, bars })); });
  expect(handlers.size).toBe(1);
  await act(async () => { [...handlers][0]({ time: T }); });
  expect(host.textContent).toContain("66%");
  // a live redraw (new bars array) must not wipe the hover number
  await act(async () => { root.render(React.createElement(DistributionPaneOverlay, { visible: true, symbol: "ES", chart, chartReady: true, bars: [...bars] })); });
  expect(host.textContent).toContain("66%");
  expect(handlers.size).toBe(1);
});
