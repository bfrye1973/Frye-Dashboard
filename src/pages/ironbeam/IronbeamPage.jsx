// Ironbeam page (owner Dec 16, 2026): "see Ironbeam's dashboard here so I don't have to keep
// asking was I closed out". VIEW ONLY — orders stay on the Order Ticket. One read every 10 s:
// GET /api/trading/ironbeam/owner/dashboard (position + orders, account, today's trades, journal).
// The owner key is the same one the Order Ticket uses (kept in this browser tab only).
import React, { useCallback, useEffect, useState } from "react";
import { TodaysTradesView, fmtPrice, fmtUsd, fmtPts } from "../orderTicket/TodaysTradesPanel";

const API =
  (typeof window !== "undefined" && (window.__API_BASE__ || "")) ||
  process.env.REACT_APP_API_BASE ||
  process.env.REACT_APP_API_URL ||
  "https://frye-market-backend-1.onrender.com";
const BASE = `${API.replace(/\/+$/, "")}/api/trading/ironbeam/owner`;
const USD_PER_POINT = 5;

function readKey() { try { return sessionStorage.getItem("ownerOrderKey") || ""; } catch { return ""; } }
function saveKey(k) { try { sessionStorage.setItem("ownerOrderKey", k); } catch { /* unavailable */ } }

