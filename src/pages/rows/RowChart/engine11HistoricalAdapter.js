// Engine 2E — read-only Engine 11 historical ES adapter.
// Never changes source OHLCV, rollovers, adjustments, or execution authority.

export const ENGINE11_HISTORY_ENDPOINT =
  "https://frye-market-backend-1.onrender.com/engine2c-private-history/page";

export const ENGINE11_CONTINUOUS_UNADJUSTED_LEGACY = Object.freeze({
  view: "UNADJUSTED",
  datasetVersion:
    "research-dataset:a0c81ce398869440b1b9cd42b94ced0101923356c4c860a9c13232a1f98f3c91",
  priceBasisVersion:
    "price-basis:fcbfa10815555415c8afdfddbbc28a96a4f42207db162a0db853b549546b3908",
});

// Engine 11 history v3 (Dec 13 2026: through the last ESZ2026 session, Fri Dec 11; v2 rows unchanged).
// Pins must equal backend services/core/logic/engine11/historyV2/pins.js.
export const ENGINE11_CONTINUOUS_UNADJUSTED_2020PLUS = Object.freeze({
  view: "UNADJUSTED",
  datasetVersion:
    "research-dataset:b9cf0eb43cb1e1b324e6e20db0671fb8b8eca6368f9881ba229ffb203ac14a7d",
  priceBasisVersion:
    "price-basis:5e3c36ed524aabbf8e73011cdcc705bbd6740728de4a6ccc5689f1f0de8c9b5c",
  asOf: "2026-12-13T00:00:00.000Z",
  expectedRows: Object.freeze({
    "5m": 479195,
    "10m": 239809,
    "1h": 40044,
    "4h": 9479,
    "1d": 1675,
    "1w": 327,
    "1mo": 54,
  }),
});

export const ENGINE11_CONTINUOUS_UNADJUSTED =
  ENGINE11_CONTINUOUS_UNADJUSTED_LEGACY;

const SUPPORTED_FRAMES = new Set(["5m", "10m", "1h", "4h", "1d", "1w", "1mo"]);

function exactSecond(row) {
  const raw = String(row?.timestampNs || "");
  if (/^\d{15,}$/.test(raw)) return Number(raw.slice(0, -9));
  const ms = Date.parse(row?.timestampUtc);
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : NaN;
}

export function engine11RowToLiveBar(row) {
  const time = exactSecond(row);
  const p = row?.prices || {};
  const bar = {
    time,
    open: p.open,
    high: p.high,
    low: p.low,
    close: p.close,
    volume: row?.volume,
  };
  if (
    !Number.isFinite(bar.time) ||
    !["open", "high", "low", "close"].every((key) => Number.isFinite(bar[key]))
  ) {
    throw new Error("ENGINE11_INVALID_CANDLE");
  }
  return bar;
}

export function preserveEngine11Row(row) {
  return {
    ...row,
    prices: row?.prices ? { ...row.prices } : row?.prices,
    sourceObservationIds: Array.isArray(row?.sourceObservationIds)
      ? [...row.sourceObservationIds]
      : row?.sourceObservationIds,
  };
}

function assertDataset(dataset) {
  if (
    !dataset ||
    dataset.view !== "UNADJUSTED" ||
    typeof dataset.datasetVersion !== "string" ||
    typeof dataset.priceBasisVersion !== "string"
  ) {
    throw new Error("ENGINE11_INVALID_DATASET_CONFIG");
  }
}

export function validateEngine11Page(page, frame, dataset = ENGINE11_CONTINUOUS_UNADJUSTED) {
  assertDataset(dataset);
  if (!SUPPORTED_FRAMES.has(frame)) throw new Error("ENGINE11_UNSUPPORTED_FRAME");
  if (
    page?.datasetVersion !== dataset.datasetVersion ||
    page?.priceBasisVersion !== dataset.priceBasisVersion ||
    page?.frame !== frame ||
    page?.direction !== "DESC" ||
    page?.researchOnly !== true ||
    page?.structuralEligible !== false ||
    page?.executionPriceAuthority !== false ||
    !Array.isArray(page?.rows) ||
    page.rows.length > 1000
  ) {
    throw new Error("ENGINE11_PAGE_CONTRACT_MISMATCH");
  }
  return page;
}

