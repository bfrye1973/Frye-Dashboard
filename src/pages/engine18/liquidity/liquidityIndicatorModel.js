// Engine 18 Liquidity Map indicator — pure display model (no DOM).
//
// Turns an Engine 18 live-worker snapshot (engine18.live.v1, backend PR #416)
// into draw specs. It renders EXACTLY what the snapshot says:
//  - no client-side re-picking, re-ranking or moving of lines;
//  - max 2 BUY + 2 SELL is enforced by the engine; if a snapshot ever
//    breaks that rule we flag it instead of silently picking;
//  - zero lines is a valid answer.
// Confirmation only. Never a buy/sell instruction.

export const COLORS = {
  BUY: "rgba(59, 130, 246, 1)", // blue: owner zones are green (owner 2026-12-03)
  SELL: "rgba(235, 70, 70, 1)",
  LAST_SEEN: "rgba(150, 150, 150, 1)",
  AIR_POCKET: "rgba(255, 255, 255, 0.06)",
  OWNER_PARENT: "rgba(255, 210, 0, 0.07)",
  OWNER_PARENT_EDGE: "rgba(255, 210, 0, 0.55)",
  OWNER_NEG: "rgba(0, 200, 120, 0.12)",
  OWNER_NEG_EDGE: "rgba(0, 200, 120, 0.6)",
  WATCHED: "rgba(192, 132, 252, 1)",
  ZONE_MID: "rgba(241, 245, 249, 1)", // white: owner zone top/mid/bottom lines (owner 2026-12-03; bands stay green)
  WATCH_LINE: "rgba(148, 163, 184, 0.7)", // grey dotted, distinct from white zone lines
  ZONE_FINDER: "rgba(251, 191, 36, 1)",
};

// Line styles by level state (master plan §6d display rules).
// dash: [] = solid; numbers = canvas setLineDash pattern.
export function styleForState(state, side) {
  const base = side === "SELL" ? COLORS.SELL : COLORS.BUY;
  switch (state) {
    case "SWEPT_AND_HELD":
    case "DEFENDED":
      return { color: base, dash: [], alpha: 1, hidden: false };
    case "FLIPPED":
      return { color: base, dash: [8, 6], alpha: 0.9, hidden: false };
    case "BROKEN_FLIP":
      return { color: base, dash: [3, 5], alpha: 0.45, hidden: false };
    case "BROKEN":
      return { color: base, dash: [2, 6], alpha: 0, hidden: true };
    case "LAST_SEEN":
    case "STALE":
      return { color: COLORS.LAST_SEEN, dash: [2, 4], alpha: 0.8, hidden: false };
    default:
      return { color: base, dash: [], alpha: 0.85, hidden: false };
  }
}

const SHORT_SOURCE = {
  PROVEN: "proven",
  REFERENCE: "ref",
  PROFILE: "profile",
  OWNER_ZONE: "your zone",
  BOOK: "orders",
};

export function lineWidthForStrength(strength) {
  const s = Number(strength) || 0;
  return Math.max(1, Math.min(5, 1 + (s - 1) * 1.5));
}

// Compact number: 19130 -> "19.1K", 950 -> "950". Non-finite -> null (never invented).
export function fmtK(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return null;
  const a = Math.abs(v);
  if (a >= 1000) return `${(v / 1000).toFixed(a >= 100000 ? 0 : 1)}K`;
  return String(Math.round(v));
}
function fmtDelta(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return null;
  return `Δ ${v > 0 ? "+" : v < 0 ? "−" : ""}${fmtK(Math.abs(v))}`;
}
// Numbers already in a map line's snapshot (defense history), appended only when present.
export function mapLineNumbers(l) {
  const hist = Array.isArray(l?.defenseHistory) ? l.defenseHistory : [];
  const parts = [];
  const touches = Math.max(0, ...hist.map((h) => Number(h.touches)).filter(Number.isFinite));
  if (touches > 0) parts.push(`defended ${touches}×`);
  // Backend counts (Nov 30): counted sweeps (>=1 pt through, >=5 min apart) and raw pokes, when present.
  if (Number.isFinite(Number(l?.sweepsCounted)) && l?.sweepsCounted != null) {
    const sc = Number(l.sweepsCounted), pk = Number(l.pokes) || 0;
    if (sc > 0) parts.push(`swept ${sc}×${pk > 0 ? ` (+${pk} pokes)` : ""}`);
    else if (pk > 0) parts.push(`${pk} pokes`);
    return parts;
  }
  const sweeps = hist.filter((h) => !h.poke && (/SWEEP/i.test(String(h.type || "")) || h.state === "SWEPT_AND_HELD")).length;
  if (sweeps > 0) parts.push(`swept ${sweeps}×`);
  return parts;
}

