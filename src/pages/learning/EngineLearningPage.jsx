// src/pages/learning/EngineLearningPage.jsx
// Engine Learning page (owner request, Dec 6 2026). Display only.
//   /engine-learning            one bordered panel per learning engine
//   /engine-learning/:engineId  what it is doing, last run, latest entry, recent entries, items for owner review
// Data: GET /api/v1/learning/engines[/:id] (backend registry; read-only).
// Cards are grouped by area (owner, Dec 7 2026): group headings come from the backend `groups` list;
// an engine without a known group goes under "Other". No groups from the backend -> one flat grid (as before).
// Border: green = ran OK recently, orange = stale / no data yet / not learning yet, red = last run failed.
import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { API_BASE } from "../journal/journalConstants.js";
import { RedlinePageHeader, Card, StatusPill, REDLINE_COLORS as C } from "../../components/redline/RedlinePanels.jsx";
import MiniMarkdown from "./MiniMarkdown.jsx";

export const POLL_MS = 60000;

export function learningUrl(id = "", base = API_BASE) {
  const root = String(base || "").replace(/\/+$/, "");
  return id ? `${root}/api/v1/learning/engines/${encodeURIComponent(id)}` : `${root}/api/v1/learning/engines`;
}

export function statusColor(status) {
  if (status === "OK") return C.green;
  if (status === "ERROR") return C.red;
  return C.orange; // STALE, NO DATA YET, NOT LEARNING YET, unknown
}

