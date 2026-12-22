// Today's trades (owner Dec 16, 2026, #921): READ-ONLY list of the day's Ironbeam trades, so the
// owner can see if he was stopped out without asking. Reads GET /fills only. No order buttons.
import React, { useCallback, useEffect, useState } from "react";

const box = { background: "#0b1220", border: "1px solid #1f2a44", borderRadius: 10, padding: 16, marginBottom: 14 };
const smallBtn = (bg) => ({ padding: "6px 12px", background: bg, color: "#fff", border: 0, borderRadius: 6, fontSize: 13, fontWeight: 700, cursor: "pointer" });

export const fmtPrice = (v) => (v == null || !Number.isFinite(Number(v)) ? "—" : Number(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
export const fmtPts = (v) => (v == null ? "—" : `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 2 })} pts`);
export const fmtUsd = (v) => (v == null ? "—" : `${v > 0 ? "+" : v < 0 ? "−" : ""}$${Math.abs(v).toFixed(2)}`);
const hhmm = (iso) => (iso ? String(iso).slice(11, 16) : "—");

export function closedText(t) {
  if (t.open) return "Still open";
  const p = fmtPrice(t.exitPrice);
  if (t.closedBy === "STOP") return `Stopped out at ${p}`;
  if (t.closedBy === "TARGET") return `Target hit at ${p}`;
  if (t.closedBy === "MANUAL_CLOSE") return `Closed at market at ${p}`;
  return `Closed at ${p}`;
}

export function summaryText(s) {
  if (!s) return "No trades yet";
  const flat = s.flat ? ` ${s.flat} flat` : "";
  return `${s.trades} trade${s.trades === 1 ? "" : "s"} · ${s.wins}W ${s.losses}L${flat} · ${fmtPts(s.netPoints)} · ${fmtUsd(s.netUsd)}${s.openQty ? ` · ${s.openQty} still open` : ""}`;
}

const rowColor = (t) => (t.result === "WIN" ? "#0f2e1b" : t.result === "LOSS" ? "#3b0d0d" : t.result === "OPEN" ? "#1e293b" : "#111a2e");
const pnlColor = (v) => (v == null ? "#94a3b8" : v > 0 ? "#22c55e" : v < 0 ? "#ef4444" : "#e8eefc");

// The panel's content, given one /fills answer (kept separate so it can be tested on its own).
// Numbers never wrap at the ticket's width (owner Dec 16 preview); time sits small under the price.
const NOWRAP = { whiteSpace: "nowrap", padding: "6px 6px" };
const TIME = { fontSize: 11, color: "#8aa0c8" };

export function TodaysTradesView({ data, account, error }) {
  const [showFills, setShowFills] = useState(false);
  if (error) return <div style={{ color: "#fca5a5" }}>Can't load trades: {error}</div>;
  if (!data) return <div style={{ color: "#8aa0c8" }}>Loading…</div>;
  if (!data.ok) return <div style={{ color: "#fca5a5" }}>Can't load trades: {data.error || "unknown"}</div>;
  const trades = data.trades || [];
  const fills = data.fills || [];
  return (
    <div data-panel="todays-trades" data-account={account}>
      {data.source === "RECORDED_ONLY" && (
        <div data-warn="recorded-only" style={{ color: "#fbbf24", fontSize: 13, marginBottom: 8 }}>
          Ironbeam can't be read right now ({data.reason || "unknown"}). Showing saved fills only — the last few minutes may be missing.
        </div>
      )}
      <div data-summary style={{ fontSize: 17, fontWeight: 700, marginBottom: 4, color: pnlColor(data.summary?.netUsd) }}>{summaryText(data.summary)}</div>
      <div style={{ fontSize: 12, color: "#8aa0c8", marginBottom: 10 }}>
        Session {hhmm(data.session?.startAz)} AZ (prior day) → {hhmm(data.session?.endAz)} AZ {data.session?.day || ""} · MES $5/pt · before fees
      </div>
      {trades.length === 0 ? <div style={{ color: "#8aa0c8" }}>No trades in {account} this session.</div> : (
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
          <thead>
            <tr style={{ color: "#8aa0c8", fontSize: 12, textAlign: "left" }}>
              <th style={{ padding: 4 }}>Side</th><th>Qty</th><th>Entry</th><th>Exit</th><th>How it closed</th><th style={{ textAlign: "right" }}>Pts</th><th style={{ textAlign: "right" }}>P/L</th>
            </tr>
          </thead>
          <tbody>
            {trades.map((t, i) => (
              <tr key={i} data-trade={t.result} style={{ background: rowColor(t), borderTop: "1px solid #1f2a44" }}>
                <td style={{ padding: "6px 4px", fontWeight: 700 }}>{t.side}</td>
                <td>{t.qty}</td>
                <td style={NOWRAP}>{fmtPrice(t.entryPrice)}<div style={TIME}>{hhmm(t.entryTimeAz)}</div></td>
                <td style={NOWRAP}>{t.open ? "—" : <>{fmtPrice(t.exitPrice)}<div style={TIME}>{hhmm(t.exitTimeAz)}</div></>}</td>
                <td data-closed={t.closedBy || "OPEN"}>{closedText(t)}</td>
                <td style={{ ...NOWRAP, textAlign: "right" }}>{fmtPts(t.points)}</td>
                <td style={{ ...NOWRAP, textAlign: "right", fontWeight: 700, color: pnlColor(t.pnlUsd) }}>{fmtUsd(t.pnlUsd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div style={{ marginTop: 10 }}>
        <button style={smallBtn("#1f2a44")} onClick={() => setShowFills((v) => !v)}>{showFills ? "Hide" : "Show"} raw fills ({fills.length})</button>
        {showFills && (
          <ul data-fills style={{ margin: "8px 0 0", paddingLeft: 18, fontSize: 13, color: "#cbd5e1" }}>
            {fills.map((f, i) => <li key={i}>{hhmm(f.timeAz)} {f.side} {f.qty} {f.contract || ""} @ {fmtPrice(f.price)} · {f.role}{f.orderType ? ` (${f.orderType})` : ""}</li>)}
          </ul>
        )}
      </div>
      {(data.warnings || []).length > 0 && <div style={{ color: "#94a3b8", fontSize: 11, marginTop: 6 }}>Notes: {data.warnings.join(", ")}</div>}
    </div>
  );
}

// `call` is the ticket's key-aware fetch (GET only here). Refreshes every 15 s while open.
export default function TodaysTradesPanel({ call }) {
  const [account, setAccount] = useState("LIVE");
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loadedAt, setLoadedAt] = useState(null);

  const load = useCallback(async () => {
    try {
      const out = await call(`/fills?account=${account}`);
      setData(out); setError(null); setLoadedAt(Date.now());
    } catch {
      setError("network error");
    }
  }, [call, account]);

  useEffect(() => { setData(null); load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, [load]);

  return (
    <div style={box}>
      <h3 style={{ marginTop: 0, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span>Today's trades — {account}</span>
        <span style={{ display: "flex", gap: 6, alignItems: "center" }}>
          {["LIVE", "DEMO"].map((a) => (
            <button key={a} onClick={() => setAccount(a)} style={smallBtn(account === a ? (a === "LIVE" ? "#b91c1c" : "#2563eb") : "#1f2a44")}>{a}</button>
          ))}
          <button onClick={load} style={smallBtn("#374151")}>Refresh</button>
          <span style={{ fontSize: 11, fontWeight: 400, color: "#8aa0c8" }}>{loadedAt ? `read ${new Date(loadedAt).toLocaleTimeString()}` : ""}</span>
        </span>
      </h3>
      <TodaysTradesView data={data} account={account} error={error} />
    </div>
  );
}
