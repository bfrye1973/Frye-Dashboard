import React, { useEffect, useState } from "react";
import { API_BASE, JOURNAL_POLL_MS, COLORS } from "../journalConstants.js";

// Engine 10 not-executed trades: Engine 6 approved them, an engine error
// kept them from executing. Shown separately from PAPER fills; they are not
// part of verified PAPER P&L.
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

export default function JournalNotExecutedTrades() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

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
        if (json) { setData(json); setError(""); } else setError("Not-executed trades are unavailable.");
      } catch (err) {
        if (alive) setError(String(err?.message || err));
      } finally {
        if (alive) timer = setTimeout(pull, JOURNAL_POLL_MS);
      }
    }
    pull();
    return () => { alive = false; if (timer) clearTimeout(timer); };
  }, []);

  const trades = Array.isArray(data?.trades) ? data.trades : [];
  const closed = trades.filter((t) => t.status === "CLOSED");
  const wins = closed.filter((t) => (n(t.realizedPoints) ?? 0) > 0).length;
  const losses = closed.filter((t) => (n(t.realizedPoints) ?? 0) < 0).length;
  const winRate = closed.length ? `${Math.round((wins / closed.length) * 100)}%` : "—";
  const totalPts = closed.reduce((s, t) => s + (n(t.realizedPoints) ?? 0), 0);
  const totalUsd = closed.reduce((s, t) => s + (n(t.realizedDollars) ?? 0), 0);

  return (
    <>
      <section style={{ margin: 12, border: `1px solid ${COLORS.goldLine}`, borderRadius: 8, background: COLORS.goldSoft }}>
        <div style={{ padding: "10px 14px", fontSize: 18, color: COLORS.gold, fontWeight: 1000 }}>
          ◇ NOT EXECUTED — APPROVED BY ENGINE 6, ENGINE ERROR
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", borderTop: `1px solid ${COLORS.line}` }}>
          <Metric label="TRADES" value={trades.length} />
          <Metric label="CLOSED" value={closed.length} />
          <Metric label="OPEN" value={trades.length - closed.length} />
          <Metric label="WINS / LOSSES" value={`${wins} / ${losses}`} />
          <Metric label="WIN RATE" value={winRate} />
          <Metric label="POINTS" value={pts(Number(totalPts.toFixed(2)))} tone={color(totalPts)} />
          <Metric label="MISSED P&L (MES)" value={money(totalUsd)} tone={color(totalUsd)} />
        </div>
      </section>

      <section style={{ margin: 12, padding: "10px 14px", border: `1px solid ${COLORS.goldLine}`, borderRadius: 8, color: COLORS.gold, fontWeight: 800, fontSize: 13 }}>
        These trades did not reach your PAPER account, so they are tracked here and are not part of PAPER P&L or the PAPER win rate.
      </section>

      <section style={{ margin: 12, border: `1px solid ${COLORS.line}`, borderRadius: 8, background: COLORS.panel, overflowX: "auto" }}>
        <div style={{ padding: "10px 14px", fontWeight: 1000, color: COLORS.text }}>NOT-EXECUTED TRADES</div>
        {error ? <div style={{ padding: "8px 14px", color: COLORS.red }}>{error}</div> : null}
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th style={th}>APPROVED (AZ)</th><th style={th}>DIRECTION</th><th style={th}>ENTRY</th>
              <th style={th}>STOP</th><th style={th}>EXITS (PER CONTRACT)</th><th style={th}>POINTS</th>
              <th style={th}>MES P&L</th><th style={th}>STATUS</th><th style={th}>REASON</th>
            </tr>
          </thead>
          <tbody>
            {trades.length === 0 ? (
              <tr><td style={td} colSpan={9}>No not-executed trades.</td></tr>
            ) : trades.map((t) => (
              <tr key={t.tradeId}>
                <td style={td}>{az(t.approvalTime)}</td>
                <td style={{ ...td, color: t.direction === "LONG" ? COLORS.green : COLORS.red, fontWeight: 900 }}>{t.direction}</td>
                <td style={td}>{t.entryPrice}</td>
                <td style={td}>{t.stopPrice ?? "—"}</td>
                <td style={td}>
                  {(t.legs || []).map((l) => (
                    <div key={l.leg}>
                      {l.leg}: {l.exitPrice ?? "open"}{" "}
                      <span style={{ color: color(l.pointsPerContract) }}>{l.pointsPerContract == null ? "" : `(${pts(l.pointsPerContract)})`}</span>
                      {l.exitTime ? <span style={{ color: COLORS.muted }}> {az(l.exitTime)}</span> : null}
                    </div>
                  ))}
                </td>
                <td style={{ ...td, color: color(t.realizedPoints), fontWeight: 900 }}>{t.status === "OPEN" ? "open" : pts(t.realizedPoints)}</td>
                <td style={{ ...td, color: color(t.realizedDollars), fontWeight: 900 }}>{t.status === "OPEN" ? "open" : money(t.realizedDollars)}</td>
                <td style={td}>{t.status}</td>
                <td style={{ ...td, color: COLORS.gold }}>{engineLabel(t)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

// PAPER win/loss including not-executed trades (owner decision Nov 28, 2026:
// approved trades that did not execute because of an engine error count in
// the PAPER win/loss percentage). Executed fills stay separate and labeled.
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

  return (
    <section style={{ margin: 12, border: `1px solid ${COLORS.blueLine}`, borderRadius: 8, background: COLORS.blueSoft }}>
      <div style={{ padding: "10px 14px", fontSize: 16, color: COLORS.blue, fontWeight: 1000 }}>
        ▣ PAPER WIN / LOSS — INCLUDING APPROVED TRADES NOT EXECUTED (ENGINE ERROR)
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", borderTop: `1px solid ${COLORS.line}` }}>
        <Metric label="PAPER WIN RATE" value={rate(c)} tone={COLORS.blue} />
        <Metric label="WINS / LOSSES" value={`${c.wins} / ${c.losses}`} />
        <Metric label="P&L (MES)" value={money(c.pnl)} tone={color(c.pnl)} />
        <Metric label="EXECUTED W / L" value={`${e.wins} / ${e.losses}`} />
        <Metric label="NOT EXECUTED W / L" value={`${m.wins} / ${m.losses}`} tone={COLORS.gold} />
        <Metric label="NOT EXECUTED P&L" value={money(m.pnl)} tone={color(m.pnl)} />
      </div>
    </section>
  );
}
