import { createEngine11AggregatedPageFetcher, aggregateBucketRows } from "./engine11AggregatedHistory";
import { engine11RowToLiveBar } from "./engine11HistoricalAdapter";

const START = Date.parse("2026-12-10T14:00:00Z") / 1000;
const row = (t, o, h, l, c, v, contract = "ESZ2026") => ({
  researchCandleId: `r${t}`, frame: "10m", timestampNs: `${t}000000000`,
  timestampUtc: new Date(t * 1000).toISOString(), sourceContract: contract,
  prices: { open: o, high: h, low: l, close: c }, volume: v,
  researchOnly: true, structuralEligible: false, executionPriceAuthority: false,
});

// 12 synthetic 10m rows (2 hours) = four 30m candles, served newest-first in pages of 5.
const all = Array.from({ length: 12 }, (_, i) => {
  const t = START + i * 600;
  return row(t, 100 + i, 105 + i, 95 + i, 101 + i, 10 + i);
});
const pagesDesc = [all.slice(7).reverse(), all.slice(2, 7).reverse(), all.slice(0, 2).reverse()];
const page = (rows, next) => ({
  page: { frame: "10m", researchOnly: true, structuralEligible: false, executionPriceAuthority: false, rows, nextCursor: next },
  bars: rows.map(engine11RowToLiveBar).sort((a, b) => a.time - b.time),
});
const fakeBase = async ({ frame, cursor }) => {
  expect(frame).toBe("10m");
  if (cursor == null) return page(pagesDesc[0], "c1");
  if (cursor === "c1") return page(pagesDesc[1], "c2");
  return page(pagesDesc[2], null);
};

describe("Engine 11 30m history from 10m", () => {
  test("pages join across page edges into exact 30m candles", async () => {
    const f = createEngine11AggregatedPageFetcher(fakeBase, "30m", engine11RowToLiveBar);
    const got = [];
    let cursor = null;
    do {
      const r = await f({ frame: "30m", cursor });
      expect(r.page.frame).toBe("30m");
      got.push(...r.bars);
      cursor = r.page.nextCursor;
    } while (cursor);
    got.sort((a, b) => a.time - b.time);
    expect(got.map((b) => b.time)).toEqual([0, 1, 2, 3].map((k) => START + k * 1800));
    got.forEach((b, k) => {
      const i = k * 3;
      expect(b).toMatchObject({ open: 100 + i, high: 107 + i, low: 95 + i, close: 103 + i, volume: 33 + 3 * i });
    });
  });

  test("a bucket never mixes contracts", () => {
    const t = START;
    const out = aggregateBucketRows([row(t, 1, 2, 0, 1, 5, "ESZ2026"), row(t + 600, 50, 60, 40, 55, 7, "ESH2027")], t, "30m");
    expect(out.sourceContract).toBe("ESH2027");
    expect(out.prices).toEqual({ open: 50, high: 60, low: 40, close: 55 });
    expect(out.volume).toBe(7);
  });
});