const card = { background: "#0b1220", border: "1px solid #1f2a44", borderRadius: 12, padding: 16, marginBottom: 14 };
const kpi = { background: "#060b16", border: "1px solid #1f2a44", borderRadius: 10, padding: "10px 12px" };
const k = { display: "block", fontSize: 11, color: "#8aa0c8", textTransform: "uppercase", letterSpacing: 0.5 };
const h3 = { margin: "0 0 10px", fontSize: 15, color: "#cbd5e1" };
const row = { display: "flex", justifyContent: "space-between", padding: "7px 0", borderTop: "1px solid #1f2a44", fontSize: 14 };
const btn = (bg) => ({ padding: "8px 14px", background: bg, color: "#fff", border: 0, borderRadius: 8, fontSize: 14, fontWeight: 700, cursor: "pointer" });
const green = "#22c55e", red = "#ef4444";
const pnlColor = (v) => (v == null ? "#94a3b8" : v > 0 ? green : v < 0 ? red : "#e8eefc");
const money = (v) => (v == null ? "—" : `$${Number(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const contractName = (s) => String(s || "").replace(/^XCME:/, "").replace(".", "");
const timeAz = (iso) => (iso ? new Date(iso).toLocaleTimeString("en-US", { timeZone: "America/Phoenix", hour: "numeric", minute: "2-digit" }) : "—");
const dateTimeAz = (iso) => (iso ? new Date(iso).toLocaleString("en-US", { timeZone: "America/Phoenix", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—");
const upper = (v) => String(v || "").toUpperCase();
const CLOSED = { STOP: "Stopped out", TARGET: "Target hit", MANUAL_CLOSE: "Closed by you", OTHER: "Closed" };

// The current trade: position, average, last, and the working stop / target that would close it.
export function currentTrade(status) {
  if (!status?.ok) return null;
  const p = (status.pnl || [])[0] || null;
  const pos = (status.positions || [])[0] || null;
  if (!p && !pos) return null;
  const side = p?.side || (upper(pos?.side) === "LONG" ? "LONG" : upper(pos?.side) === "SHORT" ? "SHORT" : null);
  const qty = p?.quantity ?? Math.abs(Number(pos?.quantity) || 0);
  const avg = p?.avgPrice ?? (Number(pos?.price) || null);
  const sign = side === "LONG" ? 1 : -1;
  // The backend's own count wins (it skips a waiting entry's stop, stops being cancelled and other
  // contracts) — review Dec 16: never show "all protected" from a looser count.
  const pr = status.protection;
  if (!pr || pr.quantity !== qty) {
    // No backend count for this position: never guess "protected" (review Dec 16).
    return { side, qty, avg, symbol: contractName(p?.symbol || pos?.symbol), last: p?.last ?? null, frozen: !!p?.ironbeamFrozen, pointsEach: p?.pointsEach ?? null,
      openPnl: p?.openPnlUsd ?? null, stop: null, target: null, stopQty: 0, protectedAll: false, protectionUnknown: true, risk: null, reward: null };
  }
  const st = pr.stopPrice, tg = pr.targetPrice;
  return {
    side, qty, avg, symbol: contractName(p?.symbol || pos?.symbol), last: p?.last ?? null, frozen: !!p?.ironbeamFrozen, pointsEach: p?.pointsEach ?? null,
    openPnl: p?.openPnlUsd ?? null, stop: st, target: tg, stopQty: pr.covered, protectedAll: pr.protectedAll,
    risk: st != null && avg != null ? (st - avg) * sign * qty * USD_PER_POINT : null,
    reward: tg != null && avg != null ? (tg - avg) * sign * qty * USD_PER_POINT : null,
  };
}

function lastClosed(today, journal) {
  const t = [...(today?.trades || []), ...(journal?.trades || [])].filter((x) => !x.open && x.exitTimeAz);
  t.sort((a, b) => String(b.exitTimeAz).localeCompare(String(a.exitTimeAz)));
  return t[0] || null;
}

function StatusBanner({ data }) {
  const ct = currentTrade(data.status);
  if (!data.status?.ok) {
    return <div style={{ ...card, borderColor: "#f59e0b", color: "#fde68a" }}>Can't read your position from Ironbeam right now ({data.status?.error || "unknown"}). Check Ironbeam directly if you're in a trade.</div>;
  }
  if (ct) {
    return (
      <div style={{ ...card, display: "flex", alignItems: "center", gap: 16, borderColor: "#2563eb", background: "linear-gradient(90deg,#0f1d3a,#0b1220)" }}>
        <span style={{ background: "#1d4ed8", fontWeight: 800, fontSize: 13, padding: "6px 10px", borderRadius: 999 }}>IN A TRADE</span>
        <div>
          <div style={{ fontSize: 26, fontWeight: 800 }}>{ct.side} {ct.qty} {ct.symbol} @ {fmtPrice(ct.avg)}</div>
          <div style={{ color: "#8aa0c8", fontSize: 13 }}>
            stop {ct.stop != null ? fmtPrice(ct.stop) : "NONE"} · target {ct.target != null ? fmtPrice(ct.target) : "none"} ·{" "}
            {ct.protectionUnknown ? <span style={{ color: "#fbbf24", fontWeight: 700 }}>protection unknown — check Ironbeam</span> : ct.protectedAll ? <span style={{ color: "#86efac" }}>✓ all {ct.qty} protected</span> : <span style={{ color: "#fca5a5", fontWeight: 700 }}>⚠ {ct.qty - ct.stopQty} of {ct.qty} have NO STOP</span>}
          </div>
        </div>
        <div style={{ marginLeft: "auto", textAlign: "right" }}>
          <div style={{ color: "#8aa0c8", fontSize: 13 }}>Open P/L</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: pnlColor(ct.openPnl) }}>{fmtUsd(ct.openPnl)}</div>
        </div>
      </div>
    );
  }
  const lc = lastClosed(data.today, data.journal);
  return (
    <div style={{ ...card, display: "flex", alignItems: "center", gap: 16 }}>
      <span style={{ background: "#374151", fontWeight: 800, fontSize: 13, padding: "6px 10px", borderRadius: 999 }}>FLAT</span>
      <div>
        <div style={{ fontSize: 24, fontWeight: 800 }}>No open position</div>
        {lc && (
          <div style={{ color: "#8aa0c8", fontSize: 14 }}>
            Last trade closed {dateTimeAz(lc.exitTimeAz)}: {lc.side} {lc.qty} {lc.contract} · {CLOSED[lc.closedBy] || "Closed"} at {fmtPrice(lc.exitPrice)} ·{" "}
            <b style={{ color: pnlColor(lc.pnlUsd) }}>{fmtUsd(lc.pnlUsd)}</b>
          </div>
        )}
      </div>
    </div>
  );
}

function AccountBar({ info, onSaveDeposits }) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState("");
  if (!info?.ok) return <div style={{ ...card, color: "#fbbf24" }}>Account numbers unavailable right now ({info?.error || "unknown"}).</div>;
  const items = [
    ["Account value", money(info.value), null],
    ["Today's P/L (after fees)", info.todayPnl == null ? "— (start-of-day value not available)" : fmtUsd(info.todayPnl), info.todayPnl],
    ["Open P/L", fmtUsd(info.openPnl), info.openPnl],
    ["Since start", info.sinceStart == null ? "set deposits →" : fmtUsd(info.sinceStart), info.sinceStart],
    ["Margin used", money(info.marginUsed), null],
  ];
  return (
    <div style={card}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: 10 }}>
        {items.map(([label, v, c]) => (
          <div key={label} style={kpi}><span style={k}>{label}</span><b style={{ fontSize: 21, color: c == null ? "#e8eefc" : pnlColor(c) }}>{v}</b></div>
        ))}
      </div>
      <div style={{ marginTop: 8, fontSize: 12, color: "#8aa0c8" }}>
        Deposits: {info.deposits == null ? "not set" : money(info.deposits)}
        {info.cashAddedToday ? ` · cash added today ${money(info.cashAddedToday)} (not counted as profit)` : ""}{" "}
        {editing ? (
          <>
            <input value={val} onChange={(e) => setVal(e.target.value)} placeholder="total deposited" inputMode="decimal"
              style={{ width: 120, marginLeft: 8, padding: "4px 6px", background: "#060b16", color: "#e8eefc", border: "1px solid #2a3a5e", borderRadius: 6 }} />
            <button style={{ ...btn("#2563eb"), padding: "4px 10px", fontSize: 12, marginLeft: 6 }} onClick={async () => {
              if (String(val).trim() === "" || !Number.isFinite(Number(val)) || Number(val) <= 0) { window.alert("Type the total you deposited, e.g. 5000"); return; }
              if (await onSaveDeposits(val)) setEditing(false);
            }}>Save</button>
            <button style={{ ...btn("#374151"), padding: "4px 10px", fontSize: 12, marginLeft: 4 }} onClick={() => setEditing(false)}>Cancel</button>
          </>
        ) : (
          <button style={{ background: "none", border: 0, color: "#60a5fa", cursor: "pointer", fontSize: 12 }} onClick={() => { setVal(info.deposits ?? ""); setEditing(true); }}>edit total deposited</button>
        )}
      </div>
    </div>
  );
}

function CurrentTradeCard({ status }) {
  const ct = currentTrade(status);
  return (
    <div style={card}>
      <h3 style={h3}>Current trade</h3>
      {!ct ? <div style={{ color: "#8aa0c8" }}>Flat — no open position.</div> : (
        <>
          <div style={row}><span>Position</span><b>{ct.side} {ct.qty} {ct.symbol}</b></div>
          <div style={row}><span>Average entry</span><b>{fmtPrice(ct.avg)}</b></div>
          <div style={row}><span>Last price{ct.frozen ? " (our ES feed — Ironbeam price frozen)" : ""}</span><b>{fmtPrice(ct.last)} <span style={{ color: pnlColor(ct.pointsEach) }}>({fmtPts(ct.pointsEach)})</span></b></div>
          <div style={row}><span>Stop{ct.stopQty ? ` (${ct.stopQty})` : ""}</span><b>{ct.stop == null ? <span style={{ color: red }}>NONE</span> : <>{fmtPrice(ct.stop)} · risk <span style={{ color: pnlColor(ct.risk) }}>{fmtUsd(ct.risk)}</span></>}</b></div>
          <div style={row}><span>Target</span><b>{ct.target == null ? "none" : <>{fmtPrice(ct.target)} · reward <span style={{ color: pnlColor(ct.reward) }}>{fmtUsd(ct.reward)}</span></>}</b></div>
          <div style={row}><span>Protection</span>{ct.protectionUnknown ? <b style={{ color: "#fbbf24" }}>Unknown right now — check Ironbeam</b> : ct.protectedAll ? <b style={{ color: "#86efac" }}>✓ All {ct.qty} contracts have a stop</b> : <b style={{ color: "#fca5a5" }}>⚠ {ct.qty - ct.stopQty} of {ct.qty} have NO STOP — use Protect on the Order Ticket</b>}</div>
        </>
      )}
    </div>
  );
}

export function JournalView({ journal, deposits, account = "LIVE" }) {
  if (!journal?.ok) return <div style={{ color: "#fbbf24" }}>Journal unavailable ({journal?.error || "unknown"}).</div>;
  const s = journal.summary || {};
  const trades = [...(journal.trades || [])].reverse(); // newest first
  return (
    <div>
      <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>
        {s.trades} trades · {s.wins} won · {s.losses} lost · net <span style={{ color: pnlColor(s.netUsd) }}>{fmtUsd(s.netUsd)}</span> before fees
        {s.openQty ? ` · ${s.openQty} open` : ""}
      </div>
      <div style={{ fontSize: 12, color: "#8aa0c8", marginBottom: 10 }}>
        Every {account} trade since {dateTimeAz(journal.firstFillAz)} from saved Ironbeam fills (kept on our server, backed up daily). Fees and commissions show in "Today's P/L" and "Since start", not here.
        {deposits != null ? ` Deposits ${money(deposits)}.` : ""}
      </div>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
        <thead>
          <tr style={{ color: "#8aa0c8", fontSize: 11, textAlign: "left", textTransform: "uppercase" }}>
            <th style={{ padding: 6 }}>Closed</th><th>Side</th><th>Qty</th><th>Contract</th><th>Entry</th><th>Exit</th><th>How it closed</th><th style={{ textAlign: "right" }}>P/L</th>
          </tr>
        </thead>
        <tbody>
          {trades.map((t, i) => (
            <tr key={i} style={{ background: t.result === "WIN" ? "#0f2e1b" : t.result === "LOSS" ? "#3b0d0d" : "#111a2e", borderTop: "1px solid #1f2a44" }}>
              <td style={{ padding: "7px 6px", whiteSpace: "nowrap" }}>{t.open ? "open" : dateTimeAz(t.exitTimeAz)}</td>
              <td style={{ fontWeight: 700 }}>{t.side}</td>
              <td>{t.qty}</td>
              <td>{t.contract}</td>
              <td style={{ whiteSpace: "nowrap" }}>{fmtPrice(t.entryPrice)}<div style={{ fontSize: 11, color: "#8aa0c8" }}>{dateTimeAz(t.entryTimeAz)}</div></td>
              <td style={{ whiteSpace: "nowrap" }}>{t.open ? "—" : fmtPrice(t.exitPrice)}</td>
              <td>{t.open ? "Still open" : CLOSED[t.closedBy] || "Closed"}</td>
              <td style={{ textAlign: "right", fontWeight: 700, whiteSpace: "nowrap", color: pnlColor(t.pnlUsd) }}>{fmtUsd(t.pnlUsd)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// The whole page body for one /dashboard answer (kept separate so it can be previewed/tested).
export function IronbeamDashboardView({ data, account, onSaveDeposits = async () => false }) {
  if (!data) return <div style={{ color: "#8aa0c8" }}>Loading…</div>;
  if (!data.ok) return <div style={{ color: "#fca5a5" }}>Can't load: {data.error || "unknown"}</div>;
  return (
    <div data-page="ironbeam" data-account={account}>
      {(data.warnings || []).length > 0 && (
        <div style={{ ...card, borderColor: "#f59e0b", color: "#fde68a" }}>
          ⚠ The journal and Ironbeam don't agree — a fill may be missing, so the journal below may be off. Trust Ironbeam's position. ({data.warnings.join("; ")})
        </div>
      )}
      {(data.status?.stale || data.accountInfo?.stale) && (
        <div style={{ ...card, borderColor: "#f59e0b", color: "#fde68a" }}>
          Ironbeam is busy — showing its last answer from {data.status?.staleSec ?? data.accountInfo?.staleSec} s ago. Updates again in a few seconds.
        </div>
      )}
      <StatusBanner data={data} />
      <AccountBar info={data.accountInfo} onSaveDeposits={onSaveDeposits} />
      <div style={{ display: "grid", gridTemplateColumns: "1.1fr 1fr", gap: 14 }}>
        <CurrentTradeCard status={data.status} />
        <div style={card}>
          <h3 style={h3}>Phone alerts</h3>
          <div style={{ fontSize: 14, color: "#cbd5e1", lineHeight: 1.6 }}>
            Every LIVE fill goes to your phone (within seconds while this page is open, about 2 minutes otherwise):<br />
            <b>FILLED</b> (you got in) · <b style={{ color: red }}>STOPPED OUT</b> · <b style={{ color: green }}>TARGET HIT</b> · <b>CLOSED</b><br />
            <span style={{ color: "#8aa0c8", fontSize: 12 }}>Works with this page closed.</span>
          </div>
        </div>
      </div>
      <div style={card}>
        <h3 style={h3}>Today</h3>
        <TodaysTradesView data={data.today} account={account} />
      </div>
      <div style={card}>
        <h3 style={h3}>Journal — every trade</h3>
        <JournalView journal={data.journal} deposits={data.accountInfo?.deposits ?? null} account={account} />
      </div>
    </div>
  );
}

// Embedded on the Order Ticket page, left of the ticket (owner Dec 16: "put this in this section").
// Uses the ticket's key-aware `call` and the ticket's DEMO/LIVE choice.
export function IronbeamDashboardPanel({ call, account }) {
  const [data, setData] = useState(null);
  const [gotAt, setGotAt] = useState(null);
  const [nowMs, setNowMs] = useState(Date.now());
  const load = useCallback(async () => {
    const out = await call(`/dashboard?account=${account}`).catch(() => ({ ok: false, error: "NETWORK" }));
    setData(out);
    if (out?.ok) setGotAt(Date.now());
  }, [call, account]);
  useEffect(() => { setData(null); load(); const t = setInterval(load, 10000); return () => clearInterval(t); }, [load]);
  useEffect(() => { const t = setInterval(() => setNowMs(Date.now()), 1000); return () => clearInterval(t); }, []);
  const saveDeposits = async (v) => {
    const out = await call("/deposits", { method: "POST", body: JSON.stringify({ account, total: Number(v) }) });
    if (out?.ok) { load(); return true; }
    window.alert(`Not saved: ${out?.error || "unknown"}`);
    return false;
  };
  const age = gotAt ? Math.round((nowMs - gotAt) / 1000) : null;
  return (
    <div>
      <div style={{ display: "flex", alignItems: "baseline", margin: "8px 0 14px" }}>
        <h2 style={{ margin: 0 }}>Ironbeam {account}{data?.accountInfo?.accountNumber ? <span data-testid="ib-acct-no" style={{ fontSize: 15, color: "#e8eefc", fontWeight: 600 }}> · account {data.accountInfo.accountNumber}</span> : null} <span style={{ fontSize: 13, color: "#8aa0c8", fontWeight: 400 }}>account · trades · journal (view only)</span></h2>
        <span style={{ marginLeft: "auto", fontSize: 12, color: age != null && age <= 25 ? "#86efac" : "#fca5a5" }}>{age == null ? "loading…" : `● updated ${age} s ago`}</span>
      </div>
      <IronbeamDashboardView data={data} account={account} onSaveDeposits={saveDeposits} />
    </div>
  );
}

export default function IronbeamPage() {
  const [key, setKey] = useState(readKey());
  const [draft, setDraft] = useState("");
  const [account, setAccount] = useState("LIVE");
  const [data, setData] = useState(null);
  const [gotAt, setGotAt] = useState(null);
  const [nowMs, setNowMs] = useState(Date.now());

  const call = useCallback(async (path, opts = {}) => {
    const r = await fetch(`${BASE}${path}`, { ...opts, headers: { "Content-Type": "application/json", "X-Owner-Order-Key": key, ...(opts.headers || {}) } });
    if (r.status === 401) { saveKey(""); setKey(""); return { ok: false, error: "OWNER_KEY_REQUIRED" }; }
    try { return await r.json(); } catch { return { ok: false, error: `HTTP_${r.status}` }; }
  }, [key]);

  const load = useCallback(async () => {
    if (!key) return;
    const out = await call(`/dashboard?account=${account}`).catch(() => ({ ok: false, error: "NETWORK" }));
    setData(out);
    if (out?.ok) setGotAt(Date.now());
  }, [key, account, call]);

  useEffect(() => { setData(null); load(); const t = setInterval(load, 10000); return () => clearInterval(t); }, [load]);
  useEffect(() => { const t = setInterval(() => setNowMs(Date.now()), 1000); return () => clearInterval(t); }, []);

  const saveDeposits = async (v) => {
    const out = await call("/deposits", { method: "POST", body: JSON.stringify({ account, total: Number(v) }) });
    if (out?.ok) { load(); return true; }
    window.alert(`Not saved: ${out?.error || "unknown"}`);
    return false;
  };

  if (!key) {
    return (
      <div style={{ maxWidth: 420, margin: "40px auto", ...card }}>
        <h2 style={{ marginTop: 0 }}>Ironbeam</h2>
        <p style={{ color: "#8aa0c8" }}>Type your owner key once (same as the Order Ticket; it stays in this browser tab only).</p>
        <input type="password" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Owner key"
          style={{ width: "100%", padding: 10, background: "#060b16", color: "#e8eefc", border: "1px solid #2a3a5e", borderRadius: 8, boxSizing: "border-box" }} />
        <button style={{ ...btn("#2563eb"), marginTop: 10 }} onClick={() => { saveKey(draft.trim()); setKey(draft.trim()); }}>Unlock</button>
      </div>
    );
  }

  const age = gotAt ? Math.round((nowMs - gotAt) / 1000) : null;
  return (
    <div style={{ maxWidth: 1100, margin: "20px auto", padding: "0 12px", color: "#e8eefc" }}>
      <div style={{ display: "flex", alignItems: "center", marginBottom: 14 }}>
        <h1 style={{ fontSize: 24, margin: 0 }}>Ironbeam <small style={{ fontSize: 12, color: "#8aa0c8", fontWeight: 500 }}>your account · view only (orders stay on the Order Ticket)</small></h1>
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 6 }}>
          {["DEMO", "LIVE"].map((a) => (
            <button key={a} onClick={() => setAccount(a)} style={btn(account === a ? (a === "LIVE" ? "#b91c1c" : "#15803d") : "#1f2a44")}>{a}</button>
          ))}
          <span style={{ fontSize: 12, marginLeft: 8, color: age != null && age <= 25 ? "#86efac" : "#fca5a5" }}>{age == null ? "loading…" : `● updated ${age} s ago`}</span>
        </div>
      </div>
      <IronbeamDashboardView data={data} account={account} onSaveDeposits={saveDeposits} />
    </div>
  );
}
