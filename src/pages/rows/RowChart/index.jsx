// src/pages/rows/RowChart/index.jsx
// ============================================================
// RowChart — seed + live aggregation + indicators & overlays
// ENGINE 17 UPDATE:
// - visible chart truth now comes from /api/v1/dashboard-snapshot
// - raw /api/v1/morning-fib is diagnostics only
// - chart/cards/strategies page now share the same language
// - Premarket Fibs are separate optional indicator
//
// ES FUTURES UPDATE:
// - ES candles come from /api/v1/futures/ohlc through ohlcClient.js
// - ES live comes from /stream/futures/agg through ohlcClient.js
// - ES shelves use SMZShelvesOverlay with symbol: state.symbol
// - ES/SPY chart mode buttons update symbol + timeframe + URL
// - Fib overlays receive symbol: state.symbol
// - Fib Micro is wired
// ============================================================

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createChart } from "lightweight-charts";
import Controls from "./Controls";
import IndicatorsToolbar, {SHOW_IRONBEAM_LEVEL2_TEST} from "./IndicatorsToolbar";
import DashboardSmiPane from "./DashboardSmiPane";

import { getOHLC, subscribeStream, getFuturesRecentOHLCWithIdentity } from "../../../lib/ohlcClient";
import { fetchEngine11ContinuousUnadjusted2020PlusPage, engine11RowToLiveBar } from "./engine11HistoricalAdapter";
import { createEngine115mInfiniteHistoryProof } from "./engine11InfiniteHistory5mProof";
import { createEngine11AggregatedPageFetcher, isEngine11AggregatedFrame } from "./engine11AggregatedHistory";
import { mustPreserveEngine11HistoricalSeries } from "./engine11BackfillGuard";
import {
  fetchEngine11ContinuousUnadjustedPage,
  fetchEngine11ContinuousUnadjusted2020PlusAll,
} from "./engine11HistoricalAdapter";
import { SYMBOLS, TIMEFRAMES } from "./constants";

import MoneyFlowOverlay from "../../../components/overlays/MoneyFlowOverlay";
import RightProfileOverlay from "../../../components/overlays/RightProfileOverlay";
import SessionShadingOverlay from "../../../components/overlays/SessionShadingOverlay";
import createSwingLiquidityOverlay from "../../../components/overlays/SwingLiquidityOverlay";
import createSMI1hOverlay from "../../../components/overlays/SMI1hOverlay";
import createFourShelvesOverlay from "../../../components/overlays/FourShelvesOverlay";

import SMZNegotiatedOverlay from "./overlays/SMZNegotiatedOverlay";
import createSmartMoneyZonesOverlay from "../../../components/overlays/SmartMoneyZonesOverlay";
import SmartMoneyZonesPanel from "../../../components/smz/SmartMoneyZonesPanel";

import SMZLevelsOverlay from "./overlays/SMZLevelsOverlay";
import SMZShelvesOverlay from "./overlays/SMZShelvesOverlay";
import AccDistZonesPanel from "../../../components/smz/AccDistZonesPanel";

import FibLevelsOverlay from "./overlays/FibLevelsOverlay";
import Engine22FibLayersOverlay from "./overlays/Engine22FibLayersOverlay";
import { normalizeEngine22FibPacket } from "./engine22FibDisplayPacket";

import PremarketFibOverlay from "./overlays/PremarketFibOverlay";

import DrawingsToolbar from "../../../features/drawings/DrawingsToolbar";
import { createDrawingsEngine } from "../../../features/drawings/createDrawingsEngine";

import Engine17Overlay from "./overlays/Engine17Overlay";
import Engine17DecisionTimeline from "./overlays/Engine17DecisionTimeline";
import Engine17Badges from "./overlays/Engine17Badges";
import Engine23BehaviorCard from "./overlays/Engine23BehaviorCard";
import Engine26ImbalanceWatchCard from "./overlays/Engine26ImbalanceWatchCard";
import TraderViewChartPanel from "./overlays/TraderViewChartPanel";
import Engine25CompositeOverlay from "./overlays/Engine25CompositeOverlay";
import DistributionPaneOverlay from "./overlays/DistributionPaneOverlay";
import EsMasterLineOverlay from "./overlays/EsMasterLineOverlay";
import EsMasterStrategyOverlay from "./overlays/EsMasterStrategyOverlay";
import MissedGoOverlay from "./overlays/MissedGoOverlay";
import FairValueGapOverlay from "./overlays/FairValueGapOverlay";
import Engine29ChartIndicatorOverlay from "./overlays/Engine29ChartIndicatorOverlay";
import { isEngine29ChartPreviewEnabled, ENGINE29_CHART_TIMEFRAMES } from "./engine29ChartIndicator";
import Engine25MarketHealthTimeline from "./overlays/Engine25MarketHealthTimeline";
// PREVIEW (feature-flagged, shadow): Engine 25 Volume Turn markers. Off unless ?volumeTurnOverlay=1.
import Engine25VolumeTurnOverlay from "./overlays/Engine25VolumeTurnOverlay";
// PREVIEW (owner 12/16): TradingView ABC Model alerts on the candles. Off unless ?abcOverlay=1.
import TvAbcSignalsOverlay from "./overlays/TvAbcSignalsOverlay";
import OurAbcOverlay from "./overlays/OurAbcOverlay";
import { tvAbcOverlayEnabled } from "./tvAbcSignalsModel";
import EsRollLineOverlay from "./overlays/EsRollLineOverlay";
import { volumeTurnOverlayEnabled, VOLUME_TURN_STORAGE_KEY, clearVolumeTurnSetting } from "./volumeTurnOverlayModel";
import Engine29CrossMarketStressPanel from "./overlays/Engine29CrossMarketStressPanel";
import Engine26TradeGeometryTool from "./panels/Engine26TradeGeometryTool";
import OwnerWaveAnchorsOverlay from "./overlays/OwnerWaveAnchorsOverlay";
import Engine16SubmicroResearchOverlay from "./overlays/Engine16SubmicroResearchOverlay";
import Engine18LiquidityZonesOverlay from "./overlays/Engine18LiquidityZonesOverlay";
import Engine18LiquidityMapLiveOverlay from "./overlays/Engine18LiquidityMapLiveOverlay";
import Engine1ZonesOverlay from "./overlays/Engine1ZonesOverlay";
import {createDefaultWaveNodeStyles,WAVE_NODE_DEGREES} from "./waveNodePresentation";
import {DEFAULT_VISIBLE_WAVE_DEGREES,toggleVisibleWaveDegree} from "./waveNodeVisibility";
import { waveNodeFeedChanged,validatedEngine22WorkingNodeAnchors,currentEngine22DegreeAnchors } from "./engine22WorkingNodeReader";
import { currentCardWorkingNodes,withCurrentCardFibs,currentCardReaderLines,validCurrentCardChart } from "./engine22CurrentCardChart";
import { createEngine22RevisionHistoryReader, fetchOwnerWaveHistoryPage, engine22HistoryAvailableFromSnapshot } from "./engine22RevisionHistoryReader";
import { expectedLiveContract, adjustHistoryPageForRoll } from "./esRollCalendar";

/* ------------------------------ Config ------------------------------ */

const API_BASE =
  (typeof window !== "undefined" && (window.__API_BASE__ || "")) ||
  process.env.REACT_APP_API_BASE ||
  process.env.REACT_APP_API_URL ||
  "https://frye-market-backend-1.onrender.com";

const HISTORY_MONTHS = 6;
const FAST_MONTHS_INTRADAY = 2;
const TRADING_DAYS_PER_MONTH = 21;
const AXIS_FONT_SIZE = 22;

const UI_SYNC_MS = 1000;
const MAX_KEEP_BARS = 25000;
const LIVE_STALE_MS = 30_000;

const SNAPSHOT_POLL_MS = 15000;

const DEFAULTS = {
  upColor: "#26a69a",
  downColor: "#ef5350",
  volUp: "rgba(38,166,154,0.5)",
  volDown: "rgba(239,83,80,0.5)",
  gridColor: "rgba(255,255,255,0.06)",
  bg: "#0b0b14",
  border: "#1f2a44",
};

const TF_SEC = {
  "1m": 60,
  "5m": 300,
  "10m": 600,
  "15m": 900,
  "30m": 1800,
  "1h": 3600,
  "4h": 14400,
  "1d": 86400,
};

const LIVE_TF = "1m";

// ES timeframes that load the Engine 11 2020+ history (15m/30m are built from 5m/10m).
const ENGINE11_HISTORY_TIMEFRAMES = ["5m", "10m", "15m", "30m", "1h", "4h", "1d"];

/* -------------------- Helper: dynamic seed limit -------------------- */

function barsPerDay(tf) {
  switch (tf) {
    case "1m":
      return 390;
    case "5m":
      return 78;
    case "10m":
      return 39;
    case "15m":
      return 26;
    case "30m":
      return 13;
    case "1h":
      return 7;
    case "4h":
      return 2;
    case "1d":
      return 1;
    default:
      return 39;
  }
}

function seedLimitFor(tf, months = HISTORY_MONTHS) {
  const effectiveMonths =
    tf === "1m" || tf === "5m" ? FAST_MONTHS_INTRADAY : months;

  const days = effectiveMonths * TRADING_DAYS_PER_MONTH;
  const estimate = days * barsPerDay(tf);
  return Math.ceil(estimate * 1.3);
}

/* --------------------------- AZ time utils --------------------------- */

function phoenixTime(ts, isDaily = false) {
  const seconds =
    typeof ts === "number" ? ts : (ts && (ts.timestamp ?? ts.time)) || 0;

  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Phoenix",
    hour12: true,
    ...(isDaily
      ? { month: "short", day: "2-digit" }
      : { hour: "numeric", minute: "2-digit" }),
  }).format(new Date(seconds * 1000));
}

function makeTickFormatter(tf) {
  const showSeconds = tf === "1m";
  const isDailyTF = tf === "1d";

  const fmtTime = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Phoenix",
    hour: "numeric",
    minute: "2-digit",
    ...(showSeconds ? { second: "2-digit" } : {}),
  });

  const fmtBoundary = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Phoenix",
    month: "short",
    day: "2-digit",
    hour: "numeric",
    ...(showSeconds ? { minute: "2-digit" } : {}),
  });

  const fmtDaily = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Phoenix",
    month: "short",
    day: "2-digit",
  });

  return (t) => {
    const seconds =
      typeof t === "number" ? t : (t?.timestamp ?? t?.time ?? 0);

    const d = new Date(seconds * 1000);

    if (isDailyTF) return fmtDaily.format(d);

    const isMidnight = d.getHours() === 0 && d.getMinutes() === 0;
    const onHour = d.getMinutes() === 0;

    return isMidnight || onHour ? fmtBoundary.format(d) : fmtTime.format(d);
  };
}

/* ------------------------------ Helpers ----------------------------- */

function calcEMA(barsAsc, length) {
  if (!Array.isArray(barsAsc) || barsAsc.length === 0 || length <= 1) {
    return [];
  }

  const k = 2 / (length + 1);
  const out = [];
  let ema;

  for (let i = 0; i < barsAsc.length; i++) {
    const c = Number(barsAsc[i].close);
    if (!Number.isFinite(c)) continue;

    ema = ema === undefined ? c : c * k + ema * (1 - k);
    out.push({ time: barsAsc[i].time, value: ema });
  }

  return out;
}

function attachOverlay(Module, args) {
  try {
    if (!Module) return null;

    try {
      const inst = new Module(args);
      if (inst && (inst.update || inst.destroy || inst.seed)) return inst;
    } catch {}

    try {
      const inst = Module(args);
      if (inst && (inst.update || inst.destroy || inst.seed)) return inst;
    } catch {}

    if (typeof Module.attach === "function") return Module.attach(args);
  } catch {}

  return { attach() {}, seed() {}, update() {}, destroy() {} };
}

function makeFibStyle(color, fontPx, lineWidth, showExtensions = true) {
  return {
    color,
    fontPx,
    lineWidth,
    showExtensions,
    showRetrace: true,
    showAnchors: true,

    showWaveLabels: false,
    showWaveLines: false,
    waveLabelColor: color,
    waveLabelFontPx: fontPx,
    waveLineColor: color,
    waveLineWidth: lineWidth,
  };
}

function normalizeSymbol(v) {
  return String(v || "SPY").trim().toUpperCase() || "SPY";
}

function isFuturesLikeSymbol(symbol) {
  const s = normalizeSymbol(symbol);
  return ["ES", "NQ", "YM", "RTY"].includes(s);
}

function chartModeFromSymbolTimeframe(symbol, timeframe) {
  const sym = normalizeSymbol(symbol);
  const tf = String(timeframe || "10m").toLowerCase();

  if (sym === "ES") {
    return tf === "1h" ? "ES_SWING" : "ES_SCALP";
  }

  return tf === "1h" ? "SPY_SWING" : "SPY_SCALP";
}

function symbolFromChartMode(mode) {
  return String(mode || "").includes("ES") ? "ES" : "SPY";
}

function timeframeFromChartMode(mode) {
  return String(mode || "").includes("SWING") ? "1h" : "10m";
}

function modeNameFromChartMode(mode) {
  return String(mode || "").includes("SWING") ? "SWING" : "SCALP";
}

function strategyIdFromChartMode(mode) {
  return modeNameFromChartMode(mode) === "SCALP"
    ? "intraday_scalp@10m"
    : "minor_swing@1h";
}

function syncUrlParams({ symbol, timeframe }) {
  try {
    if (typeof window === "undefined") return;

    const url = new URL(window.location.href);

    if (symbol) {
      url.searchParams.set("symbol", normalizeSymbol(symbol));
    }

    if (timeframe) {
      url.searchParams.set("tf", String(timeframe || "10m"));
    }

    window.history.replaceState({}, "", url.toString());
  } catch {}
}

async function getDashboardSnapshot(symbol = "SPY") {
  const url =
    `${API_BASE.replace(/\/+$/, "")}/api/v1/dashboard-snapshot?symbol=` +
    `${encodeURIComponent(symbol)}&includeContext=1`;

  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error(`dashboard-snapshot ${r.status}`);
  return r.json();
}

async function getMorningFibDebug(symbol = "SPY", tf = "10m") {
  const url =
    `${API_BASE.replace(/\/+$/, "")}/api/v1/morning-fib?symbol=` +
    `${encodeURIComponent(symbol)}&tf=${encodeURIComponent(tf)}`;

  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error(`morning-fib ${r.status}`);
  return r.json();
}

function buildTriggerFromComposed(engine16) {
  const waveShortPrep = !!engine16?.waveShortPrep;
  const waveLongPrep = !!engine16?.waveLongPrep;

  const sessionStructure = engine16?.sessionStructure || {};
  const anchors = engine16?.anchors || {};
  const dayRange = engine16?.dayRange || {};

  if (waveShortPrep) {
    const level =
      sessionStructure?.regularSessionLow ??
      anchors?.sessionLow ??
      dayRange?.currentDayLow ??
      null;

    return Number.isFinite(level)
      ? {
          side: "SHORT",
          level,
          label: "BREAK BELOW = SHORT TRIGGER",
          lineLabel: "SHORT TRIGGER BELOW",
        }
      : null;
  }

  if (waveLongPrep) {
    const level =
      sessionStructure?.regularSessionHigh ??
      anchors?.sessionHigh ??
      dayRange?.currentDayHigh ??
      null;

    return Number.isFinite(level)
      ? {
          side: "LONG",
          level,
          label: "BREAK ABOVE = LONG TRIGGER",
          lineLabel: "LONG TRIGGER ABOVE",
        }
      : null;
  }

  return null;
}

