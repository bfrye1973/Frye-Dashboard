// Owner order ticket (owner Dec 10, 2026): place your own Ironbeam MES order with a stop,
// move the stop, cancel orders. Talks only to the backend /api/trading/ironbeam/owner/*.
// The owner key is typed once per browser tab (kept in sessionStorage, never in the code).
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { IronbeamDashboardPanel } from "../ironbeam/IronbeamPage";

const API =
  (typeof window !== "undefined" && (window.__API_BASE__ || "")) ||
  process.env.REACT_APP_API_BASE ||
  process.env.REACT_APP_API_URL ||
  "https://frye-market-backend-1.onrender.com";
const BASE = `${API.replace(/\/+$/, "")}/api/trading/ironbeam/owner`;
const MES_DOLLARS_PER_POINT = 5;

function readKey() {
  try { return sessionStorage.getItem("ownerOrderKey") || ""; } catch { return ""; }
}
function saveKey(k) {
  try { sessionStorage.setItem("ownerOrderKey", k); } catch { /* storage unavailable */ }
}
const onTick = (v) => v !== "" && Number.isFinite(Number(v)) && Math.abs(Number(v) * 4 - Math.round(Number(v) * 4)) < 1e-9;
const fmt = (n) => (Number.isFinite(n) ? n.toLocaleString(undefined, { maximumFractionDigits: 2 }) : "—");

const box = { background: "#0b1220", border: "1px solid #1f2a44", borderRadius: 10, padding: 16, marginBottom: 14 };
const label = { display: "block", fontSize: 12, color: "#8aa0c8", marginBottom: 4, textTransform: "uppercase", letterSpacing: 0.5 };
const input = { width: "100%", padding: "10px 12px", background: "#060b16", color: "#e8eefc", border: "1px solid #2a3a5e", borderRadius: 8, fontSize: 16, boxSizing: "border-box" };
const btn = (bg) => ({ padding: "12px 18px", background: bg, color: "#fff", border: 0, borderRadius: 8, fontSize: 15, fontWeight: 700, cursor: "pointer" });

