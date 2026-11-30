// Engine 18 Liquidity Map PREVIEW fixture — Nov 25, 2026 (ESZ6), MST.
//
// LINES: copied from our documented point-in-time replay results
// (project doc ENGINE18_LIQUIDITY_MAP_STATUS.md / master plan §6d; backend PRs #408/#409).
// CANDLES: ILLUSTRATIVE ONLY — generated here from the documented key prices
// (open, 7,000 sweep low, reclaim, higher lows, run to 7,159, afternoon ceiling).
// They are NOT market data and carry no licensed data.

const DAY0 = 1795613400; // 2026-11-25 06:30 MST (13:30Z)
const at = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return DAY0 + ((h - 6) * 60 + (m - 30)) * 60;
};

// Documented key prices (Case Study 001 + Nov 25 replay).
const ANCHORS = [
  ["06:30", 7062], ["07:30", 7059.75], ["07:40", 7012], ["07:43", 7000], ["07:45", 6982.5],
  ["07:46", 7001], ["07:57", 7040], ["08:05", 7075], ["08:20", 7020], ["08:45", 7008],
  ["09:00", 6996.5], ["09:17", 7001.5], ["09:44", 7004.5], ["09:53", 7030], ["10:12", 7101],
  ["10:30", 7095.5], ["10:55", 7159], ["11:00", 7137.75], ["11:30", 7179.5], ["11:50", 7210],
  ["12:00", 7184.25], ["12:15", 7213.75], ["12:30", 7207], ["12:43", 7188], ["13:00", 7184.25],
  ["13:30", 7183.75], ["14:00", 7197.5],
];

function prng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildIllustrativeCandles() {
  const rnd = prng(20261125);
  const pts = ANCHORS.map(([t, p]) => [at(t), p]);
  const bars = [];
  let prev = pts[0][1];
  for (let i = 0; i < pts.length - 1; i++) {
    const [t0, p0] = pts[i];
    const [t1, p1] = pts[i + 1];
    for (let t = t0; t < t1; t += 60) {
      const f = (t - t0 + 60) / (t1 - t0);
      const target = p0 + (p1 - p0) * f;
      const noise = (rnd() - 0.5) * 3;
      const close = Math.round((target + noise) * 4) / 4;
      const open = prev;
      const high = Math.round((Math.max(open, close) + rnd() * 2) * 4) / 4;
      const low = Math.round((Math.min(open, close) - rnd() * 2) * 4) / 4;
      const quiet = t >= at("08:15") && t < at("09:40");
      const loud = t >= at("07:30") && t < at("08:05");
      const volume = Math.round((loud ? 9000 : quiet ? 1800 : 4500) * (0.6 + rnd() * 0.8));
      bars.push({ time: t, open, high, low, close, volume });
      prev = close;
    }
  }
  return bars;
}

// Owner hand zones (read-only), as documented in the replay.
export const OWNER_ZONES = [
  { kind: "PARENT", lo: 7165, hi: 7264 },
  { kind: "NEG", lo: 7190.25, hi: 7234.75 },
];

const L = (side, price, state, sources, labels, extra = {}) => ({
  id: `L${Math.round(price / 0.25)}`,
  side,
  price,
  strength: sources.length,
  sources,
  labels,
  state,
  insideOwnerZones: [],
  defenseHistory: [],
  airPocketsBetween: [],
  ...extra,
});

const ZONES_7200 = ["PARENT 7165-7264", "NEG 7190.25-7234.75"];
const D7000 = [{ time: "07:48", type: "SWEEP_RECLAIMED_SUPPORT", state: "SWEPT_AND_HELD", penetrationPts: 17.5 }];
const D7100 = [{ time: "10:12", type: "SWEEP_RECLAIMED_RESISTANCE", state: "SWEPT_AND_HELD", penetrationPts: 4 }];
const D7150 = [{ time: "10:59", type: "SWEEP_RECLAIMED_RESISTANCE", state: "SWEPT_AND_HELD", penetrationPts: 9 }];
const D7200 = [{ time: "11:59", type: "SWEEP_RECLAIMED_RESISTANCE", state: "SWEPT_AND_HELD", penetrationPts: 11 }];
const D7211 = [{ time: "11:50–12:41", type: "CEILING_DEFENDED", state: "DEFENDED" }];
const D7059 = [{ time: "~08:05–10:00", type: "CEILING_DEFENDED", state: "DEFENDED" }];

const B7000 = (strength3 = false) =>
  L("BUY", 7000, "SWEPT_AND_HELD", strength3 ? ["PROVEN", "REFERENCE", "PROFILE"] : ["PROVEN", "REFERENCE"],
    strength3 ? ["SWEEP_RECLAIMED_SUPPORT", "ROUND_50", "VAL"] : ["SWEEP_RECLAIMED_SUPPORT", "ROUND_50"],
    { defenseHistory: D7000, currentFlowNote: "Swept 07:43, low 6,982.50, reclaimed 07:46 and held" });

