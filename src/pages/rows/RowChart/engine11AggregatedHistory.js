// Engine 11: 15m and 30m ES history built from the saved Engine 11 history.
//
// The 2020+ history is stored in 5m / 10m / 1h / 4h / 1d only. Without this,
// 15m and 30m fell back to the live feed (about 45 days). Owner Dec 26 2026:
// "read back to 2021 on 30-minute candles".
//
//   30m = three 10m candles (:00/:30 buckets)   15m = three 5m candles
//   open = first open, close = last close, high = max, low = min, volume = sum.
//
// History pages arrive newest-first. The oldest bucket of a page can be cut by
// the page edge, so it is held back and finished with the next (older) page.
// Prices are never changed here; the roll display adjustment runs afterwards on
// each aggregated row's sourceContract, exactly as for the stored frames.

export const ENGINE11_AGGREGATED_FRAMES = Object.freeze({
  "15m": Object.freeze({ base: "5m", seconds: 900 }),
  "30m": Object.freeze({ base: "10m", seconds: 1800 }),
});

export function isEngine11AggregatedFrame(frame) {
  return Object.prototype.hasOwnProperty.call(ENGINE11_AGGREGATED_FRAMES, frame);
}

function rowSecond(row) {
  const raw = String(row?.timestampNs || "");
  if (/^\d{15,}$/.test(raw)) return Number(raw.slice(0, -9));
  const ms = Date.parse(row?.timestampUtc);
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : NaN;
}

// rows: any order, all in one bucket. One contract only: if a bucket ever
// holds two contracts, keep the newest contract's rows (never mix prices).
export function aggregateBucketRows(rows, bucketSec, frame) {
  const asc = [...rows].sort((a, b) => rowSecond(a) - rowSecond(b));
  const contract = asc[asc.length - 1].sourceContract;
  const same = asc.filter((r) => r.sourceContract === contract);
  const first = same[0];
  const last = same[same.length - 1];
  const p = same.map((r) => r.prices || {});
  return {
    ...last,
    researchCandleId: `engine11-agg-${frame}:${contract}:${bucketSec}`,
    frame,
    timestampNs: `${bucketSec}000000000`,
    timestampUtc: new Date(bucketSec * 1000).toISOString(),
    nominalPeriodEndUtc: undefined,
    sourceContract: contract,
    prices: {
      open: first.prices.open,
      high: Math.max(...p.map((x) => x.high)),
      low: Math.min(...p.map((x) => x.low)),
      close: last.prices.close,
    },
    volume: same.reduce((s, r) => s + Number(r.volume || 0), 0),
    aggregatedFrom: same.length,
  };
}

/**
 * Wrap a base-frame page fetcher ({frame,cursor,...} -> {page,bars}) so it
 * serves `frame` (15m or 30m). Stateful: one instance per pager.
 * rowToBar: engine11RowToLiveBar.
 */
export function createEngine11AggregatedPageFetcher(fetchBasePage, frame, rowToBar) {
  const spec = ENGINE11_AGGREGATED_FRAMES[frame];
  if (!spec) throw new Error("ENGINE11_AGG_FRAME_UNSUPPORTED");
  let carry = []; // rows of the oldest, possibly incomplete bucket from the last page
  return async (args = {}) => {
    if (args.cursor == null) carry = [];
    const result = await fetchBasePage({ ...args, frame: spec.base });
    const rows = [...carry, ...(result?.page?.rows || [])];
    const next = result?.page?.nextCursor ?? null;
    const groups = new Map();
    for (const row of rows) {
      const t = rowSecond(row);
      if (!Number.isFinite(t)) throw new Error("ENGINE11_AGG_INVALID_ROW");
      const key = Math.floor(t / spec.seconds) * spec.seconds;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(row);
    }
    const keys = [...groups.keys()].sort((a, b) => b - a); // newest first
    carry = [];
    if (next !== null && keys.length > 1) carry = groups.get(keys.pop());
    const outRows = keys.map((k) => aggregateBucketRows(groups.get(k), k, frame));
    return {
      ...result,
      page: { ...result.page, frame, rows: outRows, nextCursor: next },
      bars: outRows.map(rowToBar).sort((a, b) => a.time - b.time),
      provenanceRows: [],
    };
  };
}