export function buildLineSpecs(snapshot) {
  const lines = Array.isArray(snapshot?.lines) ? snapshot.lines : [];
  const specs = [];
  for (const l of lines) {
    const price = Number(l?.price);
    if (!Number.isFinite(price) || (l.side !== "BUY" && l.side !== "SELL")) continue;
    const st = styleForState(l.state, l.side);
    const sources = Array.isArray(l.sources) ? l.sources : [];
    specs.push({
      id: l.id || `L${price}`,
      side: l.side,
      price,
      strength: Number(l.strength) || sources.length,
      width: lineWidthForStrength(Number(l.strength) || sources.length),
      label: [`${l.side} ${price} · ${sources.map((s) => SHORT_SOURCE[s] || s.toLowerCase()).join(" + ")}${l.state ? ` · ${humanState(l.state)}` : ""}`, ...mapLineNumbers(l)].join(" · ") +
        (l.priorSession ? " · prior session" : ""),
      ...st,
      level: l,
    });
  }
  const buys = specs.filter((s) => s.side === "BUY").length;
  const sells = specs.filter((s) => s.side === "SELL").length;
  return {
    specs,
    ruleViolation: buys > 2 || sells > 2 ? `Snapshot has ${buys} BUY / ${sells} SELL lines (rule is max 2 + 2)` : null,
    empty: specs.length === 0,
  };
}

export function humanState(state) {
  return (
    {
      SWEPT_AND_HELD: "swept & held",
      DEFENDED: "defended",
      FLIPPED: "flipped",
      BROKEN_FLIP: "broken earlier",
      BROKEN: "broken",
      LAST_SEEN: "last seen",
      STALE: "last seen",
    }[state] || String(state || "").toLowerCase()
  );
}

// Air pockets between price and each drawn line, de-duplicated.
export function collectAirPockets(snapshot) {
  const seen = new Set();
  const out = [];
  for (const l of snapshot?.lines || []) {
    for (const a of l?.airPocketsBetween || []) {
      const lo = Number(a?.lo);
      const hi = Number(a?.hi);
      if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi <= lo) continue;
      const k = `${lo}-${hi}`;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({ lo, hi });
    }
  }
  return out;
}

// Order-book quality badge. Shown only when the snapshot carries book data.
export function bookBadge(snapshot) {
  const q = snapshot?.bookQuality;
  if (!q) return null;
  const label = q.label === "EMPIRICALLY_RECONCILED_UNVERIFIED" ? "reconciled, not verified" : "not verified";
  const pct = Number.isFinite(Number(q.exactMatchPct)) ? ` · exact match ${Math.round(Number(q.exactMatchPct))}%` : "";
  const tol = Number.isFinite(Number(q.overlapTolerantPct)) ? ` · overlap-tolerant ${Math.round(Number(q.overlapTolerantPct))}%` : "";
  return `Order book: ${label}${pct}${tol}`;
}

