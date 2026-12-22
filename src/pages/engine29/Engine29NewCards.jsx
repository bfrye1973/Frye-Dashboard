// Engine 29 — the 5 new cards (locked card plan, Dec 12; owner approved the
// wording and the swap Dec 13 2026). Shared by the live page /engine29-full,
// the home page "Engine 29" panel (homeCompact) and the /engine29-preview
// side-by-side page. Reads only marketCharacter.vnext.cards.* and
// vnext.foundations from the existing read route. Read only, evidence only:
// no trade words.

import React, { useEffect, useMemo, useState } from "react";
import { selectEngine29PreviewView } from "./engine29PreviewViewModel";
import { chartReaderLine } from "./engine29ChartReaderLine";
import { stocksLine } from "./engine29StocksLine";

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

export function Badge({ children, color, size = 11.5 }) {
  return (
    <span style={{ fontSize: size, fontWeight: 900, color, border: `1px solid ${color}66`, background: `${color}12`, borderRadius: 999, padding: "3px 9px", whiteSpace: "nowrap" }}>
      {children}
    </span>
  );
}

// Readability (owner Dec 13 2026): title 12px caps, headline 24px bold, one
// sentence 14px, every detail line at least 12px. Cards grow to fit.
const TYPE = {
  title: 12, headline: 24, sentence: 14, warning: 13.5, detail: 13, small: 12,
};

