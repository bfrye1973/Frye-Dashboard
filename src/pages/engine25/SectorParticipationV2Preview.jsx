// src/pages/engine25/SectorParticipationV2Preview.jsx
// PREVIEW ONLY (#837): the new Index Sector Cards (v2) beside the existing 4H / EOD
// views. Route /engine25-cards-v2-preview. The live "11-sector participation" panel
// (Engine25MarketXrayPreview.jsx) is not touched; what this page needs is copied here.
// Display only — no trade words, no per-stock prices or volume.

import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BAR_COLORS,
  GROUP_COLORS,
  barColor,
  buildPreviewModel,
  canonicalSectorName,
  oldCardsNote,
  pctLabel,
  tenMinuteFallbackText,
} from "./sectorParticipationV2Model";

const API_BASE =
  (typeof window !== "undefined" && (window.__API_BASE__ || "")) ||
  process.env.REACT_APP_API_BASE ||
  process.env.REACT_APP_API_URL ||
  "https://frye-market-backend-1.onrender.com";

const API_ROOT = API_BASE.replace(/\/+$/, "").replace(/\/api$/, "");
const ENGINE25_ROUTE = `${API_ROOT}/api/v1/engine25/full-dashboard`;
const V2_ROUTE = (tf) => `${API_ROOT}/live/index-cards-v2/${tf}`;

const COLORS = {
  text: "#f8fafc",
  muted: "#94a3b8",
  border: "#303842",
  green: "#22c55e",
  yellow: "#fbbf24",
  orange: "#f97316",
  red: "#ef4444",
  blue: "#38bdf8",
};

const TABS = ["10M", "1H", "4H", "EOD"];
const V2_TF = { "10M": "10m", "1H": "1h" };

function n(value) {
  if (value === null || value === undefined || value === "") return null;
  const x = Number(value);
  return Number.isFinite(x) ? x : null;
}

function Card({ children, style = {}, accent = COLORS.border }) {
  return (
    <section
      style={{
        background:
          "linear-gradient(180deg, rgba(18,23,30,.96) 0%, rgba(7,10,14,.98) 100%)",
        border: `1px solid ${accent}`,
        borderRadius: 14,
        padding: 14,
        minWidth: 0,
        boxShadow:
          "inset 0 1px 0 rgba(255,255,255,.035), 0 10px 28px rgba(0,0,0,.28)",
        ...style,
      }}
    >
      {children}
    </section>
  );
}

function StatusPill({ children, color = COLORS.blue }) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        border: `1px solid ${color}`,
        color,
        borderRadius: 999,
        padding: "5px 9px",
        fontSize: 11,
        lineHeight: 1,
        fontWeight: 900,
        letterSpacing: ".03em",
        textTransform: "uppercase",
        background: "rgba(2,6,23,.55)",
      }}
    >
      {children}
    </span>
  );
}

function Notice({ children, color = COLORS.yellow }) {
  return (
    <div
      style={{
        border: `1px solid ${color}55`,
        borderRadius: 9,
        padding: 12,
        color,
        fontSize: 12,
        fontWeight: 850,
        lineHeight: 1.4,
      }}
    >
      {children}
    </div>
  );
}

const BAR_BOX = {
  height: 150,
  border: "1px solid rgba(148,163,184,.18)",
  borderRadius: 7,
  padding: 3,
  display: "flex",
  alignItems: "flex-end",
  background: "linear-gradient(180deg,rgba(15,23,42,.55),rgba(5,9,14,.90))",
  overflow: "hidden",
};

function Bar({ value, color, testId }) {
  const x = n(value);
  const height = x == null ? 6 : Math.max(8, Math.min(100, x));
  const c = x == null ? BAR_COLORS.grey : color;
  return (
    <div style={{ ...BAR_BOX, flex: 1, minWidth: 0, padding: 2 }} data-testid={testId}>
      <div
        style={{
          width: "100%",
          height: `${height}%`,
          minHeight: x == null ? 6 : 8,
          borderRadius: 4,
          background: x == null ? `${c}66` : `linear-gradient(180deg,${c},${c}88)`,
          boxShadow: x == null ? "none" : `0 0 14px ${c}55`,
          transition: "height 500ms ease",
        }}
      />
    </div>
  );
}

