import React, { useEffect, useState } from "react";
import { API_BASE, JOURNAL_POLL_MS, COLORS } from "../journalConstants.js";

// Strategy 1 PAPER trades: Engine 8 fills (from the main journal) plus trades
// Engine 6 approved that Engine 8 failed to send (tracked from the plan).
// Owner decisions: tracked trades count in PAPER win/loss (Nov 28); one table
// and one Detailed Performance for all Strategy 1 PAPER trades (Dec 1).
const ENDPOINTS = [
  "/api/v1/trade-journal/not-executed",
  "/api/v1/trade-journal/blocked", // first-release address, until #430 is live
];

function n(v) {
  const x = Number(v);
  return Number.isFinite(x) ? x : null;
}

function money(v) {
  const x = n(v);
  if (x == null) return "—";
  const s = Math.abs(x).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${x < 0 ? "-" : "+"}$${s}`;
}

function pts(v) {
  const x = n(v);
  if (x == null) return "—";
  return `${x > 0 ? "+" : ""}${x}`;
}

function color(v) {
  const x = n(v);
  if (x == null || x === 0) return COLORS.text;
  return x > 0 ? COLORS.green : COLORS.red;
}

function az(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-US", {
    timeZone: "America/Phoenix", month: "2-digit", day: "2-digit",
    hour: "numeric", minute: "2-digit",
  });
}

function engineLabel(t) {
  if (t.source === "FILLED") return t.ownerAdjusted ? "Filled · owner adjustment" : "Filled by system";
  const raw = String(t.failedEngine ?? t.blockedBy ?? "");
  return /engine8/i.test(raw) ? "Engine 8 error" : raw.replace(/_/g, " ") || "—";
}

function Metric({ label, value, tone }) {
  return (
    <div style={{ padding: "10px 14px", borderRight: `1px solid ${COLORS.line}` }}>
      <div style={{ fontSize: 11, color: COLORS.muted, fontWeight: 900, letterSpacing: 0.4 }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 1000, color: tone || COLORS.text, marginTop: 4 }}>{value}</div>
    </div>
  );
}

const th = { textAlign: "left", padding: "8px 10px", fontSize: 11, color: COLORS.muted, fontWeight: 900, borderBottom: `1px solid ${COLORS.line}`, whiteSpace: "nowrap" };
const td = { padding: "8px 10px", fontSize: 13, color: COLORS.text, borderBottom: `1px solid ${COLORS.lineSoft}`, whiteSpace: "nowrap", verticalAlign: "top" };

function reasonLabel(r) {
  const map = {
    TARGET_1_AT_80PCT_WIDE_GAP: "Target 1 (80% rule)",
    NEGOTIATED_ZONE_TOUCH: "Target 1 (zone touch)",
    TARGET_1: "Target 1",
    TARGET_2: "Target 2 (midline)",
    TARGET_3: "Target 3 (midline)",
    ZONE_MIDLINE: "Zone midline",
    PROFIT_LOCK_50PCT: "50% profit lock",
    PROFIT_LOCK_STOP: "50% profit lock",
    TARGET_EXIT: "Target",
    OWNER_ADJUSTMENT: "Owner adjustment",
  };
  return map[r] || (r ? String(r).replace(/_/g, " ").toLowerCase() : "—");
}

// Strategy 1 PAPER trades that Engine 8 actually filled (from the main journal),
// converted to the same shape as the tracked rows so one table and one
// Detailed Performance cover every Strategy 1 PAPER trade (owner request Dec 1).
const EXIT_TYPES = /^(BLOCK_\d+_EXIT|FINAL_EXIT|STOP_EXIT|TARGET_EXIT|EXIT|PARTIAL_EXIT|REDUCE)$/;
export function filledStrategy1Trades(journalTrades = []) {
  return (journalTrades || [])
    .filter((t) => String(t?.accountMode || "").toUpperCase() === "PAPER" && t?.strategyId === "intraday_scalp@10m")
    .map((t) => {
      const entryPrice = n(t?.entry?.price);
      const dpp = n(t?.riskBasis?.dollarsPerPoint) ?? 5;
      const legs = [];
      let ownerAdjusted = false;
      for (const e of t.events || []) {
        if (!EXIT_TYPES.test(String(e?.eventType || ""))) continue;
        const qty = n(e.qtyClosed) ?? n(e.fillQuantity) ?? 0;
        if (!(qty > 0)) continue;
        if (String(e.exitReason || "").toUpperCase() === "OWNER_ADJUSTMENT") ownerAdjusted = true;
        const per = n(e.eventRealizedPoints) != null ? Math.round((n(e.eventRealizedPoints) / qty) * 100) / 100 : null;
        const reason = e.exitReason === "OWNER_ADJUSTMENT" ? "OWNER_ADJUSTMENT" : (e.stopReason || e.exitReason || e.eventType);
        for (let i = 0; i < qty; i += 1) {
          legs.push({ leg: `C${legs.length + 1}`, contracts: 1, exitPrice: n(e.price), exitTime: e.ts || null, pointsPerContract: per, exitReason: reason });
        }
      }
      const status = String(t.status || "").toUpperCase() === "CLOSED" ? "CLOSED" : "OPEN";
      return {
        tradeId: t.tradeId,
        source: "FILLED",
        ownerAdjusted,
        approvalTime: t?.entry?.time || t.createdAt || null,
        entryTime: t?.entry?.time || null,
        direction: String(t.direction || "").toUpperCase(),
        entryPrice,
        stopPrice: n(t?.openingPlan?.officialStopPrice),
        symbol: t.futuresContractCode || "MES",
        planId: t?.identity?.planId || t?.openingPlan?.planId || null,
        status,
        realizedPoints: n(t?.summary?.realizedPoints),
        realizedDollars: n(t?.summary?.realizedPnL),
        dollarsPerPoint: dpp,
        legs,
      };
    });
}

/** "Actual" points: the best per-contract move captured (entry to best exit). */
export function actualPoints(t) {
  const v = (t?.legs || []).map((l) => n(l.pointsPerContract)).filter((x) => x != null);
  return v.length ? Math.max(...v) : null;
}

export function buildDetailedPerformance(trades) {
  const closed = trades
    .filter((t) => t.status === "CLOSED")
    .sort((a, b) => String(a.approvalTime).localeCompare(String(b.approvalTime)));
  const usd = closed.map((t) => n(t.realizedDollars) ?? 0);
  const winsUsd = usd.filter((v) => v > 0);
  const lossUsd = usd.filter((v) => v < 0);
  const legs = closed.flatMap((t) =>
    (t.legs || []).filter((l) => n(l.pointsPerContract) != null).map((l) => ({ t, l })));
  const legWins = legs.filter(({ l }) => l.pointsPerContract > 0).length;
  const rValues = legs
    .map(({ t, l }) => {
      const risk = Math.abs((n(t.entryPrice) ?? 0) - (n(t.stopPrice) ?? NaN));
      return risk > 0 ? l.pointsPerContract / risk : null;
    })
    .filter((v) => v != null && Number.isFinite(v));
  let peak = 0, eq = 0, maxDd = 0;
  for (const v of usd) { eq += v; peak = Math.max(peak, eq); maxDd = Math.min(maxDd, eq - peak); }
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const grossWin = sum(winsUsd), grossLoss = Math.abs(sum(lossUsd));
  return {
    closedCount: closed.length,
    winRate: closed.length ? Math.round((winsUsd.length / closed.length) * 1000) / 10 : null,
    contractWinRate: legs.length ? Math.round((legWins / legs.length) * 1000) / 10 : null,
    contractsClosed: legs.length,
    totalPoints: Number(sum(closed.map((t) => n(t.realizedPoints) ?? 0)).toFixed(2)),
    totalUsd: sum(usd),
    avgWin: winsUsd.length ? sum(winsUsd) / winsUsd.length : null,
    avgLoss: lossUsd.length ? sum(lossUsd) / lossUsd.length : null,
    profitFactor: grossLoss > 0 ? Math.round((grossWin / grossLoss) * 100) / 100 : (grossWin > 0 ? "NO_LOSSES" : null),
    best: usd.length ? Math.max(...usd) : null,
    worst: usd.length ? Math.min(...usd) : null,
    avgPointsPerContract: legs.length ? Math.round((sum(legs.map(({ l }) => l.pointsPerContract)) / legs.length) * 100) / 100 : null,
    avgR: rValues.length ? Math.round((sum(rValues) / rValues.length) * 100) / 100 : null,
    maxDrawdown: maxDd,
  };
}

function DetailCard({ label, value, note, tone }) {
  return (
    <div style={{ border: `1px solid ${COLORS.line}`, borderRadius: 6, background: COLORS.panelAlt, padding: "10px 12px" }}>
      <div style={{ fontSize: 11, color: COLORS.muted, fontWeight: 900, letterSpacing: 0.4 }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 1000, color: tone || COLORS.text, margin: "6px 0 4px" }}>{value}</div>
      <div style={{ fontSize: 11, color: COLORS.muted }}>{note}</div>
    </div>
  );
}

export default function JournalNotExecutedTrades({ embeddedInPaper = false, journalTrades = [] } = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [showDetail, setShowDetail] = useState(true);
  const [open, setOpen] = useState({});

  useEffect(() => {
    let alive = true;
    let timer = null;
    async function pull() {
      try {
        let json = null;
        for (const path of ENDPOINTS) {
          const r = await fetch(`${API_BASE}${path}`, { cache: "no-store", headers: { accept: "application/json" } });
          if (r.ok) { json = await r.json(); break; }
        }
        if (!alive) return;
        if (json) { setData(json); setError(""); } else setError("Tracked trades are unavailable.");
      } catch (err) {
        if (alive) setError(String(err?.message || err));
      } finally {
        if (alive) timer = setTimeout(pull, JOURNAL_POLL_MS);
      }
    }
    pull();
    return () => { alive = false; if (timer) clearTimeout(timer); };
  }, []);

  const trackedTrades = Array.isArray(data?.trades) ? data.trades : [];
  const trades = [...trackedTrades, ...filledStrategy1Trades(journalTrades)]
    .sort((a, b) => String(b.approvalTime || "").localeCompare(String(a.approvalTime || "")));
  const closed = trades.filter((t) => t.status === "CLOSED");
  const wins = closed.filter((t) => (n(t.realizedPoints) ?? 0) > 0).length;
  const losses = closed.filter((t) => (n(t.realizedPoints) ?? 0) < 0).length;
  const winRate = closed.length ? `${Math.round((wins / closed.length) * 100)}%` : "—";
  const totalPts = closed.reduce((s, t) => s + (n(t.realizedPoints) ?? 0), 0);
  const totalUsd = closed.reduce((s, t) => s + (n(t.realizedDollars) ?? 0), 0);

  return (
    <>
      {embeddedInPaper ? null : (
      <section style={{ margin: 12, border: `1px solid ${COLORS.goldLine}`, borderRadius: 8, background: COLORS.goldSoft }}>
        <div style={{ padding: "10px 14px", fontSize: 18, color: COLORS.gold, fontWeight: 1000 }}>
          ◇ STRATEGY 1 TRADES — APPROVED BY ENGINE 6
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", borderTop: `1px solid ${COLORS.line}` }}>
          <Metric label="TRADES" value={trades.length} />
          <Metric label="CLOSED" value={closed.length} />
          <Metric label="OPEN" value={trades.length - closed.length} />
          <Metric label="WINS / LOSSES" value={`${wins} / ${losses}`} />
          <Metric label="WIN RATE" value={winRate} />
          <Metric label="POINTS" value={pts(Number(totalPts.toFixed(2)))} tone={color(totalPts)} />
          <Metric label="P&L (MES)" value={money(totalUsd)} tone={color(totalUsd)} />
        </div>
      </section>
      )}

      <section style={{ margin: 12, padding: "10px 14px", border: `1px solid ${COLORS.goldLine}`, borderRadius: 8, color: COLORS.gold, fontWeight: 800, fontSize: 13 }}>
        All Strategy 1 PAPER trades. "Filled by system" trades were placed by Engine 8. "Engine 8 error" trades were approved by Engine 6 but Engine 8 failed to send them, so they are tracked from the plan. All count in your PAPER win/loss.
      </section>

      <section style={{ margin: 12, border: `1px solid ${COLORS.line}`, borderRadius: 8, background: COLORS.panel }}>
        <button
          type="button"
          onClick={() => setShowDetail(!showDetail)}
          style={{ all: "unset", cursor: "pointer", display: "block", width: "100%", padding: "10px 14px", fontWeight: 1000, color: COLORS.green, boxSizing: "border-box" }}
        >
          {showDetail ? "▾" : "▸"} DETAILED PERFORMANCE
        </button>
        {showDetail ? (() => {
          const p = buildDetailedPerformance(trades);
          const pf = p.profitFactor === "NO_LOSSES" ? "No losses" : p.profitFactor ?? "—";
          return (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, padding: "0 14px 14px" }}>
              <DetailCard label="WIN RATE" value={p.winRate == null ? "—" : `${p.winRate}%`} note={`${p.closedCount} closed trades`} tone={COLORS.blue} />
              <DetailCard label="CONTRACT WIN RATE" value={p.contractWinRate == null ? "—" : `${p.contractWinRate}%`} note={`${p.contractsClosed} closed contracts`} />
              <DetailCard label="TOTAL POINTS" value={pts(p.totalPoints)} note="All contracts added together" tone={color(p.totalPoints)} />
              <DetailCard label="TOTAL P&L (MES)" value={money(p.totalUsd)} note="$5 per point per contract" tone={color(p.totalUsd)} />
              <DetailCard label="AVG WIN" value={p.avgWin == null ? "—" : money(p.avgWin)} note="Per winning trade" tone={COLORS.green} />
              <DetailCard label="AVG LOSS" value={p.avgLoss == null ? "—" : money(p.avgLoss)} note="Per losing trade" tone={p.avgLoss == null ? COLORS.text : COLORS.red} />
              <DetailCard label="PROFIT FACTOR" value={pf} note="Gross wins ÷ gross losses" />
              <DetailCard label="AVG POINTS / CONTRACT" value={p.avgPointsPerContract == null ? "—" : pts(p.avgPointsPerContract)} note="Average move captured per contract" tone={color(p.avgPointsPerContract)} />
              <DetailCard label="BEST TRADE" value={p.best == null ? "—" : money(p.best)} note="Largest single trade" tone={color(p.best)} />
              <DetailCard label="WORST TRADE" value={p.worst == null ? "—" : money(p.worst)} note="Smallest single trade" tone={color(p.worst)} />
              <DetailCard label="AVG R PER CONTRACT" value={p.avgR == null ? "—" : `${p.avgR}R`} note="Points won ÷ stop distance" />
              <DetailCard label="MAX DRAWDOWN" value={p.maxDrawdown < 0 ? money(p.maxDrawdown) : "$0.00"} note="Worst drop from a running high, in trade order" tone={p.maxDrawdown < 0 ? COLORS.red : COLORS.text} />
            </div>
          );
        })() : null}
      </section>

      <section style={{ margin: 12, border: `1px solid ${COLORS.line}`, borderRadius: 8, background: COLORS.panel, overflowX: "auto" }}>
        <div style={{ padding: "10px 14px", fontWeight: 1000, color: COLORS.text }}>STRATEGY 1 PAPER TRADES</div>
        {error ? <div style={{ padding: "8px 14px", color: COLORS.red }}>{error}</div> : null}
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th style={th}>APPROVED (AZ)</th><th style={th}>DIRECTION</th><th style={th}>ENTRY</th>
              <th style={th}>STOP</th><th style={th}>EXITS (PER CONTRACT)</th><th style={th}>POINTS (ACTUAL)</th><th style={th}>POINTS (TOTAL)</th>
              <th style={th}>MES P&L</th><th style={th}>STATUS</th><th style={th}>NOTE</th>
            </tr>
          </thead>
          <tbody>
            {trades.length === 0 ? (
              <tr><td style={td} colSpan={10}>No Strategy 1 PAPER trades.</td></tr>
            ) : trades.map((t) => {
              const isOpen = !!open[t.tradeId];
              const risk = Math.abs((n(t.entryPrice) ?? 0) - (n(t.stopPrice) ?? NaN));
              return (
              <React.Fragment key={t.tradeId}>
              <tr onClick={() => setOpen({ ...open, [t.tradeId]: !isOpen })} style={{ cursor: "pointer" }}>
                <td style={td}>{isOpen ? "▾" : "▸"} {az(t.approvalTime)}</td>
                <td style={{ ...td, color: t.direction === "LONG" ? COLORS.green : COLORS.red, fontWeight: 900 }}>{t.direction}</td>
                <td style={td}>{t.entryPrice}</td>
                <td style={td}>{t.stopPrice ?? "—"}</td>
                <td style={td}>
                  {(t.legs || []).map((l) => (
                    <div key={l.leg}>
                      {l.leg}: {l.exitPrice ?? "open"}{" "}
                      <span style={{ color: color(l.pointsPerContract) }}>{l.pointsPerContract == null ? "" : `(${pts(l.pointsPerContract)})`}</span>
                    </div>
                  ))}
                </td>
                <td style={{ ...td, color: color(actualPoints(t)), fontWeight: 900 }}>{actualPoints(t) == null ? "—" : pts(actualPoints(t))}</td>
                <td style={{ ...td, color: color(t.realizedPoints), fontWeight: 900 }}>{t.status === "OPEN" ? "open" : pts(t.realizedPoints)}{(t.legs || []).length ? <span style={{ color: COLORS.muted, fontWeight: 400 }}> ({(t.legs || []).length} cts)</span> : null}</td>
                <td style={{ ...td, color: color(t.realizedDollars), fontWeight: 900 }}>{t.status === "OPEN" ? "open" : money(t.realizedDollars)}</td>
                <td style={td}>{t.status}</td>
                <td style={{ ...td, color: t.source === "FILLED" ? COLORS.green : COLORS.gold }}>{engineLabel(t)}</td>
              </tr>
              {isOpen ? (
                <tr>
                  <td colSpan={10} style={{ ...td, whiteSpace: "normal", background: COLORS.panelAlt }}>
                    <div style={{ display: "flex", gap: 24, flexWrap: "wrap", fontSize: 12, color: COLORS.muted, marginBottom: 8 }}>
                      <span>Contract: <b style={{ color: COLORS.text }}>{t.symbol || "—"}</b></span>
                      <span>Entry: <b style={{ color: COLORS.text }}>{t.entryPrice}</b> {t.entryTime ? `at ${az(t.entryTime)}` : ""}</span>
                      <span>Stop: <b style={{ color: COLORS.text }}>{t.stopPrice ?? "—"}</b>{risk > 0 ? ` (${risk} pts risk)` : ""}</span>
                      <span>Plan: <b style={{ color: COLORS.text }}>{t.planId || "—"}</b></span>
                    </div>
                    <table style={{ width: "100%", borderCollapse: "collapse" }}>
                      <thead>
                        <tr>
                          <th style={th}>CONTRACT</th><th style={th}>ENTRY</th><th style={th}>EXIT</th><th style={th}>EXIT TIME (AZ)</th>
                          <th style={th}>MOVE</th><th style={th}>POINTS</th><th style={th}>MES P&L</th><th style={th}>R</th><th style={th}>EXIT REASON</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(t.legs || []).map((l) => {
                          const p = n(l.pointsPerContract);
                          const moveUp = l.exitPrice != null && n(l.exitPrice) > n(t.entryPrice);
                          return (
                            <tr key={l.leg}>
                              <td style={td}>{l.leg}</td>
                              <td style={td}>{t.entryPrice}</td>
                              <td style={td}>{l.exitPrice ?? "open"}</td>
                              <td style={td}>{az(l.exitTime)}</td>
                              <td style={td}>{l.exitPrice == null ? "—" : `${moveUp ? "▲ up" : "▼ down"} ${Math.abs(n(l.exitPrice) - n(t.entryPrice))}`}</td>
                              <td style={{ ...td, color: color(p), fontWeight: 900 }}>{p == null ? "—" : pts(p)}</td>
                              <td style={{ ...td, color: color(p), fontWeight: 900 }}>{p == null ? "—" : money(p * (n(l.contracts) ?? 1) * (n(t.dollarsPerPoint) ?? 5))}</td>
                              <td style={td}>{p == null || !(risk > 0) ? "—" : `${(p / risk).toFixed(2)}R`}</td>
                              <td style={td}>{reasonLabel(l.exitReason)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                    {t.notes ? <div style={{ marginTop: 8, fontSize: 12, color: COLORS.muted }}>{t.notes}</div> : null}
                  </td>
                </tr>
              ) : null}
              </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </section>
    </>
  );
}

// PAPER win/loss including not-executed trades (owner decision Nov 28, 2026:
// approved trades that did not execute because of an engine error count in
// the PAPER win/loss percentage). Executed fills stay separate and labeled.
/** Closed tracked (Engine 8 error) Strategy 1 PAPER trades as dollars, for the PAPER summary tiles. */
export function trackedRealizedTotal(rows = [], { todayOnly = false, todayKey = null } = {}) {
  return (rows || [])
    .filter((t) => t.status === "CLOSED")
    .filter((t) => {
      if (!todayOnly) return true;
      const legs = Array.isArray(t.legs) ? t.legs : [];
      const last = legs.map((l) => l.exitTime).filter(Boolean).sort().pop() || t.approvalTime;
      if (!last || !todayKey) return false;
      return new Date(last).toLocaleDateString("en-CA", { timeZone: "America/Phoenix" }) === todayKey;
    })
    .reduce((s, t) => s + (n(t.realizedDollars) ?? 0), 0);
}

/** Realized PAPER dollars from journal exit events that happened on `day` (AZ date). */
export function paperRealizedOnDay(trades = [], day) {
  let sum = 0;
  for (const t of trades || []) {
    for (const e of t?.events || []) {
      const v = n(e?.eventRealizedPnL);
      if (v == null || !e?.ts) continue;
      if (new Date(e.ts).toLocaleDateString("en-CA", { timeZone: "America/Phoenix" }) === day) sum += v;
    }
  }
  return Math.round(sum * 100) / 100;
}

const azDay = (iso) => {
  const t = iso ? new Date(iso) : null;
  return t && !Number.isNaN(t.getTime()) ? t.toLocaleDateString("en-CA", { timeZone: "America/Phoenix" }) : null;
};

/** Weekdays (Mon–Fri, AZ dates) from firstDay to lastDay inclusive. */
export function tradingDaysBetween(firstDay, lastDay) {
  if (!firstDay || !lastDay || firstDay > lastDay) return 0;
  let d = new Date(`${firstDay}T12:00:00Z`);
  const end = new Date(`${lastDay}T12:00:00Z`);
  let count = 0;
  while (d <= end) {
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) count += 1;
    d = new Date(d.getTime() + 86400000);
  }
  return count;
}

/**
 * Since the first Strategy 1 PAPER trade: total trades (closed + open),
 * trading days (weekdays), average closed $ per day and trades per day.
 */
export function buildPerDayStats({ entryTimes = [], closedPnl = 0, totalTrades = 0, nowIso = new Date().toISOString() }) {
  const days = entryTimes.map(azDay).filter(Boolean).sort();
  const first = days[0] || null;
  const tradingDays = tradingDaysBetween(first, azDay(nowIso));
  return {
    firstDay: first,
    totalTrades,
    tradingDays,
    avgDollarsPerDay: tradingDays ? Math.round((closedPnl / tradingDays) * 100) / 100 : null,
    avgTradesPerDay: tradingDays ? Math.round((totalTrades / tradingDays) * 100) / 100 : null,
  };
}

export function JournalPaperWinLossWithNotExecuted({ paperTrades = [], getNetRealized }) {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    let alive = true;
    let timer = null;
    async function pull() {
      try {
        for (const path of ENDPOINTS) {
          const r = await fetch(`${API_BASE}${path}`, { cache: "no-store", headers: { accept: "application/json" } });
          if (r.ok) { const j = await r.json(); if (alive) setRows(Array.isArray(j?.trades) ? j.trades : []); break; }
        }
      } catch (_) { /* keep last good */ }
      finally { if (alive) timer = setTimeout(pull, JOURNAL_POLL_MS); }
    }
    pull();
    return () => { alive = false; if (timer) clearTimeout(timer); };
  }, []);

  const executed = paperTrades
    .filter((t) => String(t?.status || "").toUpperCase() === "CLOSED")
    .map((t) => n(getNetRealized ? getNetRealized(t) : null))
    .filter((v) => v != null);
  const missed = rows.filter((t) => t.status === "CLOSED").map((t) => n(t.realizedDollars) ?? 0);

  const tally = (arr) => ({
    wins: arr.filter((v) => v > 0).length,
    losses: arr.filter((v) => v < 0).length,
    total: arr.length,
    pnl: arr.reduce((s, v) => s + v, 0),
  });
  const e = tally(executed);
  const m = tally(missed);
  const c = tally([...executed, ...missed]);
  const rate = (x) => (x.total ? `${Math.round((x.wins / x.total) * 100)}%` : "—");
  const s1Paper = paperTrades.filter((t) => !t?.strategyId || t.strategyId === "intraday_scalp@10m");
  const perDay = buildPerDayStats({
    entryTimes: [...s1Paper.map((t) => t?.entry?.time || t?.createdAt), ...rows.map((t) => t.approvalTime || t.entryTime)],
    closedPnl: c.pnl,
    totalTrades: s1Paper.length + rows.length,
  });
  const fmtDay = (d) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) : "—");

  return (
    <section style={{ margin: 12, border: `1px solid ${COLORS.blueLine}`, borderRadius: 8, background: COLORS.blueSoft }}>
      <div style={{ padding: "10px 14px", fontSize: 16, color: COLORS.blue, fontWeight: 1000 }}>
        ▣ PAPER WIN / LOSS
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", borderTop: `1px solid ${COLORS.line}` }}>
        <Metric label="PAPER WIN RATE" value={rate(c)} tone={COLORS.blue} />
        <Metric label="WINS / LOSSES" value={`${c.wins} / ${c.losses}`} />
        <Metric label="P&L (MES)" value={money(c.pnl)} tone={color(c.pnl)} />
        <Metric label="FILLED W / L" value={`${e.wins} / ${e.losses}`} />
        <Metric label="TRACKED (ENGINE 8 ERROR) W / L" value={`${m.wins} / ${m.losses}`} tone={COLORS.gold} />
        <Metric label="TRACKED P&L" value={money(m.pnl)} tone={color(m.pnl)} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", borderTop: `1px solid ${COLORS.line}` }}>
        <Metric label={`TOTAL TRADES SINCE ${fmtDay(perDay.firstDay).toUpperCase()}`} value={`${perDay.totalTrades}`} />
        <Metric label="TRADING DAYS (MON–FRI)" value={`${perDay.tradingDays}`} />
        <Metric label="AVG $ PER DAY (CLOSED)" value={perDay.avgDollarsPerDay == null ? "—" : money(perDay.avgDollarsPerDay)} tone={color(perDay.avgDollarsPerDay ?? 0)} />
        <Metric label="AVG TRADES PER DAY" value={perDay.avgTradesPerDay == null ? "—" : perDay.avgTradesPerDay.toFixed(2)} />
      </div>
    </section>
  );
}