function mapSnapshotToEngine17Overlay(snapshot, strategyId, chartMode = "SPY_SCALP") {
  const node = snapshot?.strategies?.[strategyId] || null;
  const scalp = node?.engine16 || null;
  const swing = snapshot?.strategies?.["minor_swing@1h"]?.engine16 || null;
  const engine15Decision = node?.engine15Decision || null;
  const engine22Scalp = node?.engine22Scalp || null;
  const engine23Interpretation = node?.engine23Interpretation || null;
  const aiTradeCopilot = node?.aiTradeCopilot || null;

  /*
   * Engine 27 Phase 1:
   * Attach the already-completed canonical Minute timeline and
   * Minute Trader Decision to the chart overlay payload.
   *
   * No backend calculations are performed here.
   */
  const minuteStrategy =
    snapshot?.strategies?.["intraday_scalp@10m"] || null;

  const subminuteStrategy =
    snapshot?.strategies?.["subminute_scalp@10m"] || null;

  const subminuteEngine26 = {
    locationCandidate: subminuteStrategy?.engine26LocationCandidate || null,
    pipelineIdentity: subminuteStrategy?.engine26PipelineIdentity || null,
    locationContext: subminuteStrategy?.engine26LocationContext || null,
    controlMap: subminuteStrategy?.engine26ControlMap || null,
    proposedGeometry: subminuteStrategy?.engine26ProposedGeometry || null,
  };

  const subminuteEngine6Permission =
    subminuteStrategy?.engine6Permission || null;

  const strategyTimeline =
    minuteStrategy?.strategyTimeline ||
    null;

  const engine27TraderDecision =
    snapshot?.engine27Strategies?.engine27TraderDecision?.decisions?.minute ||
    null;

  const engine27SubminuteTraderDecision =
    snapshot?.engine27Strategies?.engine27TraderDecision?.decisions?.subminute ||
    null;

  const engine27Strategies =
    snapshot?.engine27Strategies ||
    null;

  const engine27FibIntelligence =
    snapshot?.engine27Strategies?.engine27FibIntelligence ||
    null;

  const engine27MarketStory =
    snapshot?.engine27Strategies?.engine27MarketStory ||
    null;

  const engine22SubminuteStructure =
    minuteStrategy?.engine22WaveStrategy?.degreeStates?.subminute ||
    null;

const engine22WaveStrategy =
  minuteStrategy?.engine22WaveStrategy ||
  node?.engine22WaveStrategy ||
  null;
  if (!scalp) {
    return {
      ok: false,
      fib: {
        context: "NO DATA",
        state: "NO DATA",
        waveContext: {},
        waveState: "UNKNOWN",
        macroBias: "NONE",
        readinessLabel: "WAIT",
        engine2State: snapshot?.engine2State || null,
        chartMode,
      },
      anchors: [],
      signals: [],
      badges: [],
    };
  }

  const trigger = buildTriggerFromComposed(scalp);

  const waveContext = scalp?.waveContext || {};
  const waveState = waveContext?.waveState || scalp?.waveState || "UNKNOWN";
  const macroBias = waveContext?.macroBias || scalp?.macroBias || "NONE";

  const readiness = scalp?.readinessLabel || "WAIT";
  const strategyType = scalp?.strategyType || "NONE";

  const alignment10 = snapshot?.engine21Alignment?.tenMin || null;
  const alignment30 = snapshot?.engine21Alignment?.thirtyMin || null;

  const marketAlignment10Score = alignment10?.alignmentScore ?? null;
  const marketAlignment30Score = alignment30?.alignmentScore ?? null;
  const marketAlignment10State = alignment10?.alignmentState ?? null;
  const marketAlignment30State = alignment30?.alignmentState ?? null;

  const scalpOverall10 =
    snapshot?.intraday?.overall10m?.score ??
    snapshot?.market?.raw?.intraday?.overall10m?.score ??
    snapshot?.engineLights?.["10m"]?.score ??
    snapshot?.marketMeter?.intraday?.overall10m?.score ??
    snapshot?.marketMeter?.tenMin?.overallScore ??
    snapshot?.marketMeter?.intraday?.overallScore ??
    null;

  const scalpOverall30 =
    snapshot?.thirtyMin?.overall30m?.score ??
    snapshot?.market30?.thirtyMin?.overall30m?.score ??
    snapshot?.metrics?.overall_30m_score ??
    snapshot?.marketMeter?.thirtyMin?.overall30m?.score ??
    snapshot?.marketMeter?.thirtyMin?.overallScore ??
    null;

  const anchors = [
    {
      kind: "PREMARKET_LOW",
      price: scalp?.anchors?.premarketLow,
      label: "PM Low",
    },
    {
      kind: "PREMARKET_HIGH",
      price: scalp?.anchors?.premarketHigh,
      label: "PM High",
    },
    {
      kind: "SESSION_HIGH",
      price: scalp?.anchors?.sessionHigh,
      label: "Session High",
    },
    {
      kind: "SESSION_LOW",
      price: scalp?.anchors?.sessionLow,
      label: "Session Low",
    },
    {
      kind: "FIB_ANCHOR_A",
      price: scalp?.anchors?.anchorA,
      label: "Fib A",
    },
    {
      kind: "FIB_ANCHOR_B",
      price: scalp?.anchors?.anchorB,
      label: "Fib B",
    },
  ].filter((a) => Number.isFinite(a?.price));

  const signals = [];

  if (scalp?.continuationWatchShort) {
    signals.push({
      kind: "CONTINUATION_WATCH_SHORT",
      price:
        trigger?.level ??
        scalp?.anchors?.sessionLow ??
        scalp?.anchors?.anchorB ??
        null,
      label: "Continuation Watch Short",
      time:
        scalp?.signalTimes?.continuationWatchTime ||
        scalp?.signalTimes?.continuationTime ||
        null,
    });
  }

  if (scalp?.continuationTriggerShort) {
    signals.push({
      kind: "CONTINUATION_TRIGGER_SHORT",
      price:
        trigger?.level ??
        scalp?.anchors?.sessionLow ??
        scalp?.anchors?.anchorB ??
        null,
      label: "Continuation Trigger Short",
      time:
        scalp?.signalTimes?.continuationTriggerTime ||
        scalp?.signalTimes?.continuationTime ||
        null,
    });
  }

  if (scalp?.exhaustionEarlyShort) {
    signals.push({
      kind: "EXHAUSTION_EARLY_SHORT",
      price:
        scalp?.exhaustionBarPrice ??
        scalp?.anchors?.sessionHigh ??
        scalp?.anchors?.anchorB ??
        null,
      label: "Exhaustion Early Short",
      time: scalp?.signalTimes?.exhaustionEarlyTime || null,
    });
  }

  if (scalp?.exhaustionTriggerShort) {
    signals.push({
      kind: "EXHAUSTION_TRIGGER_SHORT",
      price:
        scalp?.exhaustionBarPrice ??
        scalp?.anchors?.sessionHigh ??
        scalp?.anchors?.anchorB ??
        null,
      label: "Exhaustion Trigger Short",
      time:
        scalp?.signalTimes?.exhaustionTriggerTime ||
        scalp?.signalTimes?.exhaustionTime ||
        scalp?.exhaustionBarTime ||
        null,
    });
  }

  if (scalp?.continuationWatchLong) {
    signals.push({
      kind: "CONTINUATION_WATCH_LONG",
      price:
        trigger?.level ??
        scalp?.anchors?.sessionHigh ??
        scalp?.anchors?.anchorB ??
        null,
      label: "Continuation Watch Long",
      time:
        scalp?.signalTimes?.continuationWatchTime ||
        scalp?.signalTimes?.continuationTime ||
        null,
    });
  }

  if (scalp?.continuationTriggerLong) {
    signals.push({
      kind: "CONTINUATION_TRIGGER_LONG",
      price:
        trigger?.level ??
        scalp?.anchors?.sessionHigh ??
        scalp?.anchors?.anchorB ??
        null,
      label: "Continuation Trigger Long",
      time:
        scalp?.signalTimes?.continuationTriggerTime ||
        scalp?.signalTimes?.continuationTime ||
        null,
    });
  }

  if (scalp?.exhaustionEarlyLong) {
    signals.push({
      kind: "EXHAUSTION_EARLY_LONG",
      price:
        scalp?.exhaustionBarPrice ??
        scalp?.anchors?.sessionLow ??
        scalp?.anchors?.anchorA ??
        null,
      label: "Exhaustion Early Long",
      time: scalp?.signalTimes?.exhaustionEarlyTime || null,
    });
  }

  if (scalp?.exhaustionTriggerLong) {
    signals.push({
      kind: "EXHAUSTION_TRIGGER_LONG",
      price:
        scalp?.exhaustionBarPrice ??
        scalp?.anchors?.sessionLow ??
        scalp?.anchors?.anchorA ??
        null,
      label: "Exhaustion Trigger Long",
      time:
        scalp?.signalTimes?.exhaustionTriggerTime ||
        scalp?.signalTimes?.exhaustionTime ||
        scalp?.exhaustionBarTime ||
        null,
    });
  }

  const badges = [
    { kind: "CONTEXT", value: scalp?.context || "NONE" },
    { kind: "STATE", value: scalp?.state || "UNKNOWN" },
    { kind: "PHASE", value: waveState },
    { kind: "BIAS", value: macroBias },
  ];

  if (readiness && readiness !== "WAIT") {
    badges.unshift({
      kind: "READINESS",
      value: readiness,
    });
  }

  if (strategyType && strategyType !== "NONE") {
    badges.unshift({
      kind: "STRATEGY",
      value: strategyType,
    });
  }

  const nextFocus =
    engine15Decision?.lifecycle?.nextFocus ||
    engine15Decision?.nextFocus ||
    null;

  return {
    ok: true,
    source: "DASHBOARD_SNAPSHOT_COMPOSED_TRUTH",
    zones: [],
    anchors,
    dayRange: scalp?.dayRange || null,
    sessionStructure: scalp?.sessionStructure || null,
    signals,
    badges,
    fib: {
      context: scalp?.context || "NONE",
      state: scalp?.state || "UNKNOWN",
      waveContext,
      waveState,
      macroBias,
      
     engine22WaveStrategy,
     engine22Scalp,
     engine23Interpretation,
     aiTradeCopilot,

     // Canonical Engine 27 Minute lane
     strategyTimeline,
     engine27TraderDecision,
     engine27SubminuteTraderDecision,
     engine27Strategies,
     engine27FibIntelligence,
     engine27MarketStory,
     engine22SubminuteStructure,
     subminuteEngine26,
     subminuteEngine6Permission,

     // Engine 17 timeline hierarchy data
     engine15Decision: node?.engine15Decision || null,
     engine15: node?.engine15 || null,
     confluence: node?.confluence || null,
     permission: node?.permission || null,
     engine16: node?.engine16 || null,
     engine25Context: node?.engine25Context || null,

     // Canonical Engine 26A Strategy 1 location.
     engine26LocationCandidate:
       minuteStrategy?.engine26LocationCandidate ||
       node?.engine26LocationCandidate ||
       null,

     // Canonical Engine 26A handoff to Engine 3.
     engine26ReactionHandoff:
       minuteStrategy?.engine26ReactionHandoff ||
       node?.engine26ReactionHandoff ||
       null,

     // Compatibility / diagnostic Engine 26 objects.
     engine26ImbalanceWatch:
       minuteStrategy?.engine26ImbalanceWatch ||
       node?.engine26ImbalanceWatch ||
       null,

     engine26StructuralContext:
       minuteStrategy?.engine26StructuralContext ||
       minuteStrategy?.engine26ImbalanceWatch?.structuralPlaybook ||
       node?.engine26StructuralContext ||
       node?.engine26ImbalanceWatch?.structuralPlaybook ||
       null,

     engine26TradePlanPreview:
       minuteStrategy?.engine26TradePlanPreview ||
       minuteStrategy?.engine26ImbalanceWatch?.tradePlanPreview ||
       node?.engine26TradePlanPreview ||
       node?.engine26ImbalanceWatch?.tradePlanPreview ||
       null,

     // Canonical Engine 26B dual-direction geometry preview.
     // Used by the right-side Engine 26B Geometry Preview card.
     // Preview only — creates no permission or execution.
     engine26GeometryPreviews:
       minuteStrategy?.engine26GeometryPreviews ||
       node?.engine26GeometryPreviews ||
       null,

     engine26PaperTradePlan:
       minuteStrategy?.engine26PaperTradePlan ||
       node?.engine26PaperTradePlan ||
       null,

     engine26PaperTradeTicket:
       minuteStrategy?.engine26PaperTradeTicket ||
       node?.engine26PaperTradeTicket ||
       null,

     analytics:
       node?.analytics ||
       null,

     permissionPreliminary:
       node?.permissionPreliminary ||
       null,

     engine2State: snapshot?.engine2State || null,
      activeExtensions: snapshot?.engine2State?.activeExtensions || null,
      wave3Retrace: snapshot?.engine2State?.minute?.wave3Retrace || null,
      chartMode,

      readinessLabel: readiness,
      strategyType,
      nextFocus,

      prepBias: scalp?.prepBias || "NONE",
      executionBias: scalp?.executionBias || "NONE",

      decisionAction: engine15Decision?.action || null,
      decisionDirection: engine15Decision?.direction || null,
      decisionReadinessLabel: engine15Decision?.readinessLabel || null,
      decisionQualityBand: engine15Decision?.qualityBand || null,
      decisionMomentumAlignment:
        engine15Decision?.debug?.momentum?.alignment || null,

      qualityScore: engine15Decision?.qualityScore ?? null,
      qualityGrade:
        engine15Decision?.qualityBand || engine15Decision?.qualityGrade || null,
      trendState_1h: scalp?.trendState_1h || null,
      invalidated: !!scalp?.invalidated,
      decisionBlockers: engine15Decision?.blockers || [],

      lockedSignal: node?.lockedSignal || null,

      close4h: scalp?.close4h ?? null,
      ema10_4h: scalp?.ema10_4h ?? null,
      trendState_4h: scalp?.trendState_4h || null,
      wave3Status: scalp?.wave3Status || null,
      nextExpectedStructure: scalp?.nextExpectedStructure || null,
      lastHigherLow: scalp?.lastHigherLow ?? null,
      lastLowerHigh: scalp?.lastLowerHigh ?? null,
      breakdownRef: scalp?.breakdownRef ?? null,

      waveShortPrep: !!scalp?.waveShortPrep,
      waveLongPrep: !!scalp?.waveLongPrep,

      continuationWatchShort: !!scalp?.continuationWatchShort,
      continuationTriggerShort: !!scalp?.continuationTriggerShort,
      exhaustionEarlyShort: !!scalp?.exhaustionEarlyShort,
      exhaustionTriggerShort: !!scalp?.exhaustionTriggerShort,

      continuationWatchLong: !!scalp?.continuationWatchLong,
      continuationTriggerLong: !!scalp?.continuationTriggerLong,
      exhaustionEarlyLong: !!scalp?.exhaustionEarlyLong,
      exhaustionTriggerLong: !!scalp?.exhaustionTriggerLong,

      waveReasonCodes: Array.isArray(scalp?.waveReasonCodes)
        ? scalp.waveReasonCodes
        : [],

      trigger,
      signalTimes: scalp?.signalTimes || {},

      marketRegime: scalp?.marketRegime || null,
      macroRoadblock: scalp?.macroRoadblock || null,

      marketAlignment10Score,
      marketAlignment30Score,
      marketAlignment10State,
      marketAlignment30State,
      scalpOverall10,
      scalpOverall30,

      anchors: scalp?.anchors || {},
      anchorLabels: scalp?.anchorLabels || {},
      anchorDebug: scalp?.anchorDebug || {},

      fib: scalp?.fib || {},
      levels: scalp?.fib || {},
      primaryZone: scalp?.pullbackZone || null,
      secondaryZone: scalp?.secondaryZone || null,

      impulseVolumeConfirmed: !!scalp?.impulseVolumeConfirmed,
      volumeContext: scalp?.volumeContext || {},

      rawComposedMinorSwing: swing || null,
    },
    meta: {
      sourceEnginesUsed: ["SNAPSHOT_ENGINE16"],
      missingSections: [],
    },
  };
}