function SectorDetail({ sector }) {
  if (!sector) {
    return (
      <div style={{ color: COLORS.muted, fontSize: 10, marginTop: 8 }}>
        Hover a sector for details. VOL = buying volume % of up + down volume. H/L = new highs % of highs + lows.
      </div>
    );
  }
  const rows = [
    ["Stocks up", pctLabel(sector.stocksUp.value) + (sector.stocksUp.note ? ` (${sector.stocksUp.note})` : "")],
    ["Unusual volume", sector.unusualVolume == null ? "—" : `${sector.unusualVolume} stocks`],
    [
      "Coverage",
      sector.coveragePct == null
        ? "—"
        : `${pctLabel(sector.coveragePct)}` +
          (sector.stocksWithVolume != null && sector.stocksScanned != null
            ? ` (${sector.stocksWithVolume} of ${sector.stocksScanned} with volume)`
            : ""),
    ],
    ["Status", sector.status + (sector.statusReasons.length ? ` — ${sector.statusReasons.join(", ")}` : "")],
    ["No events", sector.noEvents.length ? sector.noEvents.join(", ") : "none"],
  ];
  if (sector.vol.note) rows.push(["VOL", sector.vol.note]);
  if (sector.hl.note) rows.push(["H/L", sector.hl.note]);
  return (
    <div
      data-testid="v2-sector-detail"
      style={{
        marginTop: 8,
        border: `1px solid ${sector.nameColor}66`,
        borderRadius: 9,
        padding: "8px 10px",
        background: "rgba(2,6,23,.45)",
        display: "grid",
        gridTemplateColumns: "auto minmax(0,1fr)",
        gap: "3px 12px",
        fontSize: 10,
      }}
    >
      <div style={{ gridColumn: "1 / -1", color: sector.nameColor, fontWeight: 1000, fontSize: 11 }}>
        {sector.name} · {sector.label}
      </div>
      {rows.map(([k, v]) => (
        <React.Fragment key={k}>
          <span style={{ color: COLORS.muted }}>{k}</span>
          <span style={{ color: COLORS.text }}>{v}</span>
        </React.Fragment>
      ))}
    </div>
  );
}