// Level card text for a clicked/hovered line (from the snapshot's own fields).
export function levelCard(level) {
  if (!level) return null;
  const sources = (level.sources || []).join(" + ");
  const defense = (level.defenseHistory || []).map(
    (d) => `${d.time} ${String(d.type || "").replace(/_/g, " ").toLowerCase()}${d.penetrationPts != null ? ` (${d.penetrationPts} pts through)` : ""}`,
  );
  return {
    title: `${level.side} ${level.price}`,
    sources: sources || "—",
    labels: (level.labels || []).join(", "),
    state: humanState(level.state) + (level.flippedFrom?.length ? ` (was ${level.flippedFrom.join(", ").replace(/_/g, " ").toLowerCase()})` : ""),
    zones: (level.insideOwnerZones || []).join(" · ") || null,
    defense: defense.length ? defense : ["none recorded"],
    flow: level.currentFlowRead?.read || level.currentFlowNote || "—",
    invalidation:
      level.invalidation ||
      `Defense fails on a full-body candle close ${level.side === "BUY" ? "below" : "above"} ${level.price} (open and close beyond)`,
  };
}

// Engine 22 / owner WATCHED levels (snapshot.watchedLevels, backend PR #463). A separate channel from the
// map lines: purple, labeled with the Engine 22 name, never limited by the 2+2 rule. Confirmation only.
const WATCHED_STATE_TEXT = {
  ARMED: "watching",
  PENDING_ARM: "armed soon",
  APPROACHING: "approaching",
  PENETRATED: "price beyond",
  RECLAIM_PENDING: "reclaim pending",
  SWEPT_AND_HELD: "swept & held",
  BROKEN_FLIP: "broken",
  ACCEPTED_BEYOND_THEN_BACK: "accepted beyond, back",
  EXPIRED: "expired",
};
export function watchedStateText(state) {
  return WATCHED_STATE_TEXT[state] || String(state || "").replace(/_/g, " ").toLowerCase();
}
// Action numbers for a watched level, from its sweep history only (all of today's sweeps combined).
export function watchedActionParts(w) {
  const sweeps = Array.isArray(w?.sweeps) ? w.sweeps : [];
  const parts = [];
  const swept = w?.sweepCount == null ? NaN : Number(w.sweepCount);
  const pokes = Number(w?.pokeCount) || 0;
  if (Number.isFinite(swept) && swept > 0) parts.push(`swept ${swept}×${pokes > 0 ? ` (+${pokes} pokes)` : ""}`);
  else if (pokes > 0) parts.push(`${pokes} pokes`);
  const ext = w?.sweepExtreme == null ? NaN : Number(w.sweepExtreme);
  if (Number.isFinite(ext)) parts.push(`${w.side === "SUPPORT" ? "low" : "high"} ${ext}`);
  const a = w?.actionSummary;
  if (a && a.volPerMin != null) {
    // Backend-rated totals (all of today's sweeps): rate vs normal, dominant side, absorption hint.
    parts.push(`vol ${fmtK(a.volume)}`);
    parts.push(a.xNormal != null ? `${fmtK(a.volPerMin)}/min = ${a.xNormal}× normal${a.tier && a.tier !== "NORMAL" ? ` ${a.tier}` : ""}` : `${fmtK(a.volPerMin)}/min`);
    if (a.dominant?.side) parts.push(`${a.dominant.side} ${a.dominant.pct}%${a.oneSided ? " one-sided" : ""}`);
    if (a.delta != null) parts.push(fmtDelta(a.delta));
    if (a.absorbed) parts.push("absorbed");
  } else {
    const flows = sweeps.map((x) => x?.flowWhileBeyond).filter(Boolean);
    const sum = (k) => {
      const vals = flows.map((f) => (f[k] == null ? NaN : Number(f[k]))).filter(Number.isFinite);
      return vals.length ? vals.reduce((x, y) => x + y, 0) : null;
    };
    const vol = sum("volume"), buy = sum("buyAtAsk"), sell = sum("sellAtBid");
    let delta = sum("delta");
    if (delta == null && buy != null && sell != null) delta = buy - sell;
    if (vol != null) parts.push(`vol ${fmtK(vol)}`);
    if (buy != null && sell != null) parts.push(`buy ${fmtK(buy)} / sell ${fmtK(sell)}`);
    if (delta != null) parts.push(fmtDelta(delta));
  }
  const dist = w?.distancePts == null ? NaN : Number(w.distancePts);
  if ((w?.state === "APPROACHING" || w?.state === "ARMED") && Number.isFinite(dist)) parts.push(`${dist} pts away`);
  return parts;
}
export function buildWatchedSpecs(snapshot) {
  const list = Array.isArray(snapshot?.watchedLevels) ? snapshot.watchedLevels : [];
  const specs = [];
  const markers = [];
  for (const w of list) {
    const price = Number(w?.price);
    if (!Number.isFinite(price) || w.state === "EXPIRED") continue;
    const dash = w.state === "BROKEN_FLIP" ? [3, 5] : w.state === "SWEPT_AND_HELD" ? [] : [6, 4];
    const src = String(w.source || "").startsWith("E22") ? "E22" : "owner";
    specs.push({
      id: `W:${w.id}`,
      kind: "WATCHED",
      side: w.side,
      price,
      width: w.state === "SWEPT_AND_HELD" ? 2.5 : 1.5,
      color: COLORS.WATCHED,
      dash,
      alpha: w.state === "BROKEN_FLIP" ? 0.5 : 1,
      hidden: false,
      label: [`${w.label || w.id} ${price} · ${watchedStateText(w.state)} (${src})`, ...watchedActionParts(w)].join(" · ") +
        (w.restingOrders?.hugeOrderLevel ? " · HUGE ORDER LEVEL" : ""),
      level: { ...w, kind: "WATCHED" },
    });
    const ext = w.sweepExtreme == null ? NaN : Number(w.sweepExtreme);
    if (Number.isFinite(ext) && ext !== price) {
      markers.push({ id: `M:${w.id}`, price: ext, color: COLORS.WATCHED, label: `sweep ${w.side === "RESISTANCE" ? "high" : "low"} ${ext}` });
    }
  }
  return { specs, markers };
}

