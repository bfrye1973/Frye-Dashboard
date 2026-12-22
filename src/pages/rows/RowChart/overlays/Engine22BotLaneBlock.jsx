// Engine 22 two-lane cards (owner 12/22/2026 ~10:00 AZ "update these strategy cards every 10 minutes with 2 different lanes";
// 09:54 AZ Micro + Submicro first). Backend rule sheet: frye-market-backend docs/engine22/TWO_LANE_CARDS_RULE_SHEET.md.
// A small BOT lane block under the owner content of a strategy card: label "BOT — UNVERIFIED", expected next, status, wrong-if, six
// boxes, age, agrees / disagrees. Reads `card.lanes` only; the owner content above it is unchanged. Display only, evidence only.
import React from "react";

export const BOT_LANE_SCHEMA = "engine22.twoLaneCards.v1";
const f2 = v => (typeof v === "number" && Number.isFinite(v) ? v.toFixed(2) : "—");
const STATUS_TEXT = {RUNNING: "RUNNING", NEAR_END: "NEAR END (approach)", CANDIDATE_END: "END CANDIDATE (reaction)", WRONG_IF_FIRED: "WRONG-IF FIRED",
  COUNT_INVALID: "COUNT INVALID", NO_BARS: "NO BARS", NO_OWNER_POINT: "NO OWNER POINT", UNKNOWN: "UNKNOWN (stale)"};

/** The lanes block of a card, or null when the card has none (Minor / Minute today). */
export function botLaneOf(card) {
  const l = card?.lanes;
  return l && typeof l === "object" && l.schema === BOT_LANE_SCHEMA && l.noExecution === true ? l : null;
}

export default function Engine22BotLaneBlock({lanes}) {
  if (!lanes) return null;
  const bot = lanes.bot || {}, r = lanes.reader || {}, fr = lanes.freshness || {};
  const stale = r.readerStatus === "UNKNOWN" || fr.stale === true;
  const agrees = lanes.agreesWithOwner;
  const status = stale ? "UNKNOWN" : bot.status;
  const boxes = Array.isArray(bot.boxes) ? bot.boxes.slice(0, 6) : [];
  const zone = bot.expectedNext?.zone;
  const border = stale ? "#6b7280" : agrees === "no" ? "#f59e0b" : "#334155";
  return (
    <div data-testid="engine22-bot-lane" style={{border: `1px dashed ${border}`, borderRadius: 8, padding: 6, display: "grid", gap: 3, background: "#0d1117"}}>
      <div style={{display: "flex", justifyContent: "space-between", gap: 6}}>
        <span style={{color: "#c4b5fd", fontWeight: 1000, fontSize: 11}}>{lanes.label || "BOT — UNVERIFIED"}</span>
        <span style={{color: stale ? "#9ca3af" : agrees === "yes" ? "#86efac" : agrees === "no" ? "#fbbf24" : "#9ca3af", fontWeight: 900, fontSize: 10}}>
          {agrees === "yes" ? "AGREES WITH OWNER" : agrees === "no" ? "DISAGREES" : "NO OWNER COUNT"}
        </span>
      </div>
      {lanes.disagreement?.text ? <div style={{color: "#fbbf24", fontSize: 10, fontWeight: 900}}>{lanes.disagreement.text}</div> : null}
      {bot.available ? (
        <>
          <div style={{color: "#e5e7eb", fontSize: 10}}>{bot.leading?.text || "—"}</div>
          <div style={{fontSize: 10, color: "#cbd5e1"}}>
            <b>Status:</b> {STATUS_TEXT[status] || status || "—"}
            {bot.expectedNext ? <> · <b>Next:</b> {bot.expectedNext.text}{zone ? ` ~${f2(zone.midDisplay)} (${f2(zone.lowDisplay)}–${f2(zone.highDisplay)})` : ""}</> : null}
          </div>
          {bot.wrongIf ? <div style={{fontSize: 10, color: "#fca5a5"}}><b>Wrong if:</b> {bot.wrongIf.displayRule || bot.wrongIf.rule}</div> : null}
          {boxes.length ? (
            <div style={{display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 3}}>
              {boxes.map(b => (
                <div key={b.key} style={{border: `1px solid ${b.status === "TOUCHED" ? "#166534" : "#1f2937"}`, borderRadius: 5, padding: "2px 4px",
                  background: b.status === "TOUCHED" ? "#0f2a1a" : "transparent", opacity: b.displayOnly ? 0.7 : 1}}>
                  <div style={{fontSize: 9, color: "#94a3b8", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap"}}>{b.label}</div>
                  <div style={{fontSize: 11, color: "#e5e7eb", fontWeight: 900}}>{f2(b.displayPrice ?? b.price)}</div>
                </div>
              ))}
            </div>
          ) : null}
          {bot.aiRead ? <div style={{fontSize: 9, color: "#a5b4fc"}}>AI read (beside, {bot.aiRead.ageMin} min): {bot.aiRead.wave} {bot.aiRead.direction || ""} {bot.aiRead.status || ""}</div> : null}
        </>
      ) : <div style={{fontSize: 10, color: "#9ca3af"}}>{STATUS_TEXT[bot.status] || bot.status || "—"}</div>}
      <div style={{fontSize: 9, color: stale ? "#fbbf24" : "#6b7280"}}>
        Last bar checked {fr.lastBarCheckedAz ? `${fr.lastBarCheckedAz} AZ` : "—"} · {fr.ageMin ?? "—"} min ago{stale ? " · STALE = UNKNOWN for readers" : ""}
        {lanes.displayContract ? ` · ${lanes.displayContract} prices` : ""} · evidence only, owner lane wins
      </div>
    </div>
  );
}
