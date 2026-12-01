// src/pages/dailyTradeReview/DailyTradeReviewPage.jsx
//
// Engine 28 Daily Trade Review, phase 1 (backend issue #493).
// DISPLAY ONLY, PAPER only. Reads GET /api/v1/daily-trade-review?date=YYYY-MM-DD.
// It never places, cancels or changes orders and never writes to the journal.

import React, { useEffect, useRef, useState } from "react";
import { API_BASE, COLORS } from "../journal/journalConstants.js";

export const REVIEW_PATH = "/api/v1/daily-trade-review";

const num = (v) => {
  if (v === null || v === undefined || v === "") return null;
  const x = Number(v);
  return Number.isFinite(x) ? x : null;
};

export function fmtPts(v) {
  const x = num(v);
  if (x === null) return "—";
  return `${x > 0 ? "+" : ""}${x.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}

export function fmtMoney(v) {
  const x = num(v);
  if (x === null) return "—";
  const s = Math.abs(x).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  return `${x < 0 ? "-" : x > 0 ? "+" : ""}$${s}`;
}

export function fmtPrice(v) {
  const x = num(v);
  if (x === null) return "—";
  return x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const tone = (v) => {
  const x = num(v);
  if (x === null || x === 0) return COLORS.text;
  return x > 0 ? COLORS.green : COLORS.red;
};

const dirColor = (d) => (d === "LONG" ? COLORS.green : d === "SHORT" ? COLORS.red : COLORS.muted);

const human = (s) => (s ? String(s).replace(/_/g, " ").toLowerCase() : "—");

const engineName = (e) => {
  if (!e) return "—";
  const m = String(e).match(/^engine(\d+)([A-Z]?)$/i);
  return m ? `Engine ${m[1]}${m[2] || ""}` : String(e);
};

// Plain-language refusal for an approval that was not filled.
export function refusalText(a) {
  const b = a?.engine8Blockers || [];
  if (b.includes("OPEN_TRADE_ALREADY_EXISTS_FOR_STRATEGY")) {
    const o = a.openTradeAtApproval;
    return `Engine 8 refused · Open trade guard${o ? ` (${o.direction} @ ${fmtPrice(o.entryPrice)} still open)` : ""}`;
  }
  if (a?.refusedBy) return `${engineName(a.refusedBy)} refused · ${human(a.refusalRootCause)}`;
  if (a?.engine8Status) return `Engine 8 was ${human(a.engine8Status)} but no fill is in the journal`;
  return "No refusal recorded and no fill in the journal";
}

// Owner §8 near-zone rule: 15% of the zone width on the approach side counts as in zone.
const ZONE_CHIP = {
  IN_ZONE: ["in zone", "blue"],
  NEAR_ZONE: ["near zone (counts as in zone)", "blue"],
  OUT_OF_ZONE: ["out of zone", "gold"],
  MIXED: ["mixed zone", "gold"],
  UNKNOWN: ["zone unknown", "muted"],
};

const fmtDist = (v) => num(v)?.toLocaleString("en-US", { maximumFractionDigits: 2 });

export function zoneDistanceText(k) {
  if (!k || k.distancePoints == null || k.side === "INSIDE" || !k.side) return null;
  const where = k.side === "ABOVE" ? "above top" : "below bottom";
  const band = num(k.band) == null ? "" : `, band ${num(k.band).toFixed(1)}`;
  return `${fmtDist(k.distancePoints)} pts ${where}${band}`;
}

export function zoneLabel(a) {
  const [label] = ZONE_CHIP[a?.zone] || ZONE_CHIP.UNKNOWN;
  const dist = zoneDistanceText(a?.zoneCheck);
  if (a?.zone === "MIXED") return dist ? `${label} · farthest ${dist}` : label;
  return dist ? `${label} · ${dist}` : label;
}

const S = {
  page: { background: COLORS.page, color: COLORS.text, padding: 16, borderRadius: 12, fontFamily: "Inter, system-ui, sans-serif" },
  panel: { background: COLORS.panel, border: `1px solid ${COLORS.line}`, borderRadius: 10, marginTop: 14 },
  h2: { fontSize: 13, fontWeight: 1000, letterSpacing: 0.6, color: COLORS.muted, padding: "10px 14px", borderBottom: `1px solid ${COLORS.lineSoft}`, textTransform: "uppercase" },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13 },
  th: { textAlign: "left", color: COLORS.muted, fontWeight: 900, fontSize: 11, padding: "8px 10px", borderBottom: `1px solid ${COLORS.lineSoft}`, whiteSpace: "nowrap" },
  td: { padding: "8px 10px", borderBottom: `1px solid ${COLORS.lineSoft}`, verticalAlign: "top" },
  empty: { padding: "12px 14px", color: COLORS.muted, fontSize: 13 },
  chip: (c) => ({ display: "inline-block", padding: "1px 7px", borderRadius: 999, border: `1px solid ${c}`, color: c, fontSize: 11, fontWeight: 900, marginRight: 4, whiteSpace: "nowrap" }),
};

function Tile({ label, value, sub, color, testId }) {
  return (
    <div data-tile={testId} style={{ background: COLORS.panelAlt, border: `1px solid ${COLORS.line}`, borderRadius: 10, padding: "10px 14px", minWidth: 120 }}>
      <div style={{ fontSize: 11, color: COLORS.muted, fontWeight: 900, letterSpacing: 0.4 }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 1000, color: color || COLORS.text, marginTop: 4 }}>{value}</div>
      {sub ? <div style={{ fontSize: 11, color: COLORS.muted, marginTop: 2 }}>{sub}</div> : null}
    </div>
  );
}

function tradesSub(s) {
  const parts = [];
  if (s.carriedTrades) parts.push(`${s.carriedTrades} carried (open at close)`);
  if (s.openTrades) parts.push(`${s.openTrades} still open`);
  return parts.join(" · ") || null;
}

function SummaryTiles({ s }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 10, marginTop: 14 }}>
      <Tile testId="trades" label="TRADES" value={s.trades} sub={tradesSub(s)} />
      <Tile testId="winloss" label="WINS / LOSSES" value={`${s.wins} / ${s.losses}`} />
      <Tile testId="points" label="POINTS (ACTUAL / TOTAL)" value={`${fmtPts(s.actualPoints)} / ${fmtPts(s.totalPoints)}`} color={tone(s.totalPoints)} />
      <Tile testId="dollars" label="MES $" value={fmtMoney(s.dollars)} color={tone(s.dollars)} />
      <Tile testId="approvals" label="ENGINE 6 APPROVALS" value={s.approvals} />
      <Tile testId="notfilled" label="APPROVED, NOT FILLED" value={s.approvalsNotFilled} color={s.approvalsNotFilled ? COLORS.gold : COLORS.text} />
      <Tile testId="flips" label="ENGINE 3 FLIPS" value={s.engine3Flips} color={s.engine3Flips ? COLORS.gold : COLORS.text} sub="≤ 30 min apart" />
    </div>
  );
}

export function resultText(t) {
  if (t.sessionStatus === "CARRIED") return "Carried (open at close) · result counts on the closing day";
  if (t.sessionStatus === "OPEN") return "Open";
  return t.result;
}

function TradesTaken({ trades }) {
  return (
    <section style={S.panel} data-section="trades-taken">
      <div style={S.h2}>Trades taken (Strategy 1 PAPER)</div>
      {!trades.length ? (
        <div style={S.empty}>No Strategy 1 PAPER trades opened or closed in this session.</div>
      ) : (
        <table style={S.table}>
          <thead>
            <tr>
              <th style={S.th}>Entry (AZ)</th>
              <th style={S.th}>Side</th>
              <th style={S.th}>Size @ price</th>
              <th style={S.th}>Exits</th>
              <th style={S.th}>Actual pts</th>
              <th style={S.th}>Total pts</th>
              <th style={S.th}>MES $</th>
              <th style={S.th}>Result</th>
            </tr>
          </thead>
          <tbody>
            {trades.map((t) => (
              <tr key={t.tradeId} data-trade={t.tradeId}>
                <td style={S.td}>
                  {t.entry?.timeAz || "—"}
                  {t.entry && t.entry.inSession === false ? <div style={{ color: COLORS.muted, fontSize: 11 }}>opened in an earlier session</div> : null}
                </td>
                <td style={{ ...S.td, color: dirColor(t.direction), fontWeight: 900 }}>{t.direction}</td>
                <td style={S.td}>{`${t.contracts ?? "—"} ${t.instrument || ""} @ ${fmtPrice(t.entry?.price)}`}</td>
                <td style={S.td}>
                  {t.exits.length ? (
                    t.exits.map((x, i) => (
                      <div key={i} data-exit={x.label} style={{ whiteSpace: "nowrap" }}>
                        <b>{x.label}</b> {fmtPrice(x.price)} · {x.timeAz?.slice(11) || "—"}
                        {x.ownerAdjustment ? null : ` · ${human(x.reason)}`}
                        {x.ownerAdjustment ? <span style={{ ...S.chip(COLORS.gold), marginLeft: 6 }}>owner adjustment</span> : null}
                        <span style={{ color: tone(x.points), marginLeft: 6 }}>{fmtPts(x.points)}</span>
                      </div>
                    ))
                  ) : (
                    <span style={{ color: COLORS.muted }}>no exits in this session</span>
                  )}
                  {t.priorSessionExits ? (
                    <div style={{ color: COLORS.muted, fontSize: 11 }}>
                      + {t.priorSessionExits} exit{t.priorSessionExits === 1 ? "" : "s"} in an earlier session
                    </div>
                  ) : null}
                </td>
                <td style={{ ...S.td, color: tone(t.actualPoints) }}>{fmtPts(t.actualPoints)}</td>
                <td style={{ ...S.td, color: tone(t.totalPoints), fontWeight: 900 }}>{fmtPts(t.totalPoints)}</td>
                <td style={{ ...S.td, color: tone(t.dollars), fontWeight: 900 }}>{fmtMoney(t.dollars)}</td>
                <td style={S.td} data-result={t.result}>{resultText(t)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function Missed({ approvals, tracked, cyclesRead }) {
  const missed = approvals.filter((a) => a.outcome !== "FILLED");
  const extraTracked = tracked.filter((t) => !t.matchedApprovalId); // shown on their approval row otherwise
  let emptyText = null;
  if (!missed.length && !extraTracked.length) {
    if (!approvals.length) emptyText = cyclesRead === 0 ? "No Replay data for this session." : "No Engine 6 approvals in this session.";
    else emptyText = "Every Engine 6 approval in this session was filled.";
  }
  return (
    <section style={S.panel} data-section="missed">
      <div style={S.h2}>Missed / not filled</div>
      {emptyText ? (
        <div style={S.empty}>{emptyText}</div>
      ) : (
        <table style={S.table}>
          <thead>
            <tr>
              <th style={S.th}>Time (AZ)</th>
              <th style={S.th}>Side</th>
              <th style={S.th}>Price</th>
              <th style={S.th}>Engine 6</th>
              <th style={S.th}>Refused by / why</th>
              <th style={S.th}>Zone</th>
            </tr>
          </thead>
          <tbody>
            {missed.map((a) => {
              const [, c] = ZONE_CHIP[a.zone] || ZONE_CHIP.UNKNOWN;
              return (
                <tr key={a.id} data-missed={a.startAz}>
                  <td style={S.td}>{a.startAz === a.endAz ? a.startAz : `${a.startAz}–${a.endAz}`}</td>
                  <td style={{ ...S.td, color: dirColor(a.direction), fontWeight: 900 }}>{a.direction}</td>
                  <td style={S.td}>{fmtPrice(a.price)}</td>
                  <td style={S.td}>Approved{a.cycles > 1 ? ` (${a.cycles} cycles)` : ""}</td>
                  <td style={S.td}>
                    <div>{refusalText(a)}</div>
                    <div style={{ color: COLORS.muted, fontSize: 11 }}>{(a.engine8Blockers || []).join(", ")}</div>
                    {a.trackedTradeId ? <div style={{ color: COLORS.muted, fontSize: 11 }}>Tracked in the journal as {a.trackedTradeId}</div> : null}
                  </td>
                  <td style={S.td}>
                    <span style={S.chip(COLORS[c] || COLORS.muted)}>{zoneLabel(a)}</span>
                    {a.zoneCheck && a.zoneCheck.zoneLow != null ? (
                      <div style={{ color: COLORS.muted, fontSize: 11, marginTop: 2 }}>
                        zone {fmtPrice(a.zoneCheck.zoneLow)}–{fmtPrice(a.zoneCheck.zoneHigh)}
                      </div>
                    ) : null}
                  </td>
                </tr>
              );
            })}
            {extraTracked.map((t) => (
              <tr key={t.tradeId} data-tracked={t.tradeId}>
                <td style={S.td}>{t.approvalTimeAz?.slice(11) || "—"}</td>
                <td style={{ ...S.td, color: dirColor(t.direction), fontWeight: 900 }}>{t.direction}</td>
                <td style={S.td}>{fmtPrice(t.entryPrice)}</td>
                <td style={S.td}>Approved (tracked)</td>
                <td style={S.td}>{human(t.failedEngine)} · {t.failureReason || "—"}</td>
                <td style={S.td}><span style={{ color: tone(t.realizedPoints) }}>{fmtPts(t.realizedPoints)} pts · {fmtMoney(t.realizedDollars)}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function Flips({ flips }) {
  const list = flips?.flips || [];
  return (
    <section style={S.panel} data-section="flips">
      <div style={S.h2}>Engine 3 flip-flops (direction change ≤ {flips?.windowMinutes ?? 30} min)</div>
      {!list.length ? (
        <div style={S.empty}>No Engine 3 flips.</div>
      ) : (
        <div style={{ padding: "8px 14px", display: "flex", flexWrap: "wrap", gap: 8 }}>
          {(flips.windows || []).map((w, i) => (
            <div key={`w${i}`} data-flip-window={`${w.startAz}-${w.endAz}`} style={{ border: `1px solid ${COLORS.goldLine}`, background: COLORS.goldSoft, borderRadius: 8, padding: "6px 10px", fontSize: 12 }}>
              <b style={{ color: COLORS.gold }}>{w.startAz}–{w.endAz}</b> · {w.flips} flip{w.flips === 1 ? "" : "s"}
              <div style={{ color: COLORS.muted, marginTop: 2 }}>
                {list
                  .filter((f) => f.toUtc > w.startUtc && f.toUtc <= w.endUtc)
                  .map((f) => `${f.fromLastAz} ${f.from[0]}→${f.to[0]} ${f.toAz}`)
                  .join(" · ")}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function Timeline({ episodes }) {
  return (
    <section style={S.panel} data-section="timeline">
      <div style={S.h2}>Engine 3 / 4 timeline ({episodes.length} episodes)</div>
      {!episodes.length ? (
        <div style={S.empty}>No Replay cycles saved for this session.</div>
      ) : (
        <div style={{ maxHeight: 520, overflowY: "auto" }}>
          <table style={S.table}>
            <thead>
              <tr>
                <th style={S.th}>Time (AZ)</th>
                <th style={S.th}>Cycles</th>
                <th style={S.th}>Price range</th>
                <th style={S.th}>Engine 3</th>
                <th style={S.th}>Engine 4</th>
                <th style={S.th}>Engine 6</th>
                <th style={S.th}>First failing</th>
                <th style={S.th}>Flags</th>
              </tr>
            </thead>
            <tbody>
              {episodes.map((e) => {
                const hi = e.engine6Allowed;
                return (
                  <tr key={e.id} data-episode={e.startAz} style={hi ? { background: COLORS.panelSelected } : null}>
                    <td style={S.td}>{e.startAz === e.endAz ? e.startAz : `${e.startAz}–${e.endAz}`}</td>
                    <td style={S.td}>{e.cycles}</td>
                    <td style={S.td}>{e.priceLow === e.priceHigh ? fmtPrice(e.priceLow) : `${fmtPrice(e.priceLow)}–${fmtPrice(e.priceHigh)}`}</td>
                    <td style={{ ...S.td, color: dirColor(e.engine3Direction), fontWeight: 900 }}>{e.dataOk ? e.engine3Direction || "—" : <span style={{ color: COLORS.muted }}>data gap · {human(e.missingReason)}</span>}</td>
                    <td style={S.td}>{human(e.engine4State)}</td>
                    <td style={{ ...S.td, color: hi ? COLORS.green : COLORS.muted }}>{hi ? "APPROVED" : "—"}</td>
                    <td style={S.td}>{e.firstFailingEngine ? engineName(e.firstFailingEngine) : hi ? "none" : "—"}</td>
                    <td style={S.td}>
                      {e.flags?.filledTradeId ? <span style={S.chip(COLORS.green)}>filled</span> : null}
                      {e.flags?.approvedNotFilled ? <span style={S.chip(COLORS.gold)}>not filled</span> : null}
                      {e.flags?.outOfZone ? <span style={S.chip(COLORS.gold)}>out of zone</span> : null}
                      {e.flags?.engine3Flip ? <span style={S.chip(COLORS.blue)}>E3 flip</span> : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Lessons() {
  return (
    <section style={S.panel} data-section="lessons">
      <div style={S.h2}>Lessons (Coach)</div>
      <div style={S.empty}>Coming in phase 2: Coach writes the lessons from each session here, and they build up over days.</div>
    </section>
  );
}

/** Pure view (tested with static markup). */
export function DailyTradeReviewView({ data, date, onDateChange, loading, error }) {
  const s = data?.summary;
  return (
    <div style={S.page} data-page="daily-trade-review">
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <label style={{ fontSize: 12, color: COLORS.muted, fontWeight: 900 }}>
          ES SESSION&nbsp;
          <input
            type="date"
            value={date || ""}
            onChange={(ev) => onDateChange && onDateChange(ev.target.value)}
            style={{ background: COLORS.panelAlt, color: COLORS.text, border: `1px solid ${COLORS.line}`, borderRadius: 6, padding: "4px 8px", colorScheme: "dark" }}
          />
        </label>
        {data?.session ? (
          <span style={{ fontSize: 12, color: COLORS.muted }}>
            {data.session.startAz} → {data.session.endAz} AZ
            {data.session.finished ? "" : " · session in progress"}
            {data.coverage ? ` · ${data.coverage.cyclesRead} Replay cycles` : ""}
          </span>
        ) : null}
        <span style={{ ...S.chip(COLORS.blue), marginLeft: "auto" }}>PAPER · display only</span>
      </div>
      {error ? <div style={{ ...S.panel, ...S.empty, color: COLORS.red }}>Could not load the review: {error}</div> : null}
      {loading && !data ? <div style={{ ...S.empty }}>Loading…</div> : null}
      {data && data.session && data.session.tradingDay === false ? <div style={{ ...S.panel, ...S.empty }}>No ES session on this date (weekend).</div> : null}
      {s ? (
        <>
          <SummaryTiles s={s} />
          <TradesTaken trades={data.tradesTaken || []} />
          <Missed approvals={data.approvals || []} tracked={data.trackedNotExecuted || []} cyclesRead={data.coverage?.cyclesRead} />
          <Flips flips={data.engine3Flips} />
          <Timeline episodes={data.episodes || []} />
          <Lessons />
        </>
      ) : null}
    </div>
  );
}

export function reviewUrl(date, base = API_BASE) {
  return `${base}${REVIEW_PATH}${date ? `?date=${encodeURIComponent(date)}` : ""}`;
}

export default function DailyTradeReviewPage({ fetchImpl } = {}) {
  // "" = ask the backend for the last finished session (it returns the date).
  const [date, setDate] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get("date") || "";
    } catch {
      return "";
    }
  });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const skipNextLoad = useRef(false); // set when the backend filled in the default date
  const requestId = useRef(0);

  useEffect(() => {
    if (skipNextLoad.current) {
      skipNextLoad.current = false;
      return undefined;
    }
    const id = ++requestId.current;
    const ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    setData(null); // never show the previous date's numbers under a new date
    setError(null);
    setLoading(true);
    (async () => {
      try {
        const r = await (fetchImpl || fetch)(reviewUrl(date), { cache: "no-store", signal: ctl?.signal });
        const j = await r.json();
        if (id !== requestId.current) return; // a newer date was picked
        if (!r.ok || j?.ok === false) throw new Error(j?.reason || j?.error || `HTTP ${r.status}`);
        setData(j);
        if (!date && j?.date) {
          skipNextLoad.current = true; // already have this date's data: no second fetch
          setDate(j.date);
        }
      } catch (e) {
        if (id !== requestId.current || e?.name === "AbortError") return;
        setError(String(e?.message || e));
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    })();
    return () => ctl?.abort();
  }, [date, fetchImpl]);

  return <DailyTradeReviewView data={data} date={date} onDateChange={setDate} loading={loading} error={error} />;
}