export async function fetchEngine11Page({
  frame,
  cursor = null,
  accessKey,
  signal,
  dataset = ENGINE11_CONTINUOUS_UNADJUSTED,
} = {}) {
  assertDataset(dataset);
  if (!SUPPORTED_FRAMES.has(frame)) throw new Error("ENGINE11_UNSUPPORTED_FRAME");
  // Owner decision 2026-12-05: history loads with no key. A saved key is still sent if present.
  const headers = { Accept: "application/json" };
  if (typeof accessKey === "string" && accessKey) headers["X-Engine2C-Access"] = accessKey;

  const q = new URLSearchParams({
    view: dataset.view,
    frame,
    limit: "1000",
    direction: "DESC",
    datasetVersion: dataset.datasetVersion,
    priceBasisVersion: dataset.priceBasisVersion,
  });
  if (cursor !== null) q.set("cursor", cursor);

  const response = await fetch(`${ENGINE11_HISTORY_ENDPOINT}?${q}`, {
    cache: "no-store",
    credentials: "omit",
    signal,
    headers,
  });

  if (response.status === 401) throw new Error("ENGINE11_RESEARCH_ACCESS_REJECTED");
  if (!response.ok) throw new Error(`ENGINE11_HISTORY_HTTP_${response.status}`);

  const page = validateEngine11Page(await response.json(), frame, dataset);
  return {
    page,
    bars: page.rows.map(engine11RowToLiveBar).sort((a, b) => a.time - b.time),
    provenanceRows: page.rows.map(preserveEngine11Row),
  };
}

export async function fetchEngine11ContinuousUnadjustedPage(args = {}) {
  return fetchEngine11Page({
    ...args,
    dataset: ENGINE11_CONTINUOUS_UNADJUSTED_LEGACY,
  });
}

export async function fetchEngine11ContinuousUnadjusted2020PlusPage(args = {}) {
  return fetchEngine11Page({
    ...args,
    dataset: ENGINE11_CONTINUOUS_UNADJUSTED_2020PLUS,
  });
}

export async function fetchEngine11AllPages({
  frame,
  accessKey,
  signal,
  dataset = ENGINE11_CONTINUOUS_UNADJUSTED_2020PLUS,
  maxPages = 1000,
  onPage,
  includeProvenance = true,
} = {}) {
  assertDataset(dataset);
  if (!SUPPORTED_FRAMES.has(frame)) throw new Error("ENGINE11_UNSUPPORTED_FRAME");

  const seenCursors = new Set();
  const rowsById = new Map();
  const barsByTime = new Map();
  let cursor = null;
  let pages = 0;

  while (true) {
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    const cursorKey = cursor === null ? "__FIRST__" : cursor;
    if (seenCursors.has(cursorKey)) throw new Error("ENGINE11_CURSOR_CYCLE");
    seenCursors.add(cursorKey);

    const result = await fetchEngine11Page({
      frame,
      cursor,
      accessKey,
      signal,
      dataset,
    });

    pages += 1;
    if (pages > maxPages) throw new Error("ENGINE11_PAGE_LIMIT_EXCEEDED");

    for (const row of result.page.rows) {
      const id = String(row?.researchCandleId || "");
      const time = exactSecond(row);
      if (!id || !Number.isFinite(time)) throw new Error("ENGINE11_INVALID_ROW_IDENTITY");
      if (rowsById.has(id)) throw new Error("ENGINE11_DUPLICATE_CANDLE_ID");
      if (barsByTime.has(time)) throw new Error("ENGINE11_DUPLICATE_TIMESTAMP");
      rowsById.set(id, includeProvenance ? preserveEngine11Row(row) : true);
      barsByTime.set(time, engine11RowToLiveBar(row));
    }

    onPage?.({
      pageNumber: pages,
      rowsLoaded: rowsById.size,
      nextCursor: result.page.nextCursor ?? null,
      frame,
    });

    cursor = result.page.nextCursor ?? null;
    if (cursor === null) break;
  }

  const provenanceRows = includeProvenance
    ? Array.from(rowsById.values()).sort((a, b) => exactSecond(a) - exactSecond(b))
    : [];
  const bars = includeProvenance
    ? provenanceRows.map(engine11RowToLiveBar)
    : Array.from(barsByTime.values()).sort((a, b) => a.time - b.time);

  const expected = dataset.expectedRows?.[frame];
  if (Number.isInteger(expected) && bars.length !== expected) {
    throw new Error(
      `ENGINE11_FRAME_COUNT_MISMATCH_${frame}_${bars.length}_EXPECTED_${expected}`
    );
  }

  return {
    dataset,
    frame,
    pages,
    rows: bars.length,
    bars,
    provenanceRows,
    firstTime: bars[0]?.time ?? null,
    lastTime: bars[bars.length - 1]?.time ?? null,
  };
}

export async function fetchEngine11ContinuousUnadjusted2020PlusAll(args = {}) {
  return fetchEngine11AllPages({
    ...args,
    dataset: ENGINE11_CONTINUOUS_UNADJUSTED_2020PLUS,
  });
}