// Color for a volume tier (plain / yellow / red-bold).
export function tierStyle(tier) {
  if (tier === "EXTREME") return { color: "#f87171", fontWeight: 700 };
  if (tier === "HEAVY") return { color: "#f0b44c", fontWeight: 600 };
  return {};
}

// Session volume profile (snapshot.profile from the live worker, backend PR #468): fixed price bins with
// buy/sell split, POC, value area and air pockets. Drawn exactly as sent; nothing re-computed here.
export function buildProfileSpec(snapshot, { window = "SESSION" } = {}) {
  const p = window === "3D" ? snapshot?.profile3d : snapshot?.profile;
  const bins = Array.isArray(p?.bins) ? p.bins.filter((b) => Number.isFinite(Number(b?.price)) && Number(b?.volume) >= 0) : [];
  if (!bins.length) return null;
  const maxVol = Math.max(...bins.map((b) => Number(b.volume) || 0));
  if (!(maxVol > 0)) return null;
  const binPts = Number(p.binPts) > 0 ? Number(p.binPts) : 1;
  return {
    bins: bins.map((b) => ({ price: Number(b.price), volume: Number(b.volume) || 0, buy: Number(b.buyAtAsk) || 0, sell: Number(b.sellAtBid) || 0 })),
    maxVol, binPts,
    poc: Number.isFinite(Number(p.poc)) ? Number(p.poc) : null,
    vah: Number.isFinite(Number(p.vah)) ? Number(p.vah) : null,
    val: Number.isFinite(Number(p.val)) ? Number(p.val) : null,
    airPockets: Array.isArray(p.airPockets) ? p.airPockets.filter((a) => Number.isFinite(Number(a?.lo)) && Number.isFinite(Number(a?.hi))) : [],
    approxShare: Number.isFinite(Number(p.approxShare)) ? Number(p.approxShare) : null,
    window: window === "3D" ? "3D" : "SESSION",
    label: window === "3D" ? `${p.sessionsIncluded || 3}-day` : "session",
  };
}

