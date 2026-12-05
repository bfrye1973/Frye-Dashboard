// Engine 11 history v2: the normal recent-first chart path with the real adapter + real pager,
// against synthetic pages in the exact v2 page format (no licensed data).
import {
  ENGINE11_CONTINUOUS_UNADJUSTED_2020PLUS as V2,
  ENGINE11_CONTINUOUS_UNADJUSTED_LEGACY as LEGACY,
  fetchEngine11ContinuousUnadjusted2020PlusPage,
} from "./engine11HistoricalAdapter";
import { createEngine115mInfiniteHistoryProof } from "./engine11InfiniteHistory5mProof";

const SEC = { "5m": 300, "10m": 600, "1h": 3600, "4h": 14400, "1d": 86400 };
// Archive ends at the v2 asOf (Fri 2026-12-04 close); last bar is the final complete one of each frame.
const ARCHIVE_END = Date.parse(V2.asOf) / 1000;

function v2Row(frame, t, i, dataset = V2) {
  return {
    researchCandleId: `engine11-v2:${frame}:${t}`, frame,
    timestampUtc: new Date(t * 1000).toISOString(), timestampNs: `${t}000000000`,
    sourceContract: "ESZ2026", providerTicker: "ESZ6", sourceSessionLabel: "2026-12-04",
    prices: { open: 7300 + i, high: 7302 + i, low: 7298 + i, close: 7301 + i }, volume: 100 + i,
    settlementPrice: null, adjustment: 0, priceBasis: "UNADJUSTED_RESEARCH", segment: "POST",
    priceBasisVersion: dataset.priceBasisVersion, structuralEligible: false, executionPriceAuthority: false,
  };
}
function v2Page(frame, newestT, count, requestCursor, nextCursor, dataset = V2) {
  const rows = Array.from({ length: count }, (_, i) => v2Row(frame, newestT - i * SEC[frame], count - i, dataset)); // DESC
  return { schema: "engine2c.private-history-page.v2", datasetVersion: dataset.datasetVersion, priceBasisVersion: dataset.priceBasisVersion,
    frame, direction: "DESC", requestCursor, nextCursor, researchOnly: true, structuralEligible: false, executionPriceAuthority: false, rows };
}
function chartFixture() {
  let cb = null; let range = { from: 1, to: 100 };
  const set = [], live = [];
  const chart = { timeScale: () => ({
    subscribeVisibleLogicalRangeChange: (fn) => (cb = fn), unsubscribeVisibleLogicalRangeChange: () => (cb = null),
    getVisibleRange: () => ({ ...range }), setVisibleRange: (v) => (range = { ...v }),
  }) };
  return { chart, set, live, priceSeries: { setData: (v) => set.push(v), update: (v) => live.push(v), barsInLogicalRange: (v) => ({ barsBefore: v.from }) },
    volumeSeries: { setData: () => {}, update: () => {} } };
}
let served;
function serve(pages) {
  served = [];
  global.fetch = jest.fn(async (url, opts) => {
    const q = new URL(url).searchParams;
    served.push({ frame: q.get("frame"), cursor: q.get("cursor"), datasetVersion: q.get("datasetVersion"), priceBasisVersion: q.get("priceBasisVersion"), key: opts.headers["X-Engine2C-Access"] });
    if (opts.headers["X-Engine2C-Access"] !== "owner-key") return { ok: false, status: 401, json: async () => ({}) };
    const p = pages[q.get("cursor") ?? "__first__"];
    return p ? { ok: true, status: 200, json: async () => p } : { ok: false, status: 404, json: async () => ({}) };
  });
}
afterEach(() => { delete global.fetch; });