function GroupLists({ lists }) {
  return (
    <div
      style={{
        marginTop: 12,
        display: "grid",
        gridTemplateColumns: `repeat(${lists.length},minmax(0,1fr))`,
        gap: 8,
      }}
    >
      {lists.map(([label, names, color]) => (
        <div
          key={label}
          style={{
            border: `1px solid ${color}aa`,
            borderRadius: 10,
            padding: 10,
            background: `${color}08`,
            minHeight: 112,
          }}
        >
          <div
            style={{
              color,
              fontSize: 12,
              fontWeight: 1000,
              paddingBottom: 7,
              borderBottom: `1px solid ${color}44`,
            }}
          >
            {label} ({names.length})
          </div>
          <div style={{ marginTop: 8, display: "grid", gap: 5 }}>
            {names.length ? (
              names.map((name) => (
                <div
                  key={name}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "7px minmax(0,1fr)",
                    gap: 7,
                    alignItems: "start",
                    color: COLORS.text,
                    fontSize: 10,
                    lineHeight: 1.35,
                  }}
                >
                  <span
                    style={{ width: 7, height: 7, borderRadius: "50%", background: color, marginTop: 3 }}
                  />
                  <span>{name}</span>
                </div>
              ))
            ) : (
              <div style={{ color: COLORS.muted, fontSize: 10 }}>None</div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

export function V2Bars({ model, embedded = false }) {
  const [hover, setHover] = useState(null);
  const selected = model.sectors.find((s) => s.name === hover) || null;
  return (
    <>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "6px 14px",
          alignItems: "center",
          color: COLORS.muted,
          fontSize: 10,
          marginBottom: 10,
        }}
        data-testid="v2-header"
      >
        <StatusPill color={COLORS.orange}>{embedded ? "New index cards (v2)" : "PREVIEW — new index cards (v2)"}</StatusPill>
        <span>
          Candle <strong style={{ color: COLORS.text }}>{model.candleText}</strong>
        </span>
        <span>
          Status <strong style={{ color: model.status === "OK" ? COLORS.green : COLORS.yellow }}>{model.status}</strong>
        </span>
        <span>
          Session <strong style={{ color: model.sessionState === "OPEN" ? COLORS.green : COLORS.yellow }}>{model.sessionText}</strong>
        </span>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(11,minmax(44px,1fr))",
          gap: 6,
          alignItems: "end",
          overflowX: "auto",
          paddingBottom: 6,
        }}
      >
        {model.sectors.map((s) => (
          <div
            key={s.name}
            data-testid="v2-sector"
            onMouseEnter={() => setHover(s.name)}
            onMouseLeave={() => setHover(null)}
            onClick={() => setHover(s.name)}
            title={`${s.name}: ${s.label}`}
            style={{ minWidth: 44, textAlign: "center", cursor: "default" }}
          >
            <div
              style={{ color: COLORS.text, fontSize: 8, fontWeight: 900, lineHeight: 1.25, minHeight: 22, marginBottom: 4 }}
            >
              VOL {pctLabel(s.vol.value)}
              <br />
              H/L {pctLabel(s.hl.value)}
            </div>
            <div style={{ display: "flex", gap: 3 }}>
              <Bar value={s.vol.value} color={barColor(s.vol.value)} testId="v2-bar-vol" />
              <Bar value={s.hl.value} color={barColor(s.hl.value)} testId="v2-bar-hl" />
            </div>
            <div style={{ display: "flex", gap: 3, color: COLORS.muted, fontSize: 7, marginTop: 3 }}>
              <span style={{ flex: 1 }}>VOL</span>
              <span style={{ flex: 1 }}>H/L</span>
            </div>
            <div
              style={{
                color: s.nameColor,
                fontSize: 8,
                fontWeight: 900,
                lineHeight: 1.2,
                marginTop: 4,
                minHeight: 30,
              }}
            >
              {s.name}
            </div>
          </div>
        ))}
      </div>

      <SectorDetail sector={selected} />

      <GroupLists
        lists={[
          ["STRONG", model.groups.strong, GROUP_COLORS.strong],
          ["MIXED", model.groups.mixed, GROUP_COLORS.mixed],
          ["WEAK", model.groups.weak, GROUP_COLORS.weak],
          ["THIN / DEGRADED DATA", model.groups.thin, GROUP_COLORS.thin],
        ]}
      />
    </>
  );
}

// ---- 4H / EOD: the existing data, shown exactly as the live panel shows it.

function legacyView(data, tf) {
  const sectorBreadth = data?.sectorBreadth || {};
  const regime = sectorBreadth?.regime4h || {};
  // 1H = the old tactical1h cards the live panel showed before v2 (fallback only).
  const tactical = sectorBreadth?.tactical1h || {};
  const eod = data?.participationArtifact?.participation?.sectorParticipation?.eod || {};
  const src = tf === "1H" ? tactical : regime;
  const cards =
    tf === "4H" || tf === "1H"
      ? Array.isArray(src?.cards) ? src.cards : []
      : Array.isArray(eod?.cards) ? eod.cards : [];
  if (tf === "EOD") {
    const groups = cards.reduce(
      (out, card) => {
        const bias = String(card?.bias || "").toLowerCase();
        const name = canonicalSectorName(card?.sector);
        if (bias === "bullish") out.strong.push(name);
        else if (bias === "bearish") out.weak.push(name);
        else if (bias === "neutral") out.neutral.push(name);
        else out.unclassified.push(name);
        return out;
      },
      { strong: [], neutral: [], weak: [], unclassified: [] }
    );
    return { cards, groups, available: groups.unclassified.length === 0 && cards.length > 0 };
  }
  const g = src?.groups || null;
  return {
    cards,
    groups: {
      strong: Array.isArray(g?.strong) ? g.strong : [],
      neutral: Array.isArray(g?.neutral) ? g.neutral : [],
      weak: Array.isArray(g?.weak) ? g.weak : [],
      unclassified: [],
    },
    available: g?.available === true && g?.complete === true,
  };
}

export function LegacyBars({ data, tf, neutralLabel = "NEUTRAL" }) {
  const { cards, groups, available } = legacyView(data, tf);
  if (!cards.length) return <Notice>UNAVAILABLE</Notice>;
  return (
    <>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(11,minmax(42px,1fr))",
          gap: 6,
          alignItems: "end",
          overflowX: "auto",
          paddingBottom: 6,
        }}
      >
        {cards.map((card) => {
          const name = canonicalSectorName(card?.sector);
          const breadthValue = n(card?.breadth_pct);
          const heightPct = breadthValue == null ? 8 : Math.max(8, Math.min(100, breadthValue));
          const color = available
            ? groups.strong.includes(name)
              ? COLORS.green
              : groups.weak.includes(name)
              ? COLORS.red
              : groups.neutral.includes(name)
              ? COLORS.yellow
              : COLORS.blue
            : COLORS.blue;
          return (
            <div key={name} style={{ minWidth: 44, textAlign: "center" }}>
              <div style={BAR_BOX}>
                <div
                  style={{
                    width: "100%",
                    height: `${heightPct}%`,
                    minHeight: 8,
                    borderRadius: 5,
                    background: `linear-gradient(180deg,${color},${color}88)`,
                    boxShadow: `0 0 18px ${color}55`,
                    transition: "height 500ms ease",
                  }}
                />
              </div>
              <div style={{ color: COLORS.text, fontSize: 8, lineHeight: 1.2, marginTop: 6, minHeight: 30 }}>
                {name}
              </div>
            </div>
          );
        })}
      </div>
      {available ? (
        <GroupLists
          lists={[
            ["STRONG", groups.strong, COLORS.green],
            [neutralLabel, groups.neutral, COLORS.yellow],
            ["WEAK", groups.weak, COLORS.red],
          ]}
        />
      ) : (
        <div style={{ marginTop: 12 }}>
          <Notice>UNAVAILABLE — canonical sector grouping is incomplete for {tf}.</Notice>
        </div>
      )}
    </>
  );
}