function Engine17DebugPanel({ visible = false, composedData, rawData }) {
  if (!visible) return null;

  return (
    <div
      style={{
        position: "absolute",
        left: 16,
        bottom: 16,
        zIndex: 120,
        width: 520,
        maxWidth: "42%",
        display: "grid",
        gap: 10,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          border: "1px solid rgba(255,255,255,0.14)",
          borderRadius: 12,
          background: "rgba(7,10,18,0.88)",
          padding: 12,
          color: "#e5e7eb",
          backdropFilter: "blur(4px)",
        }}
      >
        <div style={{ fontSize: 14, fontWeight: 900, marginBottom: 8 }}>
          RAW ENGINE 16 — DEBUG ONLY
        </div>
        <pre
          style={{
            margin: 0,
            whiteSpace: "pre-wrap",
            fontSize: 11,
            lineHeight: 1.35,
            maxHeight: 180,
            overflow: "hidden",
            color: "#cbd5e1",
          }}
        >
          {JSON.stringify(rawData || {}, null, 2)}
        </pre>
      </div>

      <div
        style={{
          border: "1px solid rgba(255,255,255,0.14)",
          borderRadius: 12,
          background: "rgba(7,10,18,0.88)",
          padding: 12,
          color: "#e5e7eb",
          backdropFilter: "blur(4px)",
        }}
      >
        <div style={{ fontSize: 14, fontWeight: 900, marginBottom: 8 }}>
          COMPOSED STRATEGY TRUTH
        </div>
        <pre
          style={{
            margin: 0,
            whiteSpace: "pre-wrap",
            fontSize: 11,
            lineHeight: 1.35,
            maxHeight: 180,
            overflow: "hidden",
            color: "#cbd5e1",
          }}
        >
          {JSON.stringify(composedData || {}, null, 2)}
        </pre>
      </div>
    </div>
  );
}

/* ------------------------------ Component --------------------------- */

