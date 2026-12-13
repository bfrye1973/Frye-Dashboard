// Engine 29 — new cards PREVIEW page (Frye-Dashboard #320). Hidden route
// /engine29-preview, not in the nav. Owner preview only: the live Engine 29
// page (Engine29FullDashboard) is not changed.
//
// Left: the 5 new cards (locked card plan, Dec 12) in plain wording, from the
// shadow fields marketCharacter.vnext.cards.* and vnext.foundations.
// Right: the old cards exactly as they are today (the existing compact
// Engine 29 view, which reads the same route on its own), for comparison.
// Read only. Evidence only: no trade words.

import React, { useEffect, useMemo, useState } from "react";
import Engine29FullDashboard from "./Engine29FullDashboard";
import { selectEngine29PreviewView } from "./engine29PreviewViewModel";

const API_BASE =
  (typeof window !== "undefined" && (window.__API_BASE__ || "")) ||
  process.env.REACT_APP_API_BASE ||
  process.env.REACT_APP_API_URL ||
  "https://frye-market-backend-1.onrender.com";

const API_ROOT = API_BASE.replace(/\/+$/, "").replace(/\/api$/, "");
const ROUTE = `${API_ROOT}/api/v1/engine29/cross-market-stress`;
const READ_POLL_MS = 15_000;
const FONT = "Arial, Helvetica, sans-serif";

const C = {
  good: "#22c55e", warn: "#fbbf24", bad: "#ef4444", info: "#60a5fa", purple: "#c084fc",
  muted: "#94a3b8", text: "#e2e8f0", panel: "rgba(15,23,42,0.78)", line: "rgba(148,163,184,0.22)",
};

function Badge({ children, color }) {
  return (
    <span style={{ fontSize: 10.5, fontWeight: 900, color, border: `1px solid ${color}66`, background: `${color}12`, borderRadius: 999, padding: "2px 8px", whiteSpace: "nowrap" }}>
      {children}
    </span>
  );
}

export function NewCard({ card }) {
  const color = C[card.tone] || C.muted;
  return (
    <div
      data-testid={`engine29-preview-${card.key}`}
      style={{
        border: `1px solid ${color}55`,
        borderRadius: 14,
        background: `linear-gradient(135deg, ${color}0D, ${C.panel})`,
        boxShadow: "0 8px 24px rgba(0,0,0,0.24)",
        padding: 15,
        minWidth: 0,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 8 }}>
        <div style={{ fontSize: 13, fontWeight: 900, color: "#93c5fd", letterSpacing: "0.04em", textTransform: "uppercase" }}>{card.title}</div>
        {card.stale ? <Badge color={C.warn}>DATA STALE</Badge> : null}
      </div>

      <div style={{ color, fontSize: 22, fontWeight: 950, lineHeight: 1.15 }}>{card.headline}</div>
      {card.sentence ? <div style={{ marginTop: 6, color: C.text, fontSize: 13.5 }}>{card.sentence}</div> : null}

      {card.warning ? (
        <div style={{ marginTop: 8, color: C.warn, fontSize: 12.5, fontWeight: 800 }}>{card.warning}</div>
      ) : null}

      {card.lines.length ? (
        <div style={{ marginTop: 8, display: "grid", gap: 3 }}>
          {card.lines.map((l) => <div key={l} style={{ color: C.muted, fontSize: 12 }}>{l}</div>)}
        </div>
      ) : null}

      {card.events && card.events.length ? (
        <div style={{ marginTop: 9 }}>
          <div style={{ color: C.muted, fontSize: 11, fontWeight: 900, textTransform: "uppercase", marginBottom: 3 }}>Recent events</div>
          {card.events.map((e) => <div key={e} style={{ color: C.text, fontSize: 12 }}>{e}</div>)}
        </div>
      ) : null}

      {card.levels && card.levels.length ? (
        <div style={{ marginTop: 9, display: "flex", flexWrap: "wrap", gap: 5 }}>
          {card.levels.map((l) => (
            <span key={`${l.price}-${l.name}`} title={l.name} style={{ fontSize: 11, color: C.text, border: `1px solid ${C.line}`, borderRadius: 7, padding: "2px 6px" }}>
              {l.price} <span style={{ color: C.muted }}>{l.name}</span>
            </span>
          ))}
        </div>
      ) : null}

      {card.staleText ? <div style={{ marginTop: 8, color: C.warn, fontSize: 12 }}>{card.staleText}</div> : null}
      {card.notes.length ? (
        <div style={{ marginTop: 6, display: "grid", gap: 2 }}>
          {card.notes.map((n) => <div key={n} style={{ color: C.muted, fontSize: 11.5 }}>{n}</div>)}
        </div>
      ) : null}
    </div>
  );
}

