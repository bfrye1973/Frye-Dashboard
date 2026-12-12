import { selectEngine29V2ShadowView } from "./engine29V2ShadowViewModel";

const live = {
  schema: "engine29.vnext.liveTenMinute.v1",
  shadowOnly: true,
  state: "PULLBACK_IN_UP",
  direction: "UP",
  directionSince: "2026-12-14T15:20:00.000Z",
  relationToParent: "AGAINST_PARENT",
  metrics: { es10mPct: -0.041, es20mPct: 0.012, material10m: true, material20m: false, directionFlipsLast2h: 1 },
  latestCompletedBarTime: "2026-12-14T15:50:00.000Z",
};

const health = {
  schema: "engine29.health.v1",
  criticalDataDegraded: false,
  lanes: {
    thirtyMinute: { status: "OK" },
    ratesOneHour: { status: "NOT_APPLICABLE" },
    crossMarketEtfs: { status: "SESSION_CLOSED" },
    trap: { status: "MISSING" },
  },
  legacy: { explainedBy: ["GROUP:ratesDuration"] },
};

test("waits politely before the first v2 build", () => {
  const v = selectEngine29V2ShadowView({ marketCharacter: {} });
  expect(v.available).toBe(false);
  expect(v.reason).toMatch(/first v2 build/);
});

test("maps the v2 live lane to plain language", () => {
  const v = selectEngine29V2ShadowView({
    timestamp: "2026-12-14T15:53:00.000Z",
    marketCharacter: { vnext: { liveTenMinute: live, squeezeVerdict: { state: "SQUEEZE_WATCH", direction: "UP", counterToParent: true, legacyDiagnostic: { type: "POSSIBLE_SQUEEZE" } } } },
    engine29Health: health,
  });
  expect(v.available).toBe(true);
  expect(v.live.text).toBe("Pullback in an up move");
  expect(v.live.tone).toBe("warn");
  expect(v.live.relation).toBe("Against 30m move");
  expect(v.live.es10m).toBeCloseTo(-0.041);
  expect(v.squeeze.text).toBe("watch");
  expect(v.squeeze.counterToParent).toBe(true);
  expect(v.squeeze.legacy).toBe("POSSIBLE_SQUEEZE");
  expect(v.health.esCriticalProblem).toBe(false);
  expect(v.health.problems).toEqual(["trap: MISSING"]);
});

test("a failed v2 lane shows Not available with the error, never a fake state", () => {
  const v = selectEngine29V2ShadowView({
    marketCharacter: { vnext: { liveTenMinute: { available: false, unavailableReason: "LANE_BUILD_ERROR", error: "boom" } } },
  });
  expect(v.live.state).toBe("UNAVAILABLE");
  expect(v.live.text).toBe("Not available");
  expect(v.live.error).toBe("boom");
  expect(v.squeeze.state).toBe("NO_ACTIVE_SQUEEZE");
  expect(v.health).toBe(null);
});

test("ES critical problem shows when health says so", () => {
  const v = selectEngine29V2ShadowView({ marketCharacter: { vnext: { liveTenMinute: live } }, engine29Health: { ...health, criticalDataDegraded: true } });
  expect(v.health.esCriticalProblem).toBe(true);
});
