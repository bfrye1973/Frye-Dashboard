// Engine 29 v2 SHADOW view model (backend #792 Steps 1c + 2).
// Reads only the new additive fields; never the v1 lanes. Pure, testable.
//   data.marketCharacter.vnext.liveTenMinute   (engine29.vnext.liveTenMinute.v1)
//   data.marketCharacter.vnext.squeezeVerdict  (engine29.vnext.squeezeVerdict.v1)
//   data.engine29Health                        (engine29.health.v1)

const LIVE_TEXT = {
  NO_MATERIAL_MOVE: "No material move",
  UP_IMPULSE: "Up push",
  DOWN_IMPULSE: "Down push",
  UP_HOLDING: "Up — holding",
  DOWN_HOLDING: "Down — holding",
  PULLBACK_IN_UP: "Pullback in an up move",
  BOUNCE_IN_DOWN: "Bounce in a down move",
  CONSOLIDATING: "Tight range",
  UNAVAILABLE: "Not available",
};

const RELATION_TEXT = {
  WITH_PARENT: "Agrees with 30m move",
  AGAINST_PARENT: "Against 30m move",
  NO_PARENT: "No active 30m move",
  NO_LIVE_DIRECTION: "No 10m direction",
};

const TONE = {
  NO_MATERIAL_MOVE: "muted",
  UP_IMPULSE: "good",
  UP_HOLDING: "good",
  PULLBACK_IN_UP: "warn",
  DOWN_IMPULSE: "bad",
  DOWN_HOLDING: "bad",
  BOUNCE_IN_DOWN: "warn",
  CONSOLIDATING: "info",
  UNAVAILABLE: "muted",
};

const finite = (x) => typeof x === "number" && Number.isFinite(x);

export function selectEngine29V2ShadowView(data) {
  const vnext = data?.marketCharacter?.vnext || null;
  const live = vnext?.liveTenMinute || null;
  const verdict = vnext?.squeezeVerdict || null;
  const health = data?.engine29Health || null;

  if (!live && !health) {
    return { available: false, reason: "Waiting for the first v2 build (runs while ES is trading)." };
  }

  const liveFailed = live?.available === false; // isolated lane error (Step 1c)
  const state = liveFailed ? "UNAVAILABLE" : live?.state || "UNAVAILABLE";
  const m = live?.metrics || {};

  return {
    available: true,
    timestamp: data?.timestamp || null,
    live: {
      state,
      text: LIVE_TEXT[state] || String(state).replace(/_/g, " ").toLowerCase(),
      tone: TONE[state] || "muted",
      direction: live?.direction || null,
      directionSince: live?.directionSince || null,
      relation: RELATION_TEXT[live?.relationToParent] || "—",
      relationCode: live?.relationToParent || null,
      es10m: finite(m.es10mPct) ? m.es10mPct : null,
      es20m: finite(m.es20mPct) ? m.es20mPct : null,
      material10m: m.material10m === true,
      material20m: m.material20m === true,
      flipsLast2h: finite(m.directionFlipsLast2h) ? m.directionFlipsLast2h : null,
      latestBar: live?.latestCompletedBarTime || null,
      error: liveFailed ? live?.error || "lane failed this build" : null,
    },
    squeeze: {
      state: verdict?.state || "NO_ACTIVE_SQUEEZE",
      text: String(verdict?.state || "NO_ACTIVE_SQUEEZE").replace(/^SQUEEZE_/, "").replace(/_/g, " ").toLowerCase(),
      direction: verdict?.direction || null,
      counterToParent: verdict?.counterToParent === true,
      legacy: verdict?.legacyDiagnostic?.type || null,
    },
    health: health
      ? {
          esCriticalProblem: health.criticalDataDegraded === true,
          problems: Object.entries(health.lanes || {})
            .filter(([, v]) => v && !["OK", "NOT_APPLICABLE", "SESSION_CLOSED"].includes(v.status))
            .map(([k, v]) => `${k}: ${v.status}`),
          legacyReason: (health.legacy?.explainedBy || []).join(", ") || null,
        }
      : null,
  };
}

export default selectEngine29V2ShadowView;
