// src/pages/rows/RowMarketOverview.jsx
// Market Meter — 10m / 30m / 1h / 4h / EOD stoplights + 5m Pulse
// ✅ Replay Mode support (MVP):
//    - When replay.enabled: uses replay.snapshot.market.raw as 10m feed and STOPS live polling
//    - 30m/1h/4h/EOD show "—" until we store those in replay snapshots later
// ✅ Adds TRUE 30m Bridge light (from /live/30m) BETWEEN 10m and 1h
// ✅ Keeps MASTER Overall Score (1h+4h+EOD) on the RIGHT of EOD lights
// ✅ Adds Engine 21 Market Alignment (10m + 30m)

import React from "react";
import { useDashboardPoll } from "../../lib/dashboardApiSafe";
import { LastUpdated } from "../../components/LastUpdated";
import PulseIcon10m from "../../components/meter/PulseIcon10m";
import {
  MarketMeterIntradayLegend,
  MarketMeterDailyLegend,
} from "../../components/MarketMeterLegend";
import IndexAlignmentStrip, { useIndexAlignment } from "../../components/meter/IndexAlignmentStrip";
import { useReplay } from "../../replay/ReplayContext";

// ----------------- API endpoints -----------------
const INTRADAY_URL = process.env.REACT_APP_INTRADAY_URL; // /live/intraday
const M30_URL = process.env.REACT_APP_30M_URL; // /live/30m
const HOURLY_URL = process.env.REACT_APP_HOURLY_URL; // /live/hourly
const H4_URL = process.env.REACT_APP_4H_URL; // /live/4h
const EOD_URL = process.env.REACT_APP_EOD_URL; // /live/eod
const ES_FUTURES_URL =
  process.env.REACT_APP_ES_FUTURES_METER_URL ||
  "/api/v1/futures/market-meter?symbol=ES";

const SANDBOX_URL =
  process.env.REACT_APP_PULSE_URL ||
  process.env.REACT_APP_PILLS_URL ||
  process.env.REACT_APP_INTRADAY_SANDBOX_URL ||
  "";

// ----------------- Utilities -----------------
const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : NaN;
};

const fmtIso = (ts) => {
  if (!ts) return "—";
  try {
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return String(ts);
    return d.toLocaleString();
  } catch {
    return String(ts);
  }
};

const tsOf = (x) => (x && (x.updated_at || x.updated_at_utc || x.ts)) || null;

const weightedBlend = (items) => {
  const valid = items.filter(
    (x) => Number.isFinite(x?.v) && Number.isFinite(x?.w) && x.w > 0
  );
  if (!valid.length) return NaN;
  const wSum = valid.reduce((a, x) => a + x.w, 0);
  if (wSum <= 0) return NaN;
  return valid.reduce((a, x) => a + x.v * (x.w / wSum), 0);
};

// ----------------- Tone helpers -----------------
const toneForPct = (v) =>
  !Number.isFinite(v) ? "info" : v >= 60 ? "OK" : v >= 45 ? "warn" : "danger";

const toneForBreadth = toneForPct;
const toneForMomentum = toneForPct;

const toneForLiquidity = (v) =>
  !Number.isFinite(v) ? "info" : v >= 60 ? "OK" : v >= 40 ? "warn" : "danger";

const toneForVol = (v) =>
  !Number.isFinite(v) ? "info" : v > 60 ? "danger" : v > 30 ? "warn" : "OK";

/**
 * Lux PSI tone (tightness, 0..100):
 *   psi >= 85 → danger (hard coil)
 *   15 <= psi < 85 → warn
 *   psi < 15 → OK (open)
 */
const toneForSqueezePsi = (psi) => {
  if (!Number.isFinite(psi)) return "info";
  if (psi >= 85) return "danger";
  if (psi >= 15) return "warn";
  return "OK";
};

const toneForOverallState = (state, score) => {
  const s = (state || "").toLowerCase();
  if (s === "bull") return "OK";
  if (s === "bear") return "danger";
  if (s === "neutral") return "warn";
  return toneForPct(score);
};

// MASTER color ranges
const toneForMaster = (v) =>
  !Number.isFinite(v) ? "info" : v >= 70 ? "OK" : v >= 45 ? "warn" : "danger";

// Engine 21 alignment tone
const toneForAlignment = (score) => {
  if (!Number.isFinite(score)) return "info";
  if (score >= 75) return "OK";
  if (score >= 50) return "warn";
  return "danger";
};

