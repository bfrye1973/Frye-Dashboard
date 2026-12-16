// Engine 29 — ES Active Move v3 (shadow) card view, PREVIEW PAGE ONLY
// (backend #937, owner rule sheet docs/engine29/rules/ES_ACTIVE_MOVE_V3.md).
// Pure and testable. Reads only data.marketCharacter.vnext.cards.activeMoveV3.
// Colours from the sheet: green = up, red = down, yellow = negotiating /
// fading / failed breakout, gray = no box yet / closed / no data.
// Evidence only: never buy / sell / long / short / GO words.

import { fmtPrice, fmtTime, fmtSignedPts } from "./engine29PreviewViewModel";

const finite = (x) => typeof x === "number" && Number.isFinite(x);

// Sheet colour -> card tone (Engine29NewCards palette: warn = yellow).
export const V3_TONE = { green: "good", red: "bad", yellow: "warn", gray: "muted" };

const HEADLINE = {
  NO_BOX_YET: "NO BOX YET",
  NEGOTIATING: "NEGOTIATING",
  BREAKOUT_UP: "BREAKOUT UP",
  BREAKOUT_DOWN: "BREAKOUT DOWN",
  TRENDING_UP: "TRENDING UP",
  TRENDING_DOWN: "TRENDING DOWN",
  FADING: "FADING",
  FAILED_BREAKOUT: "FAILED BREAKOUT",
  CLOSED: "MARKET CLOSED",
  NO_DATA: "NO DATA",
};

const boxText = (b) => (b && finite(b.low) && finite(b.high) ? `${fmtPrice(b.low)}–${fmtPrice(b.high)}` : null);

function held(min) {
  if (!finite(min)) return null;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}

export function activeMoveV3Card(c, now = Date.now()) {
  const key = "activeMoveV3";
  const title = "ES Active Move v3 (shadow)";
  const base = { key, title, stale: false, staleText: null, lines: [], notes: [], warning: null, warnings: [] };
  if (!c) {
    return { ...base, headline: "NO DATA YET", sentence: "Waiting for the backend with the v3 card (#937).", tone: "muted" };
  }
  if (c.available === false) {
    return { ...base, headline: "NO DATA YET", sentence: "This card failed on the last build.", tone: "muted", unavailable: true };
  }
  const st = c.state;
  const tone = V3_TONE[c.colour] || "muted";
  const box = c.box;
  const m = c.move;
  const lines = [];
  const notes = [];
  let headline = HEADLINE[st] || "NO DATA";
  let sentence = "";

  if (box) {
    headline = st === "NEGOTIATING" ? `NEGOTIATING — ${boxText(box)}` : headline;
    const rn = (box.roundNumbers || [])[0];
    const parts = [`Box ${boxText(box)} since ${fmtTime(box.formedAt, now)}`];
    if (held(box.heldMinutes)) parts.push(`held ${held(box.heldMinutes)}`);
    if (st === "NEGOTIATING" && rn) parts.push(`${fmtPrice(rn.level)} round number${rn.inBox ? " in the box" : ` ${rn.ptsOutside} pts away`}`);
    sentence = parts.join(" · ");
    lines.push(`Rejections: top ${box.rejections?.high ?? 0} · bottom ${box.rejections?.low ?? 0}`);
  }
  if (m && (st.startsWith("BREAKOUT") || st.startsWith("TRENDING") || st === "FADING")) {
    const word = m.direction === "UP" ? "above" : "below";
    if (st.startsWith("BREAKOUT")) headline = `${HEADLINE[st]} — closed ${word} ${fmtPrice(m.boxEdge)}`;
    else headline = `${HEADLINE[st]} — best ${fmtPrice(m.best)} (${fmtSignedPts(m.pointsFromEdgeToBest)}) · now ${fmtSignedPts(m.pointsNow)}`;
    lines.unshift(`From box edge ${fmtPrice(m.boxEdge)}: best ${fmtPrice(m.best)} (${fmtSignedPts(m.pointsFromEdgeToBest)}), now ${fmtSignedPts(m.pointsNow)}`);
    lines.push(m.confirmedBy30mAt ? `Confirmed by the ${fmtTime(m.confirmedBy30mAt, now)} 30m close` : "Not confirmed by a 30m close yet");
    if (st === "FADING") lines.push(`Gave back more than half (half line ${fmtPrice(m.halfGivebackLevel)})`);
  }
  if (st === "FAILED_BREAKOUT" && c.failed) {
    lines.unshift(`${c.failed.direction === "UP" ? "Up" : "Down"} break closed back inside at ${fmtTime(c.failed.at, now)} · shown 30 min`);
  }
  if (st === "NO_BOX_YET") sentence = "Waiting for 4 overlapping 10m candles this session.";
  if (st === "CLOSED") sentence = "ES market closed.";
  if (st === "NO_DATA") sentence = c.reason === "STALE_10M_BARS" ? "10m candles are late — last state not shown as new." : "No finished 10m candles.";
  if (c.lastFinished10mBar) notes.push(`Last finished 10m candle ${fmtTime(c.lastFinished10mBar, now)}${finite(c.lastClose) ? ` · close ${fmtPrice(c.lastClose)}` : ""}`);
  notes.push("Shadow only — rule sheet #937; compare with the current card.");
  return { ...base, headline, sentence, tone, lines, notes };
}

export default activeMoveV3Card;