export default function OrderTicketPage() {
  const [key, setKey] = useState(readKey());
  const [keyDraft, setKeyDraft] = useState("");
  const [account, setAccount] = useState("DEMO");
  const [contract, setContract] = useState("MESH27");
  const [side, setSide] = useState("BUY");
  const [quantity, setQuantity] = useState(1);
  const [entryType, setEntryType] = useState("LIMIT");
  const [limitPrice, setLimitPrice] = useState("");
  const [stopPrice, setStopPrice] = useState("");
  const [targetPrice, setTargetPrice] = useState("");
  const [newStop, setNewStop] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [status, setStatus] = useState(null);
  const [addAnyway, setAddAnyway] = useState(false);
  const [protectStop, setProtectStop] = useState("");
  const [partQty, setPartQty] = useState("1");

  const call = useCallback(async (path, opts = {}) => {
    const res = await fetch(`${BASE}${path}`, {
      ...opts,
      headers: { "Content-Type": "application/json", "X-Owner-Order-Key": key, ...(opts.headers || {}) },
    });
    let data = null;
    try { data = await res.json(); } catch { data = { ok: false, error: `HTTP_${res.status}` }; }
    if (res.status === 401) { saveKey(""); setKey(""); }
    return data;
  }, [key]);

  // Price check: only ask for a quote once the contract looks complete (e.g. MESZ26),
  // so typing does not fire a request per keystroke.
  const quoteContract = /^MES[FGHJKMNQUVXZ]\d{2}$/i.test(contract.trim()) ? contract.trim().toUpperCase() : "";

  const refresh = useCallback(async () => {
    if (!key) return;
    const c = quoteContract ? `&contract=${encodeURIComponent(quoteContract)}` : "";
    const out = await call(`/status?account=${account}${c}`);
    // Age is measured on this computer's own clock (review: server vs PC clock can differ).
    setStatus(out && typeof out === "object" ? { ...out, receivedAtMs: Date.now() } : out);
  }, [key, account, call, quoteContract]);

  // Owner Dec 11: always up to date before another order. Read every 5 s; a clock ticks the
  // "updated X s ago" stamp and locks Review/SEND when the read is old or failed.
  useEffect(() => { refresh(); const t = setInterval(refresh, 5000); return () => clearInterval(t); }, [refresh]);
  const [nowMs, setNowMs] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNowMs(Date.now()), 1000); return () => clearInterval(t); }, []);
  const ageS = status?.ok && status.receivedAtMs ? Math.max(0, Math.round((nowMs - status.receivedAtMs) / 1000)) : null;
  const fresh = ageS !== null && ageS <= 10;

  const groups = useMemo(() => groupOrders(status?.ok ? status.workingOrders : []), [status]);
  // Open position, entry orders still waiting, and how many contracts have a stop.
  const exp = useMemo(() => {
    const pos = status?.ok ? status.positions : [];
    const p = pos[0] || null;
    const pSide = p ? sideOf(p) : null;
    const wo = status?.ok ? status.workingOrders : [];
    const isStopO = (o) => String(o.type).toUpperCase() === "STOP" || String(o.type) === "3";
    const waiting = wo.filter((o) => !o.parentOrderId && !isStopO(o)).reduce((n, o) => n + Math.abs(Number(o.quantity) || 0), 0);
    const open = pos.reduce((n, x) => n + Math.abs(Number(x.quantity) || 0), 0);
    const unconf = status?.ok ? (status.unconfirmed || []) : [];
    const stopSide = pSide === "LONG" ? "SELL" : "BUY";
    const ids = new Set(wo.map((o) => String(o.orderId)));
    // A stop protects the position only if it isn't the stop of an entry still waiting to fill.
    const covered = p ? wo.filter((o) => isStopO(o) && String(o.side).toUpperCase() === stopSide && (!o.parentOrderId || !ids.has(String(o.parentOrderId))))
      .reduce((n, o) => n + Math.abs(Number(o.quantity) || 0), 0) : 0;
    return { p, pSide, open, waiting: waiting + unconf.reduce((n, u) => n + (Number(u.qty) || 0), 0), covered, unprotected: p ? Math.max(0, open - covered) : 0 };
  }, [status]);

  const maxQty = 3; // owner Dec 15 2026: max 3 MES on LIVE and DEMO
  const risk = useMemo(() => {
    const e = Number(limitPrice), s = Number(stopPrice);
    if (entryType !== "LIMIT" || !onTick(limitPrice) || !onTick(stopPrice)) return null;
    const pts = Math.abs(e - s);
    return { pts, dollars: pts * MES_DOLLARS_PER_POINT * Number(quantity || 1) };
  }, [limitPrice, stopPrice, quantity, entryType]);

  const problems = useMemo(() => {
    const p = [];
    if (!/^MES[FGHJKMNQUVXZ]\d{1,2}$/i.test(contract.trim())) p.push("Contract must look like MESH27.");
    if (!(Number(quantity) >= 1 && Number(quantity) <= maxQty)) p.push(`Size must be 1 to ${maxQty}.`);
    if (exp.pSide && (side === "BUY" ? "LONG" : "SHORT") !== exp.pSide) p.push(`You are ${exp.pSide} ${exp.open}. ${side} here does NOT close it — use the red CLOSE POSITION button.`);
    else if (exp.open + exp.waiting + Number(quantity || 0) > maxQty) p.push(`Too many: you already have ${exp.open} open + ${exp.waiting} waiting. Max ${maxQty} total on ${account} (room: ${Math.max(0, maxQty - exp.open - exp.waiting)}).`);
    if (entryType === "LIMIT" && !onTick(limitPrice)) p.push("Limit price must end in .00, .25, .50 or .75.");
    if (!onTick(stopPrice)) p.push("Stop is required and must end in .00, .25, .50 or .75.");
    if (targetPrice !== "" && !onTick(targetPrice)) p.push("Target must end in .00, .25, .50 or .75.");
    if (entryType === "LIMIT" && onTick(limitPrice) && onTick(stopPrice)) {
      if (side === "BUY" && !(Number(stopPrice) < Number(limitPrice))) p.push("For a BUY the stop must be below the limit price.");
      if (side === "SELL" && !(Number(stopPrice) > Number(limitPrice))) p.push("For a SELL the stop must be above the limit price.");
    }
    if (!fresh) p.unshift(ageS === null ? "Can't see your account right now — no order until it loads." : `Account info is ${ageS} s old — waiting for a fresh read before any order.`);
    return p;
  }, [contract, quantity, maxQty, entryType, limitPrice, stopPrice, targetPrice, side, exp, account, fresh, ageS]);

  async function send() {
    setBusy(true); setMsg(null);
    const out = await call("/order", { method: "POST", body: JSON.stringify({ account, contract: contract.trim().toUpperCase(), side, quantity: Number(quantity), entryType, limitPrice: entryType === "LIMIT" ? Number(limitPrice) : null, stopPrice: Number(stopPrice), targetPrice: targetPrice === "" ? null : Number(targetPrice) }) });
    setBusy(false); setConfirming(false); setAddAnyway(false);
    setMsg(out?.ok ? { ok: true, text: `Sent: ${out.summary}` }
      : out?.error === "UNCLEAR_MAY_HAVE_BEEN_SENT_CHECK_BEFORE_RESENDING" ? { ok: false, text: "No clear answer from Ironbeam — the order MAY have been sent. Check the orders below before sending again." }
      : { ok: false, text: `Refused: ${out?.error || "unknown error"}` });
    refresh();
  }
  async function moveStop() {
    if (!onTick(newStop)) { setMsg({ ok: false, text: "New stop must end in .00, .25, .50 or .75." }); return; }
    setBusy(true); setMsg(null);
    const out = await call("/move-stop", { method: "POST", body: JSON.stringify({ account, stopPrice: Number(newStop) }) });
    setBusy(false);
    // Show the real reason per stop (owner Dec 15: "see results" hid what happened).
    const why = out?.error || (out?.results || []).filter((x) => !x.ok).map((x) => `${x.from ?? "?"}: ${x.error || "?"}`).join(", ") || "unknown";
    const okN = (out?.results || []).filter((x) => x.ok).length, allN = (out?.results || []).length;
    setMsg(out?.ok ? { ok: true, text: `Stop moved to ${newStop}` }
      : { ok: false, text: `Stop NOT confirmed${allN ? ` (${okN} of ${allN} moved)` : ""}: ${why}. Check the order row below — it shows what Ironbeam has now.` });
    refresh();
  }
  async function closePosition() {
    const pos = status?.ok && status.positions.length ? status.positions.map((p) => `${p.side} ${p.quantity} ${p.symbol}`).join(", ") : "your open position";
    if (!window.confirm(`CLOSE ${pos} in ${account} at MARKET now?\n\nStop and target are cancelled first, then it sells (or buys back) at market.`)) return;
    setBusy(true); setMsg(null);
    const out = await call("/close-position", { method: "POST", body: JSON.stringify({ account }) });
    setBusy(false);
    setMsg(out?.ok
      ? { ok: true, text: out.closed?.length ? `Closed: ${out.closed.map((c) => `${c.side} ${c.quantity} ${c.symbol}`).join(", ")}` : "No open position to close (orders cancelled)." }
      : { ok: false, text: String(out?.error || "").startsWith("CLOSE_FAILED")
          ? "CLOSE FAILED — your position may be OPEN with NO STOP. Use Protect position now or check Ironbeam."
          : String(out?.error || "").includes("NOTHING_CHANGED")
            ? `Close not done: ${out.error} (nothing was changed — your stops are still there).`
            : `Close not done: ${out?.error || "unknown"}. Check your orders below before trying again.` });
    refresh();
  }
  // Close part / split stops (owner Dec 21, 2026). Rule sheet in the backend:
  // docs/strategy1/OWNER_TICKET_CLOSE_PART_RULE_SHEET.md
  async function closePart() {
    const n = Number(partQty);
    if (!(Number.isInteger(n) && n >= 1 && n < exp.open)) { setMsg({ ok: false, text: `Close how many: 1 to ${Math.max(1, exp.open - 1)} (to close all ${exp.open}, use CLOSE POSITION).` }); return; }
    if (!window.confirm(`Close ${n} of your ${exp.pSide} ${exp.open} in ${account} at MARKET now?\n\nYour stop and target are cancelled, ${n} is ${exp.pSide === "SHORT" ? "bought back" : "sold"} at market, then a stop goes back on each contract left (same price). The target is NOT put back.`)) return;
    setBusy(true); setMsg(null);
    const out = await call("/close-part", { method: "POST", body: JSON.stringify({ account, quantity: n }) });
    setBusy(false);
    setMsg(partMsg(out, `Closed ${n}. Left ${out?.left}, stop ${(out?.stops || []).join(", ")} on each. Target removed.`));
    refresh();
  }
  async function splitStops() {
    if (!window.confirm(`Give each of your ${exp.open} contracts its own stop (same price), so you can move them one at a time?\n\nYour stop and target are cancelled for a few seconds, then 1 stop per contract goes back. The target is NOT put back.`)) return;
    setBusy(true); setMsg(null);
    const out = await call("/split-stops", { method: "POST", body: JSON.stringify({ account }) });
    setBusy(false);
    setMsg(partMsg(out, `Split: ${out?.left} contracts, each with its own stop (${(out?.stops || []).join(", ")}). Use each stop's Move. Target removed.`));
    refresh();
  }
  function partMsg(out, okText) {
    if (out?.ok) return { ok: true, text: okText };
    const e = String(out?.error || "unknown");
    if (e.includes("NOTHING_CHANGED") || e.startsWith("USE_CLOSE") || e.startsWith("QUANTITY") || e.startsWith("ONE_CONTRACT") || e === "NO_OPEN_POSITION") return { ok: false, text: `Not done: ${e} (nothing was changed).` };
    if (e === "CLOSE_NOT_DONE_STOPS_ON_WHAT_IS_LEFT") return { ok: false, text: `Close NOT done. Ironbeam shows ${out?.left ?? "?"} left, each with a stop. Check the position below.` };
    if (e === "SOME_CONTRACTS_HAVE_NO_STOP_USE_PROTECT") return { ok: false, text: `${out?.unprotected ?? "Some"} contract(s) have NO STOP — use Protect position now. (${out?.summary || ""})` };
    return { ok: false, text: `${e} — CHECK YOUR POSITION AND STOP NOW (use Protect position or Ironbeam).` };
  }
  async function protect() {
    if (!onTick(protectStop)) { setMsg({ ok: false, text: "Protect stop must end in .00, .25, .50 or .75." }); return; }
    if (!window.confirm(`Put a STOP at ${protectStop} on the ${exp.unprotected} unprotected contract(s) of your ${exp.pSide} ${exp.open}?`)) return;
    setBusy(true); setMsg(null);
    const out = await call("/protect-position", { method: "POST", body: JSON.stringify({ account, stopPrice: Number(protectStop) }) });
    setBusy(false);
    setMsg(out?.ok ? { ok: true, text: `Protected: ${out.summary}` } : { ok: false, text: `Protect FAILED: ${out?.error || "see Ironbeam"}` });
    refresh();
  }
  async function editOrder(order, label, price) {
    if (!onTick(price)) { setMsg({ ok: false, text: `${label} must end in .00, .25, .50 or .75.` }); return; }
    if (!window.confirm(`Move this ${label} from ${order.stopPrice || order.limitPrice} to ${price}?\nOnly this one order changes.`)) return;
    setBusy(true); setMsg(null);
    const out = await call("/edit-order", { method: "POST", body: JSON.stringify({ account, orderId: order.orderId, price: Number(price) }) });
    setBusy(false);
    setMsg(out?.ok ? { ok: true, text: `Moved: ${out.summary}` } : { ok: false, text: `NOT moved: ${out?.error || "see Ironbeam"}${out?.price ? ` (price now ${out.price})` : ""}` });
    refresh();
  }
  async function dismissSent(u) {
    if (!window.confirm(`Only do this after checking Ironbeam's own platform.\n\nRemove "${u.side} ${u.qty} ${u.contract}${u.limitPrice ? ` @ ${u.limitPrice}` : ""}" from the ticket's list? (It does NOT cancel anything at Ironbeam.)`)) return;
    const out = await call("/dismiss-sent", { method: "POST", body: JSON.stringify({ account, orderId: u.orderId, sentAt: u.sentAt }) });
    setMsg(out?.ok ? { ok: true, text: "Removed from the ticket's list." } : { ok: false, text: `Not removed: ${out?.error}` });
    refresh();
  }
  async function cancelGroup(g) {
    const extra = g.entry ? "" : "\n\nWARNING: this is the stop/target of an OPEN position. Cancelling leaves the position with NO stop.";
    if (!window.confirm(`Cancel this order in ${account}?\n\n${g.text}${extra}`)) return;
    setBusy(true); setMsg(null);
    const out = await call("/cancel-order", { method: "POST", body: JSON.stringify({ account, orderId: g.id, confirmNoStop: !g.entry }) });
    setBusy(false);
    setMsg(out?.ok ? { ok: true, text: `Cancelled: ${g.text}` } : { ok: false, text: `Cancel failed: ${out?.error || "see results"}` });
    refresh();
  }
  // Close ONE contract by its own bracket (owner Dec 22 2026): the other contracts keep their stops and targets.
  async function closeOne(g, n) {
    if (!window.confirm(`Close contract ${n} only, at MARKET, in ${account}?\n\n${g.text}\n\nThe other contracts keep their own stops and targets.`)) return;
    setBusy(true); setMsg(null);
    const out = await call("/close-one", { method: "POST", body: JSON.stringify({ account, orderId: g.id }) });
    setBusy(false);
    if (out?.ok) setMsg({ ok: true, text: out.alreadyClosed ? `Contract ${n} had already closed by its own stop/target. ${out.left} left.` : `Closed contract ${n}. ${out.left} left, each with its own stop and target.` });
    else {
      const e = String(out?.error || "unknown");
      const quiet = e.includes("NOTHING_CHANGED") || e === "ORDER_ID_REQUIRED" || e === "NO_OPEN_POSITION";
      setMsg({ ok: false, text: quiet ? `Not done: ${e} (nothing was changed).`
        : e === "CLOSE_REFUSED_STOP_PUT_BACK" ? "Close refused by Ironbeam. That contract's stop was put back (its target was removed)."
        : e === "POSITION_CHANGED_NOTHING_SENT_STOP_PUT_BACK_CHECK" ? "Another contract closed while this ran. Nothing was sent; this contract's stop was put back (its target removed). CHECK YOUR POSITION."
        : `${e} — CHECK YOUR POSITION AND STOPS NOW (use Protect position if a contract has no stop).` });
    }
    refresh();
  }
  async function cancelAll() {
    if (!window.confirm(`Cancel ALL working MES orders in ${account}? (A filled position stays open.)`)) return;
    setBusy(true); setMsg(null);
    const out = await call("/cancel-all", { method: "POST", body: JSON.stringify({ account }) });
    setBusy(false);
    setMsg(out?.ok ? { ok: true, text: "Working orders cancelled." } : { ok: false, text: `Cancel failed: ${out?.error || "see results"}` });
    refresh();
  }

  if (!key) {
    return (
      <div style={{ maxWidth: 520, margin: "40px auto", color: "#e8eefc" }}>
        <div style={box}>
          <h2 style={{ marginTop: 0 }}>Order Ticket</h2>
          <p style={{ color: "#8aa0c8" }}>Type your owner key once (it stays in this browser tab only).</p>
          <input style={input} type="password" value={keyDraft} onChange={(e) => setKeyDraft(e.target.value)} placeholder="Owner key" />
          <div style={{ marginTop: 12 }}><button style={btn("#2563eb")} onClick={() => { saveKey(keyDraft); setKey(keyDraft); setKeyDraft(""); }}>Unlock</button></div>
        </div>
      </div>
    );
  }

  const live = account === "LIVE";
  return (
    // Owner Dec 16: Ironbeam dashboard on the left, the ticket on the right, one screen.
    <div style={{ display: "flex", flexWrap: "wrap-reverse", gap: 20, alignItems: "flex-end" /* with wrap-reverse, flex-end = top of the row */, maxWidth: 1900, margin: "20px auto", padding: "0 12px", color: "#e8eefc" }}>
    <div style={{ flex: "1 1 640px", minWidth: 0 }}>
      <IronbeamDashboardPanel call={call} account={account} />
    </div>
    <div style={{ flex: "0 1 560px", minWidth: 0 }}>
      <h2 style={{ margin: "8px 0 14px" }}>Order Ticket <span style={{ fontSize: 13, color: "#8aa0c8" }}>Ironbeam · your own orders</span></h2>

      <div style={{ ...box, borderColor: live ? "#b91c1c" : "#1f2a44" }}>
        <div style={{ display: "flex", gap: 10, marginBottom: 12 }}>
          {["DEMO", "LIVE"].map((a) => (
            <button key={a} onClick={() => { setAccount(a); setQuantity(1); }} style={btn(account === a ? (a === "LIVE" ? "#b91c1c" : "#2563eb") : "#1f2a44")}>{a === "LIVE" ? "LIVE (real money)" : "DEMO (paper)"}</button>
          ))}
        </div>
        {status && !status.ok && <div style={{ color: "#fca5a5", marginBottom: 8 }}>Ironbeam: {status.error}</div>}
        {status?.killSwitch && <div style={{ color: "#fca5a5", marginBottom: 8 }}>Kill switch is ON: orders are refused and MES positions get closed.</div>}
        {status && status.ok && !status.ticketEnabled && <div style={{ color: "#fca5a5", marginBottom: 8 }}>Ticket switch is OFF (OWNER_ORDER_TICKET_ENABLED).</div>}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div>
            <span style={label}>Contract</span>
            <input style={input} value={contract} onChange={(e) => setContract(e.target.value)} />
            <QuoteLine status={status} contract={quoteContract} />
          </div>
          <div><span style={label}>Size (max {maxQty})</span><input style={input} type="number" min={1} max={maxQty} value={quantity} onChange={(e) => setQuantity(e.target.value)} /></div>
          <div>
            <span style={label}>Side</span>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => setSide("BUY")} style={{ ...btn(side === "BUY" ? "#15803d" : "#1f2a44"), flex: 1 }}>BUY</button>
              <button onClick={() => setSide("SELL")} style={{ ...btn(side === "SELL" ? "#b91c1c" : "#1f2a44"), flex: 1 }}>SELL</button>
            </div>
          </div>
          <div>
            <span style={label}>Entry</span>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => setEntryType("LIMIT")} style={{ ...btn(entryType === "LIMIT" ? "#2563eb" : "#1f2a44"), flex: 1 }}>LIMIT</button>
              <button onClick={() => setEntryType("MARKET")} style={{ ...btn(entryType === "MARKET" ? "#2563eb" : "#1f2a44"), flex: 1 }}>MARKET</button>
            </div>
          </div>
          {entryType === "LIMIT" && <div><span style={label}>Limit price</span><input style={input} inputMode="decimal" value={limitPrice} onChange={(e) => setLimitPrice(e.target.value)} placeholder="7312.00" /></div>}
          <div><span style={label}>Stop loss (required)</span><input style={input} inputMode="decimal" value={stopPrice} onChange={(e) => setStopPrice(e.target.value)} placeholder="7272.00" /></div>
          <div><span style={label}>Target (optional)</span><input style={input} inputMode="decimal" value={targetPrice} onChange={(e) => setTargetPrice(e.target.value)} placeholder="7362.00" /></div>
        </div>

        {risk && <div style={{ marginTop: 12, fontSize: 15 }}>Risk to stop: <b>{fmt(risk.pts)} pts</b> = <b style={{ color: "#fca5a5" }}>${fmt(risk.dollars)}</b> on {quantity} MES</div>}
        {problems.length > 0 && <ul style={{ color: "#fbbf24", margin: "10px 0 0", paddingLeft: 18 }}>{problems.map((p) => <li key={p}>{p}</li>)}</ul>}

        <div style={{ marginTop: 14 }}>
          {!confirming ? (
            <button disabled={problems.length > 0 || busy} onClick={() => setConfirming(true)} style={{ ...btn(live ? "#b91c1c" : "#2563eb"), opacity: problems.length || busy ? 0.5 : 1 }}>Review order</button>
          ) : (
            <div style={{ background: "#111a2e", padding: 12, borderRadius: 8 }}>
              <div style={{ marginBottom: 10 }}>
                <b>{live ? "LIVE — REAL MONEY" : "DEMO"}</b>: {side} {quantity} {contract.toUpperCase()} {entryType}{entryType === "LIMIT" ? ` @ ${limitPrice}` : ""} · stop {stopPrice}{targetPrice ? ` · target ${targetPrice}` : ""}
              </div>
              {(!status?.ok || groups.length > 0 || status.positions.length > 0 || (status.unconfirmed || []).length > 0) && (
                <div style={{ background: "#3b0d0d", border: "1px solid #b91c1c", borderRadius: 8, padding: 10, marginBottom: 10, color: "#fecaca" }}>
                  {!status?.ok
                    ? <b>Can't see your open orders right now. Check Ironbeam before sending.</b>
                    : <>
                        <b>You already have this open in {account}:</b>
                        <ul style={{ margin: "6px 0", paddingLeft: 18 }}>
                          {status.positions.map((p, i) => <li key={`p${i}`}>Position: {p.side} {p.quantity} {p.symbol} @ {fmt(p.price)}</li>)}
                          {groups.map((g) => <li key={g.id}>{g.text}</li>)}
                          {(status.unconfirmed || []).map((u, i) => <li key={`u${i}`}>Sent, not shown by Ironbeam: {u.side} {u.qty} {u.contract}{u.limitPrice ? ` @ ${u.limitPrice}` : ""}</li>)}
                        </ul>
                        Sending adds a NEW order. It does not change the ones above. To change a price, cancel the old order first.
                      </>}
                  <label style={{ display: "block", marginTop: 8, cursor: "pointer" }}>
                    <input type="checkbox" checked={addAnyway} onChange={(e) => setAddAnyway(e.target.checked)} /> Yes, I want an ADDITIONAL order
                  </label>
                </div>
              )}
              <button disabled={busy || !fresh || ((!status?.ok || groups.length > 0 || status.positions.length > 0 || (status.unconfirmed || []).length > 0) && !addAnyway)} onClick={send}
                style={{ ...btn(live ? "#b91c1c" : "#15803d"), opacity: busy || !fresh || ((!status?.ok || groups.length > 0 || status.positions.length > 0 || (status.unconfirmed || []).length > 0) && !addAnyway) ? 0.5 : 1 }}>{busy ? "Sending…" : "SEND"}</button>{" "}
              <button disabled={busy} onClick={() => { setConfirming(false); setAddAnyway(false); }} style={btn("#374151")}>Back</button>
            </div>
          )}
        </div>
        {msg && <div style={{ marginTop: 12, color: msg.ok ? "#86efac" : "#fca5a5" }}>{msg.text}</div>}
      </div>

      <div style={box}>
        <h3 style={{ marginTop: 0, display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
          <span>Open in {account}</span>
          <span style={{ fontSize: 12, fontWeight: 400, color: fresh ? "#86efac" : "#fca5a5" }}>{ageS === null ? "not loaded" : `● updated ${ageS} s ago`}</span>
        </h3>
        {status?.ok && (status.readWarnings || []).length > 0 && <div style={{ color: "#fbbf24", fontSize: 12, marginBottom: 6 }}>Some order lists didn't load ({status.readWarnings.join(", ")}). Check Ironbeam if unsure.</div>}
        {status?.ok ? (
          <>
            <PnlBar status={status} />
            <div style={{ marginBottom: 8 }}>
              Position: {status.positions.length ? status.positions.map((p) => `${p.side} ${p.quantity} ${p.symbol} @ ${fmt(p.price)}`).join(" · ") : "none"}
            </div>
            {exp.p && (
              exp.unprotected > 0 ? (
                <div style={{ background: "#3b0d0d", border: "1px solid #dc2626", borderRadius: 8, padding: 10, marginBottom: 10 }}>
                  <div style={{ color: "#fecaca", fontWeight: 700, marginBottom: 8 }}>⚠ {exp.unprotected} of {exp.open} contract{exp.open > 1 ? "s have" : " has"} NO STOP</div>
                  <div style={{ display: "flex", gap: 10, alignItems: "end" }}>
                    <div style={{ flex: 1 }}><span style={label}>Protect stop at ({exp.pSide === "SHORT" ? "above" : "below"} price)</span><input style={input} inputMode="decimal" value={protectStop} onChange={(e) => setProtectStop(e.target.value)} placeholder={exp.pSide === "SHORT" ? "7105.00" : "7080.00"} /></div>
                    <button disabled={busy} onClick={protect} style={btn("#dc2626")}>Protect position</button>
                  </div>
                </div>
              ) : <div style={{ color: "#86efac", marginBottom: 8 }}>✓ All {exp.open} contract{exp.open > 1 ? "s" : ""} have a stop.</div>
            )}
            <div style={{ marginBottom: 12 }}>
              {(status.unconfirmed || []).map((u, i) => (
                <div key={`u${i}`} style={{ display: "flex", alignItems: "center", gap: 10, background: "#3a2506", border: "1px solid #f59e0b", borderRadius: 8, padding: "8px 10px", marginBottom: 6 }}>
                  <div style={{ flex: 1, color: "#fde68a" }}>
                    ⚠ Sent {new Date(u.sentAt).toLocaleTimeString()}, NOT shown by Ironbeam: {u.side} {u.qty} {u.contract} {u.entryType}{u.limitPrice ? ` @ ${u.limitPrice}` : ""} · stop {u.stop}{u.target ? ` · target ${u.target}` : ""}{u.unclear ? " (no clear answer when sent)" : ""}
                    <div style={{ fontSize: 12 }}>Counted as OPEN. Check Ironbeam's platform; it may still fill.</div>
                  </div>
                  <button onClick={() => dismissSent(u)} style={btn("#374151")}>I checked — remove</button>
                </div>
              ))}
              <div style={{ marginBottom: 6 }}>Working orders: <b style={{ color: groups.length > 1 ? "#fbbf24" : undefined }}>{groups.length ? `${groups.length} order${groups.length > 1 ? "s" : ""}` : "none"}</b></div>
              {groups.map((g, gi) => {
                const oneBracket = !g.entry && exp.p && g.stops.length === 1 && Math.abs(Number(g.stops[0].quantity) || 0) === 1;
                const n = groups.slice(0, gi + 1).filter((x) => !x.entry && exp.p && x.stops.length === 1 && Math.abs(Number(x.stops[0].quantity) || 0) === 1).length;
                return (
                <div key={g.id} style={{ background: "#111a2e", borderRadius: 8, padding: "8px 10px", marginBottom: 6 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <div style={{ flex: 1 }}>{oneBracket ? <b>Contract {n}: </b> : null}{g.text}</div>
                    {oneBracket && <button disabled={busy} onClick={() => closeOne(g, n)} style={btn("#b45309")}>Close this one</button>}
                    <button disabled={busy} onClick={() => cancelGroup(g)} style={btn("#7f1d1d")}>Cancel</button>
                  </div>
                  <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                    {g.entry && String(g.entry.type).toUpperCase() === "LIMIT" && <RowEdit label="entry" order={g.entry} current={g.entry.limitPrice} busy={busy} onMove={editOrder} />}
                    {g.stops[0] && <RowEdit label="stop" order={g.stops[0]} current={g.stops[0].stopPrice} busy={busy} onMove={editOrder} />}
                    {g.targets[0] && <RowEdit label="target" order={g.targets[0]} current={g.targets[0].limitPrice} busy={busy} onMove={editOrder} />}
                  </div>
                </div>
                );
              })}
            </div>
          </>
        ) : <div style={{ color: "#8aa0c8" }}>Loading…</div>}
        <div style={{ display: "flex", gap: 10, alignItems: "end" }}>
          <div style={{ flex: 1 }}><span style={label}>Move ALL stops to (one price for every contract)</span><input style={input} inputMode="decimal" value={newStop} onChange={(e) => setNewStop(e.target.value)} placeholder="7290.00" /></div>
          <button disabled={busy} onClick={moveStop} style={btn("#2563eb")}>Move all stops</button>
          <button disabled={busy} onClick={cancelAll} style={btn("#7f1d1d")}>Cancel all</button>
        </div>
        {exp.open >= 2 && groups.some((g) => !g.entry && g.stops.some((x) => Math.abs(Number(x.quantity) || 0) > 1)) && (
          <div style={{ display: "flex", gap: 10, alignItems: "end", marginTop: 12 }}>
            <div style={{ width: 110 }}><span style={label}>Close how many</span><input style={input} inputMode="numeric" value={partQty} onChange={(e) => setPartQty(e.target.value)} /></div>
            <button disabled={busy} onClick={closePart} style={btn("#b45309")}>Close {partQty || "?"} (market)</button>
            <button disabled={busy} onClick={splitStops} style={btn("#374151")}>Split stop: 1 per contract</button>
          </div>
        )}
        <div style={{ marginTop: 12 }}>
          <button disabled={busy} onClick={closePosition} style={{ ...btn("#dc2626"), width: "100%", fontSize: 16 }}>CLOSE POSITION (market)</button>
        </div>
        <div style={{ marginTop: 10 }}><button onClick={refresh} style={btn("#1f2a44")}>Refresh</button> <button onClick={() => { saveKey(""); setKey(""); }} style={btn("#1f2a44")}>Lock</button></div>
      </div>

    </div>
    </div>
  );
}

// Live price of the contract on the ticket, from Ironbeam, so the owner can check he is
// linked to the right future before sending.
function QuoteLine({ status, contract }) {
  const box = { fontSize: 13, marginTop: 6 };
  if (!contract) return <div style={{ ...box, color: "#94a3b8" }}>Type a full contract (e.g. MESZ26) to see its price.</div>;
  const q = status?.quote;
  if (!status?.ok || !q || q.contract !== contract) return <div style={{ ...box, color: "#94a3b8" }}>Getting {contract} price…</div>;
  if (!q.ok) {
    const why = q.error === "NO_QUOTE_YET" ? "no price yet (wait 15 s; if it stays empty, check the contract)" : q.error;
    return <div style={{ ...box, color: "#fbbf24" }}>{q.symbol || contract}: {why}</div>;
  }
  const f = (v) => (v == null ? "—" : Number(v).toFixed(2));
  return (
    <div style={{ ...box, color: "#86efac" }}>
      <b>{q.symbol}</b> last <b>{f(q.last)}</b> · bid {f(q.bid)} / ask {f(q.ask)}
      {q.high != null && q.low != null ? <span style={{ color: "#94a3b8" }}> · day {f(q.low)}–{f(q.high)}</span> : null}
    </div>
  );
}

// One row per trade: the entry order with its stop and target. A stop/target whose entry has
// already filled shows as "protecting position".
function groupOrders(orders) {
  const byId = new Map();
  for (const o of orders || []) {
    // A STOP with no parent (e.g. from Protect position) belongs to the position, not an entry.
    const t0 = String(o.type || "").toUpperCase();
    if (!o.parentOrderId && (t0 === "STOP" || t0 === "3")) {
      byId.set(String(o.orderId), { id: String(o.orderId), entry: null, stops: [o], targets: [] });
      continue;
    }
    const id = String(o.parentOrderId || o.orderId);
    if (!byId.has(id)) byId.set(id, { id, entry: null, stops: [], targets: [] });
    const g = byId.get(id);
    const t = String(o.type || "").toUpperCase();
    if (String(o.orderId) === id && !(t === "STOP" || t === "3")) g.entry = o;
    else if (t === "STOP" || t === "3") g.stops.push(o);
    else g.targets.push(o);
  }
  return [...byId.values()].map((g) => {
    const stop = g.stops[0]?.stopPrice;
    const target = g.targets[0]?.limitPrice;
    const tail = `${stop != null ? ` · stop ${stop}` : " · NO STOP"}${target != null ? ` · target ${target}` : ""}`;
    const e = g.entry;
    const text = e
      ? `${e.side} ${e.quantity} ${String(e.symbol || "").replace("XCME:", "")} ${String(e.type).toUpperCase()}${e.limitPrice ? ` @ ${e.limitPrice}` : ""}${e.stopPrice && String(e.type).toUpperCase() === "STOP" ? ` stop ${e.stopPrice}` : ""}${tail}`
      : g.stops.length ? `Position stop${tail}` : `Position target${tail}`;
    return { ...g, text };
  });
}

function sideOf(p) {
  const t = String(p?.side || "").toUpperCase();
  if (t === "LONG" || t === "BUY") return "LONG";
  if (t === "SHORT" || t === "SELL") return "SHORT";
  return null;
}

// One small box + Move button for one price of one order (owner Dec 11: edit each contract on its own).
function RowEdit({ label, order, current, busy, onMove }) {
  const [v, setV] = useState("");
  return (
    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
      <span style={{ fontSize: 12, color: "#8aa0c8", width: 44 }}>{label}</span>
      <input value={v} onChange={(e) => setV(e.target.value)} placeholder={current != null ? String(current) : ""} inputMode="decimal"
        style={{ width: 92, padding: "6px 8px", background: "#060b16", color: "#e8eefc", border: "1px solid #1f2a44", borderRadius: 6 }} />
      <button disabled={busy || v === ""} onClick={async () => { await onMove(order, label, v); setV(""); }}
        style={{ padding: "6px 10px", background: "#2563eb", color: "#fff", border: 0, borderRadius: 6, fontWeight: 700, cursor: "pointer", opacity: busy || v === "" ? 0.5 : 1 }}>Move</button>
    </div>
  );
}

// Profit / loss on open contracts (owner Dec 11), like the broker's top bar. Updates with the
// 15 s refresh. MES = $5 per point per contract. Before fees.
function PnlBar({ status }) {
  const rows = status.pnl || [];
  const tot = status.totalOpenPnlUsd;
  const money = (v) => (v == null ? "—" : `${v >= 0 ? "+" : "−"}$${Math.abs(v).toFixed(2)}`);
  const color = (v) => (v == null ? "#94a3b8" : v > 0 ? "#22c55e" : v < 0 ? "#ef4444" : "#e8eefc");
  const cell = { background: "#060b16", border: "1px solid #1f2a44", borderRadius: 8, padding: "6px 10px" };
  const k = { fontSize: 11, color: "#8aa0c8", display: "block" };
  const r = rows[0];
  // More than one position (e.g. two contract months): list each one instead of mixing them.
  if (rows.length > 1) {
    return (
      <div style={{ ...cell, marginBottom: 12 }}>
        {rows.map((x, i) => <div key={i}>{x.side || "?"} {x.quantity} {String(x.symbol).replace("XCME:", "")} @ {x.avgPrice ?? "?"} · last {x.last ?? "—"} · <b style={{ color: color(x.openPnlUsd) }}>{money(x.openPnlUsd)}</b></div>)}
        <div style={{ marginTop: 6 }}>Total open: <b style={{ color: color(tot), fontSize: 18 }}>{money(tot)}</b></div>
      </div>
    );
  }
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8, marginBottom: 12 }}>
      <div style={cell}><span style={k}>Position</span><b>{r ? (r.side ? `${r.side === "SHORT" ? "−" : "+"}${r.quantity} ${r.side}` : `${r.quantity} (side ?)`) : "Flat"}</b></div>
      <div style={cell}><span style={k}>Avg price</span><b>{r?.avgPrice != null ? r.avgPrice.toFixed(2) : "N/A"}</b></div>
      <div style={cell}><span style={k}>Last</span><b>{r?.last != null ? r.last.toFixed(2) : "—"}</b>{r?.pointsEach != null && <span style={{ color: color(r.pointsEach), fontSize: 12 }}> ({r.pointsEach >= 0 ? "+" : ""}{r.pointsEach.toFixed(2)} pts)</span>}</div>
      <div style={cell}><span style={k}>P/L open</span><b style={{ color: color(tot), fontSize: 18 }}>{money(tot)}</b></div>
    </div>
  );
}
