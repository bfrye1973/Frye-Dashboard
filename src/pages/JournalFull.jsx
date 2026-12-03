// src/pages/JournalFull.jsx
//
// Frye Dashboard — Full Trade Journal
//
// READ-ONLY FRONTEND
// - REAL and PAPER trading remain separate.
// - Automatic Schwab REAL fills are supported.
// - Legacy Thinkorswim imports remain supported.
// - Live futures marks are display-only.
// - Unrealized P&L is never written back to Engine 10.
// - Daily Account P&L is derived read-only from Engine 10 contract/event truth
//   plus the existing live futures mark; legacy stored dailyAccountPnL is not authoritative.
//

import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import JournalPerformanceAnalytics
  from "./journal/components/JournalPerformanceAnalytics.jsx";
import JournalRealStrategySections from "./journal/components/JournalRealStrategySections.jsx";
import JournalNotExecutedTrades, { JournalPaperWinLossWithNotExecuted, trackedRealizedTotal, paperRealizedOnDay } from "./journal/components/JournalNotExecutedTrades.jsx";

import {
  API_BASE,
  JOURNAL_POLL_MS,
  MARK_POLL_MS,
  COLORS,
} from "./journal/journalConstants.js";

import {
  upper,
  safeNum,
  fmtNum,
  fmtMoney,
  fmtNegativeMoney,
  fmtPct,
  pnlColor,
  toAz,
  toAzTime,
  todayKey,
} from "./journal/journalFormatters.js";

import {
  getTradeMode,
  getAccountLabel,
  normalizeMarketSymbol,
  getGrossRealized,
  getActualFees,
  getNetRealized,
  getTradeDate,
  calculateLivePosition,
  buildEventRows,
} from "./journal/journalTradeModel.js";

import {
  calculateAnalytics,
} from "./journal/journalAnalytics.js";

function getTradeCandidateId(trade) {
  return (
    trade?.candidateId ||
    trade?.identity?.candidateId ||
    trade?.strategy1Provenance?.candidateId ||
    trade?.sourceSignal?.candidateId ||
    trade?.entry?.candidateId ||
    null
  );
}

