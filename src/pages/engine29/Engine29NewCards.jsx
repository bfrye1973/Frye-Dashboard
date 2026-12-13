// Engine 29 — the 5 new cards (locked card plan, Dec 12; owner approved the
// wording and the swap Dec 13 2026). Shared by the live page /engine29-full,
// the home page "Engine 29" panel (homeCompact) and the /engine29-preview
// side-by-side page. Reads only marketCharacter.vnext.cards.* and
// vnext.foundations from the existing read route. Read only, evidence only:
// no trade words.

import React, { useEffect, useMemo, useState } from "react";
import { selectEngine29PreviewView } from "./engine29PreviewViewModel";

const API_BASE =
  (typeof window !== "undefined" && (window.__API_BASE__ || "")) ||
  process.env.REACT_APP_API_BASE ||
  process.env.REACT_APP_API_URL ||
  "https://frye-market-backend-1.onrender.com";

const API_ROOT = API_BASE.replace(/\/+$/, "").replace(/\/api$/, "");
export const ENGINE29_ROUTE = `${API_ROOT}/api/v1/engine29/cross-market-stress`;
const READ_POLL_MS = 15_000;
export const FONT = "Arial, Helvetica, sans-serif";

export const C = {
  good: "#22c55e", warn: "#fbbf24", bad: "#ef4444", info: "#60a5fa", purple: "#c084fc",
  muted: "#94a3b8", text: "#e2e8f0", panel: "rgba(15,23,42,0.78)", line: "rgba(148,163,184,0.22)",
};

export function Badge({ children, color }) {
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
      data-testid={`engine29-card-${card.key}`}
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

// One read of the Engine 29 route every 15 s; returns the raw data, the read
// error (if any) and the page view model.
export function useEngine29NewCards() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(`${ENGINE29_ROUTE}?t=${Date.now()}`, { cache: "no-store" });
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

  const view = useMemo(() => selectEngine29PreviewView(data, { now }), [data, now]);
  return { data, error, view };
}

// Header badges: "Data 12/13/2026, 4:39 PM AZ · ES ESH7", then a warning only
// when something is actually stale / not available (named in plain words).
export function HeaderBadges({ view, error }) {
  const h = view.header || {};
  return (
    <div data-testid="engine29-header" style={{ display: "flex", gap: 7, flexWrap: "wrap", alignItems: "center" }}>
      {h.text ? <Badge color={C.info}>{h.text}</Badge> : null}
      {(h.problems || []).map((p) => <Badge key={p} color={C.warn}>{p}</Badge>)}
      {error ? <Badge color={C.bad}>Read error: {error}</Badge> : null}
    </div>
  );
}

export function StatusStrip({ foundations }) {
  if (!foundations || !foundations.length) return null;
  return (
    <div data-testid="engine29-status-strip" style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
      {foundations.map((f) => (
        <Badge key={f.label} color={C[f.tone] || C.muted}>{f.label}: {f.text}</Badge>
      ))}
    </div>
  );
}

// The status strip and the 5 cards. compact = home page panel (narrower cards).
export function Engine29NewCardsBody({ data, error, view, compact = false }) {
  const min = compact ? 250 : 330;
  return (
    <div style={{ display: "grid", gap: 12, minWidth: 0 }}>
      <StatusStrip foundations={view.foundations} />
      {!data && !error ? <div style={{ color: C.muted }}>Loading…</div> : null}
      {data && !view.available ? <div style={{ color: C.muted }}>{view.reason}</div> : null}
      {data ? (
        <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))`, gap: 12, alignItems: "start" }}>
          {view.cards.map((c) => <NewCard key={c.key} card={c} />)}
        </div>
      ) : null}
    </div>
  );
}