// WATCH lines (backend Dec 3): nearest owner zone edge below/above price when no drawn line exists on that side.
// Untested; never proof. Thin dotted grey; click does nothing (no card).
export function buildWatchLineSpecs(snapshot) {
  const list = Array.isArray(snapshot?.watchLines) ? snapshot.watchLines : [];
  return list.filter((w) => Number.isFinite(Number(w?.price))).map((w) => ({
    id: `WL:${w.price}`, kind: "WATCH_LINE", side: w.side, price: Number(w.price),
    width: 1, color: COLORS.WATCH_LINE, dash: [2, 4], alpha: 0.9, hidden: false,
    label: w.label || `WATCH ${w.price} · untested`, level: null,
  }));
}
// Find the profile bin under a price (for hover). Returns null when outside the profile.
export function profileBinAt(spec, price) {
  if (!spec || !Number.isFinite(price)) return null;
  return spec.bins.find((b) => price >= b.price && price < b.price + spec.binPts) || null;
}

// Zone Watcher (backend #486/#489): one compact label + thin dashed midline per owner NEG zone card.
// Only real snapshot fields are shown; missing fields are omitted. Owner zones are read-only.
const voteShort = (v) => (v ? String(v).split("/")[0] : null);
export function zoneLabel(c) {
  const parts = [`NEG ${c.lo}–${c.hi}`, `mid ${c.mid}`];
  if (c.sizeClass) parts.push(c.sizeClass);
  const mv = voteShort(c.edges?.mid?.vote);
  if (mv) parts.push(mv);
  if (c.tests?.xNormal != null) parts.push(`vol ${c.tests.xNormal}×`);
  if (c.tests?.buyPct != null && c.tests?.sellPct != null)
    parts.push(c.tests.buyPct >= c.tests.sellPct ? `buyers ${c.tests.buyPct}%` : `sellers ${c.tests.sellPct}%`);
  return (Array.isArray(c.spacingWarning) && c.spacingWarning.length ? "⚠ " : "") + parts.join(" · ");
}
// Owner request (Dec 1): near price only by default = the zone price is in (if any) + nearest zone above +
// nearest zone below (max 3). mode "ALL" shows every zone. Pure; never re-prices a zone.
export function pickNearZones(list, price, mode = "NEAR") {
  const z = (list || []).filter((c) => Number.isFinite(Number(c?.lo)) && Number.isFinite(Number(c?.hi)));
  if (mode === "ALL" || !Number.isFinite(Number(price))) return z;
  const p = Number(price);
  const inside = z.filter((c) => c.lo <= p && p <= c.hi).sort((a, b) => Math.abs((a.lo + a.hi) / 2 - p) - Math.abs((b.lo + b.hi) / 2 - p))[0];
  const above = z.filter((c) => c.lo > p && c !== inside).sort((a, b) => a.lo - b.lo)[0];
  const below = z.filter((c) => c.hi < p && c !== inside).sort((a, b) => b.hi - a.hi)[0];
  return [inside, above, below].filter(Boolean);
}
function zoneTag(c) {
  const parts = [];
  if (c.sizeClass) parts.push(c.sizeClass);
  const mv = voteShort(c.edges?.mid?.vote);
  if (mv) parts.push(mv);
  if (Array.isArray(c.spacingWarning) && c.spacingWarning.length) parts.push("⚠40");
  return parts.length ? " · " + parts.join(" · ") : "";
}
// Three blue lines per shown zone: top (thin), mid (dashed, bolder, status tag), bottom (thin). Plain numbers.
export function buildZoneSpecs(snapshot, { mode = "NEAR" } = {}) {
  const neg = Array.isArray(snapshot?.zones?.neg) ? snapshot.zones.neg : [];
  const specs = [];
  for (const c of pickNearZones(neg, snapshot?.price, mode)) {
    const mid = Number(c?.mid);
    if (!Number.isFinite(mid)) continue;
    const level = { ...c, kind: "ZONE" };
    const side = c.position === "BELOW" ? "RESISTANCE" : "SUPPORT";
    specs.push({ id: `Z:${c.id}:top`, kind: "ZONE", side, price: Number(c.hi), width: 1, color: COLORS.ZONE_MID, dash: [], alpha: 0.6, hidden: false, label: `${c.hi} top`, level });
    specs.push({ id: `Z:${c.id}`, kind: "ZONE", side, price: mid, width: 2, color: COLORS.ZONE_MID, dash: [6, 4], alpha: 0.95, hidden: false, label: `${mid} mid${zoneTag(c)}`, level });
    specs.push({ id: `Z:${c.id}:bottom`, kind: "ZONE", side, price: Number(c.lo), width: 1, color: COLORS.ZONE_MID, dash: [], alpha: 0.6, hidden: false, label: `${c.lo} bottom`, level });
  }
  return specs;
}
// Engine 2 Zone Finder (AI proposals · shadow): amber dotted top/bottom + dashed mid. Not owner zones.
export function zoneFinderLabel(p) {
  const m = p.matchesOwner ? "✓ your zone" : "new";
  return `AI zone ${p.lo}–${p.hi} · mid ${p.mid} · ${m}${p.score != null ? ` · score ${p.score}` : ""}`;
}
export function buildZoneFinderSpecs(snapshot, { mode = "NEAR" } = {}) {
  const props = Array.isArray(snapshot?.zoneFinder?.proposals) ? snapshot.zoneFinder.proposals : [];
  const specs = [];
  for (const p of pickNearZones(props, snapshot?.price, mode)) {
    const mid = Number(p?.mid);
    if (!Number.isFinite(mid)) continue;
    const level = { ...p, kind: "ZONE_FINDER" };
    const side = p.kind === "SUPPLY" ? "RESISTANCE" : "SUPPORT";
    specs.push({ id: `F:${p.id}:top`, kind: "ZONE_FINDER", side, price: Number(p.hi), width: 1, color: COLORS.ZONE_FINDER, dash: [2, 3], alpha: 0.6, hidden: false, label: `${p.hi} AI top`, level });
    specs.push({ id: `F:${p.id}`, kind: "ZONE_FINDER", side, price: mid, width: 1.5, color: COLORS.ZONE_FINDER, dash: [6, 4], alpha: 0.9, hidden: false, label: zoneFinderLabel(p), level });
    specs.push({ id: `F:${p.id}:bottom`, kind: "ZONE_FINDER", side, price: Number(p.lo), width: 1, color: COLORS.ZONE_FINDER, dash: [2, 3], alpha: 0.6, hidden: false, label: `${p.lo} AI bottom`, level });
  }
  return specs;
}