function getExactFuturesContractCode(
  trade
) {
  const raw =
    upper(
      trade?.futuresContractCode ||
      trade?.realBroker?.futuresContractCode ||
      trade?.brokerSymbol ||
      trade?.realBroker?.brokerSymbol
    )
      .replace(/:.*$/, "")
      .replace(/^\//, "");

  const match =
    raw.match(
      /^([A-Z0-9]+?)([FGHJKMNQUVXZ])(\d{1,2})$/
    );

  return match
    ? `${match[1]}${match[2]}${match[3]}`
    : null;
}

/* =========================================================
   SMALL UI
========================================================= */

function FilterButton({
  active,
  tone = "neutral",
  children,
  onClick,
}) {
  const theme =
    tone === "real"
      ? {
          bg:
            COLORS.greenSoft,

          fg:
            COLORS.green,

          border:
            COLORS.greenLine,
        }
      : tone === "paper"
      ? {
          bg:
            COLORS.blueSoft,

          fg:
            COLORS.blue,

          border:
            COLORS.blueLine,
        }
      : tone === "open"
      ? {
          bg:
            COLORS.goldSoft,

          fg:
            COLORS.gold,

          border:
            COLORS.goldLine,
        }
      : {
          bg:
            COLORS.panelAlt,

          fg:
            COLORS.text,

          border:
            COLORS.line,
        };

  return (
    <button
      type="button"
      onClick={
        onClick
      }
      style={{
        minHeight: 42,
        padding:
          "0 20px",
        borderRadius: 7,
        border:
          `1px solid ${
            active
              ? theme.border
              : COLORS.line
          }`,
        background:
          active
            ? theme.bg
            : COLORS.panelAlt,
        color:
          active
            ? theme.fg
            : COLORS.text,
        fontWeight: 950,
        fontSize: 14,
        cursor: "pointer",
      }}
    >
      {children}
    </button>
  );
}

function SummaryMetric({
  label,
  value,
  color =
    COLORS.text,
  sub = "",
}) {
  return (
    <div
      style={{
        minWidth: 0,
        padding:
          "11px 16px",
      }}
    >
      <div
        style={{
          fontSize: 12,
          fontWeight: 950,
          color:
            COLORS.muted,
          textTransform:
            "uppercase",
        }}
      >
        {label}
      </div>

      <div
        style={{
          fontSize: 28,
          fontWeight: 1000,
          color,
          marginTop: 5,
          lineHeight: 1,
        }}
      >
        {value}
      </div>

      {sub ? (
        <div
          style={{
            fontSize: 11,
            color:
              COLORS.muted,
            marginTop: 6,
            fontWeight: 800,
          }}
        >
          {sub}
        </div>
      ) : null}
    </div>
  );
}

function AnalyticsMetric({
  label,
  value,
  sub = "Campaigns",
}) {
  return (
    <div
      style={{
        border:
          `1px solid ${COLORS.line}`,
        borderRadius: 7,
        background:
          COLORS.panelAlt,
        padding:
          "11px 8px",
        textAlign:
          "center",
      }}
    >
      <div
        style={{
          fontSize: 11,
          color:
            COLORS.text,
          fontWeight: 950,
        }}
      >
        {label}
      </div>

      <div
        style={{
          fontSize: 22,
          color:
            COLORS.text,
          fontWeight: 1000,
          marginTop: 8,
        }}
      >
        {value}
      </div>

      <div
        style={{
          fontSize: 10,
          color:
            COLORS.muted,
          marginTop: 6,
        }}
      >
        {sub}
      </div>
    </div>
  );
}

/* =========================================================
   ACCOUNT CARD
========================================================= */

function AccountCard({
  trade,
  mark,
  dailyPerformance,
  selected,
  onClick,
}) {
  const account =
    getAccountLabel(
      trade
    );

  const live =
    calculateLivePosition(
      trade,
      mark
    );

  const dailyAccountPnL =
    safeNum(
      dailyPerformance
        ?.dailyAccountPnL
    ) ??
    safeNum(
      dailyPerformance
        ?.daily
        ?.realizedNet
    );

  const isSwing =
    account === "SWING";

  const accent =
    isSwing
      ? COLORS.gold
      : COLORS.green;

  const line =
    isSwing
      ? COLORS.goldLine
      : COLORS.greenLine;

  const background =
    isSwing
      ? "#100e08"
      : "#06140f";

  return (
    <button
      type="button"
      onClick={
        onClick
      }
      style={{
        width: "100%",
        textAlign:
          "left",
        background,
        border:
          `${selected ? 2 : 1}px solid ${
            selected
              ? COLORS.blue
              : line
          }`,
        borderRadius: 8,
        padding: 14,
        color:
          COLORS.text,
        cursor:
          "pointer",
      }}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "150px 1.2fr .8fr .8fr",
          gap: 18,
          alignItems:
            "start",
        }}
      >
        <div>
          <div
            style={{
              display:
                "inline-block",
              border:
                `1px solid ${line}`,
              color:
                accent,
              borderRadius: 6,
              padding:
                "8px 14px",
              fontSize: 18,
              fontWeight: 1000,
            }}
          >
            {account}
          </div>

          <div
            style={{
              fontSize: 32,
              fontWeight: 1000,
              marginTop: 20,
            }}
          >
            {
              live.remainingQty
            }{" "}
            <span
              style={{
                fontSize: 16,
              }}
            >
              OPEN CONTRACT
              {
                live.remainingQty ===
                1
                  ? ""
                  : "S"
              }
            </span>
          </div>

          <div
            style={{
              fontSize: 12,
              color:
                COLORS.muted,
              fontWeight: 900,
              marginTop: 16,
            }}
          >
            Remaining Avg Entry
          </div>

          <div
            style={{
              fontSize: 22,
              fontWeight: 1000,
            }}
          >
            {fmtNum(
              live.averageEntry
            )}
          </div>
        </div>

        <div>
          <div
            style={{
              fontSize: 24,
              fontWeight: 1000,
            }}
          >
            {account} — REAL{" "}
            <span
              style={{
                fontSize: 12,
                color:
                  COLORS.green,
                border:
                  `1px solid ${COLORS.greenLine}`,
                borderRadius: 5,
                padding:
                  "4px 8px",
              }}
            >
              OPEN
            </span>
          </div>

          <div
            style={{
              fontSize: 16,
              color:
                accent,
              fontWeight: 1000,
              marginTop: 4,
            }}
          >
            {
              normalizeMarketSymbol(
                trade
              )
            }{" "}
            {
              upper(
                trade?.direction
              )
            }
          </div>

          <div
            style={{
              border:
                `1px solid ${COLORS.line}`,
              borderRadius: 6,
              padding: 12,
              marginTop: 20,
              textAlign:
                "center",
            }}
          >
            <div
              style={{
                fontSize: 11,
                color:
                  COLORS.muted,
                fontWeight: 900,
              }}
            >
              CURRENT{" "}
              {
                normalizeMarketSymbol(
                  trade
                )
              }{" "}
              PRICE
            </div>

            <div
              style={{
                fontSize: 26,
                color:
                  pnlColor(
                    live.unrealizedPnL
                  ),
                fontWeight: 1000,
                marginTop: 5,
              }}
            >
              {fmtNum(
                live.mark
              )}
            </div>

            <div
              style={{
                borderTop:
                  `1px solid ${COLORS.line}`,
                marginTop: 10,
                paddingTop: 8,
                fontSize: 11,
                color:
                  COLORS.muted,
                fontWeight: 900,
              }}
            >
              UNREALIZED P&L
            </div>

            <div
              style={{
                fontSize: 22,
                color:
                  pnlColor(
                    live.unrealizedPnL
                  ),
                fontWeight: 1000,
              }}
            >
              {
                live.available
                  ? fmtMoney(
                      live
                        .unrealizedPnL
                    )
                  : "WAITING"
              }
            </div>
          </div>
        </div>

        <div>
          <div
            style={{
              fontSize: 11,
              color:
                COLORS.muted,
              fontWeight: 950,
            }}
          >
            GROSS REALIZED
          </div>

          <div
            style={{
              fontSize: 25,
              color:
                pnlColor(
                  getGrossRealized(
                    trade
                  )
                ),
              fontWeight: 1000,
            }}
          >
            {fmtMoney(
              getGrossRealized(
                trade
              )
            )}
          </div>

          <div
            style={{
              fontSize: 11,
              color:
                COLORS.muted,
              fontWeight: 950,
              marginTop: 16,
            }}
          >
            ACTUAL FEES
          </div>

          <div
            style={{
              fontSize: 21,
              color:
                COLORS.gold,
              fontWeight: 1000,
            }}
          >
            {fmtNegativeMoney(
              getActualFees(
                trade
              )
            )}
          </div>

          <div
            style={{
              fontSize: 11,
              color:
                COLORS.muted,
              fontWeight: 950,
              marginTop: 16,
            }}
          >
            NET REALIZED
          </div>

          <div
            style={{
              fontSize: 23,
              color:
                pnlColor(
                  getNetRealized(
                    trade
                  )
                ),
              fontWeight: 1000,
            }}
          >
            {fmtMoney(
              getNetRealized(
                trade
              )
            )}
          </div>
        </div>

        <div>
          <div
            style={{
              fontSize: 11,
              color:
                COLORS.muted,
              fontWeight: 950,
            }}
          >
            DAILY ACCOUNT P&L
          </div>

          <div
            style={{
              fontSize: 25,
              color:
                pnlColor(
                  dailyAccountPnL
                ),
              fontWeight: 1000,
            }}
          >
            {fmtMoney(
              dailyAccountPnL
            )}
          </div>

          <div
            style={{
              fontSize: 11,
              color:
                COLORS.muted,
              fontWeight: 950,
              marginTop: 16,
            }}
          >
            TOTAL TRADE P&L
          </div>

          <div
            style={{
              fontSize: 25,
              color:
                pnlColor(
                  live.totalPnL
                ),
              fontWeight: 1000,
            }}
          >
            {
              live.totalPnL ==
              null
                ? "—"
                : fmtMoney(
                    live
                      .totalPnL
                  )
            }
          </div>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(6, 1fr)",
          border:
            `1px solid ${COLORS.line}`,
          borderRadius: 6,
          marginTop: 14,
        }}
      >
        {[
          [
            "ENTRY TIME",
            toAzTime(
              trade?.entry
                ?.time
            ),
          ],

          [
            "ENTRY PRICE",
            fmtNum(
              trade?.entry
                ?.price
            ),
          ],

          [
            "ORIGINAL QTY",
            trade?.qty
              ?.originalQty ??
              trade?.entry
                ?.qty ??
              "—",
          ],

          [
            "FILLED QTY",
            trade?.qty
              ?.cumulativeOpeningQuantity ??
              trade?.qty
                ?.cumulativeFilledQuantity ??
              trade?.entry
                ?.qty ??
              "—",
          ],

          [
            "REMAINING QTY",
            trade?.qty
              ?.remainingQty ??
              "—",
          ],

          [
            "DIRECTION",
            upper(
              trade?.direction
            ) || "—",
          ],
        ].map(
          ([label, value]) => (
            <div
              key={
                label
              }
              style={{
                padding:
                  "8px 10px",
                borderRight:
                  `1px solid ${COLORS.line}`,
              }}
            >
              <div
                style={{
                  fontSize: 9,
                  color:
                    COLORS.muted,
                  fontWeight: 900,
                }}
              >
                {label}
              </div>

              <div
                style={{
                  fontSize: 14,
                  fontWeight: 1000,
                  color:
                    label ===
                    "DIRECTION"
                      ? COLORS.red
                      : COLORS.text,
                  marginTop: 3,
                }}
              >
                {value}
              </div>
            </div>
          )
        )}
      </div>
    </button>
  );
}