// ----------------- Stoplight -----------------
function Stoplight({
  label,
  value,
  unit = "%",
  tone = "info",
  size = 50,
  minWidth = 90,
}) {
  const v = Number.isFinite(value) ? value : NaN;
  const colors =
    {
      OK: { bg: "#22c55e", glow: "rgba(34,197,94,.45)" },
      warn: { bg: "#fbbf24", glow: "rgba(251,191,36,.45)" },
      danger: { bg: "#ef4444", glow: "rgba(239,68,68,.45)" },
      info: { bg: "#334155", glow: "rgba(51,65,85,.35)" },
    }[tone] || { bg: "#334155", glow: "rgba(51,65,85,.35)" };

  const valText = Number.isFinite(v) ? `${v.toFixed(1)}${unit}` : "—";

  return (
    <div style={{ textAlign: "center", minWidth }}>
      <div
        style={{
          width: size,
          height: size,
          borderRadius: "50%",
          background: colors.bg,
          boxShadow: `0 0 12px ${colors.glow}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          border: "4px solid #0c1320",
          margin: "0 auto",
        }}
      >
        <div style={{ fontWeight: 800, color: "#0b1220" }}>{valText}</div>
      </div>
      <div
        style={{
          fontSize: 12.5,
          fontWeight: 700,
          color: "#e5e7eb",
          marginTop: 4,
        }}
      >
        {label}
      </div>
    </div>
  );
}

// ----------------- 5m DELTAS hook (/live/pills) -----------------
function useSandboxDeltas() {
  const [state, setState] = React.useState({
    dB: null,
    dM: null,
    riskOn: null,
    ts: null,
  });

  React.useEffect(() => {
    if (!SANDBOX_URL) return;

    let stop = false;

    async function pull() {
      try {
        const sep = SANDBOX_URL.includes("?") ? "&" : "?";
        const res = await fetch(`${SANDBOX_URL}${sep}t=${Date.now()}`, {
          cache: "no-store",
        });
        const j = await res.json();

        const sectors = j?.sectors || {};
        const values = Object.values(sectors);

        let avgD5m = null;
        let avgD10m = null;

        if (values.length > 0) {
          let sum5 = 0;
          let sum10 = 0;
          let count = 0;
          for (const s of values) {
            const d5 = Number(s?.d5m);
            const d10 = Number(s?.d10m);
            if (Number.isFinite(d5) || Number.isFinite(d10)) {
              sum5 += Number.isFinite(d5) ? d5 : 0;
              sum10 += Number.isFinite(d10) ? d10 : 0;
              count += 1;
            }
          }
          if (count > 0) {
            avgD5m = sum5 / count;
            avgD10m = sum10 / count;
          }
        }

        if (stop) return;

        setState({
          dB: avgD5m,
          dM: avgD10m,
          riskOn: null,
          ts:
            j?.stamp5 ||
            j?.deltasUpdatedAt ||
            j?.sectorsUpdatedAt ||
            j?.updated_at ||
            null,
        });
      } catch (err) {
        console.error("[RowMarketOverview] useSandboxDeltas error:", err);
        if (!stop) setState({ dB: null, dM: null, riskOn: null, ts: null });
      }
    }

    pull();
    const id = setInterval(pull, 30_000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, []);

  return state;
}

/* ===================== Main Component ===================== */
export default function RowMarketOverview({ prioritySummary = false, topMetersOnly = false }) {
  const replay = useReplay();
  const { data: polled } = useDashboardPoll("dynamic");
  const indexAlignment = useIndexAlignment(topMetersOnly && !replay?.enabled);

  const [legendOpen, setLegendOpen] = React.useState(null);

  // Live feeds when replay is OFF
  const [live10, setLive10] = React.useState(null);
  const [live30, setLive30] = React.useState(null);
  const [live1h, setLive1h] = React.useState(null);
  const [live4h, setLive4h] = React.useState(null);
  const [liveEOD, setLiveEOD] = React.useState(null);
  const [liveES, setLiveES] = React.useState(null);

  // Replay injection
 React.useEffect(() => {
  if (replay?.enabled && replay?.snapshot?.market?.raw) {
    setLive10(replay.snapshot.market.raw);
  }
}, [replay?.enabled, replay?.snapshot]);

   // Pull direct /live feeds (ONLY when replay is OFF)
  React.useEffect(() => {
    if (replay?.enabled) return;

    let stop = false;

    async function pull() {
      try {
        if (INTRADAY_URL) {
          const r = await fetch(`${INTRADAY_URL}?t=${Date.now()}`, {
            cache: "no-store",
          });
          const j = await r.json();
          if (!stop) setLive10(j);
        }

        if (M30_URL) {
          const r = await fetch(`${M30_URL}?t=${Date.now()}`, {
            cache: "no-store",
          });
          const j = await r.json();
          if (!stop) setLive30(j);
        }

        if (HOURLY_URL) {
          const r = await fetch(`${HOURLY_URL}?t=${Date.now()}`, {
            cache: "no-store",
          });
          const j = await r.json();
          if (!stop) setLive1h(j);
        }

        if (H4_URL) {
          const r = await fetch(`${H4_URL}?t=${Date.now()}`, {
            cache: "no-store",
          });
          const j = await r.json();
          if (!stop) setLive4h(j);
        }

        if (EOD_URL) {
          const r = await fetch(`${EOD_URL}?t=${Date.now()}`, {
            cache: "no-store",
          });
          const j = await r.json();
          if (!stop) setLiveEOD(j);
        }

        const rES = await fetch(
          `https://frye-market-backend-1.onrender.com/api/v1/futures/market-meter?symbol=ES&t=${Date.now()}`,
          { cache: "no-store" }
        );
        const jES = await rES.json();
        if (!stop) setLiveES(jES);
        
        if (ES_FUTURES_URL) {
          const sep = ES_FUTURES_URL.includes("?") ? "&" : "?";
          const r = await fetch(`${ES_FUTURES_URL}${sep}t=${Date.now()}`, {
            cache: "no-store",
          });
          const j = await r.json();
          if (!stop) setLiveES(j);
         }
      } catch {
        // ignore
      }
    }

    pull();
    const id = setInterval(pull, 15000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [replay?.enabled]);

  const { dB: deltaB, dM: deltaM, ts: deltaTs } = useSandboxDeltas();
  // ----------------- Data Selection -----------------
  const d10 =
    replay?.enabled && replay?.snapshot?.market?.raw
      ? replay.snapshot.market.raw
      : live10 || polled || {};
  const m10 = d10.metrics || {};
  const i10 = d10.intraday || {};
  const eng10 = (d10.engineLights && d10.engineLights["10m"]) || {};
  const ts10 =
    (d10.meta && d10.meta.last_full_run_utc) ||
    d10.updated_at ||
    d10.updated_at_utc ||
    replay?.snapshot?.tsUtc ||
    null;

  const d30 = replay?.enabled ? {} : live30 || {};
  const d1h = replay?.enabled ? {} : live1h || {};
  const d4h = replay?.enabled ? {} : live4h || {};
  const dd = replay?.enabled ? {} : liveEOD || {};
  const es = replay?.enabled ? {} : liveES || {};
  const esLights = es.lights || {};
  const esMaster = es.master || {};

  const es10 = esLights["10m"] || {};
  const es30 = esLights["30m"] || {};
  const es1h = esLights["1h"] || {};
  const es4h = esLights["4h"] || {};
  const esEod = esLights["1d"] || {};
   
  // Engine 21 comes from the live 10m / 30m Market Meter payloads
  const align10 = replay?.enabled ? null : (live10?.engine21Alignment || null);
  const align30 = replay?.enabled ? null : (live30?.engine21Alignment || null);

  // ----------------- 10m extraction -----------------
  const breadth10 = num(m10.breadth_10m_pct ?? m10.breadth_pct);
  const mom10 =
    num(m10.momentum_10m_pct) ||
    num(m10.momentum_combo_10m_pct) ||
    num(m10.momentum_pct);
  const psi10 = num(m10.squeeze_psi_10m_pct ?? m10.squeeze_psi ?? m10.psi);
  const sq10 = psi10;
  const liq10 = num(m10.liquidity_psi ?? m10.liquidity_10m ?? m10.liquidity_pct);
  const vol10 = num(m10.volatility_10m_pct ?? m10.volatility_pct);
  const rising10 = num(i10?.sectorDirection10m?.risingPct);
  let risk10 = num(m10.riskOn_10m_pct);
  if (!Number.isFinite(risk10)) risk10 = num(i10?.riskOn10m?.riskOnPct);
  let overall10 = num(i10?.overall10m?.score);
  if (!Number.isFinite(overall10)) overall10 = num(eng10.score);
  const state10 = i10?.overall10m?.state || eng10.state || "neutral";

  // ----------------- 30m extraction -----------------
  const ts30 = d30.updated_at || d30.updated_at_utc || null;
  const m30 = d30.metrics || {};
  const t30 = d30.thirtyMin || {};
  const overall30 = num(t30?.overall30m?.score ?? m30?.overall_30m_score);
  const state30 = t30?.overall30m?.state || m30?.overall_30m_state || "neutral";

  // ----------------- 1h extraction -----------------
  const m1h = d1h.metrics || {};
  const h1 = d1h.hourly || {};
  const ts1h = d1h.updated_at || d1h.updated_at_utc || null;

  const breadth1 = num(m1h.breadth_1h_pct);
  const mom1 =
    num(m1h.momentum_1h_pct) ||
    num(m1h.momentum_combo_1h_pct) ||
    num(m1h.momentum_pct);
  const psi1 = num(m1h.squeeze_psi_1h_pct ?? m1h.squeeze_psi_1h ?? m1h.squeeze_psi);
  const sq1 = psi1;
  const liq1 = num(m1h.liquidity_1h);
  const vol1 = num(m1h.volatility_1h_scaled ?? m1h.volatility_1h_pct);
  const rising1 = num(h1?.sectorDirection1h?.risingPct);
  const risk1 = num(h1?.riskOn1h?.riskOnPct);
  const overall1 = num(h1?.overall1h?.score);
  const state1 = h1?.overall1h?.state || "neutral";

  // ----------------- 4h extraction -----------------
  const m4h = d4h.metrics || {};
  const h4 = d4h.fourHour || {};
  const ts4h = d4h.updated_at || d4h.updated_at_utc || null;

  const breadth4 = num(m4h.breadth_4h_pct);
  const mom4 =
    num(m4h.momentum_4h_pct) ||
    num(m4h.momentum_combo_4h_pct) ||
    num(m4h.momentum_pct);
  const psi4 = num(
    m4h.squeeze_psi_4h_pct ??
      m4h.squeeze_psi_4h ??
      m4h.squeeze_psi ??
      m4h.squeeze_psi_4h
  );
  const sq4 = psi4;
  const liq4 = num(m4h.liquidity_4h);
  const vol4 = num(m4h.volatility_4h_scaled ?? m4h.volatility_4h_pct);
  const rising4 = num(h4?.sectorDirection4h?.risingPct ?? m4h.sector_dir_4h_pct);
  const risk4 = num(h4?.riskOn4h?.riskOnPct ?? m4h.riskOn_4h_pct);
  const overall4 = num(h4?.overall4h?.score ?? m4h.trend_strength_4h_pct);
  const state4 = h4?.overall4h?.state || "neutral";

  // ----------------- EOD extraction -----------------
  const tsEod = dd.updated_at || dd.updated_at_utc || null;
  const dMetrics = dd.metrics || {};
  const daily = dd.daily || {};
  const overallEOD = daily?.overallEOD || {};
  const compsEOD = overallEOD?.components || {};

  const eodScore = num(overallEOD?.score) || num(dMetrics?.overall_eod_score) || NaN;
  const eodParticipation =
    num(compsEOD?.participation) || num(dMetrics?.participation_daily_pct) || NaN;
  const eodSqueezePsi = num(dMetrics?.daily_squeeze_pct ?? daily?.squeezePsi) || NaN;
  const eodVol = num(dMetrics?.volatility_pct ?? daily?.volatilityPct) || NaN;
  const eodLiq = num(dMetrics?.liquidity_pct ?? daily?.liquidityPct) || NaN;
  const eodRiskOn =
    num(dMetrics?.risk_on_daily_pct ?? daily?.riskOnPct ?? dd?.rotation?.riskOnPct) ||
    NaN;
  const eodState =
    overallEOD?.state || dMetrics?.overall_eod_state || daily?.state || "neutral";

  // ----------------- Engine 21 extraction -----------------
  // ----------------- Engine 21 extraction -----------------
  const align10Score = num(align10?.alignmentScore);
  const align30Score = num(align30?.alignmentScore);

  const align10State = align10?.alignmentState || "—";
  const align30State = align30?.alignmentState || "—";

  const align10Ts = align10?.updatedAt || null;
  const align30Ts = align30?.updatedAt || null;

  const align10Components = align10?.components || {};
  const align30Components = align30?.components || {};
  // ----------------- MASTER -----------------
  const masterScore = weightedBlend([
    { v: overall1, w: 0.20 },
    { v: overall4, w: 0.35 },
    { v: eodScore, w: 0.45 },
  ]);

  const stripBox = { display: "flex", flexDirection: "column", gap: 6, minWidth: 820 };
  const lineBox = {
    display: "flex",
    gap: 12,
    alignItems: "center",
    whiteSpace: "nowrap",
    overflowX: "auto",
    paddingBottom: 2,
  };

  if (topMetersOnly) {
    return (
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(2,minmax(0,1fr))",
          gap: 12,
          marginBottom: 14,
        }}
      >
        <div
          style={{
            border: "1px solid rgba(239,68,68,.28)",
            borderRadius: 12,
            background:
              "linear-gradient(180deg, rgba(18,23,30,.96), rgba(7,10,14,.98))",
            padding: 12,
            display: "flex",
            flexWrap: "wrap",
            gap: 20,
          }}
        >
          <div>
          <div
            style={{
              color: "#f8fafc",
              fontSize: 13,
              fontWeight: 1000,
              marginBottom: 10,
              letterSpacing: ".04em",
            }}
          >
            ES FUTURES METER
          </div>

          <div
            style={{
              display: "flex",
              gap: 8,
              flexWrap: "wrap",
              alignItems: "flex-start",
            }}
          >
            <Stoplight label="10m" value={num(es10.score)} tone={es10.tone || "info"} size={64} minWidth={88} />
            <Stoplight label="30m" value={num(es30.score)} tone={es30.tone || "info"} size={64} minWidth={88} />
            <Stoplight label="1h" value={num(es1h.score)} tone={es1h.tone || "info"} size={64} minWidth={88} />
            <Stoplight label="4h" value={num(es4h.score)} tone={es4h.tone || "info"} size={64} minWidth={88} />
            <Stoplight label="EOD" value={num(esEod.score)} tone={esEod.tone || "info"} size={64} minWidth={88} />
            <Stoplight label="MASTER" value={num(esMaster.score)} tone={esMaster.tone || "info"} size={64} minWidth={96} />
          </div>
          </div>
          <IndexAlignmentStrip data={indexAlignment} />
        </div>

        <div
          style={{
            border: "1px solid rgba(56,189,248,.25)",
            borderRadius: 12,
            background:
              "linear-gradient(180deg, rgba(18,23,30,.96), rgba(7,10,14,.98))",
            padding: 12,
          }}
        >
          <div
            style={{
              color: "#f8fafc",
              fontSize: 13,
              fontWeight: 1000,
              marginBottom: 10,
              letterSpacing: ".04em",
            }}
          >
            SPY MARKET METER
          </div>

          <div
            style={{
              display: "flex",
              gap: 8,
              flexWrap: "wrap",
              alignItems: "flex-start",
            }}
          >
            <Stoplight label="10m" value={overall10} tone={toneForOverallState(state10, overall10)} size={64} minWidth={88} />
            <Stoplight label="30m" value={overall30} tone={toneForOverallState(state30, overall30)} size={64} minWidth={88} />
            <Stoplight label="1h" value={overall1} tone={toneForOverallState(state1, overall1)} size={64} minWidth={88} />
            <Stoplight label="4h" value={overall4} tone={toneForOverallState(state4, overall4)} size={64} minWidth={88} />
            <Stoplight label="EOD" value={eodScore} tone={toneForOverallState(eodState, eodScore)} size={64} minWidth={88} />
            <Stoplight label="MASTER" value={masterScore} tone={toneForMaster(masterScore)} size={64} minWidth={96} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <section id="row-2" className="panel" style={{ padding: 10 }}>
      <div className="panel-head" style={{ alignItems: "center" }}>
        <div className="panel-title">Market Meter — Stoplights</div>

        <div style={{ marginLeft: 8 }}>
          <button
            onClick={() => setLegendOpen("intraday")}
            className="px-2 py-1 rounded-md bg-neutral-900 text-neutral-200 border border-neutral-700 text-sm"
            style={{ marginRight: 6 }}
          >
            Intraday Legend
          </button>
          <button
            onClick={() => setLegendOpen("daily")}
            className="px-2 py-1 rounded-md bg-neutral-900 text-neutral-200 border border-neutral-700 text-sm"
          >
            Daily Legend
          </button>
        </div>

        <div className="spacer" />
        <LastUpdated
          ts={replay?.enabled ? replay?.snapshot?.tsUtc : tsOf(d10 || d30 || d1h || d4h || dd || polled)}
        />
      </div>

      {prioritySummary ? (
        <div
          style={{
            marginTop: 10,
            marginBottom: 14,
            border: "1px solid rgba(239,68,68,.24)",
            borderRadius: 12,
            background:
              "linear-gradient(180deg, rgba(18,23,30,.96), rgba(7,10,14,.98))",
            padding: 14,
            boxShadow:
              "inset 0 1px 0 rgba(255,255,255,.03), 0 10px 24px rgba(0,0,0,.22)",
          }}
        >
          <div
            style={{
              color: "#f8fafc",
              fontSize: 15,
              fontWeight: 1000,
              letterSpacing: ".04em",
              marginBottom: 4,
            }}
          >
            PRIORITY READ
          </div>

          <div
            style={{
              color: "#94a3b8",
              fontSize: 12,
              marginBottom: 14,
            }}
          >
            ES futures condition, daily structure, and cross-index alignment at a glance.
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "minmax(0,1.1fr) minmax(0,1.2fr) minmax(280px,.8fr)",
              gap: 14,
              alignItems: "stretch",
            }}
          >
            <div
              style={{
                border: "1px solid rgba(148,163,184,.16)",
                borderRadius: 10,
                padding: 12,
                background: "rgba(2,6,23,.30)",
                minWidth: 0,
              }}
            >
              <div
                style={{
                  color: "#e5e7eb",
                  fontWeight: 900,
                  marginBottom: 10,
                }}
              >
                ES FUTURES METER
              </div>

              <div
                style={{
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                  alignItems: "flex-start",
                }}
              >
                <Stoplight label="10m" value={num(es10.score)} tone={es10.tone || "info"} size={44} minWidth={70} />
                <Stoplight label="30m" value={num(es30.score)} tone={es30.tone || "info"} size={44} minWidth={70} />
                <Stoplight label="1h" value={num(es1h.score)} tone={es1h.tone || "info"} size={44} minWidth={70} />
                <Stoplight label="4h" value={num(es4h.score)} tone={es4h.tone || "info"} size={44} minWidth={70} />
                <Stoplight label="EOD" value={num(esEod.score)} tone={esEod.tone || "info"} size={44} minWidth={70} />
                <Stoplight label="MASTER" value={num(esMaster.score)} tone={esMaster.tone || "info"} size={44} minWidth={78} />
              </div>

              <div
                style={{
                  color: "#64748b",
                  fontSize: 10,
                  marginTop: 8,
                }}
              >
                Updated: {fmtIso(es.updated_at_utc)}
              </div>
            </div>

            <div
              style={{
                border: "1px solid rgba(148,163,184,.16)",
                borderRadius: 10,
                padding: 12,
                background: "rgba(2,6,23,.30)",
                minWidth: 0,
              }}
            >
              <div
                style={{
                  color: "#e5e7eb",
                  fontWeight: 900,
                  marginBottom: 10,
                }}
              >
                EOD — DAILY STRUCTURE
              </div>

              <div
                style={{
                  display: "flex",
                  gap: 8,
                  flexWrap: "wrap",
                  alignItems: "flex-start",
                }}
              >
                <Stoplight label="Overall" value={eodScore} tone={toneForOverallState(eodState, eodScore)} size={44} minWidth={72} />
                <Stoplight label="Participation" value={eodParticipation} tone={toneForPct(eodParticipation)} size={44} minWidth={82} />
                <Stoplight label="Daily Squeeze" value={eodSqueezePsi} tone={toneForSqueezePsi(eodSqueezePsi)} size={44} minWidth={82} />
                <Stoplight label="Vol Regime" value={eodVol} tone={toneForVol(eodVol)} size={44} minWidth={76} />
                <Stoplight label="Liq Regime" value={eodLiq} unit="%" tone={toneForLiquidity(eodLiq)} size={44} minWidth={76} />
                <Stoplight label="Risk-On" value={eodRiskOn} tone={toneForPct(eodRiskOn)} size={44} minWidth={72} />
                <Stoplight label="MASTER" value={masterScore} tone={toneForMaster(masterScore)} size={44} minWidth={78} />
              </div>

              <div
                style={{
                  color: "#64748b",
                  fontSize: 10,
                  marginTop: 8,
                }}
              >
                Updated: {fmtIso(tsEod)}
              </div>
            </div>

            <div
              style={{
                border: "1px solid rgba(148,163,184,.16)",
                borderRadius: 10,
                padding: 12,
                background: "rgba(2,6,23,.30)",
                minWidth: 0,
              }}
            >
              <div
                style={{
                  color: "#e5e7eb",
                  fontWeight: 900,
                  marginBottom: 10,
                }}
              >
                MARKET ALIGNMENT
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 10,
                }}
              >
                <div>
                  <Stoplight
                    label="10m Align"
                    value={align10Score}
                    unit=""
                    tone={toneForAlignment(align10Score)}
                    size={48}
                    minWidth={90}
                  />
                  <div style={{ color: "#94a3b8", fontSize: 10, marginTop: 6 }}>
                    {align10State}
                  </div>
                  <div style={{ color: "#64748b", fontSize: 9, marginTop: 3 }}>
                    SPY {align10Components?.SPY?.direction || "—"} · QQQ {align10Components?.QQQ?.direction || "—"} · DIA {align10Components?.DIA?.direction || "—"} · UVXY {align10Components?.UVXY?.direction || "—"}
                  </div>
                </div>

                <div>
                  <Stoplight
                    label="30m Align"
                    value={align30Score}
                    unit=""
                    tone={toneForAlignment(align30Score)}
                    size={48}
                    minWidth={90}
                  />
                  <div style={{ color: "#94a3b8", fontSize: 10, marginTop: 6 }}>
                    {align30State}
                  </div>
                  <div style={{ color: "#64748b", fontSize: 9, marginTop: 3 }}>
                    SPY {align30Components?.SPY?.direction || "—"} · QQQ {align30Components?.QQQ?.direction || "—"} · DIA {align30Components?.DIA?.direction || "—"} · UVXY {align30Components?.UVXY?.direction || "—"}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <div
        style={{
          display: "flex",
          gap: 28,
          alignItems: "flex-start",
          flexWrap: "wrap",
          marginTop: 8,
        }}
      >
        {/* 10m */}
        <div style={stripBox}>
          <div className="small" style={{ color: "#e5e7eb", fontWeight: 800 }}>
            10m — Intraday Scalp {replay?.enabled ? "(REPLAY)" : ""}
          </div>

          <div style={lineBox}>
            <Stoplight label="Overall" value={overall10} tone={toneForOverallState(state10, overall10)} />
            <Stoplight label="Breadth" value={breadth10} tone={toneForBreadth(breadth10)} />
            <Stoplight label="Momentum" value={mom10} tone={toneForMomentum(mom10)} />
            <Stoplight label="Squeeze" value={sq10} tone={toneForSqueezePsi(psi10)} />
            <Stoplight label="Liquidity" value={liq10} unit="%" tone={toneForLiquidity(liq10)} />
            <Stoplight label="Volatility" value={vol10} tone={toneForVol(vol10)} />
            <Stoplight label="Sector Dir" value={rising10} tone={toneForPct(rising10)} />
            <Stoplight label="Risk-On" value={risk10} tone={toneForPct(risk10)} />
          </div>

          <div
            style={{
              color: "#9ca3af",
              fontSize: 12,
              marginTop: 4,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
            }}
          >
            <div>
              Last 10-min: <strong>{fmtIso(ts10)}</strong>
              {replay?.enabled ? (
                <>
                  {" "}
                  &nbsp;|&nbsp; Replay: <strong>{replay.date} {replay.time}</strong>
                </>
              ) : (
                <>
                  {" "}
                  &nbsp;|&nbsp; Δ5m updated: <strong>{fmtIso(deltaTs)}</strong>
                  {Number.isFinite(deltaB) && Number.isFinite(deltaM) ? (
                    <>
                      {" "}
                      &nbsp;|&nbsp; avgΔ5m <strong>{deltaB.toFixed(2)}</strong> &nbsp; avgΔ10m{" "}
                      <strong>{deltaM.toFixed(2)}</strong>
                    </>
                  ) : null}
                </>
              )}
            </div>
            <PulseIcon10m />
          </div>
        </div>

        {/* 30m */}
        <div style={stripBox}>
          <div className="small" style={{ color: "#e5e7eb", fontWeight: 800 }}>
            30m — Intraday Bridge {replay?.enabled ? "(—)" : ""}
          </div>

          <div style={lineBox}>
            <Stoplight
              label="Overall"
              value={overall30}
              tone={toneForOverallState(state30, overall30)}
            />
          </div>

          <div style={{ color: "#9ca3af", fontSize: 12, marginTop: 4 }}>
            Last 30-min: <strong>{fmtIso(ts30)}</strong>
          </div>
        </div>

        {/* 1h */}
        <div style={stripBox}>
          <div className="small" style={{ color: "#e5e7eb", fontWeight: 800 }}>
            1h — Hourly Valuation {replay?.enabled ? "(—)" : ""}
          </div>

          <div style={lineBox}>
            <Stoplight label="Overall" value={overall1} tone={toneForOverallState(state1, overall1)} />
            <Stoplight label="Breadth" value={breadth1} tone={toneForBreadth(breadth1)} />
            <Stoplight label="Momentum" value={mom1} tone={toneForMomentum(mom1)} />
            <Stoplight label="Squeeze" value={sq1} tone={toneForSqueezePsi(psi1)} />
            <Stoplight label="Liquidity" value={liq1} unit="%" tone={toneForLiquidity(liq1)} />
            <Stoplight label="Volatility" value={vol1} tone={toneForVol(vol1)} />
            <Stoplight label="Sector Dir" value={rising1} tone={toneForPct(rising1)} />
            <Stoplight label="Risk-On" value={risk1} tone={toneForPct(risk1)} />
          </div>

          <div style={{ color: "#9ca3af", fontSize: 12, marginTop: 4 }}>
            Last 1-hour: <strong>{fmtIso(ts1h)}</strong>
          </div>
        </div>

        {/* 4h */}
        <div style={stripBox}>
          <div className="small" style={{ color: "#e5e7eb", fontWeight: 800 }}>
            4h — Bridge Valuation {replay?.enabled ? "(—)" : ""}
          </div>

          <div style={lineBox}>
            <Stoplight label="Overall" value={overall4} tone={toneForOverallState(state4, overall4)} />
            <Stoplight label="Breadth" value={breadth4} tone={toneForBreadth(breadth4)} />
            <Stoplight label="Momentum" value={mom4} tone={toneForMomentum(mom4)} />
            <Stoplight label="Squeeze" value={sq4} tone={toneForSqueezePsi(psi4)} />
            <Stoplight label="Liquidity" value={liq4} unit="%" tone={toneForLiquidity(liq4)} />
            <Stoplight label="Volatility" value={vol4} tone={toneForVol(vol4)} />
            <Stoplight label="Sector Dir" value={rising4} tone={toneForPct(rising4)} />
            <Stoplight label="Risk-On" value={risk4} tone={toneForPct(risk4)} />
          </div>

          <div style={{ color: "#9ca3af", fontSize: 12, marginTop: 4 }}>
            Last 4-hour: <strong>{fmtIso(ts4h)}</strong>
          </div>
        </div>

        {/* EOD */}
        <div style={stripBox}>
          <div className="small" style={{ color: "#e5e7eb", fontWeight: 800 }}>
            EOD — Daily Structure {replay?.enabled ? "(—)" : ""}
          </div>

          <div style={lineBox}>
            <Stoplight label="Overall" value={eodScore} tone={toneForOverallState(eodState, eodScore)} />
            <Stoplight label="Participation" value={eodParticipation} tone={toneForPct(eodParticipation)} />
            <Stoplight label="Daily Squeeze" value={eodSqueezePsi} tone={toneForSqueezePsi(eodSqueezePsi)} />
            <Stoplight label="Vol Regime" value={eodVol} tone={toneForVol(eodVol)} />
            <Stoplight label="Liq Regime" value={eodLiq} unit="%" tone={toneForLiquidity(eodLiq)} />
            <Stoplight label="Risk-On" value={eodRiskOn} tone={toneForPct(eodRiskOn)} />

            <div style={{ textAlign: "center", minWidth: 120 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: "#9ca3af", marginBottom: 6 }}>
                Master Overall Score
              </div>
              <Stoplight label="MASTER" value={masterScore} tone={toneForMaster(masterScore)} minWidth={120} />
            </div>
          </div>

          <div style={{ color: "#9ca3af", fontSize: 12, marginTop: 4 }}>
            Daily updated: <strong>{fmtIso(tsEod)}</strong>
          </div>
        </div>

        {/* Market Alignment */}
          <div style={stripBox}>
          <div className="small" style={{ color: "#e5e7eb", fontWeight: 800 }}>
            Market Alignment {replay?.enabled ? "(—)" : ""}
          </div>

          <div style={{ display: "flex", gap: 28, flexWrap: "wrap", alignItems: "flex-start" }}>
            <div style={{ minWidth: 240 }}>
              <div style={lineBox}>
                <Stoplight
                  label="10m Align"
                  value={align10Score}
                  unit=""
                  tone={toneForAlignment(align10Score)}
                />
              </div>

              <div style={{ color: "#9ca3af", fontSize: 12, marginTop: 4 }}>
                <strong>State:</strong> {align10State}
              </div>

              <div style={{ color: "#9ca3af", fontSize: 12, marginTop: 2 }}>
                <strong>Updated:</strong> {fmtIso(align10Ts)}
              </div>

              <div style={{ color: "#9ca3af", fontSize: 12, marginTop: 6, lineHeight: 1.6 }}>
                <div><strong>SPY:</strong> {align10Components?.SPY?.direction || "—"}</div>
                <div><strong>QQQ:</strong> {align10Components?.QQQ?.direction || "—"}</div>
                <div><strong>DIA:</strong> {align10Components?.DIA?.direction || "—"}</div>
                <div><strong>UVXY:</strong> {align10Components?.UVXY?.direction || "—"}</div>
              </div>
            </div>

            <div style={{ minWidth: 240 }}>
              <div style={lineBox}>
                <Stoplight
                  label="30m Align"
                  value={align30Score}
                  unit=""
                  tone={toneForAlignment(align30Score)}
                />
              </div>

              <div style={{ color: "#9ca3af", fontSize: 12, marginTop: 4 }}>
                <strong>State:</strong> {align30State}
              </div>

              <div style={{ color: "#9ca3af", fontSize: 12, marginTop: 2 }}>
                <strong>Updated:</strong> {fmtIso(align30Ts)}
              </div>

              <div style={{ color: "#9ca3af", fontSize: 12, marginTop: 6, lineHeight: 1.6 }}>
                <div><strong>SPY:</strong> {align30Components?.SPY?.direction || "—"}</div>
                <div><strong>QQQ:</strong> {align30Components?.QQQ?.direction || "—"}</div>
                <div><strong>DIA:</strong> {align30Components?.DIA?.direction || "—"}</div>
                <div><strong>UVXY:</strong> {align30Components?.UVXY?.direction || "—"}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
      
         {/* ES Futures Meter */}
        <div style={stripBox}>
          <div className="small" style={{ color: "#e5e7eb", fontWeight: 800 }}>
            ES Futures Meter
          </div>

          <div style={lineBox}>
            <Stoplight label="10m" value={num(es10.score)} tone={es10.tone || "info"} />
            <Stoplight label="30m" value={num(es30.score)} tone={es30.tone || "info"} />
            <Stoplight label="1h" value={num(es1h.score)} tone={es1h.tone || "info"} />
            <Stoplight label="4h" value={num(es4h.score)} tone={es4h.tone || "info"} />
            <Stoplight label="EOD" value={num(esEod.score)} tone={esEod.tone || "info"} />

            <div style={{ textAlign: "center", minWidth: 120 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: "#9ca3af", marginBottom: 6 }}>
                ES Master
              </div>
              <Stoplight
                label="MASTER"
                value={num(esMaster.score)}
                tone={esMaster.tone || "info"}
                minWidth={120}
              />
            </div>
          </div>

          <div style={{ color: "#9ca3af", fontSize: 12, marginTop: 4 }}>
            Futures updated: <strong>{fmtIso(es.updated_at_utc)}</strong>
          </div>
        </div>
      
       {legendOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLegendOpen(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 60,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "min(880px,92vw)",
              background: "#0b0b0c",
              border: "1px solid #2b2b2b",
              borderRadius: 12,
              padding: 16,
            }}
          >
            {legendOpen === "intraday" ? <MarketMeterIntradayLegend /> : <MarketMeterDailyLegend />}

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 12 }}>
              <button
                onClick={() => setLegendOpen(null)}
                style={{
                  background: "#eab308",
                  color: "#111827",
                  border: "none",
                  borderRadius: 8,
                  padding: "8px 12px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