// MAJOR view (owner, Dec 3 2026: "I don't know where the major liquidity areas are"). Uses the backend's
// snapshot.majorLevels only (no client-side invention). Major levels get a short pill label and a band;
// other qualifying map lines become thin grey lines without text (hover/click for detail); broken levels are
// hidden. detailed=true returns the specs unchanged (old view).
export const MAJOR_COLORS = { ABOVE: "#ef4444", BELOW: "#3b82f6", MINOR: "#94a3b8" }; // BELOW blue: owner zones are green
export function applyMajorView(specs, snapshot, { detailed = false } = {}) {
  const ml = snapshot?.majorLevels;
  if (detailed || !ml || ml.error) return { specs, bands: [] };
  const ranked = new Map((ml.ranked || []).map((r) => [r.id, r]));
  const majors = [ml.above, ml.below].filter(Boolean);
  const byId = new Map(majors.map((m) => [m.id, m]));
  const out = specs.map((sp) => {
    const m = byId.get(sp.id);
    if (m) return { ...sp, color: MAJOR_COLORS[m.side], width: 3, alpha: 1, dash: [], label: m.shortLabel, major: true };
    const r = ranked.get(sp.id);
    const broken = r?.excluded || /BROKEN/.test(sp.level?.state || "") || sp.level?.vote === "BROKEN";
    if (broken) return { ...sp, hidden: true };
    return { ...sp, color: MAJOR_COLORS.MINOR, width: 1, alpha: 0.5, dash: [], noLabel: true, hoverLabel: sp.label };
  });
  const bands = majors.filter((m) => m.band && Number.isFinite(m.band.lo) && Number.isFinite(m.band.hi))
    .map((m) => ({ id: m.id, lo: m.band.lo, hi: m.band.hi, side: m.side, color: MAJOR_COLORS[m.side] }));
  return { specs: out, bands };
}
// Engine 22 watched levels: short label "B 7374.5 · E22" unless detailed.
export function shortWatchedLabel(spec) {
  const w = spec?.level || {};
  const letter = String(w.label || w.id || "").split("_").pop();
  return `${letter} ${spec.price} · E22`;
}
export function majorSummary(snapshot) {
  const s = snapshot?.majorLevels?.summary;
  return typeof s === "string" ? s : null;
}