export function NewCard({ card, className, aiLine = null, stocks = null }) {
  const [showLevels, setShowLevels] = useState(false);
  const color = C[card.tone] || C.muted;
  const warnings = card.warnings && card.warnings.length ? card.warnings : card.warning ? [card.warning] : [];
  const levels = card.levels || [];
  return (
    <div
      data-testid={`engine29-card-${card.key}`}
      className={className}
      style={{
        border: `1px solid ${color}55`,
        borderRadius: 14,
        background: `linear-gradient(135deg, ${color}0D, ${C.panel})`,
        boxShadow: "0 8px 24px rgba(0,0,0,0.24)",
        padding: 16,
        minWidth: 0,
        overflowWrap: "anywhere",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 8 }}>
        <div style={{ fontSize: TYPE.title, fontWeight: 900, color: "#93c5fd", letterSpacing: "0.06em", textTransform: "uppercase" }}>{card.title}</div>
        {card.stale ? <Badge color={C.warn}>DATA STALE</Badge> : null}
      </div>

      <div style={{ color, fontSize: TYPE.headline, fontWeight: 950, lineHeight: 1.15 }}>{card.headline}</div>
      {card.sentence ? <div style={{ marginTop: 7, color: C.text, fontSize: TYPE.sentence, lineHeight: 1.4 }}>{card.sentence}</div> : null}

      {warnings.length ? (
        <div data-testid={`engine29-warnings-${card.key}`} style={{ marginTop: 9, display: "grid", gap: 4 }}>
          {warnings.map((w) => <div key={w} style={{ color: C.warn, fontSize: TYPE.warning, fontWeight: 800, lineHeight: 1.35 }}>{w}</div>)}
        </div>
      ) : null}

      {card.lines.length ? (
        <div style={{ marginTop: 9, display: "grid", gap: 4 }}>
          {card.lines.map((l) => <div key={l} style={{ color: C.muted, fontSize: TYPE.detail }}>{l}</div>)}
        </div>
      ) : null}

      {card.events && card.events.length ? (
        <div style={{ marginTop: 10 }}>
          <div style={{ color: C.muted, fontSize: TYPE.small, fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 4 }}>Recent events</div>
          <div style={{ display: "grid", gap: 3 }}>
            {card.events.map((e, i) => {
              // weak traps (against the move) muted; no tones from an older view = today's color
              const weak = card.eventTones && card.eventTones[i] === "muted";
              return <div key={e} data-weak={weak ? "true" : undefined} style={{ color: weak ? C.muted : C.text, fontSize: TYPE.detail }}>{e}</div>;
            })}
          </div>
        </div>
      ) : null}

      {levels.length ? (
        <div style={{ marginTop: 10 }}>
          <button
            type="button"
            data-testid={`engine29-levels-toggle-${card.key}`}
            aria-expanded={showLevels}
            onClick={() => setShowLevels((v) => !v)}
            style={{ background: "transparent", border: `1px solid ${C.line}`, color: C.info, borderRadius: 8, padding: "3px 9px", fontSize: TYPE.small, fontWeight: 800, cursor: "pointer", fontFamily: FONT }}
          >
            {showLevels ? "Hide levels" : `Show levels (${levels.length})`}
          </button>
          {showLevels ? (
            <div data-testid={`engine29-levels-${card.key}`} style={{ marginTop: 7, display: "flex", flexWrap: "wrap", gap: 6 }}>
              {levels.map((l) => (
                <span key={`${l.price}-${l.name}`} title={l.name} style={{ fontSize: TYPE.small, color: C.text, border: `1px solid ${C.line}`, borderRadius: 7, padding: "2px 7px" }}>
                  {l.price} <span style={{ color: C.muted }}>{l.name}</span>
                </span>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {stocks ? (
        <div data-testid={`engine29-stocks-line-${card.key}`} style={{ marginTop: 9, color: C[stocks.tone] || C.muted, fontSize: TYPE.detail, fontWeight: 700 }}>{stocks.text}</div>
      ) : null}

      {aiLine ? (
        <div data-testid={`engine29-ai-line-${card.key}`} style={{ marginTop: 9, color: C[aiLine.tone] || C.muted, fontSize: TYPE.detail, fontStyle: "italic" }}>{aiLine.text}</div>
      ) : null}

      {card.staleText ? <div style={{ marginTop: 9, color: C.warn, fontSize: TYPE.detail }}>{card.staleText}</div> : null}
      {card.notes.length ? (
        <div style={{ marginTop: 7, display: "grid", gap: 3 }}>
          {card.notes.map((n) => <div key={n} style={{ color: C.muted, fontSize: TYPE.small }}>{n}</div>)}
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
      {h.text ? <Badge color={C.info} size={12.5}>{h.text}</Badge> : null}
      {(h.problems || []).map((p) => <Badge key={p} color={C.warn} size={12.5}>{p}</Badge>)}
      {error ? <Badge color={C.bad} size={12.5}>Read error: {error}</Badge> : null}
    </div>
  );
}

export function StatusStrip({ foundations }) {
  if (!foundations || !foundations.length) return null;
  return (
    <div data-testid="engine29-status-strip" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {foundations.map((f) => {
        const color = C[f.tone] || C.muted;
        return (
          <div key={f.label} style={{ fontSize: 14, fontWeight: 800, color, border: `1px solid ${color}66`, background: `${color}12`, borderRadius: 10, padding: "6px 12px", lineHeight: 1.3 }}>
            {`${f.label}: ${f.text}`}
          </div>
        );
      })}
    </div>
  );
}

// Card grid (owner Dec 13 2026: never 5 cards in one thin row). Wide: 3 cards
// on top, 2 wider cards below. Medium: 2 per row. Narrow: 1 per row. Sized by
// the panel's own width (container query), so the home panel and the full
// page both work. Cards grow to fit their content; nothing is cut off.
const GRID_CSS = `
.e29-cards-wrap { container-type: inline-size; min-width: 0; }
.e29-cards { display: grid; gap: 12px; align-items: stretch; grid-template-columns: minmax(0, 1fr); }
@container (min-width: 640px) {
  .e29-cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@container (min-width: 1000px) {
  .e29-cards { grid-template-columns: repeat(6, minmax(0, 1fr)); }
  .e29-cards > .e29-top { grid-column: span 2; }
  .e29-cards > .e29-bottom { grid-column: span 3; }
}
`;

// The status strip and the 5 cards (same layout on the home panel and the full page).
export function Engine29NewCardsBody({ data, error, view }) {
  return (
    <div style={{ display: "grid", gap: 12, minWidth: 0 }}>
      <style>{GRID_CSS}</style>
      <StatusStrip foundations={view.foundations} />
      {!data && !error ? <div style={{ color: C.muted, fontSize: 14 }}>Loading…</div> : null}
      {data && !view.available ? <div style={{ color: C.muted, fontSize: 14 }}>{view.reason}</div> : null}
      {data ? (
        <div className="e29-cards-wrap">
          <div className="e29-cards" data-testid="engine29-cards-grid">
            {view.cards.map((c, i) => <NewCard key={c.key} card={c} className={i < 3 ? "e29-top" : "e29-bottom"} aiLine={chartReaderLine(data?.marketCharacter?.vnext, c.key)} stocks={stocksLine(data?.marketCharacter?.vnext, c.key)} />)}
          </div>
        </div>
      ) : null}
    </div>
  );
}