export default function Engine29PreviewPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(`${ROUTE}?t=${Date.now()}`, { cache: "no-store" });
        const json = await res.json();
        if (!res.ok || json?.ok === false) throw new Error(json?.error || `HTTP ${res.status}`);
        if (!cancelled) { setData(json?.data || json); setError(null); setNow(Date.now()); }
      } catch (err) {
        if (!cancelled) { setError(err?.message || String(err)); setNow(Date.now()); }
      }
    }
    load();
    const timer = setInterval(load, READ_POLL_MS);
    return () => { cancelled = true; clearInterval(timer); };
  }, []);

  const v = useMemo(() => selectEngine29PreviewView(data, { now }), [data, now]);

  return (
    <div style={{ minHeight: "100vh", background: "#020617", color: "#e5e7eb", padding: "18px 24px 32px", fontFamily: FONT, overflowX: "auto" }}>
      <div style={{ width: "96vw", maxWidth: 2350, margin: "0 auto", display: "grid", gap: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 18, alignItems: "center", borderBottom: `1px solid ${C.line}`, paddingBottom: 10 }}>
          <div>
            <div style={{ fontSize: 28, lineHeight: 1.1, fontWeight: 900, color: "#f8fafc" }}>ENGINE 29 — NEW CARDS PREVIEW</div>
            <div style={{ marginTop: 4, color: C.muted, fontSize: 13.5 }}>
              New cards (left) next to today's cards (right) · preview only, the live page is not changed · times are Arizona
            </div>
          </div>
          <div style={{ display: "flex", gap: 7, flexWrap: "wrap", justifyContent: "flex-end" }}>
            {v.updated ? <Badge color={C.info}>Updated {v.updated}</Badge> : null}
            {v.dataStale ? <Badge color={C.warn}>{v.dataStaleText}</Badge> : null}
            {error ? <Badge color={C.bad}>Read error: {error}</Badge> : null}
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "minmax(440px, 0.8fr) minmax(0, 1.2fr)", gap: 16, alignItems: "start" }}>
          <div style={{ display: "grid", gap: 12, minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 900, color: C.purple, letterSpacing: "0.04em" }}>NEW CARDS</div>

            {v.foundations.length ? (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                {v.foundations.map((f) => (
                  <Badge key={f.label} color={C[f.tone] || C.muted}>{f.label}: {f.text}</Badge>
                ))}
              </div>
            ) : null}

            {!data && !error ? <div style={{ color: C.muted }}>Loading…</div> : null}
            {data && !v.available ? <div style={{ color: C.muted }}>{v.reason}</div> : null}
            {data ? v.cards.map((c) => <NewCard key={c.key} card={c} />) : null}
          </div>

          <div style={{ display: "grid", gap: 12, minWidth: 0, overflowX: "auto" }}>
            <div style={{ fontSize: 15, fontWeight: 900, color: C.muted, letterSpacing: "0.04em" }}>TODAY'S CARDS (UNCHANGED)</div>
            <Engine29FullDashboard homeCompact />
          </div>
        </div>
      </div>
    </div>
  );
}