// ---------- Order book: resting size on chart labels (owner view only) ----------
// The live worker attaches resting size only for the owner request (lines[].restingSize,
// zoneFeed.zones[].levels.{TOP,MIDLINE,BOTTOM}.restingSize, watchedLevels[].restingOrders). Plan B estimate,
// never verified; descriptive only. Public requests carry none of these fields, so nothing is added.
export function restingSizeByPrice(snapshot) {
  const m = new Map();
  const put = (price, r) => {
    const p = Number(price);
    if (!Number.isFinite(p) || !r || r.available !== true || !Number.isFinite(Number(r.qty))) return;
    const prev = m.get(p);
    if (!prev || Number(r.qty) > Number(prev.qty)) m.set(p, r);
  };
  for (const l of Array.isArray(snapshot?.lines) ? snapshot.lines : []) put(l?.price, l?.restingSize);
  for (const z of Array.isArray(snapshot?.zoneFeed?.zones) ? snapshot.zoneFeed.zones : [])
    for (const k of ["TOP", "MIDLINE", "BOTTOM"]) { const L = z?.levels?.[k]; if (L) put(L.price, L.restingSize); }
  for (const w of Array.isArray(snapshot?.watchedLevels) ? snapshot.watchedLevels : []) put(w?.price, w?.restingOrders);
  return m;
}
export function restingSizeText(r) {
  if (!r || r.available !== true) return null;
  const side = r.side === "BID" ? "bid" : r.side === "ASK" ? "ask" : "resting";
  return `${r.qty} ${side} contracts · est.${r.huge ? " · HUGE" : ""}`;
}
// Append "· 85 bid contracts · est. · HUGE" to every spec at a price that has an owner resting-size reading.
export function withRestingSize(specs, snapshot) {
  const m = restingSizeByPrice(snapshot);
  if (!m.size) return specs;
  return specs.map((sp) => {
    const t = restingSizeText(m.get(Number(sp.price)));
    if (!t) return sp;
    const out = { ...sp, restingSize: m.get(Number(sp.price)) };
    if (sp.noLabel) out.hoverLabel = `${sp.hoverLabel || sp.label || ""} · ${t}`;
    else out.label = `${sp.label || ""} · ${t}`;
    return out;
  });
}

// Owner marker: entered privately in this browser (password field, never a URL, never in code or the repo).
export const OWNER_KEY_STORAGE = "engine18OwnerKey";
const store = (win) => { try { return (win || (typeof window !== "undefined" ? window : null))?.localStorage || null; } catch { return null; } };
export function getOwnerKey(win) { try { const k = store(win)?.getItem(OWNER_KEY_STORAGE); return k && k.length >= 24 ? k : null; } catch { return null; } }
export function setOwnerKey(key, win) {
  const k = String(key || "").trim();
  if (k.length < 24 || k.length > 128) return false;
  try { store(win)?.setItem(OWNER_KEY_STORAGE, k); return true; } catch { return false; }
}
export function clearOwnerKey(win) { try { store(win)?.removeItem(OWNER_KEY_STORAGE); } catch {} }