// Point-in-time checkpoints (what the map drew at each time).
export const CHECKPOINTS = [
  {
    time: "08:30", t: at("08:30"), price: 7014,
    lines: [
      B7000(true),
      L("SELL", 7050, "BROKEN_FLIP", ["PROFILE", "REFERENCE"], ["HVN", "ROUND_50"]),
      L("SELL", 7059.5, "BROKEN_FLIP", ["PROFILE", "REFERENCE"], ["HVN", "SESSION_OPEN"]),
    ],
  },
  {
    time: "09:00", t: at("09:00"), price: 7018,
    lines: [
      B7000(true),
      L("SELL", 7050, "BROKEN_FLIP", ["PROFILE", "REFERENCE"], ["HVN", "VAH", "ROUND_50"]),
      L("SELL", 7059.5, "DEFENDED", ["REFERENCE", "PROVEN"], ["SESSION_OPEN", "CEILING_DEFENDED"], { defenseHistory: D7059 }),
    ],
  },
  {
    time: "10:30", t: at("10:30"), price: 7095.5,
    lines: [
      B7000(),
      L("BUY", 7059.5, "FLIPPED", ["PROFILE", "REFERENCE"], ["HVN", "VAH", "SESSION_OPEN"],
        { flippedFrom: ["CEILING_DEFENDED"], defenseHistory: D7059 }),
    ].map((l) => ({ ...l, airPocketsBetween: [{ lo: 7075, hi: 7077.5 }, { lo: 7083.75, hi: 7088.75 }] })),
  },
  {
    time: "11:00", t: at("11:00"), price: 7137.75,
    lines: [
      B7000(),
      L("BUY", 7100, "FLIPPED", ["REFERENCE", "PROFILE"], ["ROUND_50", "HVN"], { flippedFrom: ["SWEEP_RECLAIMED_RESISTANCE"], defenseHistory: D7100 }),
      L("SELL", 7150, "SWEPT_AND_HELD", ["REFERENCE", "PROVEN"], ["ROUND_50", "SWEEP_RECLAIMED_RESISTANCE"], { defenseHistory: D7150 }),
    ],
  },
  {
    time: "12:00", t: at("12:00"), price: 7184.25,
    lines: [
      B7000(),
      L("BUY", 7150, "FLIPPED", ["REFERENCE", "PROFILE"], ["ROUND_50", "SHELF_UPPER"], { flippedFrom: ["SWEEP_RECLAIMED_RESISTANCE"], defenseHistory: D7150 }),
      L("SELL", 7200, "SWEPT_AND_HELD", ["REFERENCE", "PROVEN", "PROFILE"], ["ROUND_50", "SWEEP_RECLAIMED_RESISTANCE", "HVN"],
        { insideOwnerZones: ZONES_7200, defenseHistory: D7200 }),
    ],
  },
  {
    time: "13:00", t: at("13:00"), price: 7184.25,
    lines: [
      B7000(),
      L("BUY", 7150, "FLIPPED", ["REFERENCE", "PROFILE"], ["ROUND_50", "SHELF_UPPER"], { flippedFrom: ["SWEEP_RECLAIMED_RESISTANCE"], defenseHistory: D7150 }),
      L("SELL", 7200, "SWEPT_AND_HELD", ["REFERENCE", "PROVEN", "PROFILE"], ["ROUND_50", "SWEEP_RECLAIMED_RESISTANCE", "HVN"],
        { insideOwnerZones: ZONES_7200, defenseHistory: D7200 }),
      L("SELL", 7211, "DEFENDED", ["PROVEN", "PROFILE"], ["CEILING_DEFENDED", "SHELF_UPPER"],
        { insideOwnerZones: ZONES_7200, defenseHistory: D7211, currentFlowNote: "Ceiling 7,210–7,214 rejected about 7 times" }),
    ],
  },
  {
    time: "14:00", t: at("14:00"), price: 7197.5,
    lines: [
      { ...B7000(), airPocketsBetween: [{ lo: 7076.5, hi: 7088.5 }, { lo: 7154.5, hi: 7156.5 }] },
      L("BUY", 7150, "FLIPPED", ["REFERENCE", "PROFILE"], ["ROUND_50", "SHELF_UPPER"],
        { flippedFrom: ["SWEEP_RECLAIMED_RESISTANCE"], defenseHistory: D7150, airPocketsBetween: [{ lo: 7154.5, hi: 7156.5 }] }),
      L("SELL", 7211, "DEFENDED", ["PROVEN", "PROFILE"], ["CEILING_DEFENDED", "SHELF_UPPER"], { insideOwnerZones: ZONES_7200, defenseHistory: D7211 }),
    ],
  },
].map((c) => ({ schema: "engine18.live.v1", illustrative: true, ...c }));