async function getJson(url) {
  const r = await fetch(url, { cache: "no-store" });
  const j = await r.json().catch(() => null);
  return { httpOk: r.ok, httpStatus: r.status, json: j };
}

// v2 route body, or { ok:false, reason } when the server did not give one.
function v2Body(result) {
  if (result.status !== "fulfilled") return null;
  const { json, httpOk, httpStatus } = result.value;
  if (json && typeof json === "object" && (json.ok === true || json.reason)) return json;
  return { ok: false, reason: httpOk ? "V2_INVALID_FILE" : `HTTP_${httpStatus}` };
}

/**
 * The panel content under the tabs. Pure (no fetching) so it can be tested.
 * Embedded (main dashboard): when v2 is not available, 1H falls back to the old
 * tactical1h cards with a grey note, and 10M says when the new cards start.
 */
export function SectorPanelBody({ tab, model, v2Loaded, legacy, legacyError, embedded = false, nowMs }) {
  const isV2 = Boolean(V2_TF[tab]);
  if (isV2) {
    if (!v2Loaded) return <Notice color={COLORS.muted}>Loading…</Notice>;
    if (model.ok) return <V2Bars model={model} embedded={embedded} />;
    if (embedded && tab === "1H") {
      return (
        <div data-testid="v1-fallback-1h">
          <div style={{ color: COLORS.muted, fontSize: 10, marginBottom: 8 }} title={model.reason}>
            {oldCardsNote(model.reason)}
          </div>
          {legacy ? (
            <LegacyBars data={legacy} tf="1H" neutralLabel="MIXED" />
          ) : (
            <Notice>{legacyError ? `UNAVAILABLE — ${legacyError}` : "Loading…"}</Notice>
          )}
        </div>
      );
    }
    if (embedded && tab === "10M") {
      return (
        <div data-testid="v2-unavailable">
          <Notice color={COLORS.muted}>
            {tenMinuteFallbackText(model.reason, nowMs)}{" "}
            <span style={{ fontWeight: 700 }}>({model.reason})</span>
          </Notice>
        </div>
      );
    }
    return (
      <div data-testid="v2-unavailable">
        <div style={{ marginBottom: 10 }}>
          <StatusPill color={COLORS.orange}>PREVIEW — new index cards (v2)</StatusPill>
        </div>
        <Notice>
          New {tab} cards not available: {model.reasonText}{" "}
          <span style={{ color: COLORS.muted, fontWeight: 700 }}>({model.reason})</span>
        </Notice>
      </div>
    );
  }
  if (legacy) return <LegacyBars data={legacy} tf={tab} />;
  return <Notice>{legacyError ? `UNAVAILABLE — ${legacyError}` : "Loading…"}</Notice>;
}