export function fmtWhen(value) {
  if (!value) return "—";
  const s = String(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const t = Date.parse(s);
  if (!Number.isFinite(t)) return s;
  return new Date(t).toLocaleString("en-US", { timeZone: "America/Phoenix", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }) + " AZ";
}

const label = { fontSize: 11, color: C.muted, textTransform: "uppercase", letterSpacing: ".04em", fontWeight: 800 };

function Header() {
  return <RedlinePageHeader title="ENGINE LEARNING" subtitle="What every engine learned, and what it's doing now" />;
}

/** [{ id, label, engines }] in the backend's group order; empty groups are dropped. */
export function groupEngines(engines = [], groups = []) {
  if (!Array.isArray(groups) || !groups.length) return [{ id: "all", label: null, engines }];
  const known = new Set(groups.map((g) => g.id));
  const out = groups.map((g) => ({ id: g.id, label: g.label || g.id, engines: engines.filter((e) => e.group === g.id) }));
  out.push({ id: "other", label: "Other", engines: engines.filter((e) => !known.has(e.group)) });
  return out.filter((g) => g.engines.length);
}

function EngineCard({ e }) {
  return (
    <Link to={`/engine-learning/${encodeURIComponent(e.id)}`} style={{ textDecoration: "none", color: "inherit" }} data-engine={e.id}>
      <Card title={e.name} accent={statusColor(e.status)} style={{ height: "100%", boxSizing: "border-box" }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
          <StatusPill color={statusColor(e.status)}>{e.status}</StatusPill>
          {e.openProposals ? <StatusPill color={C.yellow}>{e.openProposals} for review</StatusPill> : null}
        </div>
        <div style={{ color: "#cbd5e1", fontSize: 13, marginBottom: 8 }}>{e.role}</div>
        <div style={label}>Last run</div>
        <div style={{ fontSize: 13, marginBottom: 6 }}>{fmtWhen(e.lastRunAt)}</div>
        <div style={label}>{e.status === "OK" || e.status === "STALE" ? "Latest" : "Why"}</div>
        <div style={{ fontSize: 13, color: "#cbd5e1" }}>{e.latestSummary || e.reason || "—"}</div>
      </Card>
    </Link>
  );
}

const grid = { display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(300px,1fr))", gap: 12 };

export function EngineLearningListView({ data, error = null, loading = false }) {
  const engines = data?.engines || [];
  const sections = groupEngines(engines, data?.groups);
  return (
    <div data-page="engine-learning" style={{ display: "grid", gap: 14, minWidth: 0 }}>
      <Header />
      {error ? <Card accent={C.red}><div style={{ color: "#fecaca" }}>Could not load the learning engines: {error}</div></Card> : null}
      {loading && !data ? <div style={{ color: C.muted }}>Loading learning engines…</div> : null}
      {sections.map((g) => (
        <section key={g.id} data-group={g.id} style={{ display: "grid", gap: 8, minWidth: 0 }}>
          {g.label ? (
            <div style={{ ...label, fontSize: 12, color: "#cbd5e1", borderBottom: "1px solid rgba(148,163,184,.18)", paddingBottom: 4 }}>
              {g.label} <span style={{ color: C.muted, fontWeight: 400 }}>({g.engines.length})</span>
            </div>
          ) : null}
          <div style={grid}>
            {g.engines.map((e) => <EngineCard key={e.id} e={e} />)}
          </div>
        </section>
      ))}
    </div>
  );
}

function Entry({ entry, open = false }) {
  if (!entry) return null;
  return (
    <details open={open} style={{ borderTop: "1px solid rgba(148,163,184,.14)", padding: "8px 0" }} data-entry={entry.title}>
      <summary style={{ cursor: "pointer", fontWeight: 800, fontSize: 13 }}>
        {entry.title}
        {entry.date && !String(entry.title).includes(entry.date) ? <span style={{ color: C.muted, fontWeight: 400 }}> · {fmtWhen(entry.date)}</span> : null}
      </summary>
      <MiniMarkdown text={entry.markdown} />
    </details>
  );
}

export function EngineLearningDetailView({ data, error = null, loading = false }) {
  const e = data?.engine;
  const color = statusColor(e?.status);
  return (
    <div data-page="engine-learning-detail" style={{ display: "grid", gap: 14, minWidth: 0 }}>
      <Header />
      <div><Link to="/engine-learning" style={{ color: C.blue, fontSize: 13 }}>← All learning engines</Link></div>
      {error ? <Card accent={C.red}><div style={{ color: "#fecaca" }}>Could not load this engine: {error}</div></Card> : null}
      {loading && !data ? <div style={{ color: C.muted }}>Loading…</div> : null}
      {e ? (
        <>
          <Card title={e.name} accent={color}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
              <StatusPill color={color}>{e.status}</StatusPill>
              <StatusPill color={C.border} textColor={C.muted}>Last run {fmtWhen(e.lastRunAt)}</StatusPill>
            </div>
            <div style={label}>Role</div>
            <div style={{ fontSize: 13, marginBottom: 8 }}>{e.role}</div>
            <div style={label}>What it is doing now</div>
            <div style={{ fontSize: 13, marginBottom: 8 }}>{e.doing}</div>
            {e.reason ? (
              <>
                <div style={label}>Why {e.status}</div>
                <div style={{ fontSize: 13, color: "#fdba74", marginBottom: 8 }} data-reason="1">{e.reason}</div>
              </>
            ) : null}
            {e.facts?.length ? (
              <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 13, marginBottom: 6 }}>
                {e.facts.map((f) => <span key={f.label}><span style={{ color: C.muted }}>{f.label}:</span> {f.value ?? "—"}</span>)}
              </div>
            ) : null}
            <div style={{ fontSize: 11, color: C.muted }}>
              Source: {e.source?.path || e.source?.type}
              {e.source?.from ? ` (${e.source.from})` : ""}
              {e.lastRunBasis ? ` · last run = ${e.lastRunBasis}` : ""}
            </div>
          </Card>

          <Card title={`${e.proposals?.label || "Waiting for owner review"} (${e.proposals?.items?.length || 0})`} accent={e.proposals?.items?.length ? C.yellow : C.border}>
            {e.proposals?.items?.length ? (
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                {e.proposals.items.map((p, i) => <li key={i} data-proposal={i}><MiniMarkdown text={p} /></li>)}
              </ul>
            ) : (
              <div style={{ color: C.muted, fontSize: 13 }}>{e.proposals?.unavailable ? `Not available: ${e.proposals.unavailable}` : "Nothing waiting."}</div>
            )}
          </Card>

          <Card title="Latest entry" accent={C.border}>
            {e.latest ? <Entry entry={e.latest} open /> : <div style={{ color: C.muted, fontSize: 13 }}>No entries yet.</div>}
          </Card>

          <Card title={`Recent entries (${e.recent?.length || 0})`} accent={C.border}>
            {e.recent?.length ? e.recent.map((r, i) => <Entry key={`${r.title}-${i}`} entry={r} />) : <div style={{ color: C.muted, fontSize: 13 }}>None.</div>}
          </Card>
        </>
      ) : null}
    </div>
  );
}

function useLearning(id) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  useEffect(() => {
    let alive = true;
    setState({ data: null, error: null, loading: true });
    async function load() {
      try {
        const res = await fetch(learningUrl(id), { cache: "no-store" });
        const json = await res.json().catch(() => null);
        if (!alive) return;
        if (!res.ok) setState((s) => ({ ...s, error: json?.error || `HTTP ${res.status}`, loading: false }));
        else setState({ data: json, error: null, loading: false });
      } catch (err) {
        if (alive) setState((s) => ({ ...s, error: String(err?.message || err), loading: false }));
      }
    }
    load();
    const t = setInterval(load, POLL_MS);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [id]);
  return state;
}

export default function EngineLearningPage() {
  const { engineId } = useParams();
  const state = useLearning(engineId || "");
  return engineId ? <EngineLearningDetailView {...state} /> : <EngineLearningListView {...state} />;
}