for (const frame of ["5m", "10m", "1h", "4h", "1d"]) {
  describe(`Engine 11 v2 recent-first path + LIVE bridge — ${frame}`, () => {
    const lastBar = ARCHIVE_END - SEC[frame];
    const older = Buffer.from(`${frame}:1`).toString("base64url");
    const pages = { __first__: v2Page(frame, lastBar, 1000, null, older), [older]: v2Page(frame, lastBar - 1000 * SEC[frame], 500, older, null) };

    test("first request uses the v2 pins and loads the newest page; terminal contract feeds the chart's contract check", async () => {
      serve(pages);
      const v = chartFixture();
      const p = createEngine115mInfiniteHistoryProof({ ...v, frame, fetchPage: fetchEngine11ContinuousUnadjusted2020PlusPage, ownerKey: "owner-key" });
      expect(await p.start()).toBe(true);
      expect(served).toHaveLength(1);
      expect(served[0]).toMatchObject({ frame, cursor: null, datasetVersion: V2.datasetVersion, priceBasisVersion: V2.priceBasisVersion });
      const s = p.snapshot();
      expect(s.loadedBars).toBe(1000);
      expect(s.archiveLastTime).toBe(lastBar);
      expect(s.terminalContract).toBe("ESZ2026");
      // RowChart derives the expected LIVE contract with this exact rule (index.jsx): ESZ2026 -> ESZ6.
      const m = /^ES([HMUZ])(\d{4})$/.exec(s.terminalContract);
      expect(`ES${m[1]}${m[2].slice(-1)}`).toBe("ESZ6");
      // Scrolling back fetches exactly the next v2 cursor and prepends without overlap.
      expect(await p.loadOlder()).toBe(true);
      expect(served[1]).toMatchObject({ cursor: older });
      expect(p.snapshot().loadedBars).toBe(1500);
      p.destroy();
    });

    test("LIVE bridge: verified recent bars append only after the archive end; archive candles are never rewritten", async () => {
      serve(pages);
      const v = chartFixture();
      const p = createEngine115mInfiniteHistoryProof({ ...v, frame, fetchPage: fetchEngine11ContinuousUnadjusted2020PlusPage, ownerKey: "owner-key" });
      await p.start();
      const recent = [lastBar - SEC[frame], lastBar, lastBar + SEC[frame], lastBar + 2 * SEC[frame]].map((t) => ({ time: t, open: 1, high: 2, low: 0.5, close: 1.5, volume: 9 }));
      // Contract mismatch (RowChart passes contractVerified=false while on HOLD): nothing is appended.
      expect(p.appendVerifiedRecent(recent, { contractVerified: false })).toBe(0);
      expect(p.appendVerifiedRecent(recent, { contractVerified: true })).toBe(2);
      const all = v.set[v.set.length - 1];
      expect(all.find((b) => b.time === lastBar).open).toBe(pages.__first__.rows[0].prices.open); // archive OHLC unchanged by the bridge
      expect(p.snapshot().latestTime).toBe(lastBar + 2 * SEC[frame]);
      p.destroy();
    });

    test("forming LIVE candle: accepted only for the current bucket after the archive, only when the contract matches", async () => {
      serve(pages);
      const v = chartFixture();
      const p = createEngine115mInfiniteHistoryProof({ ...v, frame, fetchPage: fetchEngine11ContinuousUnadjusted2020PlusPage, ownerKey: "owner-key" });
      await p.start();
      const forming = { time: lastBar + SEC[frame], open: 7400, high: 7405, low: 7399, close: 7402, volume: 5 };
      expect(p.updateLive(forming, { contractVerified: false })).toBe(false); // physical-contract mismatch → HOLD
      expect(p.updateLive({ ...forming, time: lastBar }, { contractVerified: true })).toBe(false); // last archive bar is immutable
      expect(p.updateLive(forming, { contractVerified: true })).toBe(true);
      expect(p.updateLive({ ...forming, close: 7404, volume: 8 }, { contractVerified: true })).toBe(true); // same forming bucket updates
      expect(p.updateLive({ ...forming, time: forming.time - SEC[frame] }, { contractVerified: true })).toBe(false); // no back-dating
      expect(v.live.at(-1)).toMatchObject({ time: forming.time, close: 7404 });
      p.destroy();
    });
  });
}

describe("Engine 11 v2 adapter guards on the normal path", () => {
  test("unauthorized → ACCESS_REJECTED; the pager reports the error and the chart falls back (no partial data)", async () => {
    serve({ __first__: v2Page("5m", ARCHIVE_END - 300, 10, null, null) });
    await expect(fetchEngine11ContinuousUnadjusted2020PlusPage({ frame: "5m", accessKey: "wrong" })).rejects.toThrow("ENGINE11_RESEARCH_ACCESS_REJECTED");
    const v = chartFixture(); const onError = jest.fn();
    const p = createEngine115mInfiniteHistoryProof({ ...v, frame: "5m", fetchPage: fetchEngine11ContinuousUnadjusted2020PlusPage, ownerKey: "wrong", onError });
    expect(await p.start()).toBe(false);
    expect(onError).toHaveBeenCalled();
    expect(v.set).toHaveLength(0);
  });
  test("no legacy fallback: a page carrying the old (legacy) dataset is rejected under the v2 pins", async () => {
    serve({ __first__: v2Page("5m", ARCHIVE_END - 300, 10, null, null, LEGACY) });
    await expect(fetchEngine11ContinuousUnadjusted2020PlusPage({ frame: "5m", accessKey: "owner-key" })).rejects.toThrow("ENGINE11_PAGE_CONTRACT_MISMATCH");
  });
  test("weekly/monthly are not on the paged archive path, so their forming bars never come from the archive", () => {
    const v = chartFixture();
    for (const frame of ["1w", "1mo"]) {
      expect(() => createEngine115mInfiniteHistoryProof({ ...v, frame, fetchPage: fetchEngine11ContinuousUnadjusted2020PlusPage, ownerKey: "owner-key" })).toThrow("ENGINE11_PAGER_FRAME_UNSUPPORTED");
    }
  });
});

describe("Engine 11 v2 — no key needed (owner decision 2026-12-05)", () => {
  test("no key: the request carries no access header and the history loads", async () => {
    const frame = "1d";
    const page = v2Page(frame, ARCHIVE_END - SEC[frame], 3, null, null);
    const seen = [];
    global.fetch = jest.fn(async (url, opts) => { seen.push(opts.headers); return { ok: true, status: 200, json: async () => page }; });
    for (const accessKey of [undefined, null, ""]) {
      const r = await fetchEngine11ContinuousUnadjusted2020PlusPage({ frame, accessKey });
      expect(r.bars).toHaveLength(3);
    }
    for (const h of seen) expect(h).not.toHaveProperty("X-Engine2C-Access");
  });
  test("a saved key is still sent when present", async () => {
    const frame = "1d";
    const page = v2Page(frame, ARCHIVE_END - SEC[frame], 1, null, null);
    let sent;
    global.fetch = jest.fn(async (url, opts) => { sent = opts.headers; return { ok: true, status: 200, json: async () => page }; });
    await fetchEngine11ContinuousUnadjusted2020PlusPage({ frame, accessKey: "owner-key" });
    expect(sent["X-Engine2C-Access"]).toBe("owner-key");
  });
});