/* =========================================================
   PAGE
========================================================= */

export default function JournalFull() {
  const linkedParams = useMemo(
    () =>
      new URLSearchParams(
        typeof window !== "undefined"
          ? window.location.search
          : ""
      ),
    []
  );

  const linkedCandidateId =
    linkedParams.get("candidateId") || "";

  const linkedSymbol =
    (linkedParams.get("symbol") || "ES").toUpperCase();

  const linkedTf =
    linkedParams.get("tf") || "10m";

  const linkedStrategyId =
    linkedParams.get("strategyId") ||
    "intraday_scalp@10m";

  const linkedSetupClass =
    linkedParams.get("setupClass") || "";

  const linkedSetupQuery = new URLSearchParams({
    symbol: linkedSymbol,
    tf: linkedTf,
    strategyId: linkedStrategyId,
  });

  if (linkedCandidateId) {
    linkedSetupQuery.set(
      "candidateId",
      linkedCandidateId
    );
  }

  if (linkedSetupClass) {
    linkedSetupQuery.set(
      "setupClass",
      linkedSetupClass
    );
  }

  const linkedChartHref =
    `/chart?${linkedSetupQuery.toString()}`;

  const linkedStrategiesHref =
    `/strategies?${linkedSetupQuery.toString()}`;

  const [
    data,
    setData,
  ] = useState({
    ok: true,
    trades: [],
  });

  const [
    error,
    setError,
  ] = useState("");

  const [
    lastFetch,
    setLastFetch,
  ] = useState(null);

  const [
    modeFilter,
    setModeFilter,
  ] = useState("REAL");

  const [
    statusFilter,
    setStatusFilter,
  ] = useState("ALL");

  const [
    timeFilter,
    setTimeFilter,
  ] = useState("ALL");

  const [
    selectedTradeId,
    setSelectedTradeId,
  ] = useState(null);

  const [
    marks,
    setMarks,
  ] = useState({});

  /* ---------------------------------------------------------
     JOURNAL POLLING
  --------------------------------------------------------- */

  useEffect(() => {
    document.title =
      "Frye Dashboard — Full Trade Journal";

    let alive = true;
    let timer = null;

    async function pullJournal() {
      try {
        const response =
          await fetch(
            `${API_BASE}/api/v1/trade-journal`,
            {
              cache:
                "no-store",
              headers: {
                accept:
                  "application/json",
              },
            }
          );

        const json =
          await response.json();

        if (!alive) {
          return;
        }

        setData(
          json || {
            ok: true,
            trades: [],
          }
        );

        setError("");
        setLastFetch(
          new Date().toISOString()
        );
      } catch (err) {
        if (!alive) {
          return;
        }

        setError(
          String(
            err?.message ||
            err
          )
        );
      } finally {
        if (alive) {
          timer =
            setTimeout(
              pullJournal,
              JOURNAL_POLL_MS
            );
        }
      }
    }

    pullJournal();

    return () => {
      alive = false;

      if (timer) {
        clearTimeout(
          timer
        );
      }
    };
  }, []);

  const allTrades =
    Array.isArray(
      data?.trades
    )
      ? data.trades
      : [];

  const linkedTrade =
    linkedCandidateId
      ? allTrades.find(
          (trade) =>
            getTradeCandidateId(trade) ===
            linkedCandidateId
        ) || null
      : null;

  useEffect(() => {
    if (!linkedTrade) {
      return;
    }

    if (linkedTrade?.tradeId) {
      setSelectedTradeId(
        linkedTrade.tradeId
      );
    }

    const linkedMode =
      getTradeMode(
        linkedTrade
      );

    if (
      linkedMode === "REAL" ||
      linkedMode === "PAPER"
    ) {
      setModeFilter(
        linkedMode
      );
    }

    setTimeFilter("ALL");
    setStatusFilter("ALL");
  }, [
    linkedTrade?.tradeId,
    linkedCandidateId,
  ]);

  const openSymbols =
    useMemo(() => {
      const symbols =
        new Set();

      for (
        const trade
        of allTrades
      ) {
        if (
          upper(
            trade?.status
          ) !== "OPEN"
        ) {
          continue;
        }

        if (
          upper(
            trade?.assetType
          ) !== "FUTURES"
        ) {
          continue;
        }

        const symbol =
          getExactFuturesContractCode(
            trade
          ) ||
          normalizeMarketSymbol(
            trade
          );

        if (symbol) {
          symbols.add(
            symbol
          );
        }
      }

      return [
        ...symbols,
      ];
    }, [allTrades]);

  const [
    trackedTrades,
    setTrackedTrades,
  ] = useState([]);

  useEffect(() => {
    let alive = true;
    let timer = null;
    async function pullTracked() {
      try {
        const r = await fetch(
          `${API_BASE}/api/v1/trade-journal/not-executed`,
          { cache: "no-store", headers: { accept: "application/json" } }
        );
        if (r.ok) {
          const j = await r.json();
          if (alive) setTrackedTrades(Array.isArray(j?.trades) ? j.trades : []);
        }
      } catch (_) {
        /* keep last good */
      } finally {
        if (alive) timer = setTimeout(pullTracked, JOURNAL_POLL_MS);
      }
    }
    pullTracked();
    return () => { alive = false; if (timer) clearTimeout(timer); };
  }, []);

  /* ---------------------------------------------------------
     ACTIVE TRADING CONTRACT (header)
  --------------------------------------------------------- */

  const [
    activeContract,
    setActiveContract,
  ] = useState({ symbol: null, price: null });

  useEffect(() => {
    let alive = true;
    let timer = null;
    async function pullActive() {
      try {
        const r = await fetch(
          `${API_BASE}/api/v1/futures/ohlc?symbol=MES&tf=1m&limit=2&debug=1`,
          { cache: "no-store" }
        );
        const j = await r.json();
        const bars = Array.isArray(j?.bars) ? j.bars : [];
        const last = j?.lastBar || bars[bars.length - 1];
        const price = safeNum(last?.close);
        if (alive && j?.resolvedSymbol) {
          setActiveContract({ symbol: j.resolvedSymbol, price });
        }
      } catch (_) {
        /* keep last good */
      } finally {
        if (alive) timer = setTimeout(pullActive, MARK_POLL_MS);
      }
    }
    pullActive();
    return () => { alive = false; if (timer) clearTimeout(timer); };
  }, []);

  /* ---------------------------------------------------------
     LIVE FUTURES MARKS
  --------------------------------------------------------- */

  useEffect(() => {
    if (
      !openSymbols.length
    ) {
      return;
    }

    let alive = true;
    let timer = null;

    async function pullMarks() {
      const next = {};

      await Promise.all(
        openSymbols.map(
          async (
            symbol
          ) => {
            try {
              const response =
                await fetch(
                  `${API_BASE}/api/v1/futures/ohlc?symbol=${encodeURIComponent(
                    symbol
                  )}&tf=1m`,
                  {
                    cache:
                      "no-store",
                  }
                );

              const json =
                await response.json();

              const rows =
                Array.isArray(
                  json
                )
                  ? json
                  : Array.isArray(
                      json?.bars
                    )
                  ? json.bars
                  : Array.isArray(
                      json?.data
                    )
                  ? json.data
                  : [];

              const last =
                rows.length
                  ? rows[
                      rows.length -
                        1
                    ]
                  : null;

              const close =
                safeNum(
                  last?.close
                ) ??
                safeNum(
                  last?.c
                );

              if (
                close != null
              ) {
                next[
                  symbol
                ] = close;
              }
            } catch {
              // Keep previous mark.
            }
          }
        )
      );

      if (!alive) {
        return;
      }

      if (
        Object.keys(
          next
        ).length
      ) {
        setMarks(
          (previous) => ({
            ...previous,
            ...next,
          })
        );
      }

      timer =
        setTimeout(
          pullMarks,
          MARK_POLL_MS
        );
    }

    pullMarks();

    return () => {
      alive = false;

      if (timer) {
        clearTimeout(
          timer
        );
      }
    };
  }, [
    openSymbols.join(
      "|"
    ),
  ]);

  /* ---------------------------------------------------------
     FILTERS
  --------------------------------------------------------- */

  const modeTrades =
    allTrades.filter(
      (trade) =>
        modeFilter ===
          "ALL" ||
        getTradeMode(
          trade
        ) === modeFilter
    );

  const timeTrades =
    modeTrades.filter(
      (trade) =>
        timeFilter ===
          "ALL" ||
        getTradeDate(
          trade
        ) === todayKey()
    );

  const filteredTrades =
    timeTrades.filter(
      (trade) =>
        statusFilter ===
          "ALL" ||
        upper(
          trade?.status
        ) === statusFilter
    );

  const openTrades =
    timeTrades.filter(
      (trade) =>
        upper(
          trade?.status
        ) === "OPEN"
    );

  const analyticsMark =
    safeNum(
      marks.MES
    ) ??
    safeNum(
      marks[
        openSymbols[0]
      ]
    );

  const analytics =
    calculateAnalytics(
      modeTrades,
      {
        marks,
        mark:
          analyticsMark,
      }
    );

  /* ---------------------------------------------------------
     TOTALS
  --------------------------------------------------------- */

  const grossTotal =
    (modeFilter === "PAPER"
      ? trackedRealizedTotal(trackedTrades, { todayOnly: timeFilter !== "ALL", todayKey: todayKey() })
      : 0) +
    timeTrades.reduce(
      (sum, trade) =>
        sum +
        (
          getGrossRealized(
            trade
          ) || 0
        ),
      0
    );

  const feeTotal =
    timeTrades.reduce(
      (sum, trade) =>
        sum +
        (
          getActualFees(
            trade
          ) || 0
        ),
      0
    );

  // Owner decision (Nov 28 / Dec 2): tracked Strategy 1 PAPER trades (Engine 8
  // error) count as real PAPER trades, so the PAPER summary tiles include them.
  const trackedPaperTotal =
    modeFilter === "PAPER"
      ? trackedRealizedTotal(trackedTrades, { todayOnly: timeFilter !== "ALL", todayKey: todayKey() })
      : 0;

  const netTotal =
    trackedPaperTotal +
    timeTrades.reduce(
      (sum, trade) =>
        sum +
        (
          getNetRealized(
            trade
          ) || 0
        ),
      0
    );

  const unrealizedTotal =
    openTrades.reduce(
      (sum, trade) => {
        const symbol =
          getExactFuturesContractCode(
            trade
          ) ||
          normalizeMarketSymbol(
            trade
          );

        const live =
          calculateLivePosition(
            trade,
            marks[symbol]
          );

        return (
          sum +
          (
            live.unrealizedPnL ||
            0
          )
        );
      },
      0
    );

  const openContracts =
    openTrades.reduce(
      (sum, trade) =>
        sum +
        (
          safeNum(
            trade?.qty
              ?.remainingQty
          ) || 0
        ),
      0
    );

  const dailyAccountTotal =
    modeFilter === "REAL"
      ? (
          safeNum(
            analytics
              ?.all
              ?.dailyAccountPnL
          ) ?? 0
        )
      : null;

  /* ---------------------------------------------------------
     ACCOUNT CARDS
  --------------------------------------------------------- */

  const accountOpenTrades =
    [
      "INTRADAY",
      "SWING",
    ]
      .map(
        (account) =>
          openTrades.find(
            (trade) =>
              getAccountLabel(
                trade
              ) === account
          )
      )
      .filter(Boolean);

  /* ---------------------------------------------------------
     SELECTED TRADE
  --------------------------------------------------------- */

  const selectedTrade =
    linkedTrade ||
    filteredTrades.find(
      (trade) =>
        trade?.tradeId ===
        selectedTradeId
    ) ||
    filteredTrades[0] ||
    null;

  const selectedAccount =
    selectedTrade
      ? getAccountLabel(
          selectedTrade
        )
      : null;

  const selectedDailyAccountPnL =
    selectedAccount === "INTRADAY" ||
    selectedAccount === "SWING"
      ? (
          safeNum(
            analytics
              ?.strategies
              ?.[
                selectedAccount
              ]
              ?.dailyAccountPnL
          ) ??
          safeNum(
            analytics
              ?.strategies
              ?.[
                selectedAccount
              ]
              ?.daily
              ?.realizedNet
          )
        )
      : null;

  // Strategy 1 trades approved by Engine 6 that Engine 8 failed to send
  // (owner decision Nov 28): shown in the PAPER executions list, labeled.
  const trackedRows =
    modeFilter === "PAPER" || modeFilter === "ALL"
      ? trackedTrades.flatMap((t) => {
          const trade = {
            tradeId: t.tradeId,
            direction: t.direction,
            status: t.status,
            symbol: t.symbol,
            futuresContractCode: t.symbol,
            tracked: true,
          };
          const sign = upper(t.direction) === "SHORT" ? -1 : 1;
          const rows = [
            {
              trade,
              event: {
                ts: t.entryTime || t.approvalTime,
                eventType: "ENTRY · ENGINE 8 ERROR",
                price: t.entryPrice,
                fillQuantity: t.contracts,
              },
            },
          ];
          for (const l of t.legs || []) {
            if (l.exitPrice == null) continue;
            rows.push({
              trade,
              event: {
                ts: l.exitTime,
                eventType: `EXIT ${l.leg} · ENGINE 8 ERROR`,
                price: l.exitPrice,
                fillQuantity: l.contracts ?? 1,
                netEventRealizedPnL:
                  sign * (l.exitPrice - t.entryPrice) *
                  (l.contracts ?? 1) * (t.dollarsPerPoint ?? 5),
              },
            });
          }
          return rows;
        })
      : [];

  const recentRows =
    [
      ...buildEventRows(
        filteredTrades
      ),
      ...trackedRows,
    ]
      .sort(
        (a, b) =>
          (Date.parse(b?.event?.ts || 0) || 0) -
          (Date.parse(a?.event?.ts || 0) || 0)
      )
      .slice(
        0,
        30
      );

  // Header shows the contract the system trades (backend's active MES
  // contract, e.g. MESZ6), not whichever position happens to be open.
  const headlineSymbol =
    activeContract.symbol ||
    "MES";

  const headlineMark =
    activeContract.price;

  return (
    <div
      style={{
        // Not "100vh": public/index.html's anti-100vh sanitizer turns that into
        // max-height 92vh + overflow hidden, which cut off the bottom of the journal.
        minHeight: "100dvh",
        width: "100vw",
        background: COLORS.page,
        color: COLORS.text,
        padding: 10,
        boxSizing: "border-box",
        overflowX: "auto",
        fontFamily: "Arial, Helvetica, sans-serif",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "none",
          margin: 0,
          boxSizing: "border-box",
          border: `1px solid ${COLORS.line}`,
          background: "#040b14",
          boxShadow: "0 18px 50px rgba(0,0,0,.55)",
        }}
      >
        {/* =================================================
            HEADER
        ================================================= */}

        <header
          style={{
            display: "grid",
            gridTemplateColumns:
              "1fr 180px 300px 220px",
            borderBottom:
              `1px solid ${COLORS.line}`,
            minHeight: 78,
          }}
        >
          <div
            style={{
              padding:
                "14px 20px",
            }}
          >
            <div
              style={{
                fontSize: 34,
                fontWeight: 1000,
                letterSpacing:
                  ".02em",
              }}
            >
              ▣ FULL TRADE JOURNAL
            </div>

            <div
              style={{
                fontSize: 13,
                color:
                  COLORS.muted,
                fontWeight: 800,
              }}
            >
              All your trades. All accounts. Complete performance.
            </div>
          </div>

          <div
            style={{
              padding: 14,
              borderLeft:
                `1px solid ${COLORS.line}`,
            }}
          >
            <div
              style={{
                fontSize: 18,
                fontWeight: 1000,
              }}
            >
              {headlineSymbol}
            </div>

            <div
              style={{
                fontSize: 11,
                color:
                  COLORS.muted,
              }}
            >
              LIVE MARKET
            </div>
          </div>

          <div
            style={{
              padding: 14,
              borderLeft:
                `1px solid ${COLORS.line}`,
            }}
          >
            <div
              style={{
                fontSize: 11,
                color:
                  COLORS.muted,
                fontWeight: 900,
              }}
            >
              CURRENT PRICE
            </div>

            <div
              style={{
                fontSize: 27,
                fontWeight: 1000,
                color:
                  COLORS.green,
              }}
            >
              {fmtNum(
                headlineMark
              )}
            </div>
          </div>

          <div
            style={{
              padding: 14,
              borderLeft:
                `1px solid ${COLORS.line}`,
            }}
          >
            <div
              style={{
                fontSize: 11,
                color:
                  COLORS.muted,
                fontWeight: 900,
              }}
            >
              LAST UPDATED
            </div>

            <div
              style={{
                fontSize: 18,
                fontWeight: 1000,
              }}
            >
              {lastFetch
                ? toAzTime(
                    lastFetch
                  )
                : "—"}
            </div>

            <div
              style={{
                fontSize: 11,
                color:
                  error
                    ? COLORS.red
                    : COLORS.green,
                fontWeight: 900,
              }}
            >
              {error
                ? "ERROR"
                : "LIVE"}
            </div>
          </div>
        </header>

        {linkedCandidateId ? (
          <div
            style={{
              margin: "12px 12px 0",
              border:
                linkedTrade
                  ? "1px solid rgba(34,197,94,.36)"
                  : "1px solid rgba(251,191,36,.36)",
              background:
                linkedTrade
                  ? "rgba(20,83,45,.14)"
                  : "rgba(120,53,15,.14)",
              borderRadius: 8,
              padding: "10px 12px",
              display: "flex",
              gap: 12,
              alignItems: "center",
              flexWrap: "wrap",
              fontSize: 12,
            }}
          >
            <strong
              style={{
                color:
                  linkedTrade
                    ? COLORS.green
                    : COLORS.gold,
              }}
            >
              LINKED ENGINE26 CANDIDATE
            </strong>

            <span
              style={{
                color: COLORS.text,
                fontWeight: 1000,
              }}
            >
              {linkedCandidateId}
            </span>

            {linkedTrade ? (
              <>
                <span
                  style={{
                    color: COLORS.muted,
                  }}
                >
                  Engine10 trade:
                </span>

                <span
                  style={{
                    color: COLORS.text,
                    fontWeight: 900,
                  }}
                >
                  {linkedTrade?.tradeId || "—"}
                </span>

                <Link
                  to={linkedChartHref}
                  style={{
                    marginLeft: "auto",
                    textDecoration: "none",
                    border: "1px solid rgba(56,189,248,.36)",
                    background: "rgba(14,116,144,.12)",
                    color: "#7dd3fc",
                    borderRadius: 7,
                    padding: "5px 8px",
                    fontWeight: 900,
                  }}
                >
                  BACK TO CHART
                </Link>

                <Link
                  to={linkedStrategiesHref}
                  style={{
                    textDecoration: "none",
                    border: "1px solid rgba(34,197,94,.34)",
                    background: "rgba(20,83,45,.12)",
                    color: "#86efac",
                    borderRadius: 7,
                    padding: "5px 8px",
                    fontWeight: 900,
                  }}
                >
                  BACK TO STRATEGIES
                </Link>
              </>
            ) : (
              <span
                style={{
                  color: COLORS.gold,
                  fontWeight: 900,
                }}
              >
                No Engine10 journal trade exists for this candidate yet.
              </span>
            )}
          </div>
        ) : null}

        {/* =================================================
            FILTER BAR
        ================================================= */}

        <div
          style={{
            display: "flex",
            justifyContent:
              "space-between",
            gap: 12,
            padding: 12,
            borderBottom:
              `1px solid ${COLORS.line}`,
            flexWrap: "wrap",
          }}
        >
          <div
            style={{
              display: "flex",
              gap: 10,
            }}
          >
            <FilterButton
              active={
                modeFilter ===
                "REAL"
              }
              tone="real"
              onClick={() =>
                setModeFilter(
                  "REAL"
                )
              }
            >
              ▥ REAL TRADING
            </FilterButton>

            <FilterButton
              active={
                modeFilter ===
                "PAPER"
              }
              tone="paper"
              onClick={() =>
                setModeFilter(
                  "PAPER"
                )
              }
            >
              ▣ PAPER TRADING
            </FilterButton>

            <Link
              to="/manual-paper-accounts"
              aria-label="Open Manual Paper Trades"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                minHeight: 42,
                padding: "0 20px",
                borderRadius: 7,
                border: `1px solid ${COLORS.blueLine}`,
                background: COLORS.panelAlt,
                color: COLORS.text,
                fontWeight: 950,
                fontSize: 14,
                textDecoration: "none",
                whiteSpace: "nowrap",
                boxSizing: "border-box",
              }}
            >
              ▣ MANUAL PAPER TRADES
            </Link>

            <FilterButton
              active={
                modeFilter ===
                "ALL"
              }
              onClick={() =>
                setModeFilter(
                  "ALL"
                )
              }
            >
              ◉ ALL TRADES
            </FilterButton>

          </div>

          <div
            style={{
              display: "flex",
              gap: 10,
            }}
          >
            <FilterButton
              active={
                timeFilter ===
                "ALL"
              }
              onClick={() =>
                setTimeFilter(
                  "ALL"
                )
              }
            >
              ▣ ALL TIME
            </FilterButton>

            <FilterButton
              active={
                timeFilter ===
                "TODAY"
              }
              onClick={() =>
                setTimeFilter(
                  "TODAY"
                )
              }
            >
              ▣ TODAY
            </FilterButton>

            <FilterButton
              active={
                statusFilter ===
                "OPEN"
              }
              tone="open"
              onClick={() =>
                setStatusFilter(
                  statusFilter ===
                    "OPEN"
                    ? "ALL"
                    : "OPEN"
                )
              }
            >
              ⊙ OPEN
            </FilterButton>

            <FilterButton
              active={
                statusFilter ===
                "CLOSED"
              }
              onClick={() =>
                setStatusFilter(
                  statusFilter ===
                    "CLOSED"
                    ? "ALL"
                    : "CLOSED"
                )
              }
            >
              ◉ CLOSED
            </FilterButton>
          </div>
        </div>

        {modeFilter === "NOT_EXECUTED" ? (
          <JournalNotExecutedTrades />
        ) : (
        <>
        {/* =================================================
            SUMMARY STRIP
        ================================================= */}

        <section
          style={{
            margin: 12,
            border:
              `1px solid ${
                modeFilter ===
                "PAPER"
                  ? COLORS.blueLine
                  : COLORS.greenLine
              }`,
            borderRadius: 8,
            background:
              modeFilter ===
              "PAPER"
                ? COLORS.blueSoft
                : COLORS.greenSoft,
          }}
        >
          <div
            style={{
              padding:
                "10px 14px",
              fontSize: 18,
              color:
                modeFilter ===
                "PAPER"
                  ? COLORS.blue
                  : COLORS.green,
              fontWeight: 1000,
            }}
          >
            {modeFilter ===
            "PAPER"
              ? "▣ PAPER TRADING"
              : "▥ REAL TRADING"}

            {timeFilter ===
            "TODAY"
              ? " — TODAY"
              : ""}
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "1.25fr repeat(7, 1fr)",
              borderTop:
                `1px solid ${COLORS.line}`,
            }}
          >
            <SummaryMetric
              label={
                modeFilter ===
                "REAL"
                  ? "DAILY ACCOUNT P&L"
                  : "PAPER NET P&L"
              }
              value={
                modeFilter ===
                "REAL"
                  ? fmtMoney(
                      dailyAccountTotal
                    )
                  : fmtMoney(
                      netTotal
                    )
              }
              color={
                pnlColor(
                  modeFilter ===
                    "REAL"
                    ? dailyAccountTotal
                    : netTotal
                )
              }
            />

            <SummaryMetric
              label="GROSS REALIZED"
              value={fmtMoney(
                grossTotal
              )}
              color={pnlColor(
                grossTotal
              )}
            />

            <SummaryMetric
              label="ACTUAL FEES"
              value={
                feeTotal
                  ? fmtNegativeMoney(
                      feeTotal
                    )
                  : "—"
              }
              color={
                COLORS.gold
              }
            />

            <SummaryMetric
              label="NET REALIZED"
              value={fmtMoney(
                netTotal
              )}
              color={pnlColor(
                netTotal
              )}
            />

            <SummaryMetric
              label="LIVE UNREALIZED"
              value={fmtMoney(
                unrealizedTotal
              )}
              color={pnlColor(
                unrealizedTotal
              )}
            />

            <SummaryMetric
              label="TOTAL TRADE P&L"
              value={fmtMoney(
                netTotal +
                unrealizedTotal
              )}
              color={pnlColor(
                netTotal +
                unrealizedTotal
              )}
            />

            <SummaryMetric
              label="OPEN CAMPAIGNS"
              value={
                openTrades.length
              }
            />

            <SummaryMetric
              label="OPEN CONTRACTS"
              value={
                openContracts
              }
            />
          </div>
        </section>

        {modeFilter === "PAPER" ? (() => {
          const today = todayKey();
          const todayRealized =
            paperRealizedOnDay(modeTrades, today) +
            trackedRealizedTotal(trackedTrades, { todayOnly: true, todayKey: today });
          const todayTotal = todayRealized + (unrealizedTotal || 0);
          return (
            <section
              style={{
                margin: 12,
                border: `1px solid ${COLORS.line}`,
                borderRadius: 8,
                background: COLORS.panel,
                display: "grid",
                gridTemplateColumns: "1.25fr repeat(4, 1fr)",
              }}
            >
              <div style={{ padding: "12px 14px", fontSize: 16, fontWeight: 1000, color: COLORS.blue }}>
                ▣ TODAY (AZ) — RUNNING TOTAL
              </div>
              <SummaryMetric label="REALIZED TODAY" value={fmtMoney(todayRealized)} color={pnlColor(todayRealized)} />
              <SummaryMetric label="LIVE UNREALIZED" value={fmtMoney(unrealizedTotal)} color={pnlColor(unrealizedTotal)} />
              <SummaryMetric label="TODAY TOTAL" value={fmtMoney(todayTotal)} color={pnlColor(todayTotal)} />
              <SummaryMetric label="CONTRACTS OPEN" value={openContracts} />
            </section>
          );
        })() : null}

        {/* Seven strategies are the primary REAL control center.
            Preserve the established PAPER view and historical metrics below. */}
        {modeFilter === "REAL" ? (
          <>
            <JournalRealStrategySections trades={allTrades} marks={marks} />
            <details style={{ margin: 12, padding: 12, background: COLORS.panel,
              border: `1px solid ${COLORS.line}`, borderRadius: 8 }}>
              <summary style={{ cursor: "pointer", fontSize: 13,
                color: COLORS.gold, fontWeight: 950 }}>
                EXPAND LEGACY INTRADAY / SWING PERFORMANCE ANALYTICS
              </summary>
              <JournalPerformanceAnalytics analytics={analytics} modeFilter="REAL" />
            </details>
          </>
        ) : (
          <JournalPerformanceAnalytics analytics={analytics} modeFilter={modeFilter} />
        )}

        {modeFilter === "PAPER" ? (
          <>
            <JournalPaperWinLossWithNotExecuted
              paperTrades={modeTrades}
              getNetRealized={getNetRealized}
            />
            <JournalNotExecutedTrades embeddedInPaper journalTrades={modeTrades} />
          </>
        ) : null}

        {/* =================================================
            RECENT EXECUTIONS
        ================================================= */}

        <section
          style={{
            margin: 12,
            border:
              `1px solid ${COLORS.line}`,
            borderRadius: 8,
            overflow:
              "hidden",
            background:
              COLORS.panel,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent:
                "space-between",
              padding:
                "10px 12px",
              fontWeight: 1000,
            }}
          >
            <span>
              RECENT TRADES / EXECUTIONS
            </span>

            <span
              style={{
                fontSize: 11,
                color:
                  COLORS.muted,
              }}
            >
              Showing {
                recentRows.length
              } recent events
            </span>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "130px 120px 1.7fr 100px 100px 150px 120px 90px 140px 120px",
              background:
                COLORS.panelAlt,
              borderTop:
                `1px solid ${COLORS.line}`,
              borderBottom:
                `1px solid ${COLORS.line}`,
              fontSize: 10,
              color:
                COLORS.muted,
              fontWeight: 950,
              padding:
                "7px 10px",
            }}
          >
            {[
              "TIME",
              "ACCOUNT",
              "TRADE ID",
              "SYMBOL",
              "DIRECTION",
              "EVENT",
              "PRICE",
              "QTY",
              "REALIZED P&L",
              "STATUS",
            ].map(
              (label) => (
                <div
                  key={
                    label
                  }
                >
                  {label}
                </div>
              )
            )}
          </div>

          {recentRows.length ? (
            recentRows.map(
              (
                {
                  trade,
                  event,
                },
                index
              ) => {
                const eventPnl =
                  safeNum(
                    event
                      ?.netEventRealizedPnL
                  ) ??
                  safeNum(
                    event
                      ?.grossEventRealizedPnL
                  ) ??
                  safeNum(
                    event
                      ?.eventRealizedPnL
                  );

                return (
                  <button
                    key={`${event?.ts}-${index}`}
                    type="button"
                    onClick={() =>
                      trade.tracked
                        ? null
                        : setSelectedTradeId(
                            trade.tradeId
                          )
                    }
                    style={{
                      width: "100%",
                      display: "grid",
                      gridTemplateColumns:
                        "130px 120px 1.7fr 100px 100px 150px 120px 90px 140px 120px",
                      padding:
                        "8px 10px",
                      border: 0,
                      borderBottom:
                        `1px solid ${COLORS.lineSoft}`,
                      background:
                        selectedTrade
                          ?.tradeId ===
                        trade.tradeId
                          ? COLORS.panelSelected
                          : COLORS.panel,
                      color:
                        COLORS.text,
                      textAlign:
                        "left",
                      fontSize: 12,
                      fontWeight: 850,
                      cursor:
                        "pointer",
                    }}
                  >
                    <div>
                      {toAzTime(
                        event?.ts
                      )}
                    </div>

                    <div
                      style={{
                        color:
                          getAccountLabel(
                            trade
                          ) ===
                          "SWING"
                            ? COLORS.gold
                            : COLORS.green,
                      }}
                    >
                      {trade.tracked
                        ? "PAPER (TRACKED)"
                        : getAccountLabel(
                            trade
                          )}
                    </div>

                    <div>
                      {trade.tradeId}
                    </div>

                    <div>
                      {normalizeMarketSymbol(
                        trade
                      )}
                    </div>

                    <div
                      style={{
                        color:
                          COLORS.red,
                      }}
                    >
                      {upper(
                        trade?.direction
                      )}
                    </div>

                    <div>
                      {event?.eventType ||
                        "—"}
                    </div>

                    <div>
                      {fmtNum(
                        event?.price
                      )}
                    </div>

                    <div>
                      {event
                        ?.fillQuantity ??
                        event?.qtyClosed ??
                        "—"}
                    </div>

                    <div
                      style={{
                        color:
                          pnlColor(
                            eventPnl
                          ),
                      }}
                    >
                      {fmtMoney(
                        eventPnl
                      )}
                    </div>

                    <div
                      style={{
                        color:
                          upper(
                            trade?.status
                          ) ===
                          "OPEN"
                            ? COLORS.green
                            : COLORS.blue,
                      }}
                    >
                      {upper(
                        trade?.status
                      )}
                    </div>
                  </button>
                );
              }
            )
          ) : (
            <div
              style={{
                padding: 20,
                color:
                  COLORS.muted,
              }}
            >
              No trades for these filters.
            </div>
          )}
        </section>

        {/* =================================================
            SELECTED TRADE
        ================================================= */}

        {selectedTrade ? (
          <section
            style={{
              margin: 12,
              border:
                `1px solid ${COLORS.line}`,
              borderRadius: 8,
              padding: 14,
              background:
                COLORS.panel,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent:
                  "space-between",
                alignItems:
                  "center",
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: 18,
                    fontWeight: 1000,
                  }}
                >
                  SELECTED TRADE — {
                    getAccountLabel(
                      selectedTrade
                    )
                  } / {
                    normalizeMarketSymbol(
                      selectedTrade
                    )
                  } {
                    upper(
                      selectedTrade
                        ?.direction
                    )
                  }
                </div>

                <div
                  style={{
                    fontSize: 11,
                    color:
                      COLORS.muted,
                    marginTop: 3,
                  }}
                >
                  {
                    selectedTrade
                      .tradeId
                  }
                </div>
              </div>

              <div
                style={{
                  fontSize: 13,
                  fontWeight: 1000,
                  color:
                    upper(
                      selectedTrade
                        ?.status
                    ) ===
                    "OPEN"
                      ? COLORS.green
                      : COLORS.blue,
                }}
              >
                {upper(
                  selectedTrade
                    ?.status
                )}
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(6, 1fr)",
                gap: 8,
                marginTop: 12,
              }}
            >
              <AnalyticsMetric
                label="ENTRY"
                value={fmtNum(
                  selectedTrade
                    ?.entry?.price
                )}
                sub={toAz(
                  selectedTrade
                    ?.entry?.time,
                  true
                )}
              />

              <AnalyticsMetric
                label="REMAINING"
                value={String(
                  selectedTrade
                    ?.qty
                    ?.remainingQty ??
                    "—"
                )}
                sub="Contracts"
              />

              <AnalyticsMetric
                label="GROSS REALIZED"
                value={fmtMoney(
                  getGrossRealized(
                    selectedTrade
                  )
                )}
                sub="Trade P&L"
              />

              <AnalyticsMetric
                label="ACTUAL FEES"
                value={fmtNegativeMoney(
                  getActualFees(
                    selectedTrade
                  )
                )}
                sub="Broker fees"
              />

              <AnalyticsMetric
                label="NET REALIZED"
                value={fmtMoney(
                  getNetRealized(
                    selectedTrade
                  )
                )}
                sub="After fees"
              />

              <AnalyticsMetric
                label="DAILY ACCOUNT P&L"
                value={fmtMoney(
                  selectedDailyAccountPnL
                )}
                sub={
                  selectedAccount ||
                  "—"
                }
              />
            </div>
          </section>
        ) : null}

        </>
        )}

        {/* =================================================
            FOOTER
        ================================================= */}

        <footer
          style={{
            display: "flex",
            justifyContent:
              "space-between",
            padding:
              "10px 14px",
            borderTop:
              `1px solid ${COLORS.line}`,
            fontSize: 11,
            color:
              COLORS.muted,
          }}
        >
          <span>
            ◈ All times are Arizona (America/Phoenix) • Journal polls every 15s • Futures marks every 5s
          </span>

          <i>
            This is your complete trading history. Review, learn, improve.
          </i>
        </footer>
      </div>
    </div>
  );
}