export default function RowChart({
  defaultSymbol = "SPY",
  defaultTimeframe = "10m",
  showDebug = false,
  fullScreen = false,
}) {
  const normalizedDefaultSymbol = normalizeSymbol(defaultSymbol);
  const normalizedDefaultTimeframe = String(defaultTimeframe || "10m").toLowerCase();
  const initialChartMode = chartModeFromSymbolTimeframe(
    normalizedDefaultSymbol,
    normalizedDefaultTimeframe
  );

  const containerRef = useRef(null);
  const chartWrapRef = useRef(null);

  const chartRef = useRef(null);
  const seriesRef = useRef(null);
  const volSeriesRef = useRef(null);
  const ema10Ref = useRef(null);
  const ema20Ref = useRef(null);
  const ema50Ref = useRef(null);
  const ema200Ref = useRef(null);
  const roRef = useRef(null);

  const overlayInstancesRef = useRef([]);

  const engine1OverlayInstancesRef = useRef([]);

  const [bars, setBars] = useState([]);
  const barsRef = useRef([]);
  const fiveMinutePagerRef = useRef(null);
  // Full verified source times remain available for historical overlay X
  // mapping even when the LIVE React working cache retains only 25k rows.
  const fullCandleTimeIndexRef = useRef(null);

  const didFitOnceRef = useRef(false);
  const userInteractedRef = useRef(false);

  const [chartReady, setChartReady] = useState(false);
  const [seedToken, setSeedToken] = useState(0);

  const streamUnsubRef = useRef(null);
  // Engine 2E isolated historical transplant state. Full Engine 11 rows are
  // retained for provenance while Lightweight Charts receives only OHLCV.
  const engine11ProvenanceRef = useRef([]);
  const engine11HistoryAbortRef = useRef(null);

  const lastUiSyncRef = useRef(0);
  const uiTimerRef = useRef(null);

  const [liveStatus, setLiveStatus] = useState("CONNECTING");
  const [historyStatus, setHistoryStatus] = useState("");
  const lastAliveRef = useRef(0);
  const liveContractHoldRef = useRef(false);
  const recentFallbackContractRef = useRef(null);
  const engine11FullSeriesRef = useRef(false); // archive plotted >25k: never re-seed from truncated UI cache
  const liveTimerRef = useRef(null);

  const drawingsEngineRef = useRef(null);
  const [drawingsUi, setDrawingsUi] = useState({
    mode: "select",
    count: 0,
    selectedId: null,
  });

  const [engine17Data, setEngine17Data] = useState(null);
  const [engine22AuthorizedWorkingStructure, setEngine22AuthorizedWorkingStructure] = useState(null);
  const [engine22CurrentWavelength, setEngine22CurrentWavelength] = useState(null);
  const [engine22WorkingNodeSnapshot, setEngine22WorkingNodeSnapshot] = useState(null);
  // Owner 12/22 08:18-08:24 AZ: the chart draws ONLY the current strategy cards (Micro / Submicro: nodes + fib lines).
  const [engine22CurrentCardChart, setEngine22CurrentCardChart] = useState(null);
  const engine22ChartNodes = useMemo(
    () => currentCardWorkingNodes(engine22WorkingNodeSnapshot, engine22CurrentCardChart),
    [engine22WorkingNodeSnapshot, engine22CurrentCardChart]);
  const [engine22HistoryReady, setEngine22HistoryReady] = useState(false);
  const [engine22HistoryRevisions, setEngine22HistoryRevisions] = useState({cursor:0,records:[]});

  const [engine17RawDebug, setEngine17RawDebug] = useState(null);
  const [chartMode, setChartMode] = useState(initialChartMode);
  const [selectedWaveDegree, setSelectedWaveDegree] = useState("minute");
  // Each degree is an independent display layer backed ONLY by the single
  // Engine22 Strategies node packet. Primary + Intermediate + Submicro are
  // owner-requested defaults; other degrees remain individually selectable.
  const [waveNodeDegrees,setWaveNodeDegrees]=useState(
    [...DEFAULT_VISIBLE_WAVE_DEGREES]);
  // Presentation only. Never modifies source prices, timestamps or trades.
  const [waveNodeStyles,setWaveNodeStyles]=useState(createDefaultWaveNodeStyles);
  const [waveNodeStatuses,setWaveNodeStatuses]=useState({});
  const handleWaveNodeStatus=React.useCallback(next=>{
    if(!next||next.stage==="OFF")return;
    setWaveNodeStatuses(prev=>{
      const old=prev[next.stage];
      const keys=["stage","mapped","total","timeframe","priceWithin","priceOutside",
        "priceUnavailable","sourceAvailable","sourceKind"];
      return old&&keys.every(key=>old[key]===next[key])
        ?prev:{...prev,[next.stage]:next};
    });
  },[]);
  const handleWaveNodeDegreeToggle=(degree,enabled)=>
    setWaveNodeDegrees(prev=>toggleVisibleWaveDegree(prev,degree,enabled));

  const selectedMode = modeNameFromChartMode(chartMode);
  const selectedStrategyId = strategyIdFromChartMode(chartMode);
  const latestPrice = bars?.length ? bars[bars.length - 1]?.close : null;

  const [state, setState] = useState({
    symbol: normalizedDefaultSymbol,
    timeframe: normalizedDefaultTimeframe,
    range: "ALL",
    disabled: false,

    showEma: true,
    ema10: true,
    ema20: true,
    ema50: true,
    ema200: true,

    volume: true,
    showSmi: false,
    smiKLength: 48,
    smiDLength: 3,
    smiEmaLength: 3,

    institutionalZonesAuto: false,
    smzShelvesAuto: false,

    fibPrimary: false,
    fibIntermediate: false,
    fibMinor: false,
    fibMinute: false,
    fibMicro: false,
    fibSubmicro: false,
    engine16SubmicroResearch: false,
    fibSubminute: false,
    fibSubmicroScenario: "option1",
    fibSubminuteScenario: "wick",

    fibPrimaryStyle: makeFibStyle("#ff5ad6", 18, 3.5, true),
    fibIntermediateStyle: makeFibStyle("#ffd54a", 18, 3.5, true),
    fibMinorStyle: makeFibStyle("#22c55e", 16, 3.0, true),
    fibMinuteStyle: makeFibStyle("#60a5fa", 14, 2.5, true),
    fibMicroStyle: makeFibStyle("#f472b6", 12, 2.0, true),
    fibSubmicroStyle: makeFibStyle("#f59e0b", 12, 2.0, true),
    fibSubminuteStyle: makeFibStyle("#38bdf8", 12, 2.0, true),

    accDistLevels: false,
    wickPaZones: false,

    engine17Overlay: false,
    engine17Timeline: false,
    engine17Badges: false,
    engine17StateOverlay: false,
    engine17Signals: false,
    engine17TriggerLine: true,
    engine17DebugPanel: false,

    engine23BehaviorCard: false,

    engine26TradeGeometryTool: false,

    engine25CompositeOverlay: false,
    engine25Timeline: false,
    // Engine 25 Volume Turn (shadow preview): OFF by default; drawn only when the flag is on.
    engine25VolumeTurn: (()=>{try{return window.localStorage?.getItem(VOLUME_TURN_STORAGE_KEY)==="on";}catch{return false;}})(),
    esMasterLine: false,
    esMasterDayLine: false,
    esMasterNoVolLine: false,
    distributionPane: false,
    esMasterStrategyTrades: false,
    missedGos: false,
    fairValueGaps: false,
    engine29CrossMarketPanel: false,
    // Engine 29 chart indicator (owner Dec 22 2026: live, in the Indicators menu).
    // Off by default; remembers the owner's last choice; ?e29chart=1 still turns it on.
    engine29ChartIndicator: typeof window !== "undefined" && (isEngine29ChartPreviewEnabled(window.location.search)
      || (() => { try { return window.localStorage?.getItem("engine29ChartIndicatorV1") === "on"; } catch { return false; } })()),
    traderViewPanel: true,

    showPremarketFibs: false,
    // Engine 1 Zone Finder (shadow) toggles: all default OFF, remembered in localStorage.
    e1ZonesCurrent: (()=>{try{return window.localStorage?.getItem("e1ZonesCurrentV1")==="on";}catch{return false;}})(),
    e1ZonesReplay: (()=>{try{return window.localStorage?.getItem("e1ZonesReplayV1")==="on";}catch{return false;}})(),
    e1ReplayMonth: (()=>{try{const v=window.localStorage?.getItem("e1ReplayMonthV1");return /^\d{4}-\d{2}$/.test(v||"")?v:"2026-11";}catch{return "2026-11";}})(),
    e1ReplayShift: (()=>{try{return window.localStorage?.getItem("e1ReplayShiftV1")==="on";}catch{return false;}})(),
    e1WatchLines: (()=>{try{return window.localStorage?.getItem("e1WatchLinesV1")==="on";}catch{return false;}})(),
    e1AirPockets: (()=>{try{return window.localStorage?.getItem("e1AirPocketsV1")==="on";}catch{return false;}})(),
  });

  // Trader View panel (Indicators menu, on by default) replaces the original engine panels.
  const showAdvancedPanels = !state.traderViewPanel;

  // Engine 11B: newest verified page for ES 5m/10m/1h/4h.
  // A missing/expired authorization uses bounded contract-identified futures
  // OHLC, NEVER the old full-history page loop.
  const [engine11RecentFallbackKey, setEngine11RecentFallbackKey] = useState("");
  const engine11RecentKey = `${state.symbol}:${state.timeframe}`;
  const fiveMinuteFeatureEnabled =
    normalizeSymbol(state.symbol) === "ES" &&
    ENGINE11_HISTORY_TIMEFRAMES.includes(state.timeframe) &&
    engine11RecentFallbackKey !== engine11RecentKey &&
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("engine11Candles") !== "0";

  if (typeof window !== "undefined") {
    window.__indicators = {
      get: () => state,
      set: (patch) => setState((s) => ({ ...s, ...patch })),
    };
  }

  const symbols = useMemo(() => SYMBOLS, []);
  const timeframes = useMemo(() => TIMEFRAMES, []);

  /* -------------------------- Mount / Resize ------------------------- */

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    setChartReady(false);

    const chart = createChart(el, {
      width: el.clientWidth,
      height: el.clientHeight,
      layout: {
        background: { color: DEFAULTS.bg },
        textColor: "#d1d5db",
        fontSize: AXIS_FONT_SIZE,
      },
      grid: {
        vertLines: { color: DEFAULTS.gridColor },
        horzLines: { color: DEFAULTS.gridColor },
      },
      rightPriceScale: {
        borderColor: DEFAULTS.border,
        scaleMargins: { top: 0.1, bottom: 0.2 },
      },
      timeScale: {
        borderColor: DEFAULTS.border,
        timeVisible: true,
        secondsVisible: state.timeframe === "1m",
        tickMarkFormatter: makeTickFormatter(state.timeframe),
      },
      localization: {
        timeFormatter: (t) => phoenixTime(t, state.timeframe === "1d"),
      },
      crosshair: { mode: 0 },
    });

    chartRef.current = chart;

    const price = chart.addCandlestickSeries({
      upColor: DEFAULTS.upColor,
      downColor: DEFAULTS.downColor,
      wickUpColor: DEFAULTS.upColor,
      wickDownColor: DEFAULTS.downColor,
      borderUpColor: DEFAULTS.upColor,
      borderDownColor: DEFAULTS.downColor,
    });

    seriesRef.current = price;

    const vol = chart.addHistogramSeries({
      priceScaleId: "",
      priceFormat: { type: "volume" },
    });

    vol.priceScale().applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
    volSeriesRef.current = vol;

    setChartReady(true);

    const markInteract = () => {
      userInteractedRef.current = true;
    };

    el.addEventListener("wheel", markInteract, { passive: true });
    el.addEventListener("mousedown", markInteract);

    const ro = new ResizeObserver(() => {
      try {
        chart.resize(el.clientWidth, el.clientHeight);
      } catch {}
    });

    ro.observe(el);
    roRef.current = ro;

    return () => {
      setChartReady(false);

      try {
        streamUnsubRef.current?.();
      } catch {}
      streamUnsubRef.current = null;

      try {
        if (uiTimerRef.current) clearTimeout(uiTimerRef.current);
      } catch {}
      uiTimerRef.current = null;

      try {
        if (liveTimerRef.current) clearInterval(liveTimerRef.current);
      } catch {}
      liveTimerRef.current = null;

      try {
        ro.disconnect();
      } catch {}

      try {
        el.removeEventListener("wheel", markInteract);
        el.removeEventListener("mousedown", markInteract);
      } catch {}

      try {
        overlayInstancesRef.current.forEach((o) => o?.destroy?.());
      } catch {}
      overlayInstancesRef.current = [];

      try {
        engine1OverlayInstancesRef.current.forEach((o) => o?.destroy?.());
      } catch {}
      engine1OverlayInstancesRef.current = [];

      try {
        drawingsEngineRef.current?.destroy?.();
      } catch {}
      drawingsEngineRef.current = null;

      try {
        chart.remove();
      } catch {}

      chartRef.current = null;
      seriesRef.current = null;
      volSeriesRef.current = null;
      ema10Ref.current = null;
      ema20Ref.current = null;
      ema50Ref.current = null;
      ema200Ref.current = null;
    };
  }, [fullScreen, state.timeframe]);

  /* ---------------------- TF / AZ format updates --------------------- */

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    const tf = state.timeframe;

    chart.applyOptions({
      timeScale: {
        tickMarkFormatter: makeTickFormatter(tf),
        secondsVisible: tf === "1m",
      },
      localization: {
        timeFormatter: (t) => phoenixTime(t, tf === "1d"),
      },
      layout: { fontSize: AXIS_FONT_SIZE },
    });

    didFitOnceRef.current = false;
    // A timeframe change is new navigation: stale prior wheel/pan intent
    // must not suppress jumping to the current candle on its recent bridge.
    userInteractedRef.current = false;
  }, [state.timeframe]);

  /* ---------------------- LIVE: status timer ---------------------- */

  useEffect(() => {
    try {
      if (liveTimerRef.current) clearInterval(liveTimerRef.current);
    } catch {}

    liveTimerRef.current = setInterval(() => {
      const now = Date.now();
      const last = lastAliveRef.current || 0;

      const connected = last > 0 && now - last <= LIVE_STALE_MS;
      if (liveContractHoldRef.current) {
        setLiveStatus(connected ? "HOLD_FEED_LIVE" : (last ? "HOLD_FEED_STALE" : "HOLD_CONNECTING"));
      } else if (!last) {
        setLiveStatus("CONNECTING");
      } else {
        setLiveStatus(connected ? "LIVE" : "STALE");
      }
    }, 1000);

    return () => {
      try {
        if (liveTimerRef.current) clearInterval(liveTimerRef.current);
      } catch {}
      liveTimerRef.current = null;
    };
  }, []);

  /* ---------------------- TURBO: UI sync helper ---------------------- */

  const forceUiSync = () => {
    if (barsRef.current.length > MAX_KEEP_BARS) {
      barsRef.current = barsRef.current.slice(-MAX_KEEP_BARS);
    }

    setBars([...barsRef.current]);
    lastUiSyncRef.current = Date.now();
  };

  const scheduleUiSync = (force = false) => {
    if (force) {
      try {
        if (uiTimerRef.current) clearTimeout(uiTimerRef.current);
      } catch {}

      uiTimerRef.current = null;
      forceUiSync();
      return;
    }

    const now = Date.now();
    const elapsed = now - (lastUiSyncRef.current || 0);

    if (elapsed >= UI_SYNC_MS) {
      forceUiSync();
      return;
    }

    if (!uiTimerRef.current) {
      const due = Math.max(50, UI_SYNC_MS - elapsed);

      uiTimerRef.current = setTimeout(() => {
        uiTimerRef.current = null;
        forceUiSync();
      }, due);
    }
  };

  // Engine 11B: normal ES 5m/10m recent-first history, with LIVE subscribed
  // independently of contract verification. No execution/overlay modification.
  useEffect(() => {
    if (!fiveMinuteFeatureEnabled || !chartReady || !seriesRef.current) return;
    let active = true;
    let stopStream = null;
    const fallbackKey = engine11RecentKey;
    const ownerKey = (() => {
      const direct = window.sessionStorage?.getItem("engine2cResearchOwnerKey");
      if (direct) return direct;
      try {
        const saved = JSON.parse(window.localStorage?.getItem("engine2cResearchOwnerAccessV1") || "null");
        return saved?.expiresAt > Date.now() && typeof saved?.key === "string" ? saved.key : null;
      } catch { return null; }
    })();

    // Owner decision 2026-12-05: the history loads with no key. A saved key is still sent if present.

    const bucketSeconds = TF_SEC[state.timeframe];
    const bufferedOneMinute = new Map(); // bounded while the first page is loading
    let expectedContract = "";
    // Contract roll (Engine 11, Dec 13 2026): the history ends on its last
    // contract. After that contract's switch time the LIVE feed is expected on
    // the next contract, and only bars at/after the switch follow the history.
    let historyContractFull = "";
    let recentContractMismatch = false;
    let rollSwitchSec = null;
    const refreshExpectedContract = () => {
      if (!historyContractFull) return;
      const exp = expectedLiveContract(historyContractFull, Date.now());
      // A mismatch seen against the old contract does not apply once the
      // switch time passes (Dec 13 2026: servers switched 3 min early).
      if (exp.code !== expectedContract) recentContractMismatch = false;
      expectedContract = exp.code;
      rollSwitchSec = exp.switchSec;
    };
    const liveBarAllowed = (b) => b.sourceContract === expectedContract &&
      (rollSwitchSec == null || Number(b.time) >= rollSwitchSec);
    const afterRoll = (bars) => rollSwitchSec == null
      ? bars : bars.filter((b) => Number(b.time) >= rollSwitchSec);
    let streamContract = "";
    let recentCatchupDone = false;
    // 4H bars can use session-specific openings, unlike UTC floor.
    let verifiedSessionOpens = [];
    const verifiedSourceBucketOHLC = new Map();

    lastAliveRef.current = 0;
    liveContractHoldRef.current = true;
    setHistoryStatus("LOADING VERIFIED RECENT HISTORY");

    const pager = createEngine115mInfiniteHistoryProof({
      frame: state.timeframe,
      chart: chartRef.current,
      priceSeries: seriesRef.current,
      volumeSeries: volSeriesRef.current,
      // Option A (owner Dec 13 2026): the just-rolled contract's candles are drawn
      // on the new contract's prices (+gap) so they line up with zones and the feed.
      // 15m / 30m are built from the stored 5m / 10m history (owner Dec 26 2026).
      fetchPage: (() => {
        const base = isEngine11AggregatedFrame(state.timeframe)
          ? createEngine11AggregatedPageFetcher(fetchEngine11ContinuousUnadjusted2020PlusPage, state.timeframe, engine11RowToLiveBar)
          : fetchEngine11ContinuousUnadjusted2020PlusPage;
        return async (args) => adjustHistoryPageForRoll(await base(args), engine11RowToLiveBar);
      })(),
      ownerKey,
      onWorkingBars: (recent) => {
        barsRef.current = recent;
        setBars(recent);
        if (window.__ENGINE11B_TEST__) {
          window.__ENGINE11B_TEST__.events.push({
            kind: "paged-setData", frame: state.timeframe,
            bars: pager.snapshot().loadedBars || recent.length,
            latestOHLCV: recent.length ? { ...recent[recent.length - 1] } : null,
            at: performance.now(),
          });
        }
      },
      onError: (error) => {
        console.error("[Engine11B recent-first history]", state.timeframe, error);
        if (pager.snapshot().started) setHistoryStatus("HISTORY PAGE ERROR · RECENT CANDLES PRESERVED");
      },
    });
    fiveMinutePagerRef.current = pager;
    if (window.__ENGINE11B_TEST__) {
      // Isolated browser acceptance only: exercise the real Lightweight Charts
      // visible-range observer with genuine verified historical pages.
      window.__ENGINE11B_TEST__.scrollOlder = () =>
        chartRef.current?.timeScale().setVisibleLogicalRange({from:0,to:60});
      window.__ENGINE11B_TEST__.pagerSnapshot = () => pager.snapshot();
      window.__ENGINE11B_TEST__.visibleRange = () =>
        chartRef.current?.timeScale().getVisibleRange?.();
    }

    const streamMatchesHistory = () => Boolean(
      !recentContractMismatch && expectedContract && streamContract &&
      expectedContract === streamContract
    );
    const updateContractStatus = () => {
      if (!active) return;
      refreshExpectedContract();
      liveContractHoldRef.current = !streamMatchesHistory();
      if (window.__ENGINE11B_TEST__) {
        window.__ENGINE11B_TEST__.events.push({
          kind: liveContractHoldRef.current ? "paged-contract-hold" : "paged-contract-match",
          frame: state.timeframe, at: performance.now(),
          expectedContract, streamContract,
        });
      }
    };
    const bucketForMinute = t => {
      if(!["4h","1d"].includes(state.timeframe)) return Math.floor(t/bucketSeconds)*bucketSeconds;
      // Do not invent session boundaries: only source-verified 4H/EOD openings.
      for(let i=verifiedSessionOpens.length-1;i>=0;i--){
        const open=verifiedSessionOpens[i];
        if(open<=t&&t<open+bucketSeconds)return open;
      }
      return null;
    };
    // A new higher-timeframe session bucket may begin after the initial OHLC bridge.
    // Resolve its opening from a NEW verified bounded source response,
    // never inventing a UTC 4H bucket across futures session gaps.
    let lastSessionRefreshAt=0;
    let sessionRefreshInFlight=false;
    const refreshSessionBoundary = async () => {
      if(!["4h","1d"].includes(state.timeframe)||sessionRefreshInFlight||
        !recentCatchupDone||!streamMatchesHistory())return;
      const now=Date.now();
      if(now-lastSessionRefreshAt<15000)return;
      lastSessionRefreshAt=now;
      sessionRefreshInFlight=true;
      try{
        const latest=await getFuturesRecentOHLCWithIdentity("ES",state.timeframe,200);
        if(!active)return;
        if(latest.resolvedSymbol!==expectedContract){
          recentContractMismatch=true;
          updateContractStatus();
          setHistoryStatus("CURRENT CANDLES ON HOLD · FUTURES CONTRACT MISMATCH");
          return;
        }
        const latestBars=afterRoll(latest.bars);
        verifiedSessionOpens=[...new Set(latestBars
          .map(b=>Number(b.time)).filter(Number.isFinite))].sort((a,b)=>a-b);
        for(const b of latestBars)verifiedSourceBucketOHLC.set(Number(b.time),b);
        pager.appendVerifiedRecent(latestBars,{contractVerified:true});
        for(const b of [...bufferedOneMinute.values()].sort((a,b)=>a.time-b.time)){
          if(liveBarAllowed(b))consumeMinute(b);
        }
      }catch(err){
        if(active)console.warn("[Engine11B] optional 4h boundary refresh",err);
      }finally{sessionRefreshInFlight=false;}
    };
    const consumeMinute = (oneMin) => {
      // Compatible LIVE bars must be painted as soon as the first immutable
      // page is ready. Never wait for the optional recent OHLC bridge.
      if (!streamMatchesHistory() || !pager.snapshot().started) return;
      const t = Number(oneMin.time);
      if (!Number.isFinite(t)) return;
      if (rollSwitchSec != null && t < rollSwitchSec) return;
      const bucket = bucketForMinute(t);
      if(!Number.isFinite(bucket)){
        void refreshSessionBoundary();
        return;
      }
      if(bucket <= pager.snapshot().archiveLastTime)return;
      const group = Array.from(bufferedOneMinute.values())
        .filter(b => liveBarAllowed(b) &&
          bucketForMinute(b.time) === bucket)
        .sort((a, b) => a.time - b.time);
      if (!group.length) return;
      const arrivalAt = Number(oneMin.__arrivalAt || performance.now());
      // Higher-frame current OHLC already includes earlier minutes in the
      // forming bar. Preserve its source-backed opening, extremes and volume.
      // Do not overwrite a full-hour/4h volume with only 1 minute of volume.
      const baseline = ["15m","30m","1h","4h","1d"].includes(state.timeframe)
        ? verifiedSourceBucketOHLC.get(bucket) : null;
      const accepted = pager.updateLive({
        time: bucket,
        open: baseline?.open ?? group[0].open,
        high: Math.max(baseline?.high ?? -Infinity,...group.map(b => b.high)),
        low: Math.min(baseline?.low ?? Infinity,...group.map(b => b.low)),
        close: group[group.length - 1].close,
        // This conservative nondecreasing lower bound avoids double counting
        // overlapping cumulative minute source volume.
        volume: Math.max(Number(baseline?.volume||0),
          group.reduce((sum, b) => sum + Number(b.volume || 0), 0)),
      }, {contractVerified:true});
      if (accepted && window.__ENGINE11B_TEST__) {
        window.__ENGINE11B_TEST__.events.push({
          kind: "paged-live-update", frame: state.timeframe,
          at: performance.now(), bucket,
          receiveToChartMs: performance.now() - arrivalAt,
          candleStartAgeMs: Date.now() - bucket * 1000,
          recentCatchupDone,
        });
      }
    };
    const receiveMinute = (oneMin) => {
      if (!active) return;
      const receivedAt = performance.now();
      const code = String(oneMin?.sourceContract || "").toUpperCase();
      if (code) streamContract = code;
      updateContractStatus();
      const t = Number(oneMin.time);
      if (!Number.isFinite(t) || !code) return;
      // Retain a bounded sample even before archive identity is available.
      // Recheck contract before presentation and during replay.
      bufferedOneMinute.set(t, {...oneMin, sourceContract:code, __arrivalAt:receivedAt});
      for (const key of bufferedOneMinute.keys()) {
        if (key < t - Math.max(bucketSeconds, 1200)) bufferedOneMinute.delete(key);
      }
      while (bufferedOneMinute.size > 30) {
        bufferedOneMinute.delete(bufferedOneMinute.keys().next().value);
      }
      consumeMinute({...oneMin, sourceContract:code, __arrivalAt:receivedAt});
    };

    // Subscribe immediately. An unavailable identity must not disable the feed.
    stopStream = subscribeStream("ES", "1m", receiveMinute, (msg) => {
      if (!active) return;
      lastAliveRef.current = Date.now();
      if (typeof msg?.resolvedSymbol === "string") {
        streamContract = msg.resolvedSymbol.toUpperCase();
        updateContractStatus();
      }
    });

    void (async () => {
      const loaded = await pager.start();
      if (!active) return;
      if (!loaded) {
        setHistoryStatus("RECENT FUTURES FALLBACK · PRIVATE HISTORY UNAVAILABLE");
        setEngine11RecentFallbackKey(fallbackKey);
        return;
      }
      historyContractFull = String(pager.snapshot().terminalContract || "");
      updateContractStatus();
      setHistoryStatus("ENGINE11 VERIFIED HISTORY · FETCHING CURRENT CANDLES");
      const initialCount = pager.snapshot().loadedBars;
      const visibleCount = Math.min(160, initialCount);
      chartRef.current?.timeScale().setVisibleLogicalRange({
        from: Math.max(0, initialCount - visibleCount),
        to: Math.max(0, initialCount - 1),
      });
      setSeedToken(x => x + 1);
      // The source contract is now verified. Flush compatible streaming bars
      // immediately; do not let a slow/failed recent-history HTTP request
      // stall the currently forming candle.
      for (const bar of [...bufferedOneMinute.values()].sort((a,b) => a.time - b.time)) {
        if (liveBarAllowed(bar)) consumeMinute(bar);
      }
      try {
        // The immutable archive ends on its last publication date. A single
        // bounded 5m/10m futures response bridges to the current session.
        // Never download the entire Engine11 archive or alter its OHLCV.
        const recent = await getFuturesRecentOHLCWithIdentity("ES", state.timeframe, 1500);
        if (!active) return;
        if (!expectedContract || recent.resolvedSymbol !== expectedContract) {
          recentContractMismatch = true;
          updateContractStatus();
          setHistoryStatus("CURRENT CANDLES ON HOLD · FUTURES CONTRACT MISMATCH");
          if (window.__ENGINE11B_TEST__) {
            window.__ENGINE11B_TEST__.events.push({
              kind:"recent-contract-hold",frame:state.timeframe,
              expectedContract,receivedContract:recent.resolvedSymbol,
            });
          }
        } else {
          const recentBars = afterRoll(recent.bars);
          if(["15m","30m","1h","4h","1d"].includes(state.timeframe)){
            for(const b of recentBars)verifiedSourceBucketOHLC.set(Number(b.time),b);
          }
          if(["4h","1d"].includes(state.timeframe)){
            verifiedSessionOpens=[...new Set(recentBars
              .map(b=>Number(b.time)).filter(Number.isFinite))].sort((a,b)=>a-b);
          }
          const added = pager.appendVerifiedRecent(recentBars, {contractVerified:true});
          if (added > 0 && !userInteractedRef.current) {
            chartRef.current?.timeScale().scrollToRealTime();
          }
          if(["4h","1d"].includes(state.timeframe)){
            for(const b of [...bufferedOneMinute.values()].sort((a,b)=>a.time-b.time)){
              if(liveBarAllowed(b))consumeMinute(b);
            }
          }
          const rollNote = rollSwitchSec != null
            ? ` · ROLLED ${historyContractFull.replace(/^ES([HMUZ])\d{3}(\d)$/, "ES$1$2")} → ${expectedContract}` : "";
          setHistoryStatus((added > 0
            ? "ENGINE11 HISTORY + CURRENT FUTURES · LIVE STREAM"
            : "ENGINE11 VERIFIED HISTORY · NO NEWER FUTURES CANDLES") + rollNote);
          if (window.__ENGINE11B_TEST__) {
            window.__ENGINE11B_TEST__.events.push({
              kind:"recent-catchup",frame:state.timeframe,
              added, latestTime:pager.snapshot().latestTime,
              expectedContract,receivedContract:recent.resolvedSymbol,
              at:performance.now(),
            });
          }
        }
      } catch (error) {
        if (!active) return;
        // Keep verified history visible if fresh market OHLC is unavailable.
        // Failure to retrieve optional recent OHLC is not evidence of a
        // physical contract mismatch; preserve verified LIVE presentation.
        setHistoryStatus("ENGINE11 HISTORY VISIBLE · CURRENT CANDLES UNAVAILABLE");
        console.warn("[Engine11B] current futures catch-up unavailable", error);
      } finally {
        if (active) {
          recentCatchupDone = true;
          // A racing stream candle may have arrived while the bridge was
          // merging. Its newer timestamp remains authoritative.
          for (const bar of [...bufferedOneMinute.values()].sort((a,b) => a.time - b.time)) {
            if (liveBarAllowed(bar)) consumeMinute(bar);
          }
        }
      }
    })();

    return () => {
      active = false;
      stopStream?.();
      pager.destroy();
      liveContractHoldRef.current = false;
      if (fiveMinutePagerRef.current === pager) fiveMinutePagerRef.current = null;
    };
  }, [chartReady, fiveMinuteFeatureEnabled, state.symbol, state.timeframe, engine11RecentKey]);

  /* ==================== Effect A: Fetch + Seed Series ==================== */

  useEffect(() => {
    if (fiveMinuteFeatureEnabled) return;
    let cancelled = false;

    async function seedSeries() {
      setState((s) => ({ ...s, disabled: true }));

      try {
        const limit = seedLimitFor(state.timeframe);
        const boundedRecentFallback =
          normalizeSymbol(state.symbol) === "ES" &&
          ENGINE11_HISTORY_TIMEFRAMES.includes(state.timeframe) &&
          engine11RecentFallbackKey === engine11RecentKey;
        const useEngine11 =
          !boundedRecentFallback &&
          normalizeSymbol(state.symbol) === "ES" &&
          ENGINE11_HISTORY_TIMEFRAMES.includes(state.timeframe) &&
          typeof window !== "undefined" &&
          new URLSearchParams(window.location.search).get("engine11Candles") !== "0";

        let seed;
        if (boundedRecentFallback) {
          // One contract-identified, bounded recent response. No archive loop.
          const recent = await getFuturesRecentOHLCWithIdentity(state.symbol, state.timeframe, 1500);
          if (cancelled) return;
          seed = recent.bars;
          recentFallbackContractRef.current = recent.resolvedSymbol;
          liveContractHoldRef.current = true;
          setHistoryStatus("RECENT FUTURES · LIMITED HISTORY (ENGINE11 UNAVAILABLE)");
          engine11ProvenanceRef.current = [];
        } else if (useEngine11) {
          // Isolated acceptance mode only. Never embed the owner key in code.
          // Reuse the already-approved research browser authorization.
          let accessKey =
            window.sessionStorage?.getItem("engine2cResearchOwnerKey") || "";
          if (!accessKey) {
            try {
              const saved = JSON.parse(
                window.localStorage?.getItem("engine2cResearchOwnerAccessV1") || "null"
              );
              if (
                saved?.expiresAt > Date.now() &&
                typeof saved.key === "string" &&
                saved.key
              ) {
                accessKey = saved.key;
                window.sessionStorage?.setItem("engine2cResearchOwnerKey", accessKey);
              }
            } catch {}
          }
          engine11HistoryAbortRef.current?.abort?.();
          const controller = new AbortController();
          engine11HistoryAbortRef.current = controller;
          let historical;
          let loadedFullHistory = false;
          try {
            historical = await fetchEngine11ContinuousUnadjusted2020PlusAll({
              frame: state.timeframe,
              accessKey,
              signal: controller.signal,
              includeProvenance: false,
            });
            loadedFullHistory = true;
            console.log("[RowChart] Engine11 2020plus history loaded", {
              frame: state.timeframe,
              pages: historical.pages,
              rows: historical.rows,
              firstTime: historical.firstTime,
              lastTime: historical.lastTime,
            });
          } catch (expandedError) {
            console.warn(
              "[RowChart] Engine11 2020plus unavailable; using legacy history",
              expandedError
            );
            try {
              historical = await fetchEngine11ContinuousUnadjustedPage({
                frame: state.timeframe,
                accessKey,
                signal: controller.signal,
              });
            } catch (legacyError) {
              console.warn(
                "[RowChart] Engine11 legacy unavailable; using normal OHLC seed",
                legacyError
              );
              historical = null;
            }
          }

          if (historical) {
            seed = historical.bars;
            engine11ProvenanceRef.current = historical.provenanceRows || [];
          } else {
            seed = await getOHLC(state.symbol, state.timeframe, limit);
            engine11ProvenanceRef.current = [];
          }

          // Keep the full historical series in Lightweight Charts, while the
          // React/overlay working set stays bounded for live updates.
          if (loadedFullHistory) {
            engine11ProvenanceRef.current = [];
          }
        } else {
          seed = await getOHLC(state.symbol, state.timeframe, limit);
          engine11ProvenanceRef.current = [];
        }

        if (cancelled) return;

        const asc = (Array.isArray(seed) ? seed : [])
          .map((b) => ({
            ...b,
            time: b.time > 1e12 ? Math.floor(b.time / 1000) : b.time,
          }))
          .sort((a, b) => a.time - b.time);

        const fullEngine11History =
          useEngine11 && asc.length > MAX_KEEP_BARS;
        engine11FullSeriesRef.current = fullEngine11History;
        fullCandleTimeIndexRef.current = fullEngine11History
          ? {frame:state.timeframe,bars:asc.map(b=>({time:b.time}))}
          : null;
        barsRef.current = fullEngine11History
          ? asc.slice(-MAX_KEEP_BARS)
          : asc;

        seriesRef.current?.setData(
          asc.map((b) => ({
            time: b.time,
            open: b.open,
            high: b.high,
            low: b.low,
            close: b.close,
          }))
        );
        if (typeof window !== "undefined" && window.__ENGINE11B_TEST__) {
          window.__ENGINE11B_TEST__.events.push({
            kind: "standard-setData", frame: state.timeframe,
            bars: asc.length, at: performance.now(),
          });
        }

        if (volSeriesRef.current) {
          if (state.volume) {
            volSeriesRef.current.applyOptions({ visible: true });
            volSeriesRef.current.setData(
              asc.map((b) => ({
                time: b.time,
                value: Number(b.volume || 0),
                color: b.close >= b.open ? DEFAULTS.volUp : DEFAULTS.volDown,
              }))
            );
          } else {
            volSeriesRef.current.applyOptions({ visible: false });
            volSeriesRef.current.setData([]);
          }
        }

        setBars([...barsRef.current]);
        lastUiSyncRef.current = Date.now();
        setSeedToken((x) => x + 1);

        const chart = chartRef.current;

        if (
          chart &&
          state.range === "ALL" &&
          !didFitOnceRef.current &&
          !userInteractedRef.current
        ) {
          chart.timeScale().fitContent();
          didFitOnceRef.current = true;
        }
      } catch (e) {
        fullCandleTimeIndexRef.current = null;
        engine11FullSeriesRef.current = false;
        console.error("[RowChart] seed error:", e);
        barsRef.current = [];
        setBars([]);
        if (normalizeSymbol(state.symbol) === "ES" && ENGINE11_HISTORY_TIMEFRAMES.includes(state.timeframe)) {
          setHistoryStatus("HISTORY UNAVAILABLE · CHECK DATA SOURCE");
        }
      } finally {
        if (!cancelled) {
          setState((s) => ({ ...s, disabled: false }));
        }
      }
    }

    seedSeries();

    return () => {
      cancelled = true;
      try { engine11HistoryAbortRef.current?.abort?.(); } catch {}
      engine11HistoryAbortRef.current = null;
    };
  }, [state.symbol, state.timeframe, state.range, state.volume,
      fiveMinuteFeatureEnabled, engine11RecentFallbackKey, engine11RecentKey]);

  /* ==================== Effect B: SNAPSHOT TRUTH FETCH ==================== */

  useEffect(() => {
    let cancelled = false;
    let timer = null;

    async function load() {
      try {
        const snap = await getDashboardSnapshot(state.symbol);
        if (cancelled) return;

        setEngine17Data(
          mapSnapshotToEngine17Overlay(snap, selectedStrategyId, chartMode)
        );
        const engine22WaveStrategy =
          snap?.strategies?.["intraday_scalp@10m"]?.engine22WaveStrategy || null;
        setEngine22AuthorizedWorkingStructure(
          engine22WaveStrategy?.authorizedWorkingStructure || null
        );
        setEngine22CurrentWavelength(engine22WaveStrategy?.currentWavelength || null);
        // SAME Strategies-card Engine22 source; hash de-duplicates routine
        // 15s snapshot refreshes. Do not trigger candle series resets.
        const nodes=engine22WaveStrategy?.workingWaveNodes;
        // Never retain old Micro/Submicro anchors after Engine22 becomes
        // unavailable or rejects a packet; fail closed instead of displaying
        // stale last-known source coordinates as if they were current.
        setEngine22WorkingNodeSnapshot(prev=>
          !nodes?.available || nodes?.schema!=="engine22.workingWaveNodes.v1" ||
          nodes?.authority!=="ENGINE22" ? null :
          waveNodeFeedChanged(prev,nodes)?nodes:prev);
        const cardChart=engine22WaveStrategy?.currentCardChart;
        setEngine22CurrentCardChart(prev=>!validCurrentCardChart(cardChart)?null:
          prev?.fingerprint===cardChart.fingerprint?prev:cardChart);
        setEngine22HistoryReady(engine22HistoryAvailableFromSnapshot(snap));

      } catch (err) {
        if (cancelled) return;

        console.error("[RowChart] dashboard-snapshot error:", err);
        setEngine17Data({
          ok: false,
          error: "SNAPSHOT_FETCH_FAILED",
          detail: err?.message || String(err),
        });
        setEngine22AuthorizedWorkingStructure(null);
        setEngine22CurrentWavelength(null);
        setEngine22WorkingNodeSnapshot(null);
        setEngine22CurrentCardChart(null);
        setEngine22HistoryReady(false);

      }

      if (showDebug || state.engine17DebugPanel || state.showPremarketFibs) {
        try {
          const raw = await getMorningFibDebug(state.symbol, state.timeframe);
          if (!cancelled) setEngine17RawDebug(raw);
        } catch (err) {
          if (!cancelled) {
            setEngine17RawDebug({
              ok: false,
              error: err?.message || String(err),
            });
          }
        }
      } else {
        setEngine17RawDebug(null);
      }
    }

    load();
    timer = setInterval(load, SNAPSHOT_POLL_MS);

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, [
    state.symbol,
    state.timeframe,
    state.engine17DebugPanel,
    state.showPremarketFibs,
    showDebug,
    selectedStrategyId,
    chartMode,
  ]);

  /* ============ Engine 1: Stable Location Overlays (isolated) ============ */

  useEffect(() => {
    if (!chartRef.current || !seriesRef.current || barsRef.current.length === 0) {
      return;
    }

    try {
      engine1OverlayInstancesRef.current.forEach((o) => o?.destroy?.());
    } catch {}
    engine1OverlayInstancesRef.current = [];

    const regEngine1 = (inst) =>
      inst && engine1OverlayInstancesRef.current.push(inst);

    if (state.institutionalZonesAuto) {
      regEngine1(
        attachOverlay(SMZLevelsOverlay, {
          chart: chartRef.current,
          priceSeries: seriesRef.current,
          chartContainer: containerRef.current,
          timeframe: state.timeframe,
          symbol: state.symbol,
        })
      );

      regEngine1(
        attachOverlay(SMZNegotiatedOverlay, {
          chart: chartRef.current,
          priceSeries: seriesRef.current,
          chartContainer: containerRef.current,
          timeframe: state.timeframe,
          symbol: state.symbol,
        })
      );
    }

    if (state.smzShelvesAuto) {
      regEngine1(
        attachOverlay(SMZShelvesOverlay, {
          chart: chartRef.current,
          priceSeries: seriesRef.current,
          chartContainer: containerRef.current,
          timeframe: state.timeframe,
          symbol: state.symbol,
        })
      );
    }

    try {
      engine1OverlayInstancesRef.current.forEach((o) =>
        o?.seed?.(barsRef.current)
      );
    } catch {}

    return () => {
      try {
        engine1OverlayInstancesRef.current.forEach((o) => o?.destroy?.());
      } catch {}
      engine1OverlayInstancesRef.current = [];
    };
  }, [
    state.institutionalZonesAuto,
    state.smzShelvesAuto,
    state.timeframe,
    state.symbol,
  ]);

  // Engine22 append-only node revision catch-up is strictly optional and
  // independent of Engine11 candle series. The backend must explicitly
  // advertise an authorized durable history feed before any request occurs.
  useEffect(()=>{
    if(!engine22HistoryReady || normalizeSymbol(state.symbol)!=="ES")return;
    const ownerAccessKey=()=>{
      try{
        const direct=window.sessionStorage?.getItem("engine2cResearchOwnerKey");
        if(direct)return direct;
        const saved=JSON.parse(window.localStorage?.getItem("engine2cResearchOwnerAccessV1") || "null");
        return saved?.expiresAt>Date.now()&&typeof saved?.key==="string"?saved.key:null;
      }catch{return null;}
    };
    let disposed=false;
    const controller=new AbortController();
    const reader=createEngine22RevisionHistoryReader({
      getPage:({afterRevision,limit})=>fetchOwnerWaveHistoryPage({
        afterRevision,limit,ownerKey:ownerAccessKey(),signal:controller.signal,
      }),
      onUpdate:next=>{if(!disposed)setEngine22HistoryRevisions(next);}
    });
    const catchUp=()=>reader.catchUp().catch(error=>{
      if(!disposed)console.warn("[Engine22 wave history] read unavailable",
        error?.message||String(error));
    });
    catchUp();
    const timer=setInterval(()=>{if(!document.hidden)catchUp();},30000);
    const onFocus=()=>{if(!document.hidden)catchUp();};
    document.addEventListener("visibilitychange",onFocus);
    return()=>{
      disposed=true;controller.abort();reader.close();clearInterval(timer);
      document.removeEventListener("visibilitychange",onFocus);
    };
  },[engine22HistoryReady,state.symbol]);

  /* =================== Effect C: Attach/Seed Overlays =================== */

  useEffect(() => {
    if (!chartRef.current || !seriesRef.current || barsRef.current.length === 0) {
      return;
    }

    try {
      overlayInstancesRef.current.forEach((o) => o?.destroy?.());
    } catch {}

    overlayInstancesRef.current = [];

    const reg = (inst) => inst && overlayInstancesRef.current.push(inst);

    const isES = normalizeSymbol(state.symbol) === "ES";

    if (isES) {
      // Engine 11 (owner Dec 16 2026): mark where the chart joins two contracts.
      reg(attachOverlay(EsRollLineOverlay, {
        chart: chartRef.current,
        priceSeries: seriesRef.current,
        chartContainer: containerRef.current,
      }));
      // Micro / Submicro fib lines = exactly the current card's levels (owner 12/22); no November / older source.
      const packet = withCurrentCardFibs(normalizeEngine22FibPacket({
        authorizedWorkingStructure: engine22AuthorizedWorkingStructure,
        currentWavelength: engine22CurrentWavelength,
        workingWaveNodes: engine22WorkingNodeSnapshot,
      }, {submicro:state.fibSubmicroScenario,subminute:state.fibSubminuteScenario}), engine22CurrentCardChart);
      reg(attachOverlay(Engine22FibLayersOverlay, {
        chart: chartRef.current,
        priceSeries: seriesRef.current,
        chartContainer: containerRef.current,
        packet,
        // Primary-only stage controls owner dots, not Fib/manual connectors.
        // Fib horizontal levels remain independently toggleable.
        waveStage: "OFF",
        toggles: {
          primary: state.fibPrimary,
          intermediate: state.fibIntermediate,
          minor: state.fibMinor,
          minute: state.fibMinute,
          micro: state.fibMicro,
          submicro: state.fibSubmicro,
          subminute: state.fibSubminute,
        },
        styles: {
          primary: state.fibPrimaryStyle,
          intermediate: state.fibIntermediateStyle,
          minor: state.fibMinorStyle,
          minute: state.fibMinuteStyle,
          micro: state.fibMicroStyle,
          submicro: state.fibSubmicroStyle,
          subminute: state.fibSubminuteStyle,
        },
      }));
    } else {
      for (const [degree, enabled, style, tf] of [
        ["primary", state.fibPrimary, state.fibPrimaryStyle, "1d"],
        ["intermediate", state.fibIntermediate, state.fibIntermediateStyle, "1h"],
        ["minor", state.fibMinor, state.fibMinorStyle, "1h"],
        ["minute", state.fibMinute, state.fibMinuteStyle, "10m"],
        ["micro", state.fibMicro, state.fibMicroStyle, "10m"],
        ["submicro", state.fibSubmicro, state.fibSubmicroStyle, "10m"],
        ["subminute", state.fibSubminute, state.fibSubminuteStyle, "10m"],
      ]) {
        if (enabled) reg(attachOverlay(FibLevelsOverlay, {
          chart: chartRef.current,
          priceSeries: seriesRef.current,
          chartContainer: containerRef.current,
          enabled: true, symbol: state.symbol, degree, tf, style,
        }));
      }
    }

    if (state.showPremarketFibs) {
      reg(
        attachOverlay(PremarketFibOverlay, {
          chart: chartRef.current,
          priceSeries: seriesRef.current,
          chartContainer: containerRef.current,
          enabled: true,
          symbol: state.symbol,
          tf: state.timeframe,
        })
      );
    }

    // Engine 17 chart overlay is retired.
    // IMPORTANT: do not attach it here; Engine 1 canvases must not be
    // destroyed/recreated when dashboard snapshot data refreshes.

    try {
      overlayInstancesRef.current.forEach((o) => o?.seed?.(barsRef.current));
    } catch {}
  }, [
    seedToken,
    state.institutionalZonesAuto,
    state.smzShelvesAuto,
    state.fibPrimary,
    state.fibIntermediate,
    state.fibMinor,
    state.fibMinute,
    state.fibMicro,
    state.fibSubmicro,
    state.fibSubminute,
    state.fibSubmicroScenario,
    state.fibSubminuteScenario,
    state.fibPrimaryStyle,
    state.fibIntermediateStyle,
    state.fibMinorStyle,
    engine22AuthorizedWorkingStructure,
    engine22CurrentWavelength,
    engine22WorkingNodeSnapshot,
    engine22CurrentCardChart,
    state.fibMinuteStyle,
    state.fibMicroStyle,
    state.fibSubmicroStyle,
    state.fibSubminuteStyle,
    state.showPremarketFibs,
    state.timeframe,
    state.symbol,
    showDebug,
  ]);

  /* =================== Drawings Engine (ONE TIME) =================== */

  useEffect(() => {
    if (!chartReady) return;

    const chart = chartRef.current;
    const priceSeries = seriesRef.current;
    const hostEl = chartWrapRef.current;

    if (!chart || !priceSeries || !hostEl) return;

    try {
      drawingsEngineRef.current?.destroy?.();
    } catch {}

    drawingsEngineRef.current = null;

    drawingsEngineRef.current = createDrawingsEngine({
      chart,
      priceSeries,
      hostEl,
      symbol: state.symbol,
      tf: state.timeframe,
      onState: (s) => setDrawingsUi((prev) => ({ ...prev, ...s })),
    });

    return () => {
      try {
        drawingsEngineRef.current?.destroy?.();
      } catch {}
      drawingsEngineRef.current = null;
    };
  }, [chartReady]);

  useEffect(() => {
    drawingsEngineRef.current?.setContext?.({
      symbol: state.symbol,
      tf: state.timeframe,
    });
  }, [state.symbol, state.timeframe]);

  /* =================== Effect D: LIVE STREAM =================== */

  useEffect(() => {
    if (!chartReady || !seriesRef.current || fiveMinuteFeatureEnabled) return;

    lastAliveRef.current = 0;
    setLiveStatus("CONNECTING");

    try {
      streamUnsubRef.current?.();
    } catch {}

    streamUnsubRef.current = null;

    const tfSec = TF_SEC[state.timeframe] ?? TF_SEC["10m"];
    const floorToBucket = (tSec) => Math.floor(tSec / tfSec) * tfSec;

    let isCurrent = true;
    let backfillRunning = false;
    let lastBackfillAt = 0;

    // For higher timeframes, rebuild the active bucket from unique 1m bars.
    // This prevents repeated live updates from double-counting volume.
    const liveOneMinByTime = new Map();

    function normalizeChartBars(input) {
      return (Array.isArray(input) ? input : [])
        .filter(Boolean)
        .map((b) => ({
          time: Number(b.time > 1e12 ? Math.floor(b.time / 1000) : b.time),
          open: Number(b.open),
          high: Number(b.high),
          low: Number(b.low),
          close: Number(b.close),
          volume: Number(b.volume || 0),
        }))
        .filter(
          (b) =>
            Number.isFinite(b.time) &&
            Number.isFinite(b.open) &&
            Number.isFinite(b.high) &&
            Number.isFinite(b.low) &&
            Number.isFinite(b.close)
        )
        .sort((a, b) => a.time - b.time);
    }

    function mergeBars(existing, incoming) {
      const map = new Map();

      for (const b of normalizeChartBars(existing)) {
        map.set(b.time, b);
      }

      for (const b of normalizeChartBars(incoming)) {
        map.set(b.time, b);
      }

      return Array.from(map.values()).sort((a, b) => a.time - b.time);
    }

    function setFullSeries(nextBars) {
      // The displayed archive must never be reconstructed from a truncated
      // barsRef UI cache (PR #164 regression). Paged ES 5m/10m uses its own
      // history-preserving pager and never takes this normal-backfill path.
      if (mustPreserveEngine11HistoricalSeries({
        fullEngine11Loaded:engine11FullSeriesRef.current,
        activeEngine11Pager:Boolean(fiveMinutePagerRef.current),
      })) return;
      const clean = normalizeChartBars(nextBars).slice(-MAX_KEEP_BARS);

      barsRef.current = clean;

      seriesRef.current?.setData(
        clean.map((b) => ({
          time: b.time,
          open: b.open,
          high: b.high,
          low: b.low,
          close: b.close,
        }))
      );

      if (volSeriesRef.current) {
        if (state.volume) {
          volSeriesRef.current.applyOptions({ visible: true });
          volSeriesRef.current.setData(
            clean.map((b) => ({
              time: b.time,
              value: Number(b.volume || 0),
              color: b.close >= b.open ? DEFAULTS.volUp : DEFAULTS.volDown,
            }))
          );
        } else {
          volSeriesRef.current.applyOptions({ visible: false });
          volSeriesRef.current.setData([]);
        }
      }

      setBars(clean);
      lastUiSyncRef.current = Date.now();
      setSeedToken((x) => x + 1);
    }

    async function backfillMissingHistoryIfNeeded(liveTimeSec) {
      if (!isCurrent) return;
      if (mustPreserveEngine11HistoricalSeries({
        fullEngine11Loaded:engine11FullSeriesRef.current,
        activeEngine11Pager:Boolean(fiveMinutePagerRef.current),
      })) return;
      if (!isFuturesLikeSymbol(state.symbol)) return;
      if (backfillRunning) return;

      const last = barsRef.current[barsRef.current.length - 1] || null;
      if (!last?.time) return;

      const liveBucket =
        tfSec === TF_SEC["1m"] ? liveTimeSec : floorToBucket(liveTimeSec);

      const gapSec = liveBucket - Number(last.time);

      // Only backfill if the live candle jumps more than 2 chart candles
      // beyond the last historical candle.
      if (gapSec <= tfSec * 2) return;

      const now = Date.now();
      if (now - lastBackfillAt < 15_000) return;

      backfillRunning = true;
      lastBackfillAt = now;

      try {
        const backfillLimit =
          state.timeframe === "1m"
            ? 500
            : state.timeframe === "5m" || state.timeframe === "10m"
              ? 300
              : 200;

        const boundedFallback =
          normalizeSymbol(state.symbol) === "ES" &&
          ENGINE11_HISTORY_TIMEFRAMES.includes(state.timeframe) &&
          engine11RecentFallbackKey === engine11RecentKey;
        const recent = boundedFallback
          ? await getFuturesRecentOHLCWithIdentity(state.symbol, state.timeframe, backfillLimit)
          : null;
        if (boundedFallback &&
            (!recentFallbackContractRef.current ||
             recent.resolvedSymbol !== recentFallbackContractRef.current)) {
          liveContractHoldRef.current = true;
          return;
        }
        const latest = boundedFallback
          ? recent.bars
          : await getOHLC(state.symbol, state.timeframe, backfillLimit);

        if (!isCurrent) return;
        if (mustPreserveEngine11HistoricalSeries({
        fullEngine11Loaded:engine11FullSeriesRef.current,
        activeEngine11Pager:Boolean(fiveMinutePagerRef.current),
      })) return;
        // History cannot overwrite a newer LIVE close/volume delivered while
        // this request was pending. Merge on the latest current working cache
        // at completion, preferring LIVE on timestamp collisions.
        const merged = mergeBars(latest, barsRef.current);
        setFullSeries(merged);

        console.log("[RowChart] futures gap backfilled", {
          symbol: state.symbol,
          timeframe: state.timeframe,
          lastHistoricalTime: last.time,
          liveBucket,
          gapSec,
          fetched: Array.isArray(latest) ? latest.length : 0,
          merged: merged.length,
        });
      } catch (err) {
        console.error("[RowChart] futures gap backfill failed:", err);
      } finally {
        backfillRunning = false;
      }
    }

    function upsertChartBar(bar, forceSync = false) {
      const prev = barsRef.current[barsRef.current.length - 1];

      if (!prev || bar.time > prev.time) {
        barsRef.current = [...barsRef.current, bar].slice(-MAX_KEEP_BARS);
        scheduleUiSync(true);
        return;
      }

      if (bar.time === prev.time) {
        const next = [...barsRef.current];
        next[next.length - 1] = bar;
        barsRef.current = next;
        scheduleUiSync(forceSync);
      }
    }

    function updateVisibleBar(bar) {
      if (typeof window !== "undefined" && window.__ENGINE11B_TEST__) {
        window.__ENGINE11B_TEST__.events.push({
          kind: "standard-live-update", frame: state.timeframe,
          at: performance.now(), bucket: bar.time,
        });
      }
      seriesRef.current?.update({
        time: bar.time,
        open: bar.open,
        high: bar.high,
        low: bar.low,
        close: bar.close,
      });

      if (state.volume && volSeriesRef.current) {
        volSeriesRef.current.update({
          time: bar.time,
          value: Number(bar.volume || 0),
          color: bar.close >= bar.open ? DEFAULTS.volUp : DEFAULTS.volDown,
        });
      }

      try {
        overlayInstancesRef.current.forEach((o) => o?.update?.(bar));
      } catch {}
    }

    function buildBucketBar(bucketStart) {
      const bucketEnd = bucketStart + tfSec;

      const oneMins = Array.from(liveOneMinByTime.values())
        .filter((b) => b.time >= bucketStart && b.time < bucketEnd)
        .sort((a, b) => a.time - b.time);

      const existing = barsRef.current.find((b) => Number(b.time) === bucketStart);

      if (!oneMins.length && !existing) return null;

      if (!oneMins.length && existing) return existing;

      const first = existing || oneMins[0];
      const last = oneMins[oneMins.length - 1] || existing;

      const highs = oneMins.map((b) => Number(b.high));
      const lows = oneMins.map((b) => Number(b.low));

      if (existing) {
        highs.push(Number(existing.high));
        lows.push(Number(existing.low));
      }

      const liveVolume = oneMins.reduce(
        (sum, b) => sum + Number(b.volume || 0),
        0
      );

      return {
        time: bucketStart,
        open: Number(first.open),
        high: Math.max(...highs),
        low: Math.min(...lows),
        close: Number(last.close),
        volume: existing
          ? Math.max(Number(existing.volume || 0), liveVolume)
          : liveVolume,
      };
    }

    const onAlive = (msg) => {
      if (!isCurrent) return;
      lastAliveRef.current = Date.now();
      const boundedFallback =
        normalizeSymbol(state.symbol) === "ES" &&
        ENGINE11_HISTORY_TIMEFRAMES.includes(state.timeframe) &&
        engine11RecentFallbackKey === engine11RecentKey;
      if (boundedFallback && msg?.resolvedSymbol) {
        liveContractHoldRef.current =
          !recentFallbackContractRef.current ||
          msg.resolvedSymbol.toUpperCase() !== recentFallbackContractRef.current;
      }
    };

    const unsub = subscribeStream(
      state.symbol,
      LIVE_TF,
      async (oneMin) => {
        if (!isCurrent) return;
        const boundedFallback =
          normalizeSymbol(state.symbol) === "ES" &&
          ENGINE11_HISTORY_TIMEFRAMES.includes(state.timeframe) &&
          engine11RecentFallbackKey === engine11RecentKey;
        if (boundedFallback &&
            (!recentFallbackContractRef.current ||
             oneMin.sourceContract !== recentFallbackContractRef.current)) {
          liveContractHoldRef.current = true;
          return;
        }
        if (boundedFallback) liveContractHoldRef.current = false;

        const tSec = Number(
          oneMin.time > 1e12 ? Math.floor(oneMin.time / 1000) : oneMin.time
        );

        if (!Number.isFinite(tSec)) return;

        const cleanOneMin = {
          time: tSec,
          open: Number(oneMin.open),
          high: Number(oneMin.high),
          low: Number(oneMin.low),
          close: Number(oneMin.close),
          volume: Number(oneMin.volume || 0),
        };

        if (
          !Number.isFinite(cleanOneMin.open) ||
          !Number.isFinite(cleanOneMin.high) ||
          !Number.isFinite(cleanOneMin.low) ||
          !Number.isFinite(cleanOneMin.close)
        ) {
          return;
        }

        // Gap repair is optional. The LIVE candle must never await network
        // requests; schedule it only after painting the new bar.

        // 1m chart: update the current candle directly.
        if (tfSec === TF_SEC["1m"]) {
          const receivedAt = performance.now();
          updateVisibleBar(cleanOneMin);
          upsertChartBar(cleanOneMin, false);
          if (window.__ENGINE11B_TEST__) window.__ENGINE11B_TEST__.events.push({
            kind:"standard-receive-to-chart",frame:state.timeframe,
            receiveToChartMs:performance.now()-receivedAt,
            candleStartAgeMs:Date.now()-cleanOneMin.time*1000,
            at:performance.now(),
          });
          void backfillMissingHistoryIfNeeded(cleanOneMin.time);
          return;
        }

        // Higher timeframe chart:
        // Store each 1m candle by its own timestamp, replacing updates
        // instead of adding repeated cumulative volume.
        liveOneMinByTime.set(cleanOneMin.time, cleanOneMin);

        const cutoff = cleanOneMin.time - tfSec * 3;
        for (const key of liveOneMinByTime.keys()) {
          if (key < cutoff) liveOneMinByTime.delete(key);
        }

        const bucketStart = floorToBucket(cleanOneMin.time);
        const bucketBar = buildBucketBar(bucketStart);
        if (!bucketBar) return;

        updateVisibleBar(bucketBar);
        upsertChartBar(bucketBar, false);
        void backfillMissingHistoryIfNeeded(cleanOneMin.time);
      },
      onAlive
    );

    streamUnsubRef.current = () => {
      if (!isCurrent) return;
      isCurrent = false;

      try {
        unsub?.();
      } catch {}
    };

    return () => {
      isCurrent = false;

      try {
        unsub?.();
      } catch {}

      if (streamUnsubRef.current) {
        streamUnsubRef.current = null;
      }
    };
  }, [chartReady, state.symbol, state.timeframe, state.volume, fiveMinuteFeatureEnabled,
      engine11RecentFallbackKey, engine11RecentKey]);

  /* ---------------------------- EMA lines ----------------------------- */

  useEffect(() => {
    const chart = chartRef.current;
    const price = seriesRef.current;

    if (!chart || !price) return;

    const ensureLine = (ref, color) => {
      if (!ref.current) {
        ref.current = chart.addLineSeries({
          color,
          lineWidth: 2,
          priceLineVisible: false,
          lastValueVisible: false,
        });
      }

      return ref.current;
    };

    if (ema10Ref.current) ema10Ref.current.applyOptions({ visible: false });
    if (ema20Ref.current) ema20Ref.current.applyOptions({ visible: false });
    if (ema50Ref.current) ema50Ref.current.applyOptions({ visible: false });
    if (ema200Ref.current) ema200Ref.current.applyOptions({ visible: false });

    if (!state.showEma || bars.length === 0) return;

    if (state.ema10) {
      const l = ensureLine(ema10Ref, "#f59e0b");
      l.setData(calcEMA(bars, 10));
      l.applyOptions({ visible: true });
    }

    // The ES Master line is a 20 EMA colored by ES Master; when it is on, the plain EMA 20 would cover it.
    if (state.ema20 && !state.esMasterLine) {
      const l = ensureLine(ema20Ref, "#3b82f6");
      l.setData(calcEMA(bars, 20));
      l.applyOptions({ visible: true });
    }

    if (state.ema50) {
      const l = ensureLine(ema50Ref, "#10b981");
      l.setData(calcEMA(bars, 50));
      l.applyOptions({ visible: true });
    }

    if (state.ema200) {
      const l = ensureLine(ema200Ref, "#a855f7");
      l.setData(calcEMA(bars, 200));
      l.applyOptions({ visible: true });
    }
  }, [bars, state.showEma, state.ema10, state.ema20, state.ema50, state.ema200, state.esMasterLine]);

  /* ---------------------------- Controls ----------------------------- */

  const handleControlsChange = (patch) => {
    setState((s) => {
      const next = { ...s, ...patch };

      const nextSymbol = normalizeSymbol(next.symbol || "SPY");
      const nextTimeframe = String(next.timeframe || "10m").toLowerCase();

      if (
        Object.prototype.hasOwnProperty.call(patch, "symbol") ||
        Object.prototype.hasOwnProperty.call(patch, "timeframe")
      ) {
        const nextMode = chartModeFromSymbolTimeframe(nextSymbol, nextTimeframe);
        setChartMode(nextMode);
        syncUrlParams({ symbol: nextSymbol, timeframe: nextTimeframe });
      }

      return {
        ...next,
        symbol: nextSymbol,
        timeframe: nextTimeframe,
      };
    });
  };

  const handleChartModeClick = (nextMode) => {
    const nextSymbol = symbolFromChartMode(nextMode);
    const nextTimeframe = timeframeFromChartMode(nextMode);

    setChartMode(nextMode);

    setState((s) => ({
      ...s,
      symbol: nextSymbol,
      timeframe: nextTimeframe,
      range: "ALL",
    }));

    syncUrlParams({
      symbol: nextSymbol,
      timeframe: nextTimeframe,
    });
  };

  const applyRange = (nextRange) => {
    const chart = chartRef.current;
    if (!chart) return;

    setState((s) => ({ ...s, range: nextRange }));

    const tsLocal = chart.timeScale();
    const list = barsRef.current;
    const len = list.length;

    if (!len) return;

    if (nextRange === "ALL") {
      tsLocal.fitContent();
      didFitOnceRef.current = true;
      userInteractedRef.current = true;
      return;
    }

    const r = Number(nextRange);

    if (!Number.isFinite(r) || r <= 0) {
      tsLocal.fitContent();
      didFitOnceRef.current = true;
      userInteractedRef.current = true;
      return;
    }

    const to = len - 1;
    const from = Math.max(0, to - (r - 1));

    tsLocal.setVisibleLogicalRange({ from, to });
    didFitOnceRef.current = true;
    userInteractedRef.current = true;
  };

  const resetIndicators = () => {
    clearVolumeTurnSetting(); // Engine 25 Volume Turn (shadow preview): forget the saved toggle too.
    setWaveNodeDegrees([]);
    setWaveNodeStyles(createDefaultWaveNodeStyles());
    setState((s) => ({
      ...s,
      showEma: true,
      ema10: true,
      ema20: true,
      ema50: true,
      ema200: true,

      volume: true,
      showSmi: false,
      smiKLength: 48,
      smiDLength: 3,
      smiEmaLength: 3,
      institutionalZonesAuto: false,
      smzShelvesAuto: false,

      fibPrimary: false,
      fibIntermediate: false,
      fibMinor: false,
      fibMinute: false,
      fibMicro: false,
    fibSubmicro: false,
      engine16SubmicroResearch: false,
     engine18LiquidityZones: false,
     engine18LiquidityMap: (()=>{try{return window.localStorage?.getItem("engine18LiquidityMapV1")==="on";}catch{return false;}})(),
     engine18ZoneCards: (()=>{try{return window.localStorage?.getItem("engine18ZoneCardsV1")!=="off";}catch{return true;}})(),
     engine18ZoneMode: (()=>{try{return window.localStorage?.getItem("engine18ZoneModeV1")==="ALL"?"ALL":"NEAR";}catch{return "NEAR";}})(),
     engine18ProfileWindow: (()=>{try{return window.localStorage?.getItem("engine18ProfileWindowV1")==="3D"?"3D":"SESSION";}catch{return "SESSION";}})(),
     engine18DetailedLevels: (()=>{try{return window.localStorage?.getItem("engine18DetailedLevelsV1")==="1";}catch{return false;}})(),
     engine2ZoneFinder: (()=>{try{return window.localStorage?.getItem("engine2ZoneFinderV1")==="on";}catch{return false;}})(),
     engine2ZoneFinderMode: (()=>{try{return window.localStorage?.getItem("engine2ZoneFinderModeV1")==="ALL"?"ALL":"NEAR";}catch{return "NEAR";}})(),
     e1ZonesCurrent: (()=>{try{return window.localStorage?.getItem("e1ZonesCurrentV1")==="on";}catch{return false;}})(),
     e1ZonesReplay: (()=>{try{return window.localStorage?.getItem("e1ZonesReplayV1")==="on";}catch{return false;}})(),
     e1ReplayMonth: (()=>{try{const v=window.localStorage?.getItem("e1ReplayMonthV1");return /^\d{4}-\d{2}$/.test(v||"")?v:"2026-11";}catch{return "2026-11";}})(),
     e1ReplayShift: (()=>{try{return window.localStorage?.getItem("e1ReplayShiftV1")==="on";}catch{return false;}})(),
     e1WatchLines: (()=>{try{return window.localStorage?.getItem("e1WatchLinesV1")==="on";}catch{return false;}})(),
     e1AirPockets: (()=>{try{return window.localStorage?.getItem("e1AirPocketsV1")==="on";}catch{return false;}})(),
    fibSubminute: false,
    fibSubmicroScenario: "option1",
    fibSubminuteScenario: "wick",

      engine17Overlay: false,
      engine17Timeline: false,
      engine17Badges: false,
      engine17StateOverlay: false,
      engine17Signals: false,
      engine17TriggerLine: true,
      engine17DebugPanel: false,

      engine25CompositeOverlay: false,
      engine25Timeline: false,
      engine25VolumeTurn: false,
      esMasterLine: false,
      esMasterDayLine: false,
      esMasterNoVolLine: false,
      distributionPane: false,
      esMasterStrategyTrades: false,
      missedGos: false,
      fairValueGaps: false,
      engine29CrossMarketPanel: false,
      engine29ChartIndicator: false,
      traderViewPanel: true,

      showPremarketFibs: false,
    }));
  };

  // Preview flag for the Volume Turn toggle (URL ?volumeTurnOverlay=1 / env); off in production.
  const volumeTurnOverlayFlag = volumeTurnOverlayEnabled();

  const toolbarProps = {
    showEma: state.showEma,
    ema10: state.ema10,
    ema20: state.ema20,
    ema50: state.ema50,
    ema200: state.ema200,
    volume: state.volume,
    showSmi: state.showSmi,
    smiKLength: state.smiKLength,
    smiDLength: state.smiDLength,
    smiEmaLength: state.smiEmaLength,

    institutionalZonesAuto: state.institutionalZonesAuto,
    smzShelvesAuto: state.smzShelvesAuto,

    fibPrimary: state.fibPrimary,
    fibIntermediate: state.fibIntermediate,
    fibMinor: state.fibMinor,
    fibMinute: state.fibMinute,
    fibMicro: state.fibMicro,
    fibSubmicro: state.fibSubmicro,
    fibSubminute: state.fibSubminute,
    fibSubmicroScenario: state.fibSubmicroScenario,
    fibSubminuteScenario: state.fibSubminuteScenario,

    fibPrimaryStyle: state.fibPrimaryStyle,
    fibIntermediateStyle: state.fibIntermediateStyle,
    fibMinorStyle: state.fibMinorStyle,
    fibMinuteStyle: state.fibMinuteStyle,
    fibMicroStyle: state.fibMicroStyle,
    fibSubmicroStyle: state.fibSubmicroStyle,
    fibSubminuteStyle: state.fibSubminuteStyle,

    engine17Overlay: state.engine17Overlay,
    engine17Timeline: state.engine17Timeline,
    engine17Badges: state.engine17Badges,
    engine17StateOverlay: state.engine17StateOverlay,
    engine17Signals: state.engine17Signals,
    engine17TriggerLine: state.engine17TriggerLine,
    engine17DebugPanel: state.engine17DebugPanel,

    engine23BehaviorCard: state.engine23BehaviorCard,

    engine26TradeGeometryTool: state.engine26TradeGeometryTool,

    engine25CompositeOverlay: state.engine25CompositeOverlay,
    esMasterLine: state.esMasterLine,
    esMasterDayLine: state.esMasterDayLine,
    esMasterNoVolLine: state.esMasterNoVolLine,
    distributionPane: state.distributionPane,
    esMasterStrategyTrades: state.esMasterStrategyTrades,
    missedGos: state.missedGos,
    fairValueGaps: state.fairValueGaps,
    engine25Timeline: state.engine25Timeline,
    engine25VolumeTurn: state.engine25VolumeTurn,
    volumeTurnOverlayFlag,
    engine29CrossMarketPanel: state.engine29CrossMarketPanel,
    engine29ChartIndicator: state.engine29ChartIndicator,
    traderViewPanel: state.traderViewPanel,
    engine18LiquidityZones: state.engine18LiquidityZones,
    engine18LiquidityMap: state.engine18LiquidityMap,
    engine18ZoneCards: state.engine18ZoneCards,
    engine18ZoneMode: state.engine18ZoneMode,
    engine18ProfileWindow: state.engine18ProfileWindow,
    engine18DetailedLevels: state.engine18DetailedLevels,
    engine2ZoneFinder: state.engine2ZoneFinder,
    engine2ZoneFinderMode: state.engine2ZoneFinderMode,
    e1ZonesCurrent: state.e1ZonesCurrent,
    e1ZonesReplay: state.e1ZonesReplay,
    e1ReplayMonth: state.e1ReplayMonth,
    e1ReplayShift: state.e1ReplayShift,
    e1WatchLines: state.e1WatchLines,
    e1AirPockets: state.e1AirPockets,

    showPremarketFibs: state.showPremarketFibs,

    waveNodeDegrees,
    waveNodeStyles,
    waveNodeStatuses,
    waveNodeCounts:Object.fromEntries(WAVE_NODE_DEGREES.map(([d])=>{
      const published=validatedEngine22WorkingNodeAnchors(
        engine22ChartNodes,d.toLowerCase());
      return [d,published===null?null:currentEngine22DegreeAnchors(engine22ChartNodes,d.toLowerCase()).length];
    })),
    // Node Reader line per switched degree (backend 10m check; nodes it could not check re-checked on loaded 10m candles).
    waveNodeReaderLines:currentCardReaderLines(engine22CurrentCardChart,{bars10m:state.timeframe==="10m"?bars:null}),
    waveNodeHistoryCursor:engine22HistoryRevisions.cursor,
    waveNodeHistoricalRevisionCount:engine22HistoryRevisions.records.length,
    onWaveNodeDegreeToggle:handleWaveNodeDegreeToggle,
    onWaveNodeHideAll:()=>setWaveNodeDegrees([]),
    onWaveNodeStylePatch:(degree,patch)=>setWaveNodeStyles(previous=>({
      ...previous,[degree]:{...(previous[degree]||{}),...patch},
    })),

    onChange: handleControlsChange,
    onReset: resetIndicators,
  };

  const wrapperStyle = useMemo(
    () =>
      fullScreen
        ? {
            display: "flex",
            flexDirection: "column",
            flex: "1 1 auto",
            minHeight: 0,
            overflow: "hidden",
            background: DEFAULTS.bg,
          }
        : {
            display: "flex",
            flexDirection: "column",
            border: `1px solid ${DEFAULTS.border}`,
            borderRadius: 8,
            overflow: "hidden",
            background: DEFAULTS.bg,
          },
    [fullScreen]
  );

  const containerStyle = useMemo(
    () =>
      fullScreen
        ? {
            width: "100%",
            height: "100%",
            minHeight: 0,
            maxHeight: "none",
            flex: "1 1 auto",
            overflow: "hidden",
            background: DEFAULTS.bg,
            position: "relative",
          }
        : {
            width: "100%",
            height: "520px",
            minHeight: 520,
            maxHeight: 520,
            flex: "0 0 auto",
            overflow: "hidden",
            background: DEFAULTS.bg,
            position: "relative",
          },
    [fullScreen]
  );

  const badge = (() => {
    if (liveStatus.startsWith("HOLD_")) {
      const feed = liveStatus === "HOLD_FEED_LIVE" ? "FEED CONNECTED"
        : liveStatus === "HOLD_FEED_STALE" ? "FEED STALE" : "FEED CONNECTING";
      return {text: `CONTRACT HOLD · ${feed}`, bg:"rgba(245,158,11,0.92)"};
    }
    if (liveStatus === "LIVE") {
      return { text: "LIVE", bg: "rgba(16,185,129,0.92)" };
    }

    if (liveStatus === "STALE") {
      return { text: "STALE", bg: "rgba(239,68,68,0.92)" };
    }

    return { text: "CONNECTING", bg: "rgba(245,158,11,0.92)" };
  })();

  return (
    <div style={wrapperStyle}>
      <Controls
        symbols={symbols}
        timeframes={timeframes}
        value={state}
        onChange={handleControlsChange}
        onRange={applyRange}
      />

      <div
        style={{
          padding: "6px 10px",
          display: "flex",
          gap: 8,
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        <div style={{ fontWeight: 900 }}>Chart Mode:</div>

        {[
          ["SPY_SCALP", "SPY SCALP"],
          ["SPY_SWING", "SPY SWING"],
          ["ES_SCALP", "ES SCALP"],
          ["ES_SWING", "ES SWING"],
        ].map(([value, label]) => (
          <button
            key={value}
            onClick={() => handleChartModeClick(value)}
            style={{
              background: chartMode === value ? "#1f2937" : "#0b0b0b",
              color: "#fff",
              border: "1px solid #3b82f6",
              padding: "4px 10px",
              borderRadius: 6,
              cursor: "pointer",
              fontWeight: 900,
            }}
          >
            {label}
          </button>
        ))}
        {normalizeSymbol(state.symbol)==="ES"&&state.timeframe==="10m" ? (
          <label style={{display:"flex",alignItems:"center",gap:7,
            padding:"5px 10px",border:"1px solid #eab308",borderRadius:7,
            color:"#fbbf24",fontSize:12,fontWeight:800,cursor:"pointer"}}>
            <input type="checkbox" checked={!!state.engine16SubmicroResearch}
              onChange={e=>{
                const enabled=e.target.checked;
                setState(s=>({...s,engine16SubmicroResearch:enabled}));
                if(enabled)handleWaveNodeDegreeToggle("SUBMICRO",true);
              }}/>
            Engine 16 ABC · SUBMICRO 10M (RESEARCH)
          </label>
        ):null}
      </div>

      <IndicatorsToolbar {...toolbarProps} />

      <div
        style={{
          display: "flex",
          flexDirection: "row",
          width: "100%",
          height: fullScreen ? "100%" : undefined,
        }}
      >
        <div
          ref={chartWrapRef}
          style={{
            ...containerStyle,
            flex: 1,
            minWidth: 0,
          }}
        >
          <DrawingsToolbar
            mode={drawingsUi.mode}
            onMode={(m) => drawingsEngineRef.current?.setMode?.(m)}
            onDelete={() => drawingsEngineRef.current?.deleteSelected?.()}
          />

          <div
            style={{
              position: "absolute",
              top: 10,
              left: 60,
              zIndex: 90,
              padding: "6px 10px",
              borderRadius: 8,
              fontSize: 12,
              fontWeight: 900,
              letterSpacing: 0.7,
              color: "#0b0b14",
              background: badge.bg,
              boxShadow: "0 2px 10px rgba(0,0,0,0.35)",
              userSelect: "none",
            }}
            title={
              liveStatus.startsWith("HOLD_") ? "Physical futures contract not verified; historical candles remain visible"
                : liveStatus === "LIVE" ? "Stream messages received; LIVE candle delivery depends on market activity"
                : liveStatus === "STALE" ? "No stream messages received in 30s"
                : "Connecting to live stream…"
            }
          >
            {badge.text}
          </div>
          {historyStatus && normalizeSymbol(state.symbol) === "ES" &&
            ["5m","10m","1h","4h","1d"].includes(state.timeframe) && (
            <div style={{position:"absolute",top:46,left:60,zIndex:90,
              padding:"4px 8px",fontSize:11,borderRadius:6,
              color:"#e2e8f0",background:"rgba(15,23,42,0.85)"}}>
              {historyStatus}
            </div>
          )}

          <Engine18LiquidityZonesOverlay
            visible={SHOW_IRONBEAM_LEVEL2_TEST && !!state.engine18LiquidityZones && normalizeSymbol(state.symbol)==="ES"}
            chart={chartRef.current}
            priceSeries={seriesRef.current}
            symbol={normalizeSymbol(state.symbol)}
          />

          <Engine18LiquidityMapLiveOverlay
            visible={(!!state.engine18LiquidityMap||!!state.engine2ZoneFinder) && normalizeSymbol(state.symbol)==="ES"}
            chart={chartRef.current}
            priceSeries={seriesRef.current}
            showMap={!!state.engine18LiquidityMap}
            showZones={state.engine18ZoneCards!==false}
            zoneMode={state.engine18ZoneMode==="ALL"?"ALL":"NEAR"}
            profileWindow={state.engine18ProfileWindow==="3D"?"3D":"SESSION"}
            detailed={!!state.engine18DetailedLevels}
            showFinder={!!state.engine2ZoneFinder}
            finderMode={state.engine2ZoneFinderMode==="ALL"?"ALL":"NEAR"}
          />

          <Engine1ZonesOverlay
            visible={(!!state.e1ZonesCurrent||!!state.e1ZonesReplay||!!state.e1WatchLines||!!state.e1AirPockets) && normalizeSymbol(state.symbol)==="ES"}
            chart={chartRef.current}
            priceSeries={seriesRef.current}
            apiBase={API_BASE}
            showCurrent={!!state.e1ZonesCurrent}
            showReplay={!!state.e1ZonesReplay}
            replayMonth={state.e1ReplayMonth}
            replayShift={!!state.e1ReplayShift}
            showWatch={!!state.e1WatchLines}
            showAir={!!state.e1AirPockets}
          />

          <Engine16SubmicroResearchOverlay
            visible={state.engine16SubmicroResearch &&
              normalizeSymbol(state.symbol)==="ES" && state.timeframe==="10m"}
            chart={chartRef.current}
            priceSeries={seriesRef.current}
            bars={bars}
            verified={!liveStatus.startsWith("HOLD_") && (
              (fiveMinuteFeatureEnabled && historyStatus.startsWith("ENGINE11")) ||
              (historyStatus.startsWith("RECENT FUTURES") &&
                Boolean(recentFallbackContractRef.current) &&
                !liveContractHoldRef.current)
            )}
            engine22Nodes={engine22ChartNodes}
          />

          {waveNodeDegrees.map(degree=>(
            <OwnerWaveAnchorsOverlay
              key={degree}
              visible={normalizeSymbol(state.symbol)==="ES"}
              chart={chartRef.current}
              priceSeries={seriesRef.current}
              degree="PRIMARY"
              timeframe={state.timeframe}
              sourceBars={fullCandleTimeIndexRef.current?.frame===state.timeframe
                ?fullCandleTimeIndexRef.current.bars:bars}
              priceBars={bars}
              pagedCandleOpenAt={fiveMinuteFeatureEnabled
                ?(timeSec)=>fiveMinutePagerRef.current?.candleOpenAt?.(timeSec)??null
                :null}
              stage={degree}
              visibleWaveDegrees={waveNodeDegrees}
              workingNodes={engine22ChartNodes}
              nodeStyles={waveNodeStyles}
              onNodeStatusChange={handleWaveNodeStatus}
            />
          ))}

          <Engine25MarketHealthTimeline
            visible={
              state.engine25Timeline &&
              normalizeSymbol(state.symbol) === "ES"
            }
            symbol={state.symbol}
          />

          <Engine29CrossMarketStressPanel
            visible={
              state.engine29CrossMarketPanel &&
              normalizeSymbol(state.symbol) === "ES"
            }
            symbol={state.symbol}
          />

          <Engine26TradeGeometryTool
            visible={
              state.engine26TradeGeometryTool &&
              normalizeSymbol(state.symbol) === "ES"
            }
            symbol={state.symbol}
            strategyId={selectedStrategyId}
            latestPrice={latestPrice}
            chart={chartRef.current}
            priceSeries={seriesRef.current}
           />
          <TraderViewChartPanel
            visible={!showAdvancedPanels && normalizeSymbol(state.symbol) === "ES"}
          />

           <Engine17DecisionTimeline
             overlayData={engine17Data}
             visible={showAdvancedPanels && state.engine17Timeline && state.engine17Overlay}
             chartMode={selectedMode}
             symbol={state.symbol}
             selectedWaveDegree={selectedWaveDegree}
             onSelectedWaveDegreeChange={setSelectedWaveDegree}
           />

          <Engine26ImbalanceWatchCard
            visible={
              showAdvancedPanels &&
              state.engine23BehaviorCard &&
              state.engine17Timeline &&
              state.engine17Overlay &&
              normalizeSymbol(state.symbol) === "ES"
            }
            watch={engine17Data?.fib?.engine26ImbalanceWatch}
            plan={engine17Data?.fib?.engine26PaperTradePlan}
            tradePlanPreview={engine17Data?.fib?.engine26TradePlanPreview}
            geometryPreviews={engine17Data?.fib?.engine26GeometryPreviews}
            ticket={engine17Data?.fib?.engine26PaperTradeTicket}
            locationCandidate={engine17Data?.fib?.engine26LocationCandidate}
            reactionHandoff={engine17Data?.fib?.engine26ReactionHandoff}
            structuralContext={engine17Data?.fib?.engine26StructuralContext}
            engine27FibIntelligence={engine17Data?.fib?.engine27FibIntelligence}
            engine27MarketStory={engine17Data?.fib?.engine27MarketStory}
            symbol={state.symbol}
            selectedWaveDegree={selectedWaveDegree}
            subminuteEngine26={engine17Data?.fib?.subminuteEngine26}
          />

          <Engine23BehaviorCard
            visible={
              showAdvancedPanels &&
              state.engine23BehaviorCard &&
              state.engine17Timeline &&
              state.engine17Overlay &&
              normalizeSymbol(state.symbol) === "ES"
            }
            interpretation={engine17Data?.fib?.engine23Interpretation}
            waveOpportunity={engine17Data?.fib?.engine22WaveStrategy?.waveOpportunity}
            engine16={engine17Data?.fib?.engine16}
            symbol={state.symbol}
          />

          <Engine17Badges
            overlayData={engine17Data}
            visible={showAdvancedPanels && state.engine17Badges && state.engine17Overlay}
            showConfidenceStack={showDebug || state.engine17DebugPanel}
            showReplaySyncedState={false}
          />

          <Engine29ChartIndicatorOverlay
            visible={!!state.engine29ChartIndicator &&
              normalizeSymbol(state.symbol) === "ES" &&
              ENGINE29_CHART_TIMEFRAMES.includes(state.timeframe)}
            chart={chartRef.current}
            priceSeries={seriesRef.current}
            bars={bars}
          />

          <EsMasterLineOverlay
            visible={state.esMasterLine && normalizeSymbol(state.symbol) === "ES"}
            symbol={state.symbol}
            chart={chartRef.current}
            chartReady={chartReady}
            bars={bars}
          />

          <EsMasterLineOverlay
            visible={!!state.esMasterDayLine && normalizeSymbol(state.symbol) === "ES"}
            symbol={state.symbol}
            chart={chartRef.current}
            chartReady={chartReady}
            bars={bars}
            dayOnly
          />

          <EsMasterLineOverlay
            visible={!!state.esMasterNoVolLine && normalizeSymbol(state.symbol) === "ES"}
            symbol={state.symbol}
            chart={chartRef.current}
            chartReady={chartReady}
            bars={bars}
            noVolume
          />

          <DistributionPaneOverlay
            visible={!!state.distributionPane && normalizeSymbol(state.symbol) === "ES"}
            symbol={state.symbol}
            chart={chartRef.current}
            chartReady={chartReady}
            bars={bars}
          />

          <EsMasterStrategyOverlay
            visible={!!state.esMasterStrategyTrades && normalizeSymbol(state.symbol) === "ES"}
            chart={chartRef.current}
            priceSeries={seriesRef.current}
            chartReady={chartReady}
            bars={bars}
            timeframe={state.timeframe}
          />

          <MissedGoOverlay
            visible={!!state.missedGos && normalizeSymbol(state.symbol) === "ES"}
            chart={chartRef.current}
            priceSeries={seriesRef.current}
            chartReady={chartReady}
            bars={bars}
          />

          <FairValueGapOverlay
            visible={!!state.fairValueGaps}
            chart={chartRef.current}
            priceSeries={seriesRef.current}
            chartReady={chartReady}
            bars={bars}
          />

          <TvAbcSignalsOverlay
            visible={tvAbcOverlayEnabled() && normalizeSymbol(state.symbol) === "ES"}
            chart={chartRef.current}
            chartReady={chartReady}
            bars={bars}
          />

          <OurAbcOverlay
            visible={normalizeSymbol(state.symbol) === "ES"}
            chart={chartRef.current}
            chartReady={chartReady}
            bars={bars}
            timeframe={state.timeframe}
          />

          <Engine25VolumeTurnOverlay
            visible={
              volumeTurnOverlayFlag &&
              !!state.engine25VolumeTurn &&
              normalizeSymbol(state.symbol) === "ES"
            }
            timeframe={state.timeframe}
            chart={chartRef.current}
            priceSeries={seriesRef.current}
            chartReady={chartReady}
            bars={bars}
          />

          <Engine25CompositeOverlay
            visible={
              state.engine25CompositeOverlay &&
              normalizeSymbol(state.symbol) === "ES"
            }
            symbol={state.symbol}
            chart={chartRef.current}
            chartReady={chartReady}
            bars={bars}
          />
          
          <Engine17DebugPanel
            visible={showDebug || state.engine17DebugPanel}
            rawData={engine17RawDebug}
            composedData={engine17Data}
          />

          <div
            ref={containerRef}
            style={{
              position: "absolute",
              inset: 0,
            }}
          />
          <DashboardSmiPane
            visible={!!state.showSmi}
            symbol={state.symbol}
            kLength={state.smiKLength}
            dLength={state.smiDLength}
            emaLength={state.smiEmaLength}
            chart={chartRef.current}
            chartReady={chartReady}
            mainBars={bars}
          />
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            minWidth: 230,
            maxWidth: 260,
          }}
        >
          <SmartMoneyZonesPanel />
          <AccDistZonesPanel />
        </div>
      </div>
    </div>
  );
}