export function SectorPanelTitle({ tab, setTab, showV2Subtitle }) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        gap: 12,
        alignItems: "flex-start",
        flexWrap: "wrap",
        marginBottom: 12,
      }}
    >
      <div>
        <div style={{ color: COLORS.text, fontSize: 18, fontWeight: 1000, lineHeight: 1.05 }}>
          11-SECTOR <span style={{ color: COLORS.red }}>PARTICIPATION</span>
        </div>
        <div style={{ color: COLORS.muted, fontSize: 11, marginTop: 4 }}>
          {showV2Subtitle
            ? "Two bars per sector: VOL (buying volume) · H/L (new highs vs lows)"
            : "Participation across all 11 sectors"}
        </div>
      </div>
      <div
        style={{
          display: "inline-flex",
          gap: 4,
          padding: 3,
          border: "1px solid rgba(148,163,184,.20)",
          borderRadius: 9,
          background: "rgba(2,6,23,.48)",
        }}
      >
        {TABS.map((tf) => {
          const active = tab === tf;
          return (
            <button
              key={tf}
              type="button"
              data-tab={tf}
              data-active={active ? "1" : "0"}
              onClick={() => setTab(tf)}
              style={{
                border: active ? "1px solid rgba(248,250,252,.30)" : "1px solid transparent",
                borderRadius: 7,
                padding: "6px 11px",
                background: active ? "rgba(248,250,252,.10)" : "transparent",
                color: active ? COLORS.text : COLORS.muted,
                fontSize: 11,
                fontWeight: 950,
                cursor: "pointer",
              }}
            >
              {tf}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * embedded: render only the title, tabs and content (for the main dashboard card).
 * dashboardData: the Engine 25 full-dashboard payload the host page already has; when
 * given (embedded), this component does not fetch it again.
 */
export default function SectorParticipationV2Preview({ initialTab, embedded = false, dashboardData }) {
  const startTab = initialTab || (embedded ? "1H" : "10M");
  const [tab, setTab] = useState(TABS.includes(startTab) ? startTab : "10M");
  const [v2, setV2] = useState({ "10M": null, "1H": null });
  const [v2Loaded, setV2Loaded] = useState(false);
  const [ownLegacy, setLegacy] = useState(null);
  const [legacyError, setLegacyError] = useState(null);
  const hostProvidesData = dashboardData !== undefined;

  useEffect(() => {
    let alive = true;
    async function load() {
      const [ten, hour, full] = await Promise.allSettled([
        getJson(V2_ROUTE(V2_TF["10M"])),
        getJson(V2_ROUTE(V2_TF["1H"])),
        hostProvidesData ? Promise.resolve(null) : getJson(ENGINE25_ROUTE),
      ]);
      if (!alive) return;
      // A failed request is shown as "no answer", never as an empty or neutral reading.
      setV2({
        "10M": v2Body(ten),
        "1H": v2Body(hour),
      });
      setV2Loaded(true);
      if (hostProvidesData) return;
      if (full.status === "fulfilled" && full.value?.httpOk && full.value.json?.ok !== false) {
        setLegacy(full.value.json);
        setLegacyError(null);
      } else {
        // Keep the last good payload, like the live page.
        setLegacyError(full.status === "fulfilled" ? `HTTP error` : String(full.reason?.message || full.reason));
      }
    }
    load();
    const id = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [hostProvidesData]);

  const legacy = hostProvidesData ? dashboardData : ownLegacy;
  const isV2 = Boolean(V2_TF[tab]);
  const model = isV2 && v2Loaded ? buildPreviewModel(v2[tab]) : null;
  const body = (
    <SectorPanelBody
      tab={tab}
      model={model}
      v2Loaded={v2Loaded}
      legacy={legacy}
      legacyError={hostProvidesData ? null : legacyError}
      embedded={embedded}
      nowMs={Date.now()}
    />
  );
  const title = <SectorPanelTitle tab={tab} setTab={setTab} showV2Subtitle={Boolean(model?.ok)} />;

  if (embedded) {
    return (
      <div data-testid="sector-panel-embedded">
        {title}
        {body}
      </div>
    );
  }

  return (
    <div style={{ width: "100%", display: "grid", gap: 14, minWidth: 0 }}>
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 18,
          alignItems: "center",
          border: "1px solid rgba(249,115,22,.30)",
          borderLeft: "4px solid #f97316",
          borderRadius: 12,
          padding: "12px 14px",
          background: "linear-gradient(90deg, rgba(124,45,18,.18), rgba(10,13,17,.96) 32%)",
        }}
      >
        <div>
          <div style={{ color: COLORS.text, fontSize: 16, fontWeight: 1000 }}>
            INDEX SECTOR CARDS <span style={{ color: COLORS.orange }}>v2 PREVIEW</span>
          </div>
          <div style={{ color: COLORS.muted, fontSize: 11, marginTop: 4 }}>
            Not the live panel. 10M and 1H read the new cards; 4H and EOD show today's existing view.
          </div>
        </div>
        <Link to="/" style={{ color: COLORS.yellow, fontSize: 11, fontWeight: 900, textDecoration: "none" }}>
          ← LIVE MARKET X-RAY
        </Link>
      </header>

      <Card
        accent={COLORS.orange}
        style={{
          borderTop: "2px solid #f97316",
          background: "linear-gradient(180deg,rgba(13,18,26,.98),rgba(5,9,14,.99))",
          maxWidth: 1180,
        }}
      >
        {title}
        {body}
      </Card>
    </div>
  );
}
