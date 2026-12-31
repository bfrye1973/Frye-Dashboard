import {WAVE_DEGREE_COLOR} from "../waveNodePresentation";
import React from "react";
import Engine22BotLaneBlock, {botLaneOf} from "./Engine22BotLaneBlock";

const FS = {
  title: 14,
  small: 12,
  micro: 10,
  tiny: 11,
};

const DEFAULT_DEGREE_ORDER = ["submicro", "micro", "subminute", "minute", "minor", "intermediate", "primary"];

function wavePrice(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n.toFixed(2) : "—";
}

function toneForDegree(degree, state) {
  const direction = String(state?.direction || "").toUpperCase();
  const badge = String(state?.badge || "").toUpperCase();

  if (degree === "micro") return "watch";
  if (direction === "DOWN") return "short";
  if (direction === "UP") return "long";
  if (badge.includes("W5") || badge.includes("W3")) return "long";
  return state?.active === true ? "watch" : "wait";
}

function subtitleForDegree(degree, state) {
  if (state?.subtitle) return state.subtitle;
  if (degree === "micro") return "Immediate timing";
  if (degree === "subminute") return "Immediate wave path";
  if (degree === "minute") return "Tactical wave";
  if (degree === "minor") return "Parent impulse candidate";
  if (degree === "intermediate") return "Higher-timeframe context";
  if (degree === "primary") return "Highest-timeframe context";
  return "Structural context";
}

function Badge({ text, tone = "watch" }) {
  const palette =
    tone === "short"
      ? { color: "#fca5a5", border: "#7f1d1d", background: "#2a0d0d" }
      : tone === "long"
      ? { color: "#86efac", border: "#166534", background: "#071b0d" }
      : tone === "wait"
      ? { color: "#94a3b8", border: "#334155", background: "#0f172a" }
      : { color: "#bfdbfe", border: "#1d4ed8", background: "#0b1736" };

  return (
    <span
      style={{
        color: palette.color,
        border: `1px solid ${palette.border}`,
        background: palette.background,
        borderRadius: 999,
        padding: "3px 7px",
        fontSize: FS.micro,
        fontWeight: 1000,
        lineHeight: 1,
        whiteSpace: "nowrap",
      }}
    >
      {text || "CTX"}
    </span>
  );
}

function Engine22Line({ label, value, tone = "default" }) {
  const color =
    tone === "short"
      ? "#fca5a5"
      : tone === "long"
      ? "#86efac"
      : tone === "warning" || tone === "warn" || tone === "watch"
      ? "#fbbf24"
      : tone === "muted"
      ? "#94a3b8"
      : "#e5e7eb";

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "68px minmax(0,1fr)",
        gap: 6,
        alignItems: "start",
        minWidth: 0,
      }}
    >
      <div
        style={{
          color: "#94a3b8",
          fontSize: 11,
          fontWeight: 1000,
          lineHeight: 1.1,
          textTransform: "uppercase",
          letterSpacing: ".025em",
        }}
      >
        {label}
      </div>

      <div
        style={{
          color,
          fontSize: FS.small,
          fontWeight: 1000,
          lineHeight: 1.15,
          wordBreak: "break-word",
        }}
      >
        {value}
      </div>
    </div>
  );
}

function Engine22TargetGrid({ title, levels, collapsed = false, badge = "LEVELS", note = null, brokenNote = null, inner = null }) {
  const rows = Array.isArray(levels)
    ? levels.filter((level) => Number.isFinite(Number(level?.price)))
    : [];

  if (!rows.length) return null;

  // A14: a map kept as history (e.g. the W3 map once W4 starts) renders collapsed.
  if (collapsed) {
    return (
      <details style={{border:"1px solid #334155",borderRadius:10,background:"#0b1220",padding:7}}>
        <summary style={{color:"#94a3b8",fontSize:FS.micro,fontWeight:1000,cursor:"pointer"}}>{title}</summary>
        <div style={{marginTop:6}}><Engine22TargetGrid title={title} levels={levels} /></div>
      </details>
    );
  }

  return (
    <div
      style={{
        border: "1px solid #1f3d20",
        borderRadius: 10,
        background: "#061108",
        padding: 7,
        display: "grid",
        gap: 6,
        // A15: a broken scenario box is dimmed (its red BROKEN line stays readable below).
        ...(brokenNote ? { opacity: 0.55 } : {}),
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 6,
          alignItems: "center",
        }}
      >
        <div
          style={{
            color: "#86efac",
            fontSize: FS.micro,
            fontWeight: 1000,
          }}
        >
          {title}
        </div>

        {badge ? <Badge text={badge} tone="long" /> : null}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(0,1fr))",
          gap: 5,
        }}
      >
        {rows.map((level, index) => {
          // A15: a structural boundary tile (e.g. 1.000 = W3 high, B cannot exceed it): never a touch target.
          if (typeof level.boundaryLabel === "string") {
            return (
              <div key={`${level.key || level.label || "boundary"}-${index}`}
                style={{border:"1px dashed #be123c",borderRadius:8,background:"#1b1013",padding:"5px 6px",minWidth:0}}>
                <div style={{color:"#fda4af",fontSize:11,fontWeight:1000,lineHeight:1}}>{level.label}</div>
                <div style={{color:"#f8fafc",fontSize:FS.small,fontWeight:1000,lineHeight:1.1}}>{wavePrice(level.price)}</div>
                <div style={{color:"#fda4af",fontSize:FS.tiny,fontWeight:1000}}>{level.boundaryLabel}</div>
              </div>
            );
          }
          // Owner-only Micro/Subminute projections have explicit WATCH status.
          // Never color those cards as a confirmed green touch by default.
          const ownerObserved = (level.status === "OWNER_OBSERVED_TOUCH" ||
            level.status === "TOUCHED") &&
            level.touchEvidenceType === "OWNER_CHART_OBSERVATION";
          const observedTouch = !ownerObserved && level.status === "TOUCHED" &&
            level.touchEvidenceAvailable === true &&
            typeof level.touchEvidenceType === "string";
          const verified = level.status === "TOUCHED" &&
            level.touchEvidence?.verified === true;
          // A12: a locked W2 level reached below the W2 low after W2 is a count break (red), never green.
          const countBreak = level.status === "BELOW_W2_LOW" || level.status === "LIVE_BELOW_W2_LOW";
          // Owner 12/06 15:19 AZ: a level below the (iv) floor is not live (greyed, never WATCH).
          const dead = level.belowFloor === true || level.status === "BELOW_FLOOR";
          const pending = !dead && !ownerObserved && !observedTouch && !verified && !countBreak;
          // A14: a W4 level at or below the W1 high (overlap line) sits in the count-break zone.
          const breakZone = level.countBreakZone === true;
          const color = dead ? "#64748b" : countBreak ? "#fca5a5" : pending ? (breakZone ? "#fda4af" : "#fbbf24") : "#86efac";
          return (
            <div
              key={`${level.key || level.label || "level"}-${index}`}
              style={{
                // A12: the level nearest to the live price is highlighted (blue frame).
                border: dead ? "1px dashed #334155" : level.nearest === true ? "2px solid #60a5fa" : countBreak ? "1px solid #7f1d1d" : breakZone ? "1px dashed #be123c" : pending ? "1px solid rgba(245,158,11,.45)" : "1px solid rgba(34,197,94,.35)",
                borderRadius: 8,
                background: dead ? "#0f141c" : countBreak || breakZone ? "#1b1013" : pending ? "#19150b" : "#081509",
                opacity: dead ? 0.6 : 1,
                padding: "5px 6px",
                minWidth: 0,
              }}
            >
              <div style={{color,fontSize:11,fontWeight:1000,lineHeight:1}}>
                {level.label}
              </div>
              <div style={{color:"#f8fafc",fontSize:FS.small,fontWeight:1000,lineHeight:1.1}}>
                {wavePrice(level.price)}
              </div>
              {pending ? <div style={{color,fontSize:FS.tiny,fontWeight:900}}>WATCH</div> : null}
              {dead ? <div data-e22-below-floor="1" style={{color,fontSize:FS.tiny,fontWeight:1000}}>{String(level.floorLabel || "below the floor: not live").toUpperCase()}</div> : null}
              {ownerObserved ? <div style={{color,fontSize:FS.tiny,fontWeight:900}}>TOUCHED · OWNER CHART</div> : null}
              {observedTouch ? <div style={{color,fontSize:FS.tiny,fontWeight:900}}>{level.touchEvidenceType === "OWNER_W2_LOW_ANCHOR" ? "TOUCHED · W2 (OWNER W2 LOW)" :
                level.touchEvidenceType === "OWNER_W2_LOW_SO_FAR" ? "TOUCHED · OWNER W2 LOW SO FAR" :
                level.touchEvidenceType === "OWNER_C_LOW" ? "TOUCHED · OWNER C LOW" :
                level.touchEvidenceType === "ES_CURRENT_SNAPSHOT_AT_OR_ABOVE_LEVEL" || level.touchEvidenceType === "ES_CURRENT_PRICE" ? "REACHED · ES SNAPSHOT" : "TOUCHED · ES PRICE"}
                {level.touchPhase === "W3_PULLBACK" ? " · W3 PULLBACK" : ""}</div> : null}
              {countBreak ? <div style={{color,fontSize:FS.tiny,fontWeight:1000}}>{level.status === "LIVE_BELOW_W2_LOW" ? "BELOW W2 LOW · LIVE QUOTE (NOT CLOSED)" : "BELOW W2 LOW · COUNT BREAK"}</div> : null}
              {verified && !(level.compactStatus === true && observedTouch) ? <div style={{color,fontSize:FS.tiny,fontWeight:900}}>TOUCHED · VERIFIED</div> : null}
              {typeof level.priority === "string" ? <div style={{color:"#cbd5e1",fontSize:FS.tiny,fontWeight:900}}>{level.priority}</div> : null}
              {breakZone ? <div style={{color:"#fda4af",fontSize:FS.tiny,fontWeight:1000}}>{level.zoneLabel || "BELOW W1 HIGH: COUNT BREAK ZONE"}</div> : null}
              {level.nearest === true ? <div style={{color:"#93c5fd",fontSize:FS.tiny,fontWeight:1000}}>NEAREST TO PRICE</div> : null}
            </div>
          );
        })}
      </div>
      {/* A18 (owner rule 12/02): the active leg's inner a / inner b / inner c targets and clusters. */}
      {inner && Array.isArray(inner.rows) && inner.rows.length ? (
        <div data-e22-inner-legs="1" style={{border:"1px solid #334155",borderRadius:8,background:"#0b1220",padding:"5px 6px",display:"grid",gap:3}}>
          <div style={{color:"#93c5fd",fontSize:FS.tiny,fontWeight:1000}}>{inner.title}</div>
          {inner.rows.map((r) => <div key={r.k} style={{color:r.tone==="warn"?"#fbbf24":"#e2e8f0",fontSize:FS.tiny,fontWeight:900}}>{r.text}</div>)}
        </div>
      ) : null}
      {note ? <div style={{color:"#fda4af",fontSize:FS.tiny,fontWeight:1000}}>{note}</div> : null}
      {brokenNote ? <div style={{color:"#f87171",fontSize:FS.small,fontWeight:1000}}>{brokenNote}</div> : null}
    </div>
  );
}

// A15 (owner 2026-12-02): Submicro W4 dual scenario, kept to two boxes side by side (stacked when narrow).
function Engine22ScenarioPair({ groups }) {
  const shown = (Array.isArray(groups) ? groups : []).filter((g) => Array.isArray(g?.levels) && g.levels.length);
  if (!shown.length) return null;
  return (
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, minmax(230px, 1fr))",gap:6,alignItems:"start"}}>
      {shown.map((g) => <Engine22TargetGrid key={g.key} title={g.title} levels={g.levels} badge={g.badge} note={g.note} brokenNote={g.brokenNote ?? null} inner={g.inner ?? null} />)}
    </div>
  );
}

function RulesBox({ rules }) {
  if (!Array.isArray(rules) || !rules.length) return null;

  return (
    <div
      style={{
        border: "1px solid #5b3a10",
        borderRadius: 10,
        background: "#171005",
        padding: 7,
        display: "grid",
        gap: 6,
      }}
    >
      <div
        style={{
          color: "#fbbf24",
          fontSize: FS.micro,
          fontWeight: 1000,
        }}
      >
        Structural rules
      </div>

      {rules.map((rule, index) => (
        <Engine22Line
          key={`${index}-${rule}`}
          label={index === 0 ? "Rule" : ""}
          value={rule}
          tone="warn"
        />
      ))}
    </div>
  );
}

function FibTransitionColumn({ title, subtitle, levels, tone = "long" }) {
  const rows = Array.isArray(levels)
    ? levels.filter((item) => Number.isFinite(Number(item?.price)))
    : [];

  const accent =
    tone === "short"
      ? "#f87171"
      : "#86efac";

  const border =
    tone === "short"
      ? "rgba(239,68,68,.34)"
      : "rgba(34,197,94,.34)";

  const background =
    tone === "short"
      ? "rgba(69,10,10,.22)"
      : "rgba(5,46,22,.22)";

  return (
    <div
      style={{
        border: `1px solid ${border}`,
        borderRadius: 9,
        padding: 7,
        background,
        minWidth: 0,
      }}
    >
      <div style={{ color: accent, fontSize: 11, fontWeight: 1000 }}>
        {title}
      </div>
      <div style={{ color: "#94a3b8", fontSize: 9, fontWeight: 800, marginTop: 2, marginBottom: 5 }}>
        {subtitle}
      </div>

      <div style={{ display: "grid", gap: 3 }}>
        {rows.map((item) => (
          <div
            key={item.key || `${title}-${item.label}`}
            style={{
              display: "grid",
              gridTemplateColumns: "42px 1fr auto",
              gap: 5,
              alignItems: "center",
              borderTop: "1px solid rgba(148,163,184,.08)",
              paddingTop: 3,
            }}
          >
            <span style={{ color: "#94a3b8", fontSize: 9, fontWeight: 900 }}>
              {item.label || "—"}
            </span>
            <span style={{ color: "#f8fafc", fontSize: 10, fontWeight: 1000 }}>
              {wavePrice(item.price)}
            </span>
            <span
              style={{
                color: item.status === "TOUCHED" ? "#86efac" : "#fbbf24",
                fontSize: 9,
                fontWeight: 1000,
              }}
            >
              {item.status || "WATCH"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function MicroTransitionFibPanel({ transition }) {
  if (transition?.available !== true) return null;

  return (
    <div
      style={{
        border: "1px solid rgba(56,189,248,.45)",
        borderRadius: 10,
        padding: 7,
        background: "rgba(8,47,73,.18)",
        display: "grid",
        gap: 6,
      }}
    >
      <div>
        <div style={{ color: "#7dd3fc", fontSize: 11, fontWeight: 1000 }}>
          {transition?.headline || "W2 DOWN + W3 UP — transition confirming"}
        </div>
        <div style={{ color: "#94a3b8", fontSize: 9, fontWeight: 800, marginTop: 2 }}>
          Both Fib maps stay visible while canonical W3 is still developing.
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(2,minmax(0,1fr))",
          gap: 6,
        }}
      >
        <FibTransitionColumn
          title="W2 DOWN FIBS"
          subtitle={`W2 ${transition?.w2Down?.state || "—"} • low ${wavePrice(transition?.anchors?.w2Low)}`}
          levels={transition?.w2Down?.levels}
          tone="short"
        />
        <FibTransitionColumn
          title="W3 UP FIBS"
          subtitle={`Launch from ${wavePrice(transition?.anchors?.w2Low)} • W1 length ${wavePrice(transition?.anchors?.w1Length)}`}
          levels={transition?.w3Up?.levels}
          tone="long"
        />
      </div>
    </div>
  );
}

function MicroMidlineBanner({ confluence }) {
  if (confluence?.active !== true) return null;

  return (
    <div
      style={{
        border: "1px solid rgba(250,204,21,.70)",
        borderLeft: "4px solid #facc15",
        borderRadius: 9,
        background: "rgba(113,63,18,.22)",
        padding: "7px 8px",
      }}
    >
      <div style={{ color: "#fde047", fontSize: 12, fontWeight: 1000 }}>
        A++ TRADING HAPPENING
      </div>
      <div style={{ color: "#fef3c7", fontSize: 10, fontWeight: 900, marginTop: 2 }}>
        Micro {confluence?.activeWave || "—"} + negotiated midpoint {wavePrice(confluence?.negotiatedZone?.midline)}
        {Number.isFinite(Number(confluence?.distanceToMidline))
          ? ` • distance ${Number(confluence.distanceToMidline).toFixed(2)} pts`
          : ""}
      </div>
      <div style={{ color: "#94a3b8", fontSize: 9, fontWeight: 800, marginTop: 2 }}>
        Confluence quality only — Engine 6 permission still required.
      </div>
    </div>
  );
}

function MicroPositionBanner({ context }) {
  if (!context || context.positionPresent !== true) return null;

  const severity = String(context?.conflictSeverity || "NONE").toUpperCase();
  const conflict = context?.positionConflict === true;
  const critical = severity === "CRITICAL";
  const high = severity === "HIGH";

  const color =
    critical
      ? "#fca5a5"
      : high
      ? "#fdba74"
      : conflict
      ? "#fde68a"
      : "#86efac";

  const border =
    critical
      ? "rgba(239,68,68,.68)"
      : high
      ? "rgba(249,115,22,.62)"
      : conflict
      ? "rgba(251,191,36,.52)"
      : "rgba(34,197,94,.42)";

  const positions = Array.isArray(context?.positions)
    ? context.positions
    : [];

  return (
    <div
      style={{
        border: `1px solid ${border}`,
        borderRadius: 9,
        background: conflict ? "rgba(69,10,10,.16)" : "rgba(5,46,22,.16)",
        padding: "7px 8px",
        display: "grid",
        gap: 4,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 6,
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        <div style={{ color, fontSize: 11, fontWeight: 1000 }}>
          MICRO POSITION AWARENESS
        </div>
        <Badge
          text={conflict ? `CONFLICT ${severity}` : "ALIGNED"}
          tone={conflict ? "short" : "long"}
        />
      </div>

      {positions.slice(0, 3).map((position, index) => (
        <div
          key={position?.tradeId || index}
          style={{
            display: "grid",
            gridTemplateColumns: "1fr auto",
            gap: 7,
            fontSize: 10,
            fontWeight: 900,
          }}
        >
          <span style={{ color: "#e5e7eb" }}>
            {String(position?.direction || "—").toUpperCase()} × {position?.remainingQty ?? "?"}
            {position?.accountMode ? ` • ${position.accountMode}` : ""}
          </span>
          <span style={{ color }}>
            {position?.microAlignment || "—"}
          </span>
        </div>
      ))}

      <div style={{ color: "#cbd5e1", fontSize: 10, fontWeight: 900 }}>
        Micro posture: {String(context?.tradePosture || "NEUTRAL").replaceAll("_", " ")}
      </div>

      {context?.doNotAddAgainstImpulse === true ? (
        <div style={{ color: "#fca5a5", fontSize: 11, fontWeight: 1000 }}>
          DO NOT ADD AGAINST THE EMERGING MICRO IMPULSE
        </div>
      ) : null}
    </div>
  );
}

// Read-only SUBMICRO display; no canonical wave state or trading changes.
function submicroW4Display(shadow, transition) {
  if (shadow?.available !== true || shadow?.w3OneToOne?.touched !== true ||
      shadow?.w4DownCandidate !== true || transition?.available !== true ||
      shadow?.w3OneToOne?.countId !== transition?.sourceCountId) return null;
  const peak = Number(shadow?.w4CandidateEvidence?.peakHigh);
  const origin = Number(transition?.anchors?.w2Low);
  if (!Number.isFinite(peak) || !Number.isFinite(origin) || peak <= origin) return null;
  // Only completed-candle lows published for this same W3/W4 observation
  // may mark a retracement touched. A price rebound cannot erase the touch.
  const evidence = shadow?.w4CandidateEvidence;
  const completedLow = evidence?.minimumPostPeakLow;
  const hasVerifiedLow = evidence?.sourceCountId === transition?.sourceCountId &&
    typeof completedLow === "number" && Number.isFinite(completedLow);
  return {peak, fibs: [0.236, 0.382, 0.5, 0.618, 0.786].map(ratio => {
    const price = Math.round((peak - (peak - origin) * ratio) * 4) / 4;
    return {
      key: "w4-" + ratio, label: ratio.toFixed(3), price,
      status: hasVerifiedLow && completedLow <= price ? "TOUCHED" : "WATCH",
    };
  })};
}

// Owner degree recount 12/03: wave n in the series the card's own wave marks use ((1)…(5), ①…⑤, (i)…(v), 1…5).
const ENGINE22_MARK_SERIES=[["(1)","(2)","(3)","(4)","(5)"],["①","②","③","④","⑤"],["(i)","(ii)","(iii)","(iv)","(v)"],["1","2","3","4","5"]];
function engine22WaveMark(waves,n){
  const list=Array.isArray(waves)?waves:[];
  const own=list.find(x=>x?.wave===n)?.mark;
  if(own) return String(own);
  const ref=list.find(x=>x&&x.mark);
  const series=ref?ENGINE22_MARK_SERIES.find(sr=>sr[ref.wave-1]===String(ref.mark)):null;
  return series?series[n-1]:"W"+n;
}

// "12/08 07:10 AZ" from a UTC ISO time (Arizona = UTC-7, no DST); "" when missing.
const e22AzShort=iso=>{const ms=Date.parse(String(iso||""));if(!Number.isFinite(ms))return "";
  const d=new Date(ms-7*3600000),p=n=>String(n).padStart(2,"0");return p(d.getUTCMonth()+1)+"/"+p(d.getUTCDate())+" "+p(d.getUTCHours())+":"+p(d.getUTCMinutes())+" AZ";};
// Unified, read-only risk strip for all seven degrees.
// Warning is separate from a wave-count boundary and from trade permission.
function Engine22WaveRiskStrip({degree,wavelength,protection,invalidations}) {
  // Owner degree recount 12/03 (backend from 22:44Z): the Minor 1 / Minute (iii) cards carry their own reference.
  const rcRoot=wavelength?.ownerNov29LowerDegree?.schema==="engine22.ownerNov29LowerDegreeResearch.v1"&&wavelength.ownerNov29LowerDegree.noExecution===true?wavelength.ownerNov29LowerDegree:null;
  const rc=(degree==="minor"||degree==="minute")&&rcRoot?.[degree]?.degree===degree&&rcRoot[degree].noExecution===true?rcRoot[degree]:null;
  // Owner recount 12/06 (backend from 21:01Z): Minute (iv) end CANDIDATE and the Submicro card of its C leg share the
  // (iv) lines: confirm (10m close above B), kill of "(iv) done" (10m close below the C low) and the hard limit.
  // Owner recount 12/07: Minute (ii) DOWN candidate and the Submicro card of its C leg share the (ii) lines: confirm
  // (5 waves up + 10m close above), kill (10m close below the (i) start = count dead) and the hard limit.
  // Owner 12/08 06:12 AZ (backend from 13:12Z): Minute (iii) UP candidate (must hold the (ii) C low, kill below the (i) start) and the
  // Submicro 2 card (hard limit = Submicro 1 start; Submicro 3 must exceed the Submicro 1 high).
  // Owner 12/08 15:03 AZ (backend from 22:03Z): Subminute (2) card lines (must hold (C), kill = owner invalidation, P14 confirm) and the
  // neutral Submicro card (no lines).
  const sbm=(degree==="subminute"&&rcRoot?.subminute?.stage==="W2_DOWN_AFTER_W1_UP_AFTER_ABC_CANDIDATE"&&rcRoot.subminute.noExecution===true)?rcRoot.subminute:null;
  const smN=(degree==="submicro"&&rcRoot?.submicro?.stage==="SUPERSEDED_BY_SUBMINUTE_ABC")?rcRoot.submicro:null;
  if (sbm||smN) {
    const box=(title,price,text,red)=>(
      <div style={{padding:6,borderRadius:6,background:red?"#1b1013":"#19150b",border:red?"1px solid #7f1d1d":"1px solid rgba(245,158,11,.45)",minWidth:0}}>
        <div style={{fontSize:9,fontWeight:900,color:red?"#fca5a5":"#fbbf24"}}>{title}</div>
        <div style={{fontSize:14,fontWeight:1000,color:red?"#fecaca":"#fde68a"}}>{Number.isFinite(price)?wavePrice(price):"NOT SET"}</div>
        <div style={{fontSize:9,color:"#cbd5e1"}}>{text}</div>
      </div>);
    const mh=sbm?.w1MustHold??sbm?.mustHold, kr=sbm?.killRule, cf=sbm?.abc?.confirm;
    return (
      <div style={{border:"1px solid #344156",borderRadius:8,padding:7,background:"#0b1420",display:"grid",gap:5}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:4,flexWrap:"wrap"}}>
          <strong style={{fontSize:10,color:"#e2e8f0"}}>INVALIDATION ZONES - WAVE RISK / PROTECTION</strong>
          <span style={{fontSize:9,color:"#94a3b8",fontWeight:900}}>{sbm?"SUBMINUTE (2) DOWN — OWNER 12/08 15:03":"SUBMICRO SUPERSEDED — OWNER 12/08 15:03"}</span>
        </div>
        {sbm?(
          <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:5}}>
            {box("MUST HOLD (C) — DISPLAY"+(mh?.status==="BROKEN"?" — COUNT VOID "+e22AzShort(mh.brokenAtUtc):mh?.status==="BREACHED_BY_WICK"?" — WICK BELOW "+e22AzShort(mh.wickBreach?.closeUtc):""),
              mh?.price,"10m close below: C extending, count void (not a kill)",false)}
            {box((kr?.ownerOverride?"KILL — OWNER INVALIDATION":"KILL")+(kr?.firedAtUtc?" — FIRED "+e22AzShort(kr.firedAtUtc):""),kr?.price,"10m close below: "+String(kr?.alternate||"owner recounts"),true)}
            {box("CONFIRM (P14)",cf?.price,cf?.status==="CLOSE_ABOVE_B_SEEN"?"10m close above (B) seen — 5 up + owner confirm still needed":"5 waves up from (C) + 10m close above (B)",false)}
          </div>
        ):(
          <div style={{fontSize:9,color:"#cbd5e1"}}>No Submicro lines — the live count is on the Subminute card</div>
        )}
        {sbm&&Number.isFinite(sbm.abc?.patternDies?.price)?<div style={{fontSize:9,color:"#94a3b8"}}>{"Pattern dies on a 10m close below "+wavePrice(sbm.abc.patternDies.price)+" (owner line) • only this line stops new trades"}</div>:null}
        <div style={{fontSize:9,color:"#64748b"}}>Read only • Not a trade stop or permission</div>
      </div>
    );
  }
  const m3=(degree==="minute"&&rc?.stage==="W3_UP_CANDIDATE_AFTER_W2_C_END")?rc:null;
  const s2=(degree==="submicro"&&rcRoot?.submicro?.stage==="W2_DOWN_AFTER_W1_UP_CANDIDATE"&&rcRoot.submicro.noExecution===true)?rcRoot.submicro:null;
  if (m3||s2) {
    const box=(title,price,text,red)=>(
      <div style={{padding:6,borderRadius:6,background:red?"#1b1013":"#19150b",border:red?"1px solid #7f1d1d":"1px solid rgba(245,158,11,.45)",minWidth:0}}>
        <div style={{fontSize:9,fontWeight:900,color:red?"#fca5a5":"#fbbf24"}}>{title}</div>
        <div style={{fontSize:14,fontWeight:1000,color:red?"#fecaca":"#fde68a"}}>{Number.isFinite(price)?wavePrice(price):"NOT SET"}</div>
        <div style={{fontSize:9,color:"#cbd5e1"}}>{text}</div>
      </div>);
    return (
      <div style={{border:"1px solid #344156",borderRadius:8,padding:7,background:"#0b1420",display:"grid",gap:5}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:4,flexWrap:"wrap"}}>
          <strong style={{fontSize:10,color:"#e2e8f0"}}>INVALIDATION ZONES - WAVE RISK / PROTECTION</strong>
          <span style={{fontSize:9,color:"#94a3b8",fontWeight:900}}>{m3?"MINUTE (III) UP CANDIDATE — OWNER 12/08":"SUBMICRO 2 DOWN — OWNER 12/08"}</span>
        </div>
        {m3?(
          <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:5}}>
            {box("CONFIRM (II) DONE",m3.confirmRule?.price,String(m3.confirmRule?.rule||"5 waves up + 10m close above"),false)}
            {/* Owner 12/08 08:41 AZ (backend from 15:41Z): the line is the owner invalidation 7190.00 (override of the 7209.50 C low). */}
            {box((m3.mustHold?.ownerOverride?"MUST HOLD — OWNER INVALIDATION":"MUST HOLD")+(m3.mustHold?.status==="BROKEN"?" — BROKEN "+e22AzShort(m3.mustHold.brokenAtUtc):m3.mustHold?.status==="BREACHED_BY_WICK"?" — WICK BELOW "+e22AzShort(m3.mustHold.wickBreach?.closeUtc):""),
              m3.mustHold?.price,"10m close below: "+String(m3.mustHold?.result||"C not done").replace(/->/g,"→"),true)}
            {box("KILL — COUNT DEAD",m3.killRule?.price,"10m close below: "+String(m3.killRule?.alternate||"count dead: owner to recount"),true)}
          </div>
        ):(
          <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:5}}>
            {box((s2.hardLimit?.ownerOverride?"OWNER INVALIDATION":"HARD LIMIT")+(s2.killRule?.firedAtUtc?" — FIRED "+e22AzShort(s2.killRule.firedAtUtc):s2.status==="HARD_LIMIT_BREACHED_BY_WICK"?" — BREACHED BY WICK":""),
              s2.killRule?.price??s2.hardLimit?.price,s2.hardLimit?.ownerOverride?"10m close below: "+String(s2.killRule?.alternate||"")+(Number.isFinite(s2.hardLimit?.ruleBasedLimit?.price)?" · C low "+wavePrice(s2.hardLimit.ruleBasedLimit.price)+" = rule-based limit":""):"10m close below: Submicro 1 broken, "+String(s2.killRule?.alternate||"").replace(/->/g,"→"),true)}
            {s2.countVoid?box("SUBMICRO COUNT VOID",s2.countVoid.cLowSoFar,String(s2.countVoid.label||"owner to set the new Submicro 1 start"),false)
              :box("SUBMICRO 3 MUST EXCEED",s2.next?.mustExceed?.price,String(s2.next?.mustExceed?.label||"Submicro 1 high"),false)}
          </div>
        )}
        <div style={{fontSize:9,color:"#64748b"}}>Read only • Not a trade stop or permission</div>
      </div>
    );
  }
  const w2c=(degree==="minute"&&rc?.stage==="W2_DOWN_CANDIDATE")?rc:
    (degree==="submicro"&&rcRoot?.submicro?.stage==="PARENT_W2_C_TARGETS"&&rcRoot.submicro.noExecution===true)?rcRoot.submicro:null;
  const w4c=w2c?w2c:(degree==="minute"&&rc?.stage==="W4_DOWN_END_CANDIDATE")?rc:
    (degree==="submicro"&&rcRoot?.submicro?.stage==="PARENT_W4_C_TARGETS"&&rcRoot.submicro.noExecution===true)?rcRoot.submicro:null;
  if (w4c) {
    const box=(title,price,text,red)=>(
      <div style={{padding:6,borderRadius:6,background:red?"#1b1013":"#19150b",border:red?"1px solid #7f1d1d":"1px solid rgba(245,158,11,.45)",minWidth:0}}>
        <div style={{fontSize:9,fontWeight:900,color:red?"#fca5a5":"#fbbf24"}}>{title}</div>
        <div style={{fontSize:14,fontWeight:1000,color:red?"#fecaca":"#fde68a"}}>{Number.isFinite(price)?wavePrice(price):"NOT SET"}</div>
        <div style={{fontSize:9,color:"#cbd5e1"}}>{text}</div>
      </div>);
    return (
      <div style={{border:"1px solid #344156",borderRadius:8,padding:7,background:"#0b1420",display:"grid",gap:5}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:4,flexWrap:"wrap"}}>
          <strong style={{fontSize:10,color:"#e2e8f0"}}>INVALIDATION ZONES - WAVE RISK / PROTECTION</strong>
          <span style={{fontSize:9,color:"#94a3b8",fontWeight:900}}>{w2c?"MINUTE (II) DOWN — OWNER 12/07":"MINUTE (IV) END CANDIDATE — OWNER 12/06"}</span>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:5}}>
          {box("CONFIRM (ABOVE)",w4c.confirmRule?.price,String(w4c.confirmRule?.label||"10m close above B"),false)}
          {w2c?box("KILL — COUNT DEAD",w4c.killRule?.price,"10m close below: "+String(w4c.killRule?.alternate||"count dead: owner to recount"),true)
            :w4c.floor?box("FLOOR — COUNT DEAD BELOW",w4c.floor.price,"10m close below: "+String(w4c.killRule?.alternate||"count dead: owner to recount"),true)
            :box("KILL — (IV) DONE",w4c.killRule?.price,"10m close below: "+String(w4c.killRule?.alternate||"C extending"),true)}
          {w4c.w1TopLimit?box("(I) TOP — PASSED",w4c.w1TopLimit.price,String(w4c.w1TopLimit.label||""),false)
            :box("HARD LIMIT",w4c.hardLimit?.price,String(w4c.hardLimit?.label||""),true)}
        </div>
        <div style={{fontSize:9,color:"#64748b"}}>Read only • Not a trade stop or permission</div>
      </div>
    );
  }
  if (rc && Number.isFinite(rc.structuralReference)) {
    const w2m=Array.isArray(rc.waves)?rc.waves.find(x=>x?.wave===2)?.mark:null;
    const text=w2m?w2m+" must hold above "+wavePrice(rc.structuralReference):String(rc.structuralReferenceLabel||"Start "+wavePrice(rc.structuralReference));
    return (
      <div style={{border:"1px solid #344156",borderRadius:8,padding:7,background:"#0b1420",display:"grid",gap:5}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:4,flexWrap:"wrap"}}>
          <strong style={{fontSize:10,color:"#e2e8f0"}}>INVALIDATION ZONES - WAVE RISK / PROTECTION</strong>
          <span style={{fontSize:9,color:"#94a3b8",fontWeight:900}}>OWNER RECOUNT 12/03</span>
        </div>
        <div style={{padding:6,borderRadius:6,background:"#1b1013",border:"1px solid #7f1d1d",minWidth:0}}>
          <div style={{fontSize:9,fontWeight:900,color:"#fca5a5"}}>STRUCTURAL REFERENCE</div>
          <div style={{fontSize:14,fontWeight:1000,color:"#fecaca"}}>{wavePrice(rc.structuralReference)}</div>
          <div style={{fontSize:9,color:"#cbd5e1"}}>{text}</div>
        </div>
        <div style={{fontSize:9,color:"#64748b"}}>Read only • Not a trade stop or permission</div>
      </div>
    );
  }
  const nov29=(degree==="micro"||degree==="submicro") &&
    wavelength?.ownerNov29LowerDegree?.schema==="engine22.ownerNov29LowerDegreeResearch.v1"
    ? wavelength.ownerNov29LowerDegree[degree] : null;
  // Owner recount 12/06: Micro ①-⑤ complete — its count is done; the live lines sit on the Minute (iv) card.
  if (nov29 && (nov29.stage==="W5_COMPLETE_PARENT_W3_END"||nov29.stage==="W5_COMPLETE_PARENT_W1_END")) return (
    <div style={{border:"1px solid #344156",borderRadius:8,padding:7,background:"#0b1420",display:"grid",gap:5}}>
      <strong style={{fontSize:10,color:"#e2e8f0"}}>INVALIDATION ZONES - WAVE RISK / PROTECTION</strong>
      <div style={{fontSize:9,color:"#cbd5e1"}}>{String(nov29.structuralReferenceLabel||"Micro count complete")}</div>
      <div style={{fontSize:9,color:"#64748b"}}>Read only • Not a trade stop or permission</div>
    </div>
  );
  // W3 with an incomplete structural reference: show no strip rather than a legacy one (review, Low).
  if (nov29 && nov29.stage==="W3_UP_DEVELOPING" && !Number.isFinite(nov29.structuralReference)) return null;
  // A14: W4 DOWN — early warning inside the normal W4 zone; hard floor = W1 high (overlap line).
  if (nov29 && nov29.stage==="W4_DOWN_DEVELOPING") {
    const floor=Number.isFinite(nov29.hardFloor?.price)?nov29.hardFloor.price:nov29.structuralReference;
    if (!Number.isFinite(floor)) return null;
    const warn=Number.isFinite(nov29.earlyWarning);
    return (
      <div style={{border:"1px solid #344156",borderRadius:8,padding:7,background:"#0b1420",display:"grid",gap:5}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:4,flexWrap:"wrap"}}>
          <strong style={{fontSize:10,color:"#e2e8f0"}}>INVALIDATION ZONES - WAVE RISK / PROTECTION</strong>
          <span style={{fontSize:9,color:"#94a3b8",fontWeight:900}}>{nov29.ownerCountStatus==="INVALIDATED_CONFIRMED"?"COUNT INVALID — RECOUNT PENDING":"W4 DOWN DEVELOPING"}</span>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:5}}>
          <div style={{padding:6,borderRadius:6,background:"#19150b",border:"1px solid rgba(245,158,11,.45)",minWidth:0}}>
            <div style={{fontSize:9,fontWeight:900,color:"#fbbf24"}}>EARLY WARNING</div>
            <div style={{fontSize:14,fontWeight:1000,color:"#fde68a"}}>{warn?wavePrice(nov29.earlyWarning):"NOT SET"}</div>
            <div style={{fontSize:9,color:"#cbd5e1"}}>{warn?(nov29.earlyWarningLabel||"Owner early warning: inside the normal W4 zone"):"No early-warning rule approved"}</div>
          </div>
          <div style={{padding:6,borderRadius:6,background:"#1b1013",border:"1px solid #7f1d1d",minWidth:0}}>
            <div style={{fontSize:9,fontWeight:900,color:"#fca5a5"}}>HARD FLOOR (OVERLAP)</div>
            <div style={{fontSize:14,fontWeight:1000,color:"#fecaca"}}>{wavePrice(floor)}</div>
            <div style={{fontSize:9,color:"#cbd5e1"}}>{nov29.hardFloor?.label || "W1 high: W4 must not close below"}</div>
          </div>
        </div>
        <div style={{fontSize:9,color:"#94a3b8"}}>A 10m close below the W1 high overlaps W1 and breaks the 5-wave count • review only, not a trade stop</div>
        <div style={{fontSize:9,color:"#64748b"}}>Read only • Not a trade stop or permission</div>
      </div>
    );
  }
  // Owner 12/03 16:19 AZ: wave 2 marked by its legs (ABC) — early warning (C past 1.618 x A) and the hard limit (kill).
  if (nov29 && nov29.stage==="W2_DOWN_DEVELOPING_NOT_COMPLETE" && nov29.recountFromUtc && nov29.w2ALow && Number.isFinite(nov29.hardLimit?.price)) {
    const ew=Number.isFinite(nov29.earlyWarning)?nov29.earlyWarning:null, trig=nov29.earlyWarningRule?.status==="TRIGGERED";
    const m1=Array.isArray(nov29.waves)?String(nov29.waves.find(x=>x?.wave===1)?.mark||"W1"):"W1";
    return (
      <div style={{border:"1px solid #344156",borderRadius:8,padding:7,background:"#0b1420",display:"grid",gap:5}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:4,flexWrap:"wrap"}}>
          <strong style={{fontSize:10,color:"#e2e8f0"}}>INVALIDATION ZONES - WAVE RISK / PROTECTION</strong>
          <span style={{fontSize:9,color:"#94a3b8",fontWeight:900}}>{String(nov29.waves?.find(x=>x?.wave===2)?.mark||"W2")} DOWN — ABC</span>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:5}}>
          <div style={{padding:6,borderRadius:6,background:"#19150b",border:"1px solid rgba(245,158,11,.45)",minWidth:0}}>
            <div style={{fontSize:9,fontWeight:900,color:"#fbbf24"}}>EARLY WARNING{trig?" — TRIGGERED":""}</div>
            <div style={{fontSize:14,fontWeight:1000,color:"#fde68a"}}>{ew!==null?wavePrice(ew):"NOT SET"}</div>
            <div style={{fontSize:9,color:"#cbd5e1"}}>{nov29.earlyWarningLabel||"No early-warning rule approved"}</div>
          </div>
          <div style={{padding:6,borderRadius:6,background:"#1b1013",border:"1px solid #7f1d1d",minWidth:0}}>
            <div style={{fontSize:9,fontWeight:900,color:"#fca5a5"}}>HARD LIMIT (KILL)</div>
            <div style={{fontSize:14,fontWeight:1000,color:"#fecaca"}}>{wavePrice(nov29.hardLimit.price)}</div>
            <div style={{fontSize:9,color:"#cbd5e1"}}>{nov29.hardLimit.label||""}</div>
          </div>
        </div>
        <div style={{fontSize:9,color:"#94a3b8"}}>{"Below the "+m1+" start "+wavePrice(nov29.hardLimit.price)+" breaks the count • review only, not a trade stop"}</div>
        <div style={{fontSize:9,color:"#64748b"}}>Read only • Not a trade stop or permission</div>
      </div>
    );
  }
  // Owner degree recount 12/03: W5 end zone — the cap (W5 shorter than W3) and the kill line.
  if (nov29 && nov29.stage==="W5_UP_END_ZONE") {
    const cap=Number.isFinite(nov29.cap?.below)?nov29.cap.below:null, kill=Number.isFinite(nov29.killRule?.price)?nov29.killRule.price:null;
    if (cap===null && kill===null) return null;
    return (
      <div style={{border:"1px solid #344156",borderRadius:8,padding:7,background:"#0b1420",display:"grid",gap:5}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:4,flexWrap:"wrap"}}>
          <strong style={{fontSize:10,color:"#e2e8f0"}}>INVALIDATION ZONES - WAVE RISK / PROTECTION</strong>
          <span style={{fontSize:9,color:"#94a3b8",fontWeight:900}}>W5 UP — END ZONE</span>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:5}}>
          <div style={{padding:6,borderRadius:6,background:"#19150b",border:"1px solid rgba(245,158,11,.45)",minWidth:0}}>
            <div style={{fontSize:9,fontWeight:900,color:"#fbbf24"}}>CAP (BELOW)</div>
            <div style={{fontSize:14,fontWeight:1000,color:"#fde68a"}}>{cap!==null?wavePrice(cap):"NOT SET"}</div>
            <div style={{fontSize:9,color:"#cbd5e1"}}>{nov29.cap?.label || "W5 shorter than W3"}</div>
          </div>
          <div style={{padding:6,borderRadius:6,background:"#1b1013",border:"1px solid #7f1d1d",minWidth:0}}>
            <div style={{fontSize:9,fontWeight:900,color:"#fca5a5"}}>KILL LINE</div>
            <div style={{fontSize:14,fontWeight:1000,color:"#fecaca"}}>{kill!==null?wavePrice(kill):"NOT SET"}</div>
            <div style={{fontSize:9,color:"#cbd5e1"}}>{nov29.structuralReferenceLabel || "10m close below: count invalid"}</div>
          </div>
        </div>
        <div style={{fontSize:9,color:"#64748b"}}>Read only • Not a trade stop or permission</div>
      </div>
    );
  }
  if (nov29 && nov29.stage==="W3_UP_DEVELOPING" && Number.isFinite(nov29.structuralReference)) {
    const warn=Number.isFinite(nov29.earlyWarning);
    return (
      <div style={{border:"1px solid #344156",borderRadius:8,padding:7,background:"#0b1420",display:"grid",gap:5}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:4,flexWrap:"wrap"}}>
          <strong style={{fontSize:10,color:"#e2e8f0"}}>INVALIDATION ZONES - WAVE RISK / PROTECTION</strong>
          <span style={{fontSize:9,color:"#94a3b8",fontWeight:900}}>{nov29.ownerCountStatus==="INVALIDATED_CONFIRMED"?"COUNT INVALID — RECOUNT PENDING":"W3 UP DEVELOPING"}</span>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:5}}>
          <div style={{padding:6,borderRadius:6,background:"#19150b",border:"1px solid rgba(245,158,11,.45)",minWidth:0}}>
            <div style={{fontSize:9,fontWeight:900,color:"#fbbf24"}}>EARLY WARNING</div>
            <div style={{fontSize:14,fontWeight:1000,color:"#fde68a"}}>{warn?wavePrice(nov29.earlyWarning):"NOT SET"}</div>
            <div style={{fontSize:9,color:"#cbd5e1"}}>{warn?"Owner early warning — W3 at risk below":"No early-warning rule approved"}</div>
          </div>
          <div style={{padding:6,borderRadius:6,background:"#1b1013",border:"1px solid #7f1d1d",minWidth:0}}>
            <div style={{fontSize:9,fontWeight:900,color:"#fca5a5"}}>STRUCTURAL REFERENCE</div>
            <div style={{fontSize:14,fontWeight:1000,color:"#fecaca"}}>{wavePrice(nov29.structuralReference)}</div>
            <div style={{fontSize:9,color:"#cbd5e1"}}>{nov29.structuralReferenceLabel || "W2 low"}</div>
          </div>
        </div>
        <div style={{fontSize:9,color:"#94a3b8"}}>{nov29.ownerCountStatus==="INVALIDATED_CONFIRMED"?"Count invalid (owner) • reference only until the recount, not a trade stop":
          nov29.recountFromUtc&&Array.isArray(nov29.waves)?"Below the "+String(nov29.waves.find(x=>x?.wave===1)?.mark||"W1")+" start "+wavePrice(nov29.structuralReference)+" breaks the count • review only, not a trade stop":
          "Below the W2 low breaks the W3 count • review only, not a trade stop"}</div>
        <div style={{fontSize:9,color:"#64748b"}}>Read only • Not a trade stop or permission</div>
      </div>
    );
  }
  if (nov29 && Number.isFinite(nov29.structuralReference)) {
    return (
      <div style={{border:"1px solid #344156",borderRadius:8,padding:7,background:"#0b1420",display:"grid",gap:5}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:4,flexWrap:"wrap"}}>
          <strong style={{fontSize:10,color:"#e2e8f0"}}>INVALIDATION ZONES - WAVE RISK / PROTECTION</strong>
          <span style={{fontSize:9,color:"#94a3b8",fontWeight:900}}>{protectionTag(nov29)}</span>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:5}}>
          <div style={{padding:6,borderRadius:6,background:"#19150b",border:"1px solid rgba(245,158,11,.45)",minWidth:0}}>
            <div style={{fontSize:9,fontWeight:900,color:"#fbbf24"}}>EARLY WARNING</div>
            <div style={{fontSize:14,fontWeight:1000,color:"#fde68a"}}>NOT SET</div>
            <div style={{fontSize:9,color:"#cbd5e1"}}>No early-warning rule approved</div>
          </div>
          <div style={{padding:6,borderRadius:6,background:"#1b1013",border:"1px solid #7f1d1d",minWidth:0}}>
            <div style={{fontSize:9,fontWeight:900,color:"#fca5a5"}}>STRUCTURAL REFERENCE</div>
            <div style={{fontSize:14,fontWeight:1000,color:"#fecaca"}}>{wavePrice(nov29.structuralReference)}</div>
            <div style={{fontSize:9,color:"#cbd5e1"}}>{nov29.structuralReferenceLabel || "W1 origin"}</div>
          </div>
        </div>
        <div style={{fontSize:9,color:"#94a3b8"}}>{typeof nov29.hardLimit?.label==="string"&&nov29.hardLimit.label?nov29.hardLimit.label+" • review only, not a trade stop":"Below W1 origin breaks the W2 count • review only, not a trade stop"}</div>
        <div style={{fontSize:9,color:"#64748b"}}>Read only • Not a trade stop or permission</div>
      </div>
    );
  }
  if ((degree==="micro" && wavelength?.degrees?.micro?.ownerMicroW4Down) ||
      (degree==="submicro" && wavelength?.degrees?.submicro?.ownerSubmicroADownInsideMicroW4)) {
    const readiness=invalidations?.degrees?.[degree]?.invalidationReadiness;
    const z=readiness?.candidateZone;
    const reference=z?.reviewOnly===true && Number.isFinite(z.low)?wavePrice(z.low):"NOT SET";
    return <div style={{border:"1px solid #344156",borderRadius:8,padding:7,background:"#0b1420",display:"grid",gap:5}}>
      <strong style={{fontSize:10,color:"#e2e8f0"}}>INVALIDATION ZONES — WAVE RISK / PROTECTION</strong>
      <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:5}}>
        <div style={{padding:6,border:"1px solid #80602a",borderRadius:6,background:"#19150b"}}>
          <div style={{fontSize:9,color:"#fbbf24",fontWeight:900}}>EARLY WARNING</div>
          <div style={{fontSize:14,color:"#fde68a",fontWeight:900}}>NOT SET</div>
          <div style={{fontSize:9}}>No warning rule approved</div>
        </div>
        <div style={{padding:6,border:"1px solid #7f1d1d",borderRadius:6,background:"#1b1013"}}>
          <div style={{fontSize:9,color:"#fca5a5",fontWeight:900}}>WORKING WAVE REVIEW</div>
          <div style={{fontSize:14,color:"#fecaca",fontWeight:900}}>{reference}</div>
          <div style={{fontSize:9}}>Start-high recount review only</div>
        </div>
      </div>
      <div style={{fontSize:9,color:"#94a3b8"}}>Above owner 7820.00 start high requires wave review; not an approved invalidation</div>
      <div style={{fontSize:9,color:"#64748b"}}>Read only • Not a trade stop or permission</div>
    </div>;
  }
  const higher=degree==="intermediate"||degree==="primary";
  const minute=degree==="minute";
  const minor=degree==="minor";
  const minuteW1Owner=wavelength?.degrees?.minute?.ownerMinuteW1FormingNov9Research;
  const subminuteW1Owner=wavelength?.degrees?.subminute?.ownerSubminuteW1FormingNov9Research;
  const ownerMinute=wavelength?.degrees?.minute?.ownerMinuteW2Retracement;
  const minuteABC=wavelength?.degrees?.minute?.ownerMinuteAbcResearch;
  const subNov5=wavelength?.degrees?.subminute?.ownerSubminuteNov5AbcResearch;
  const microNov9=wavelength?.degrees?.micro?.ownerMicroW3Nov9ReclassifiedResearch;
  const submicroInternalNov9=wavelength?.degrees?.submicro?.ownerSubmicroW3Nov9InternalResearch;
  const microNov6=wavelength?.degrees?.micro?.ownerMicroW2Nov6Research;
  const submicroNov6=wavelength?.degrees?.submicro?.ownerSubmicroNov6AbcResearch;
  const submicroW3Nov9=wavelength?.degrees?.submicro?.ownerSubmicroW3Nov9Research;
  const minorResearch=wavelength?.degrees?.minor?.ownerMinorW2Research;
  const minorW3Owner=wavelength?.degrees?.minor?.ownerMinorW3Nov9Research;
  const ownerMinor=wavelength?.degrees?.minor?.ownerW5StructuralReference;
  const higherRead=protection?.degrees?.[degree] || null;
  const readiness=invalidations?.degrees?.[degree]?.invalidationReadiness || null;
  const ownerBoundary=degree==="minute" && minuteW1Owner?.version==="engine22.minuteW1FormingNov9Research.v1"
    ? minuteW1Owner.reviewReference
    : degree==="subminute" && subminuteW1Owner?.version==="engine22.subminuteW1FormingNov9Research.v1"
    ? subminuteW1Owner.reviewReference
    : degree==="micro" && microNov9?.version==="engine22.ownerMicroW3Nov9ReclassifiedResearch.v1"
    ? microNov9.structuralReference
    : degree==="submicro" && submicroInternalNov9?.version==="engine22.ownerSubmicroW3Nov9InternalResearch.v1"
    ? submicroInternalNov9.structuralReference
    : degree==="micro" && microNov6?.version==="engine22.microW2Nov6Research.v1"
    ? microNov6.structuralReference
    : degree==="submicro" && submicroW3Nov9?.version==="engine22.submicroW3Nov9Research.v1"
    ? submicroW3Nov9.structuralReference
    : degree==="submicro" && submicroNov6?.version==="engine22.submicroNov6AbcResearch.v1"
    ? submicroNov6.reviewReference
    : degree==="subminute" && subNov5?.version==="engine22.subminuteNov5AbcResearch.v1"
    ? subNov5.reviewReference
    : minute && minuteABC?.version==="engine22.minuteAbcDownNov5Research.v1"
    ? minuteABC.reviewReference
    : minute && ownerMinute?.version==="engine22.minuteW2RetracementOwner.v1"
    ? ownerMinute.structuralReference
    : minor && minorW3Owner?.version==="engine22.minorW3Nov9Research.v1"
    ? minorW3Owner.structuralReference
    : minor && minorResearch?.version==="engine22.minorW2ResearchCardNov5.v1"
    ? minorResearch.reviewReference
    : minor && ownerMinor?.version==="engine22.minorW5StructuralReference.v1"
    ? ownerMinor.price : null;
  const higherBoundary=higherRead?.structuralReference;
  const structural=Number.isFinite(ownerBoundary) && ownerBoundary>0 ? ownerBoundary
    : higher && Number.isFinite(higherBoundary) && higherBoundary>0 ? higherBoundary : null;
  const review=readiness?.candidateZone;
  const reviewPrice=review && Number.isFinite(review.low) && Number.isFinite(review.high)
    ? review.low===review.high ? wavePrice(review.low) : wavePrice(review.low)+"–"+wavePrice(review.high)
    : null;
  const subminuteD=degree==="subminute" && wavelength?.degrees?.subminute?.ownerCurrentDUp?.version==="engine22.subminuteDUpOwnerWorking.v1";
  const microW3=degree==="micro" && wavelength?.degrees?.micro?.ownerMicroW3Up?.version==="engine22.microW3UpOct27Owner.v1";
  const submicroFiveUp=degree==="submicro" && wavelength?.degrees?.submicro?.ownerSubmicroFiveUp?.version==="engine22.submicroFiveUpOct27OwnerWatch.v1";
  const workingUp=submicroFiveUp||microW3||subminuteD;
  const workingReview=workingUp && review?.reviewOnly===true &&
    Number.isFinite(review.low)&&review.low>0 && review.low===review.high;
  const lowerC=(degree==="submicro"&&!submicroFiveUp) || (degree==="micro"&&!microW3) || (degree==="subminute"&&!subminuteD);
  const lowerB=lowerC && review && Number.isFinite(review.low) && review.low>0 &&
    review.low===review.high ? review.low : null;
  const status=(degree==="minute" && minuteW1Owner?.version==="engine22.minuteW1FormingNov9Research.v1") ||
    (degree==="subminute" && subminuteW1Owner?.version==="engine22.subminuteW1FormingNov9Research.v1") ||
    (degree==="micro" && microNov9?.version==="engine22.ownerMicroW3Nov9ReclassifiedResearch.v1") ||
    (degree==="submicro" && submicroInternalNov9?.version==="engine22.ownerSubmicroW3Nov9InternalResearch.v1") ||
    (degree==="micro" && microNov6?.version==="engine22.microW2Nov6Research.v1") ||
    (degree==="submicro" && submicroW3Nov9?.version==="engine22.submicroW3Nov9Research.v1") ||
    (degree==="submicro" && submicroNov6?.version==="engine22.submicroNov6AbcResearch.v1")
    ? "RESEARCH_ONLY" : degree==="subminute" && subNov5?.version==="engine22.subminuteNov5AbcResearch.v1"
    ? "RESEARCH_ONLY" : minute && minuteABC?.version==="engine22.minuteAbcDownNov5Research.v1"
    ? "RESEARCH_ONLY" : minor && minorResearch?.version==="engine22.minorW2ResearchCardNov5.v1"
    ? "RESEARCH_ONLY" : higher ? (higherRead?.status || "UNCONFIRMED")
    : structural ? "OWNER REFERENCE" : workingReview?"OWNER REVIEW ONLY":lowerB!==null ? "C DOWN RECOUNT" : "UNCONFIRMED";
  const stateTone=["HIGH_BEARISH_RISK","MAJOR_BEARISH_RISK"].includes(status)?"#f87171"
    : ["WARNING","BEARISH_RISK_CONFIRMED"].includes(status)?"#fbbf24"
    : status==="BULLISH_STRUCTURE_ABOVE_WARNING"?"#86efac":"#94a3b8";
  const primary=degree==="primary";
  const referenceText=structural!==null?wavePrice(structural):
    lowerB!==null?wavePrice(lowerB):workingReview?wavePrice(review.low):"NOT PUBLISHED";
  const referenceBasis=degree==="micro" && microNov6?.version==="engine22.microW2Nov6Research.v1"?"W1 origin • W2 research review"
    :degree==="submicro" && submicroW3Nov9?.version==="engine22.submicroW3Nov9Research.v1"?"W1 origin • W3-up research review"
    :degree==="submicro" && submicroNov6?.version==="engine22.submicroNov6AbcResearch.v1"?"B high • C-down research review"
    :degree==="subminute" && subNov5?.version==="engine22.subminuteNov5AbcResearch.v1"?"B high • Subminute C research review":minute && minuteABC?.version==="engine22.minuteAbcDownNov5Research.v1"?"B high • C-down recount review":minute?"W1 origin • W2 count":minor && minorW3Owner?.version==="engine22.minorW3Nov9Research.v1"?"W2 low • W3 UP owner-count review":minor && minorResearch?.version==="engine22.minorW2ResearchCardNov5.v1"?"W1 origin • W2 research review":minor?"W4 origin • W5 review"
    :higher?(higherRead?.structuralReferenceLabel||(primary?"Primary W4 low":"Intermediate W2 low"))
    :submicroFiveUp?"W5 UP • W4 low review":microW3?"W3 UP • W2 low review":subminuteD?"D UP • C low review":lowerB!==null?"C down • B-high recount":"No approved hard invalidation";
  const warningValue=higher?"7200.00":"NOT SET";
  const warningDetail=higher?(primary?"Daily close below":"4H close below"):"No early-warning rule approved";
  const last=higherRead?.latestCompletedClose;
  const evidence=higher
    ? (higherRead?.sourceFresh && Number.isFinite(last)
      ? (primary?"Daily":"4H")+" close "+wavePrice(last)+" • 2 closes confirm • deep risk 6800"
      : "Completed-candle evidence unavailable • deep risk 6800")
    : degree==="micro" && microNov6?.version==="engine22.microW2Nov6Research.v1"?"Below W1 origin invalidates conventional Micro W2 count; review-only, not a trade stop"
    : degree==="submicro" && submicroW3Nov9?.version==="engine22.submicroW3Nov9Research.v1"?"Below W1 origin requires a Submicro recount review; W3 not confirmed started; not a trade stop"
    : degree==="submicro" && submicroNov6?.version==="engine22.submicroNov6AbcResearch.v1"?"Above B high requires Submicro C-down recount review; not an approved hard invalidation"
    : degree==="subminute" && subNov5?.version==="engine22.subminuteNov5AbcResearch.v1"?"Above B high requires Subminute C recount review; not confirmed invalidation or broker stop"
    : minute && minuteABC?.version==="engine22.minuteAbcDownNov5Research.v1"?"Above B high requires Minute C-down recount review • not a broker stop"
    : minute?"Below W1 origin breaches current Minute W2 count"
    :minor && minorW3Owner?.version==="engine22.minorW3Nov9Research.v1"?"Below owner W2 ending low requires Minor W3 recount review; not a broker stop":minor && minorResearch?.version==="engine22.minorW2ResearchCardNov5.v1"?"Below W1 origin requires W2 recount review • not a broker stop"
    :minor?"Below W4 origin requires W5 recount review"
    :submicroFiveUp?"Below owner W4 low requires Submicro W5 review • no approved invalidation"
    :microW3?"Below owner W2 low requires W3 UP review • no approved invalidation"
    :subminuteD?"Below owner C low requires D UP review • no approved invalidation"
    :lowerB!==null?"Above B high requires current C-down recount • not parent invalidation"
    :reviewPrice?"Recount review "+reviewPrice+" • not a hard invalidation"
    :"No current structural rule approved";
  return (
    <div style={{border:"1px solid #344156",borderRadius:8,padding:7,background:"#0b1420",display:"grid",gap:5}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:4,flexWrap:"wrap"}}>
        <strong style={{fontSize:10,color:"#e2e8f0"}}>INVALIDATION ZONES - WAVE RISK / PROTECTION</strong>
        <span style={{fontSize:9,color:stateTone,fontWeight:900}}>{status.replaceAll("_"," ")}</span>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:5}}>
        <div style={{padding:6,borderRadius:6,background:"#19150b",border:"1px solid rgba(245,158,11,.45)",minWidth:0}}>
          <div style={{fontSize:9,fontWeight:900,color:"#fbbf24"}}>EARLY WARNING</div>
          <div style={{fontSize:14,fontWeight:1000,color:"#fde68a"}}>{warningValue}</div>
          <div style={{fontSize:9,color:"#cbd5e1"}}>{warningDetail}</div>
        </div>
        <div style={{padding:6,borderRadius:6,background:"#1b1013",border:"1px solid #7f1d1d",minWidth:0}}>
          <div style={{fontSize:9,fontWeight:900,color:"#fca5a5"}}>{workingReview?"WORKING WAVE REVIEW":lowerB!==null?"C-DOWN INVALIDATION REVIEW":"STRUCTURAL REFERENCE"}</div>
          <div style={{fontSize:14,fontWeight:1000,color:"#fecaca"}}>{referenceText}</div>
          <div style={{fontSize:9,color:"#cbd5e1"}}>{referenceBasis}</div>
        </div>
      </div>
      <div style={{fontSize:9,color:"#94a3b8"}}>{evidence}</div>
      <div style={{fontSize:9,color:"#64748b"}}>Read only • Not a trade stop or permission</div>
    </div>
  );
}

function Engine22DegreeCard({
  degree,
  state,
  wavelength,
  microW2W3TransitionFibs = null,
  microMidlineConfluence = null,
  microPositionContext = null,
  microW3TouchW4Shadow = null,
  legacyMicroWidgets = false,
  waveDegreeOverride = undefined,
  v3Shadow = null,
  higherDegreeBearishProtection = null,
  sevenDegreeInvalidations = null,
}) {
  const ownerW2Correction = degree === "submicro" &&
    v3Shadow?.ownerCorrectionState === "SUBMICRO_W2_OWNER_CORRECTED";
  const active = state?.active === true;
  const tone = toneForDegree(degree, state);
  const waveDegree = waveDegreeOverride !== undefined ? waveDegreeOverride : wavelength?.degrees?.[degree] || null;
  // The old W3/W4 operational hypothesis is superseded on this card by the
  // owner correction. Do not edit the legacy structural source or trading inputs.
  const w4 = legacyMicroWidgets && !ownerW2Correction
    ? submicroW4Display(microW3TouchW4Shadow, microW2W3TransitionFibs) : null;
  const fibLevels = Array.isArray(waveDegree?.levels) ? waveDegree.levels : [];

  return (
    <div
      style={{
        background: active ? "#101720" : "#0b0f16",
        border:
          tone === "short"
            ? "1px solid #7f1d1d"
            : active
            ? "1px solid #2563eb"
            : "1px solid #1f2937",
        borderTop:
          tone === "short"
            ? "4px solid #ef4444"
            : tone === "long"
            ? "4px solid #22c55e"
            : "4px solid #3b82f6",
        borderRadius: 12,
        padding: 8,
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
        gap: 7,
        boxShadow: active ? "0 0 14px rgba(37,99,235,.22)" : "none",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 6,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontWeight: 1000,
              fontSize: FS.small,
              // Owner degree colour (12/06 17:25 AZ), same defaults as the chart.
              color: WAVE_DEGREE_COLOR[String(degree || "").toLowerCase()] || "#e5e7eb",
            }}
          >
            {String(state?.label || degree || "").toUpperCase()}
          </div>

          <div
            style={{
              fontWeight: 900,
              fontSize: FS.micro,
              color: "#9ca3af",
            }}
          >
            {subtitleForDegree(degree, state)}
          </div>
        </div>

        <Badge text={state?.badge || "CTX"} tone={tone} />
      </div>

      <div
        style={{
          fontWeight: 1000,
          fontSize: FS.small,
          color:
            tone === "short"
              ? "#fca5a5"
              : active
              ? "#bfdbfe"
              : "#9ca3af",
          lineHeight: 1.15,
        }}
      >
        {w4 ? "W4 DOWN — CURRENT DEVELOPING (UNCONFIRMED)" : state?.headline || `${String(degree || "").toUpperCase()} structure not published.`}
      </div>

      {w4 ? <Engine22Line label="Wave" value="W4 DOWN — DEVELOPING" tone="short" /> : null}
      {(state?.rows || []).filter(item => !w4 || !/^(wave|state|status)$/i.test(String(item.label || ""))).map((item, index) => (
        <Engine22Line
          key={`${item.label || "row"}-${index}`}
          label={item.label}
          value={item.value}
          tone={item.tone || "default"}
        />
      ))}

      {v3Shadow?.shadowOnly === true && state?.hideV3Shadow !== true ? (
        <div style={{border:"1px solid #475569",borderRadius:8,padding:7,display:"grid",gap:4,background:"#101823"}}>
          <div style={{fontSize:11,color:"#c4b5fd",fontWeight:1000}}>
            V3 SHADOW — {String(v3Shadow.dataStatus || "EVIDENCE_PENDING").replaceAll("_"," ")}
          </div>
          <Engine22Line label="Wave" value={ownerW2Correction ? "W2 DOWN — DEVELOPING" : v3Shadow.activeWave || "UNCONFIRMED"} tone={ownerW2Correction ? "short" : "watch"} />
          {ownerW2Correction ? (
            <>
              <Engine22Line label="W1 High" value={Number(v3Shadow.ownerW1High?.price).toFixed(2)} />
              <Engine22Line label="W1 High Time" value={v3Shadow.ownerW1High?.time || "PENDING"} />
              <Engine22Line label="W1 Low" value={wavePrice(v3Shadow.ownerW1Low?.price)} />
            </>
          ) : null}
          <Engine22Line label="Lifecycle" value={v3Shadow.lifecycle || "EVIDENCE_PENDING"} tone="watch" />
          <Engine22Line label="Candle" value={v3Shadow.sourceTimeframe || "—"} />
          <Engine22Line label="Swing nodes" value={`${v3Shadow.swingHighCount ?? 0} HIGH / ${v3Shadow.swingLowCount ?? 0} LOW`} />
          {v3Shadow.waveCandidate ? <Engine22Line label="Candidate" value={`${v3Shadow.waveCandidate.activeWave || "—"} ${v3Shadow.waveCandidate.side || ""} — UNCONFIRMED`} tone="warning" /> : null}
          {v3Shadow.fibonacci?.available === true ? (
            <>
              <div style={{fontSize:10,color:"#bfdbfe",fontWeight:900}}>
                {v3Shadow.fibonacci.modelType} — {v3Shadow.fibonacci.provisional ? "PROVISIONAL" : "SHADOW ONLY"}
              </div>
              {v3Shadow.fibonacci.anchorOnly === true ? (
                <div style={{fontSize:10,color:"#fbbf24"}}>
                  OWNER ANCHORS ONLY — CANDLE TOUCHES UNVERIFIED
                </div>
              ) : null}
              {(v3Shadow.levels || []).map(fib => (
                <Engine22Line key={fib.key} label={fib.key}
                  value={`${Number(fib.price).toFixed(2)} — ${fib.ownerReportedTouch ? "OWNER TOUCH (UNVERIFIED)" : fib.status}`}
                  tone={fib.status === "TOUCHED" ? "long" : "watch"} />
              ))}
            </>
          ) : (
            <div style={{fontSize:10,color:"#fbbf24"}}>
              {ownerW2Correction
                ? "W2 RETRACEMENT LEVELS PENDING — VALID W1 LOW REQUIRED"
                : v3Shadow.dataStatus === "PROVISIONAL_NODE_EVIDENCE"
                ? "PIVOT EVIDENCE ONLY — VERIFIED FIB HISTORY PENDING"
                : v3Shadow.dataStatus === "INSUFFICIENT_HISTORY"
                ? "INSUFFICIENT VALIDATED HISTORY"
                : (v3Shadow.fibonacci?.reasonCodes || v3Shadow.reasonCodes || ["EVIDENCE_PENDING"])[0]}
            </div>
          )}
          <div style={{fontSize:9,color:"#94a3b8"}}>
            Independent V3 observation only. No approved anchor, official Fib, or trading permission changed.
          </div>
        </div>
      ) : null}

      {legacyMicroWidgets && !ownerW2Correction ? (
        <>
          <MicroMidlineBanner confluence={microMidlineConfluence} />
          <MicroPositionBanner context={microPositionContext} />
          {!w4 ? <MicroTransitionFibPanel
            transition={microW2W3TransitionFibs?.available === true &&
              microW3TouchW4Shadow?.available === true &&
              microW3TouchW4Shadow?.w3OneToOne?.touched === true &&
              microW3TouchW4Shadow?.w3OneToOne?.countId === microW2W3TransitionFibs?.sourceCountId
                ? {...microW2W3TransitionFibs,
                    w3Up:{...microW2W3TransitionFibs.w3Up,
                      levels:microW2W3TransitionFibs.w3Up.levels.map(level=>
                        level.key === "e1000" ? {...level,status:"TOUCHED"} : level)}}
                : microW2W3TransitionFibs}
          /> : null}
          {microW3TouchW4Shadow?.available === true &&
           microW3TouchW4Shadow?.w3OneToOne?.touched === true ? (
            <div style={{fontSize:11,color:"#bfdbfe",fontWeight:900}}>
              W3 1.000 VERIFIED TOUCH • {microW3TouchW4Shadow.w3OneToOne.target}
              {microW3TouchW4Shadow.w4DownCandidate === true
                ? " • W4 DOWN CURRENT (DEVELOPING, NOT CONFIRMED)"
                : " • W4 TRANSITION NOT CONFIRMED"}
            </div>
          ) : null}
        </>
      ) : null}

      {w4 ? (
        <div style={{border:"1px solid #7f1d1d",borderRadius:9,padding:7,background:"#1b1013",display:"grid",gap:5}}>
          <div style={{color:"#fca5a5",fontSize:11,fontWeight:1000}}>CURRENT W4 DOWN FIB RETRACEMENTS — WATCH ONLY</div>
          <Engine22Line label="W3 peak" value={wavePrice(w4.peak)} />
          <Engine22Line label="W2 origin" value={wavePrice(microW2W3TransitionFibs?.anchors?.w2Low)} />
          {w4.fibs.map(fib => <Engine22Line key={fib.key} label={fib.label} value={wavePrice(fib.price) + " — " + fib.status} tone={fib.status === "TOUCHED" ? "long" : "warning"} />)}
          <div style={{fontSize:9,color:"#94a3b8"}}>Observational W4 developing display; no confirmed W4 anchor or trading permission.</div>
        </div>
      ) : null}

      {Array.isArray(state?.fibGroups) ? state.fibGroups.map((group) => group.kind === "scenarioPair" ? (
        <Engine22ScenarioPair key={group.key} groups={group.groups} />
      ) : (
        <Engine22TargetGrid key={group.key} title={group.title} levels={group.levels} collapsed={group.collapsed === true} />
      )) : (
        <Engine22TargetGrid
          title={state?.fibTitle ? state.fibTitle : degree==="minute"?"MINUTE W2 RETRACEMENT FIB LEVELS":degree==="minor" && state?.badge==="W2 DOWN"?"MINOR W2 RETRACEMENT FIB LEVELS":
            `${String(state?.label || degree || "").toUpperCase()} levels`}
          levels={degree==="minor" && waveDegree?.state==="MINOR_W5_ACTIVE_CANDIDATE" ? fibLevels : state?.levels}
        />
      )}
      {state?.ownerReviewZone ? (
        <div style={{background:"#24130f",border:"1px solid #fb923c",borderRadius:8,padding:8}}>
          <div style={{color:"#fdba74",fontSize:11,fontWeight:1000}}>C DOWN — STRUCTURAL REVIEW BOUNDARY</div>
          <div style={{color:"#fff7ed",fontSize:15,fontWeight:900}}>{wavePrice(state.ownerReviewZone.price)}</div>
          <div style={{color:"#cbd5e1",fontSize:10}}>A move above the owner B high requires recount review. Not a confirmed invalidation, stop, or trade permission.</div>
        </div>
      ) : null}
      {waveDegree && degree!=="minor" && !w4 && !ownerW2Correction && !state?.hideLegacyFib ? (
        <div style={{border: "1px solid #344156", borderRadius: 8, padding: 6, display: "grid", gap: 4}}>
          <div style={{color: "#bfdbfe", fontWeight: 900, fontSize: 11}}>FIB EXTENSIONS — {waveDegree.activeWave || "—"}</div>
          <Engine22Line label="State" value={waveDegree.state} tone="watch" />
          <Engine22Line label="Confirm" value={waveDegree.confirmationStatus} tone="watch" />
          {fibLevels.map((fib) => (
            <Engine22Line key={fib.key} label={fib.label} value={`${fib.price == null ? "ANCHOR PENDING" : Number(fib.price).toFixed(2)} — ${fib.status}`} tone={fib.status === "TOUCHED" ? "long" : "watch"} />
          ))}
          {waveDegree.fibAnchorStatus ? <Engine22Line label="Anchor" value="W1 MARKS PENDING" tone="warning" /> : null}
          {waveDegree.nextLevel ? <Engine22Line label="Next" value={`${waveDegree.nextLevel.label} @ ${waveDegree.nextLevel.price}`} /> : null}
        </div>
      ) : null}
      {/* Owner 12/22: BOT — UNVERIFIED lane under the owner content (Micro / Submicro cards that carry `lanes`). */}
      <Engine22BotLaneBlock lanes={botLaneOf(wavelength?.ownerNov29LowerDegree?.[degree])} />
      {!state?.ownerReviewZone ? (
        <Engine22WaveRiskStrip degree={degree} wavelength={wavelength}
          protection={higherDegreeBearishProtection} invalidations={sevenDegreeInvalidations} />
      ) : null}
      {degree!=="minute" && degree!=="minor" ? <RulesBox rules={state?.rules} /> : null}
    </div>
  );
}

// Owner 12/14: the protection box names the card's own active wave (e.g. "(B) DOWN DEVELOPING", "C DOWN DEVELOPING") and uses the
// card's hard-limit text from the backend; cards without them keep the old W2 wording.
// Owner 12/14: a NEXT row published with numbers (e.g. Minute (iii) "not started") is drawn as boxes; display only.
export function nextRowLevels(card){
  const row=Array.isArray(card?.next?.rows)?card.next.rows[0]:null;
  if(!row||row.numbersPublished!==true||!Array.isArray(row.levels))return [];
  return row.levels.filter(l=>typeof l?.price==="number"&&Number.isFinite(l.price)).map(l=>({...l,status:l.status==="NOT_STARTED"?"NOT STARTED":l.status}));
}
export function protectionTag(card){
  const w=card?.activeWave,d=card?.direction;
  if(!w||(d!=="UP"&&d!=="DOWN"))return "W2 DOWN DEVELOPING";
  const mark=w==="A"||w==="B"||w==="C"?"("+w+")":String(w);
  return (card?.degree==="submicro"&&w==="C"?"c":mark)+" "+d+" DEVELOPING";
}
export default function Engine22MarketStructureCard({
  engine22V3Projection = null,
  engine22Display,
  currentWavelength = null,
  microW2W3TransitionFibs = null,
  microMidlineConfluence = null,
  microPositionContext = null,
  microW3TouchW4Shadow = null,
  higherDegreeBearishProtection = null,
  sevenDegreeInvalidations = null,
}) {
  if (
    !engine22Display ||
    engine22Display.version !== "engine22Display.v1" ||
    !engine22Display.degrees
  ) {
    return (
      <div
        style={{
          marginTop: 10,
          border: "1px solid #1f2937",
          borderRadius: 14,
          padding: 10,
          background: "#0b0f16",
          color: "#9ca3af",
          fontWeight: 900,
        }}
      >
        Engine 22 structure not published.
      </div>
    );
  }

  const publishedDegreeOrder =
    Array.isArray(engine22Display.degreeOrder) && engine22Display.degreeOrder.length
      ? engine22Display.degreeOrder
      : DEFAULT_DEGREE_ORDER;
  // Seven distinct degree cards. SUBMICRO tracks the internal ABC context
  // inside MICRO W2; never borrow the legacy Micro timing/Fib widgets for it.
  const degreeOrder = ["submicro", ...publishedDegreeOrder.filter(degree => degree !== "submicro")];
  const columnCount = Math.max(1, degreeOrder.length);
  const v3ShadowDegrees = engine22V3Projection?.available === true &&
    engine22V3Projection?.shadowOnly === true &&
    engine22V3Projection?.v3LiveShadow?.shadowOnly === true
      ? engine22V3Projection.v3LiveShadow.degrees : null;

  // Dated, owner-reported research context. Never treat as the authoritative engine22 selection.
  // Unlike old Nov 16 historical models, these cards clearly state the new structure is provisional.
  const ownerNov23Research=currentWavelength?.ownerResearchContext?.schema==="engine22.ownerNov23ResearchContext.v1" &&
    currentWavelength.ownerResearchContext.noExecution===true &&
    currentWavelength.ownerResearchContext.pointInTimeAsOfAvailable===false
      ? currentWavelength.ownerResearchContext : null;
  const nov23MicroState=ownerNov23Research ? {
    degree:"micro",label:"Micro",active:true,badge:"W1 UP?",direction:"UP",
    subtitle:"Nov 23 owner research — chart snapshot, not live / no trade permission",
    headline:"MICRO W1 UP CANDIDATE — HIGH UNCONFIRMED / POSSIBLE W2 DOWN",
    rows:[
      {label:"Parent",value:"SUBMINUTE / MINUTE RECOUNT PENDING"},
      {label:"High reference",value:wavePrice(ownerNov23Research.micro.referenceHigh?.price)+" — NOV 23 CHART ONLY"},
      {label:"Current",value:"UP RALLY OBSERVED; CONSOLIDATION / MICRO W2 ALTERNATIVE"},
      {label:"Evidence",value:"FIVE SUBMICRO SUBDIVISIONS NOT VERIFIED"},
      {label:"Next",value:"CONFIRM SAME-BASIS MICRO W1 LOW/HIGH BEFORE W2 RETRACEMENTS"},
      {label:"Authority",value:"RESEARCH ONLY — ENGINE 6 AUTHORIZED MICRO SELECTION UNCHANGED"}
    ],levels:[],rules:["Snapshot context only; no entry, no Fib touch claims and no new wave-completion permission."]
  } : null;
  const nov23SubmicroState=ownerNov23Research ? {
    degree:"submicro",label:"Submicro",active:true,badge:"UNRESOLVED",direction:"NEUTRAL",
    subtitle:"Nov 23 owner research — sideways range, not a confirmed child wave",
    headline:"SUBMICRO CONSOLIDATION — INTERNAL W4 OR MICRO W2 DOWN START",
    rows:[
      {label:"Range",value:"~7250–7300 — OWNER CHART, NOT AUTHORIZED TRADE ZONE"},
      {label:"Up reference",value:"7313.25 — PRIOR RALLY HIGH (UNVERIFIED PIVOT)"},
      {label:"Down reference",value:"~7240 — RANGE SUPPORT (NOT WAVE INVALIDATION)"},
      {label:"Current",value:"DIRECTION UNRESOLVED; DO NOT FORCE A COUNT"},
      {label:"Next",value:"VERIFY 5M/10M SWINGS AND COMPLETED SUBDIVISIONS"},
      {label:"Authority",value:"RESEARCH ONLY — ENGINE 6 AUTHORIZED SUBMICRO SELECTION UNCHANGED"}
    ],levels:[],rules:["No entry signal; wait for zone reaction and Engine 6 approved confirmation."]
  } : null;
  // Owner wave roadmap is as-of research, not live authority or a broker signal.
  const roadmap=currentWavelength?.ownerWaveRoadmap?.schema==="engine22.ownerWaveRoadmap.v1" &&
    currentWavelength.ownerWaveRoadmap.noExecution===true
      ? currentWavelength.ownerWaveRoadmap:null;
  const primaryW5OwnerState=roadmap ? {
    degree:"primary",label:"Primary",active:true,direction:"UP",badge:"W5 UP?",
    subtitle:"Owner-approved W4 ending / W5 working research — source clock and basis unverified",
    headline:"PRIMARY W4 COMPLETE (OWNER MARK) → W5 UP PROPOSED / UNCONFIRMED",
    fibTitle:"PRIMARY W5 UP — W4 LOW + ORIGINAL W1 LENGTH (RESEARCH WATCH)",
    rows:[
      {label:"W3 high",value:wavePrice(roadmap.primary?.priorW3High?.price)+" — "+String(roadmap.primary?.priorW3High?.dateAz||"2026-10-07")+" — AZ TIME PENDING"},
      {label:"W4 low",value:wavePrice(roadmap.primary?.ownerMarkedW4Low?.price)+" — "+String(roadmap.primary?.ownerMarkedW4Low?.dateAz||"2026-11-20")+(roadmap.primary?.ownerMarkedW4Low?.status==="END_CANDIDATE"?" — END CANDIDATE":" — OWNER-MARKED")},
      ...(roadmap.primary?.ownerMarkedW4Low?.label?[{label:"W4 note",value:String(roadmap.primary.ownerMarkedW4Low.label).toUpperCase()}]:[]),
      {label:"W1 length",value:wavePrice(roadmap.primary?.w1?.length)+" ES POINTS"},
      {label:"Current",value:"W5 UP OWNER WORKING COUNT; INTERNAL UP IMPULSE NOT CONFIRMED"},
      {label:"History",value:"OLDER PRIMARY W3 6157 / W4 4825 PRESERVED"},
      {label:"Authority",value:"OWNER RESEARCH; NO ENGINE6 EXECUTION PERMISSION"}
    ],levels:roadmap.primary?.levels||[],
    rules:["W5 levels are mathematical projections, not guaranteed ends. Tick rounding 0.25; do not backfill green touch states."]
  } : null;
  // Brian 12/30: Intermediate wave 3 up from his own numbers. Everything shown comes from the backend.
  const iw3=roadmap?.intermediate?.activeWave==="W3"&&roadmap.intermediate.w1?.low&&roadmap.intermediate.w2Low?roadmap.intermediate:null;
  const intermediateW1OwnerState=iw3 ? {
    degree:"intermediate",label:"Intermediate",active:true,direction:"UP",badge:"W3 UP",hideLegacyFib:true,hideV3Shadow:true,
    subtitle:"Brian's count — research only",
    headline:"INTERMEDIATE WAVE 3 UP (Brian's count)",
    fibTitle:"INTERMEDIATE W3 UP — WAVE 1, "+wavePrice(iw3.w1.length)+" POINTS, FROM THE WAVE 2 LOW",
    rows:[
      {label:"Parent",value:"PRIMARY W5 UP"},
      {label:"Waves",value:"W1 "+wavePrice(iw3.w1.low.price)+" → "+wavePrice(iw3.w1.high.price)+" • W2 "+wavePrice(iw3.w2Low.price)},
      {label:"Wrong if",value:String(iw3.wrongIf?.label||"").toUpperCase()},
      ...(iw3.countNote?[{label:"Note",value:String(iw3.countNote).toUpperCase()}]:[]),
      {label:"Authority",value:"NO TRADING SIGNAL / NO ENGINE6 PERMISSION"}
    ],levels:iw3.levels||[],
    rules:["Boxes are places to look, not a promise that wave 3 ends there."]
  } : roadmap ? {
    degree:"intermediate",label:"Intermediate",active:true,direction:"UP",badge:"W1 UP?",
    subtitle:"First upward wave inside proposed Primary W5 — research only",
    headline:"INTERMEDIATE W1 UP DEVELOPING — ENDING HIGH NOT ESTABLISHED",
    fibTitle:"FIRST INTERMEDIATE W1 UP — RETRACEMENT RESISTANCE (NOT W1 END)",
    rows:[
      {label:"Parent",value:"PRIMARY W5 UP WORKING RESEARCH"},
      {label:"Origin",value:wavePrice(roadmap.intermediate?.originLowCandidate?.price)+" — OWNER RESEARCH "+String(roadmap.intermediate?.originLowCandidate?.dateAz||"2026-11-20")},
      {label:"Method",value:"RETRACE PRIOR "+wavePrice(roadmap.intermediate?.priorCorrectionHigh?.price)+"→"+wavePrice(roadmap.intermediate?.originLowCandidate?.price)+" CORRECTION; NOT A HISTORICAL W1 EXTENSION"},
      {label:"Current",value:"UPWARD SWING DEVELOPING — END HIGH UNCONFIRMED"},
      {label:"Next",value:"VERIFY FIVE SMALLER SUBDIVISIONS AND CONFIRM ENDING PIVOT"},
      {label:"Authority",value:"NO TRADING SIGNAL / NO ENGINE6 PERMISSION"}
    ],levels:roadmap.intermediate?.levels||[],
    rules:["Potential resistance only; completed Intermediate W1 ending price is unknown."]
  } : null;
  const microW1RoadmapState=roadmap ? {
    degree:"micro",label:"Micro",active:true,direction:"UP",badge:"W1 UP?",
    subtitle:"Owner working 10m/30m structure — as-of research, not live",
    headline:"MICRO W1 UP CANDIDATE — W2 DOWN NOT YET IDENTIFIED",
    rows:[
      {label:"Parent",value:"LOWER DEGREE IMPULSE / RECOUNT PENDING"},
      {label:"High reference",value:wavePrice(roadmap.micro?.observedReferenceHigh?.price)+" — NOV 23 SCREENSHOT ONLY"},
      {label:"W1 origin",value:"NOT VERIFIED FOR THIS MICRO DEGREE"},
      {label:"W1 completion",value:"NOT CONFIRMED / ALTERNATIVE UP CONTINUATION"},
      {label:"W2 Fib",value:"NOT CALCULATED UNTIL BOTH SAME-BASIS W1 ANCHORS VERIFIED"},
      {label:"Authority",value:"ENGINE6 MICRO ADVISORY ONLY; NO ENTRY AUTHORIZATION"}
    ],levels:[],
    rules:["Unconfirmed Micro W1 candidate; never force a W2 retracement from the Primary W4 low."]
  } : null;
  // Source-controlled owner recount v8 supersedes *display-only* lower-degree working cards.
  // Does not overwrite older Engine22 historical models or claim Engine6 authorization.
  const recount=currentWavelength?.ownerRecountV8?.micro?.version==="engine22.ownerRecountNov23.v8.micro" &&
     currentWavelength.ownerRecountV8.micro.noExecution===true
       ? currentWavelength.ownerRecountV8 : null;
  const currentCleared=(degree)=>recount?.[degree] ? {
    degree,label:degree.charAt(0).toUpperCase()+degree.slice(1),
    active:false,badge:"RECOUNT",direction:"NEUTRAL",
    subtitle:"Current count cleared — earlier owner models retained in history",
    headline:`${degree.toUpperCase()} — RECOUNT PENDING / NO ACTIVE WAVE SELECTED`,
    rows:[
      {label:"Current",value:"RECOUNT PENDING — PREVIOUS NOVEMBER COUNT NO LONGER CURRENT"},
      {label:"History",value:"ALL OLDER WAVE ANCHORS AND FIBONACCI TOUCHES PRESERVED"},
      {label:"Targets",value:"NONE PUBLISHED UNTIL A NEW OWNER-VALIDATED COUNT"},
      {label:"Engine6",value:"ENGINE22 RESEARCH ONLY — EXECUTION AUTHORITY UNCHANGED"}
    ],
    levels:[],rules:["No new Elliott Wave decision, target or trade permission until owner-authorized recount."]
  } : null;
  // Owner degree recount 12/03 15:44 AZ (backend from 22:44Z): Minor 1 and Minute (iii) cards replace the RECOUNT cards.
  const recountNov29=currentWavelength?.ownerNov29LowerDegree?.schema==="engine22.ownerNov29LowerDegreeResearch.v1"&&
    currentWavelength.ownerNov29LowerDegree.noExecution===true?currentWavelength.ownerNov29LowerDegree:null;
  const recountDegreeState=degree=>{
    const w=recountNov29?.[degree];
    if(!w||w.degree!==degree||w.noExecution!==true||typeof w.headline!=="string") return null;
    const label=degree.charAt(0).toUpperCase()+degree.slice(1);
    const at=p=>!p||!Number.isFinite(p.price)?"N/A":wavePrice(p.price)+(p.dateAz?" ("+String(p.dateAz).slice(5).replace("-","/")+(p.timeAz?" "+p.timeAz+" AZ":" TIME UNKNOWN")+")":"");
    const waves=Array.isArray(w.waves)?w.waves:[];
    const done=waves.filter(x=>x?.to&&Number.isFinite(x.to.price)).map(x=>String(x.mark)+" "+at(x.to)+(Number.isFinite(x.length)?" ("+wavePrice(x.length)+" PTS)":""));
    // Owner recount 12/06 (backend from 21:01Z): MINUTE (iv) DOWN — regular flat, end CANDIDATE. One list = retracement of
    // (iii) + hard limit (C targets only tag a level within 3.00 pts); (v) targets from the C low are provisional.
    // Owner 12/07 10:08 AZ: "Minute 2 is in motion right now. We should only see fibs for wave 2 down." Minute (ii) DOWN
    // candidate: ONLY the (ii) retracement of (i) (one list) + hard limit, kill and confirm. No W3 extensions, no (iv)/(v)
    // levels, no C ladder (the C fibs live on the Submicro card), no legacy fib list.
    if(w.stage==="W2_DOWN_CANDIDATE"){
      const fin=x=>typeof x==="number"&&Number.isFinite(x)&&x>0;
      const mk=n=>engine22WaveMark(waves,n);
      const cp=currentWavelength?.currentPrice;
      const livePrice=typeof cp==="number"&&Number.isFinite(cp)&&cp>0?cp:null;
      const w1=w.w1&&typeof w.w1==="object"?w.w1:null;
      const rLv=[...(Array.isArray(w.levels)?w.levels:[])].filter(l=>fin(l?.price)&&l?.levelType!=="MINUTE_W2_C_TARGET_FROM_B_HIGH")
        .sort((a,b)=>b.price-a.price)
        .map(l=>({...l,compactStatus:true,label:Number.isFinite(Number(l?.ratio))?Number(l.ratio).toFixed(3):String(l?.label||"")}));
      const nearest=livePrice!==null&&rLv.length?rLv.reduce((x,y)=>Math.abs(y.price-livePrice)<Math.abs(x.price-livePrice)?y:x):null;
      const lim=fin(w.hardLimit?.price)?w.hardLimit.price:null;
      const title=mk(2)+" RETRACE OF "+mk(1)+" "+wavePrice(w1?.low?.price)+" → "+wavePrice(w1?.high?.price)+" — ONE LIST"+(lim!==null?" · HARD LIMIT "+wavePrice(lim):"");
      const g=w.abc&&typeof w.abc==="object"?w.abc:{};
      const legs=[fin(g.a?.end)?"A "+wavePrice(g.a.end):null,fin(g.b?.price)?"B "+wavePrice(g.b.price)+(Number.isFinite(g.b?.percentOfA)?" ("+g.b.percentOfA+"% OF A)":""):null,
        g.c?.status==="IN_PROGRESS"?"C DOWN"+(fin(g.c?.lowSoFar)?" (LOW SO FAR "+wavePrice(g.c.lowSoFar)+")":""):null].filter(Boolean);
      const fiveUp=w.confirmRule?.type==="FIVE_WAVES_UP_AND_CLOSE_ABOVE";
      return {
        degree,label,active:true,direction:"DOWN",badge:mk(2)+" DOWN — CANDIDATE",hideLegacyFib:true,hideV3Shadow:true,
        subtitle:"Owner recount 12/07 — "+mk(2)+" down in motion, research only",
        headline:typeof w.headline==="string"&&w.headline?w.headline:`${degree.toUpperCase()} ${mk(2)} DOWN — CANDIDATE`,
        fibTitle:title,
        fibGroups:[{key:"r",title,levels:rLv.map(l=>l===nearest?{...l,nearest:true}:l),note:String(w.waveEnd?.label||"").toUpperCase()||null}],
        rows:[
          {label:"Parent",value:String(w.parentLabel||"").toUpperCase()||"N/A"},
          {label:"Count",value:mk(1)+" "+at(w1?.low)+" → "+at(w1?.high)+(fin(w1?.length)?" ("+wavePrice(w1.length)+" PTS)":"")},
          ...(legs.length?[{label:mk(2)+" legs",value:legs.join(" · ")}]:[]),
          {label:"Status",value:String(w.waveEnd?.label||"DEVELOPING").toUpperCase()},
          {label:"Confirm",value:w.confirmRule&&fin(w.confirmRule.price)?(fiveUp?"5 WAVES UP + ":"")+"10M CLOSE ABOVE "+wavePrice(w.confirmRule.price):"NOT SET"},
          {label:"Kill",value:w.killRule&&fin(w.killRule.price)?"10M CLOSE BELOW "+wavePrice(w.killRule.price)+" → "+String(w.killRule.alternate||"OWNER RECOUNTS").toUpperCase():"NOT SET"},
          {label:"Hard limit",value:lim!==null?wavePrice(lim)+" — "+String(w.hardLimit?.label||"").toUpperCase():"NOT SET"},
          {label:"Next",value:String(w.next?.label||"").toUpperCase()||"N/A"},
          {label:"Authority",value:"NO TRADING SIGNAL / NO ENGINE6 PERMISSION"}
        ],levels:rLv,
        rules:[String(w.completionRule||(mk(2)+" is complete only when C's inner a-b-c is done (owner confirms)."))]
      };
    }
    // Owner 12/08 06:12 AZ (backend from 13:12Z): "MINUTE (ii) C END CANDIDATE 7209.50 — MINUTE (iii) UP CANDIDATE". Main list = the
    // (iii) targets from the C low; hurdles; MUST HOLD the C low; the (ii) retrace only as a small backstop line.
    if(w.stage==="W3_UP_CANDIDATE_AFTER_W2_C_END"){
      const fin=x=>typeof x==="number"&&Number.isFinite(x)&&x>0;
      const mk=n=>engine22WaveMark(waves,n);
      const r3=x=>Number.isFinite(Number(x))?Number(x).toFixed(3):"";
      const tLv=[...(Array.isArray(w.levels)?w.levels:[])].filter(l=>fin(l?.price)).sort((a,b)=>a.price-b.price)
        .map(l=>({...l,compactStatus:true,label:mk(3)+" "+r3(l.ratio)}));
      const hLv=(Array.isArray(w.hurdles)?w.hurdles:[]).filter(h=>fin(h?.price)).sort((a,b)=>a.price-b.price)
        .map(h=>({key:"h-"+String(h.key),label:String(h.label||"").replace(/^[0-9.]+:\s*/,"").toUpperCase(),price:h.price,status:"WATCH",compactStatus:true}));
      const bk=w.w2Backstop&&Array.isArray(w.w2Backstop.levels)?w.w2Backstop:null;
      const w1=w.w1&&typeof w.w1==="object"?w.w1:null, c=w.w2CLow&&fin(w.w2CLow.price)?w.w2CLow:null;
      const mh=w.mustHold&&typeof w.mustHold==="object"?w.mustHold:null, cBroken=mh?.status==="BROKEN";
      const flagTxt=(Array.isArray(w.flags)?w.flags:[]).map(x=>String(x?.label||x?.type||"").toUpperCase()).filter(Boolean);
      const groups=[
        {key:"iii",title:String(w.levelsLabel||(mk(3)+" TARGETS")).toUpperCase()+(cBroken?"":" (CANDIDATE)"),levels:tLv},
        ...(hLv.length?[{key:"hurdles",title:"HURDLES ON THE WAY UP",levels:hLv}]:[])];
      const fiveUp=w.confirmRule?.type==="FIVE_WAVES_UP_AND_CLOSE_ABOVE";
      return {
        degree,label,active:true,direction:cBroken?"DOWN":"UP",badge:cBroken?mk(2)+" C NOT DONE":mk(3)+" UP — CANDIDATE",hideLegacyFib:true,hideV3Shadow:true,
        subtitle:"Owner 12/08 06:12 AZ — "+mk(2)+" C end candidate, "+mk(3)+" up candidate, research only",
        headline:typeof w.headline==="string"&&w.headline?w.headline:`MINUTE ${mk(3)} UP — CANDIDATE`,
        fibTitle:groups[0].title,fibGroups:groups,
        rows:[
          {label:"Parent",value:String(w.parentLabel||"").toUpperCase()||"N/A"},
          {label:"Count",value:mk(1)+" "+at(w1?.low)+" → "+at(w1?.high)+(fin(w1?.length)?" ("+wavePrice(w1.length)+" PTS)":"")+(c?" · "+mk(2)+" C END CANDIDATE "+at(c):"")},
          {label:"Must hold",value:mh&&fin(mh.price)?(cBroken?"BROKEN "+e22AzShort(mh.brokenAtUtc)+" — 10M CLOSE "+wavePrice(mh.brokenBar?.close)+" BELOW "+(mh.ownerOverride?"OWNER INVALIDATION ":"")+wavePrice(mh.price)+" → "+(mh.ownerOverride?String(mh.result||"").toUpperCase():mk(2)+" C NOT DONE"):
            String(mh.label||("10M CLOSE BELOW "+wavePrice(mh.price))).replace(/->/g,"→").toUpperCase()+(mh.status==="BREACHED_BY_WICK"?" · WICK BELOW "+e22AzShort(mh.wickBreach?.closeUtc)+" (LOW "+wavePrice(mh.wickBreach?.low)+", CLOSE HELD)":"")):"NOT SET"},
          ...(flagTxt.length?[{label:"Flag",value:flagTxt.join(" · ")}]:[]),
          ...(cBroken?[{label:mk(3)+" targets",value:String(w.levelsLabel||"NOT VALID UNTIL A NEW C LOW").toUpperCase()}]:[]),
          {label:"Confirm",value:w.confirmRule&&fin(w.confirmRule.price)?(fiveUp?"5 WAVES UP + ":"")+"10M CLOSE ABOVE "+wavePrice(w.confirmRule.price)+" = "+mk(2)+" DONE":"NOT SET"},
          {label:"Kill",value:w.killRule&&fin(w.killRule.price)?"10M CLOSE BELOW "+wavePrice(w.killRule.price)+" → "+String(w.killRule.alternate||"OWNER RECOUNTS").toUpperCase():"NOT SET"},
          ...(bk?[{label:mk(2)+" backstop",value:bk.levels.filter(l=>fin(l?.price)).map(l=>r3(l.ratio)+" "+wavePrice(l.price)).join(" · ")+(fin(bk.hardLimit)?" · HARD LIMIT "+wavePrice(bk.hardLimit):"")}]:[]),
          {label:"Status",value:cBroken?String(w.waveEnd?.label||(mk(2)+" C NOT DONE")).toUpperCase():String(w.status||"CANDIDATE").replace(/_/g," ")+" — OWNER CONFIRMS"},
          {label:"Authority",value:"NO TRADING SIGNAL / NO ENGINE6 PERMISSION"}
        ],levels:tLv,
        rules:[String(w.completionRule||(mk(2)+" is done only on 5 waves up + a 10m close above the confirm line (owner confirms)."))]
      };
    }
    // Owner 12/08 15:03 AZ (backend from 22:03Z, WAVE_RULES P14): Subminute A-B-C after the Minute (ii) low, (1) up from (C), (2) down in
    // motion. Only the (2) fibs (retrace of (1) + hard limit), the NEXT (3) row, the P5 completion levels and the A-B-C list.
    if(degree==="subminute"&&w.stage==="W2_DOWN_AFTER_W1_UP_AFTER_ABC_CANDIDATE"){
      const fin=x=>typeof x==="number"&&Number.isFinite(x)&&x>0;
      const r3=x=>Number.isFinite(Number(x))?Number(x).toFixed(3):"";
      const mk=n=>engine22WaveMark(waves,n);
      const cp=currentWavelength?.currentPrice;
      const livePrice=typeof cp==="number"&&Number.isFinite(cp)&&cp>0?cp:null;
      const lv=[...(Array.isArray(w.levels)?w.levels:[])].filter(l=>fin(l?.price)).sort((a,b)=>b.price-a.price).map(l=>({...l,compactStatus:true,label:r3(l.ratio)}));
      const nearest=livePrice!==null&&lv.length?lv.reduce((x,y)=>Math.abs(y.price-livePrice)<Math.abs(x.price-livePrice)?y:x):null;
      const lim=fin(w.hardLimit?.price)?w.hardLimit.price:null;
      const g=w.abc&&typeof w.abc==="object"?w.abc:{};
      const nx=w.next&&typeof w.next==="object"?w.next:{};
      const nLv=(Array.isArray(nx.levels)?nx.levels:[]).filter(l=>fin(l?.price)).map(l=>r3(l.ratio)+" "+wavePrice(l.price));
      const lo=w.w2LowRunning&&fin(w.w2LowRunning.price)?w.w2LowRunning.price:fin(w.w2LowSoFar?.price)?w.w2LowSoFar.price:null;
      // Owner 12/08 16:43 AZ "use 7190 current line": the (C) must hold is display / P5 only (w1MustHold); a close below = count void.
      const mh=w.w1MustHold&&typeof w.w1MustHold==="object"?w.w1MustHold:w.mustHold&&typeof w.mustHold==="object"?w.mustHold:null, mhBroken=mh?.status==="BROKEN";
      const cv=w.countVoid&&typeof w.countVoid==="object"?w.countVoid:null;
      const kr=w.killRule&&typeof w.killRule==="object"?w.killRule:null, killed=Boolean(kr?.firedAtUtc);
      const cl=w.completionLevels&&typeof w.completionLevels==="object"?w.completionLevels:null;
      const od=w.ownerDrawn&&typeof w.ownerDrawn==="object"?w.ownerDrawn:null;
      const flagTxt=(Array.isArray(w.flags)?w.flags:[]).map(x=>String(x?.label||x?.type||"").toUpperCase()).filter(Boolean);
      const title=String(w.levelsLabel||(mk(2)+" RETRACE OF "+mk(1)+(lim!==null?" · HARD LIMIT "+wavePrice(lim):""))).replace(/->/g,"→").toUpperCase();
      const abcTxt=["a","b","c"].map(k=>g[k]&&fin(g[k].price)?"("+k.toUpperCase()+") "+at(g[k]):null).filter(Boolean).join(" · ");
      return {
        degree,label,active:true,direction:"DOWN",hideLegacyFib:true,hideV3Shadow:true,
        badge:killed?"OWNER INVALIDATION BROKEN":cv||mhBroken?"SUBMINUTE COUNT VOID — C EXTENDING":mh?.status==="BREACHED_BY_WICK"?"MUST HOLD — WICK BELOW":mk(2)+" DOWN — CANDIDATE",
        subtitle:"Owner 12/08 15:03 AZ — Subminute A-B-C, "+mk(1)+" up, "+mk(2)+" down in motion, research only",
        headline:typeof w.headline==="string"&&w.headline?w.headline:`SUBMINUTE ${mk(2)} DOWN IN MOTION`,
        fibTitle:title,fibGroups:[{key:"sm2",title,levels:lv.map(l=>l===nearest?{...l,nearest:true}:l),note:od?.w2?.label?String(od.w2.label).toUpperCase():null}],
        rows:[
          {label:"Parent",value:String(w.parentLabel||"").toUpperCase()||"N/A"},
          {label:"A-B-C",value:(abcTxt||"N/A")+(g.status==="DEAD"?" — PATTERN DEAD":" — "+String(g.status||"CANDIDATE").toUpperCase())},
          {label:"Subminute "+mk(1),value:at(w.w1?.low)+" → "+at(w.w1?.high)+(fin(w.w1?.length)?" ("+wavePrice(w.w1.length)+" PTS) — CANDIDATE":"")},
          {label:"Subminute "+mk(2),value:cv?"VOID — "+String(cv.label||"").toUpperCase():"DOWN IN MOTION"+(lo!==null?" — LOW SO FAR "+wavePrice(lo):"")},
          ...(od?.w2?.label?[{label:"Owner drawn",value:String(od.w2.label).toUpperCase()}]:[]),
          {label:"Must hold (C)",value:mh&&fin(mh.price)?(mhBroken?"BROKEN "+e22AzShort(mh.brokenAtUtc)+" — 10M CLOSE "+wavePrice(mh.brokenBar?.close)+" BELOW "+wavePrice(mh.price)+" → "+String(mh.result||"").toUpperCase():
            String(mh.label||("10M CLOSE BELOW "+wavePrice(mh.price))).toUpperCase()+(mh.status==="BREACHED_BY_WICK"?" · WICK BELOW "+e22AzShort(mh.wickBreach?.closeUtc)+" (LOW "+wavePrice(mh.wickBreach?.low)+", CLOSE HELD)":"")):"NOT SET"},
          ...(g.patternDies&&fin(g.patternDies.price)?[{label:"Pattern dies",value:g.patternDead?String(g.patternDead.label||"").toUpperCase():"10M CLOSE BELOW "+wavePrice(g.patternDies.price)+(g.patternDies.ownerQuote?" (OWNER: \""+String(g.patternDies.ownerQuote).toUpperCase()+"\")":"")}]:[]),
          {label:"Kill",value:kr&&fin(kr.price)?(killed?"FIRED "+e22AzShort(kr.firedAtUtc)+" — ":"")+"10M CLOSE BELOW "+wavePrice(kr.price)+(kr.ownerOverride?" (OWNER INVALIDATION — THE ONLY LINE THAT STOPS NEW TRADES)":"")+" → "+String(kr.alternate||"OWNER RECOUNTS").toUpperCase():"NOT SET"},
          ...(cl?[{label:"Completion (P5)",value:"MUST HOLD "+wavePrice(cl.mustHold?.price)+" · BEST ZONE "+wavePrice(cl.bestZone?.high)+"–"+wavePrice(cl.bestZone?.low)+
            " · DEEPEST "+wavePrice(cl.deepest?.price)+" · BREAK "+wavePrice(cl.break?.price)+" · "+String(cl.status||"WATCH").replace(/_/g," ")}]:[]),
          {label:"Confirm (P14)",value:g.confirm&&fin(g.confirm.price)?(g.confirm.status==="CLOSE_ABOVE_B_SEEN"?String(g.confirm.label||"").toUpperCase():"5 WAVES UP FROM (C) + 10M CLOSE ABOVE (B) "+wavePrice(g.confirm.price)+" — OWNER CONFIRMS"):"NOT SET"},
          ...(flagTxt.length?[{label:"Flag",value:flagTxt.join(" · ")}]:[]),
          {label:"Next",value:nx.notValid?String(nx.notValidLabel||"NO "+mk(3)+" TARGETS").toUpperCase():
            mk(3)+" UP FROM "+(fin(nx.fromLow)?wavePrice(nx.fromLow):"THE "+mk(2)+" LOW")+(nLv.length?": "+nLv.join(" · "):"")+(fin(nx.mustExceed?.price)?" — MUST EXCEED "+wavePrice(nx.mustExceed.price):"")},
          ...(nx.note?[{label:"Note",value:String(nx.note).toUpperCase()}]:[]),
          {label:"Authority",value:"NO TRADING SIGNAL / NO ENGINE6 PERMISSION"}
        ],levels:lv,
        rules:[String(w.completionRule||("Subminute "+mk(2)+" is done only when the owner confirms its low."))]
      };
    }
    // Any other Subminute stage: neutral (no levels), never the generic UP card.
    if(degree==="subminute"){
      return {
        degree,label,active:false,direction:"NEUTRAL",badge:"NO LIVE LEVELS",hideLegacyFib:true,hideV3Shadow:true,
        subtitle:"Subminute — stage not shown on this card, research only",headline:String(w.headline||"SUBMINUTE"),
        rows:[{label:"Stage",value:String(w.stage||"UNKNOWN").replace(/_/g," ")},{label:"Authority",value:"NO TRADING SIGNAL / NO ENGINE6 PERMISSION"}],
        levels:[],rules:["Stage not recognised by this card: no levels shown."]
      };
    }
    // Brian 12/30: a count that comes from the saved counts (any wave, up or down): its own direction, boxes and lines, as the backend sent them.
    if(w.botCard===true){
      const shown=(Array.isArray(w.levels)?w.levels:[]).filter(l=>typeof l?.price==="number"&&Number.isFinite(l.price)&&l.price>0&&l.notAllowed!==true);
      const line=l=>l&&Number.isFinite(l.price)?"10M CLOSE "+(String(l.type).includes("ABOVE")?"ABOVE ":"BELOW ")+wavePrice(l.price):null;
      const wrong=[line(w.invalidation),line(w.hardLimit)].filter(Boolean).join(" OR ");
      return {
        degree,label,active:true,direction:w.direction==="UP"?"UP":w.direction==="DOWN"?"DOWN":"NEUTRAL",
        badge:[String(w.activeWave||"NO COUNT"),w.direction].filter(Boolean).join(" "),hideLegacyFib:true,hideV3Shadow:true,
        subtitle:(w.madeBy==="owner"?"Brian's count":"Bot count, not proven")+" — research only",headline:w.headline,
        fibTitle:String(w.levelsLabel||(degree.toUpperCase()+" LEVELS")).toUpperCase(),
        rows:[
          {label:"Parent",value:String(w.parentLabel||"").toUpperCase()},
          ...(done.length?[{label:"Waves",value:done.join(" · ")}]:[]),
          ...(wrong?[{label:"Wrong if",value:wrong}]:[]),
          ...(w.next?.label?[{label:"Next",value:String(w.next.label).toUpperCase()}]:[]),
          {label:"Authority",value:"NO TRADING SIGNAL / NO ENGINE6 PERMISSION"}
        ],levels:shown,rules:["Boxes are places to look, not a promise that the wave ends there."]
      };
    }
    if(w.stage==="W4_DOWN_END_CANDIDATE"){
      const fin=x=>typeof x==="number"&&Number.isFinite(x)&&x>0;
      const mk=n=>engine22WaveMark(waves,n);
      const cp=currentWavelength?.currentPrice;
      const livePrice=typeof cp==="number"&&Number.isFinite(cp)&&cp>0?cp:null;
      const desc=ls=>[...(ls||[])].filter(l=>fin(l?.price)).sort((a,b)=>b.price-a.price);
      const rLv=desc(w.levels).map(l=>({...l,compactStatus:true,touchEvidenceAvailable:l.status==="TOUCHED",label:Number.isFinite(Number(l?.ratio))?Number(l.ratio).toFixed(3):String(l?.label||""),
        ...(l.cConfirms?.label?{priority:String(l.cConfirms.label).toUpperCase()}:{})}));
      const nearest=livePrice!==null&&rLv.length?rLv.reduce((x,y)=>Math.abs(y.price-livePrice)<Math.abs(x.price-livePrice)?y:x):null;
      const vLv=desc(w.next?.levels).map(l=>({...l,compactStatus:true,label:String(l.basisLabel||"")+" × "+(Number.isFinite(Number(l?.ratio))?Number(l.ratio).toFixed(3):"")}));
      const w3=waves.find(x=>x?.wave===3), lim=fin(w.hardLimit?.price)?w.hardLimit.price:null;
      // Owner 12/06 15:19 AZ: after the floor fix the (iv) floor / kill is the C low; the (i) top hard limit is already passed.
      const flo=w.floor&&fin(w.floor.price)?w.floor:null, top=w.w1TopLimit&&fin(w.w1TopLimit.price)?w.w1TopLimit:null;
      const groups=[
        {key:"r",title:mk(4)+" RETRACE OF "+mk(3)+" "+wavePrice(w3?.from?.price)+" → "+wavePrice(w3?.to?.price)+" — ONE LIST"+(flo?" · FLOOR "+wavePrice(flo.price)+" (COUNT DEAD BELOW)":lim!==null?" · HARD LIMIT "+wavePrice(lim):""),
          levels:rLv.map(l=>l===nearest?{...l,nearest:true}:l),note:String(w.waveEnd?.label||"").toUpperCase()||null},
        // Owner wording 12/06: (v) only as "next if (iv) holds", below the (iv) table.
        ...(vLv.length?[{key:"v",title:"NEXT IF "+mk(4)+" HOLDS: "+mk(5)+" UP — TARGETS FROM THE "+mk(4)+" LOW "+wavePrice(w.next?.cLow)+" (PROVISIONAL)",levels:vLv}]:[])];
      const g=w.abc||{};
      return {
        degree,label,active:true,direction:"DOWN",badge:mk(4)+" DOWN — CANDIDATE",hideLegacyFib:true,
        subtitle:"Owner recount 12/06 — "+mk(4)+" "+String(w.patternLabel||"ABC").toLowerCase()+", might be done (CANDIDATE), research only",
        headline:w.headline,fibTitle:groups[0].title,fibGroups:groups,
        rows:[
          {label:"Parent",value:String(w.parentLabel||"").toUpperCase()},
          ...(done.length?[{label:"Waves",value:done.join(" · ")}]:[]),
          ...(w.w3High?.timePending?[{label:mk(3)+" top",value:wavePrice(w.w3High.price)+" — TIME "+String(w.w3High.timeAz||"")+" KEPT; "+String(w.w3High.ownerAlternateTimeAz||"")+" PENDING OWNER"+(fin(w.w3High.feedValue?.price)?" (FEED "+wavePrice(w.w3High.feedValue.price)+")":"")}]:[]),
          {label:"A",value:fin(g.a?.end)?wavePrice(g.a.start)+" → "+at(w.w4ALow)+" ("+wavePrice(g.a.length)+" PTS)":"N/A"},
          {label:"B",value:w.w4BHigh?at(w.w4BHigh)+(Number.isFinite(g.b?.percentOfA)?" ("+g.b.percentOfA+"% OF A)":"")+(w.w4Pattern?" · "+(String(w.w4Pattern)==="FLAT"?"REGULAR FLAT":String(w.w4Pattern).replace(/_/g," ")):""):"N/A"},
          {label:"C",value:w.w4CLow?at(w.w4CLow)+(fin(g.c?.length)?" ("+wavePrice(g.c.length)+" PTS = "+Number(g.c.ratioOfA).toFixed(2)+" × A)":"")+" — END CANDIDATE":"N/A"},
          {label:"Status",value:String(w.waveEnd?.label||"CANDIDATE").toUpperCase()},
          {label:"Confirm",value:w.confirmRule?"10M CLOSE ABOVE "+wavePrice(w.confirmRule.price):"NOT SET"},
          {label:"Kill",value:w.killRule?"10M CLOSE BELOW "+wavePrice(w.killRule.price)+" → "+String(w.killRule.alternate||"").toUpperCase():"NOT SET"},
          ...(flo?[{label:"Hard limit",value:top?String(top.label||"").toUpperCase():"(I) TOP"},
            {label:"Floor",value:wavePrice(flo.price)+" — 10M CLOSE BELOW = COUNT DEAD, OWNER RECOUNTS"}]
            :[{label:"Hard limit",value:lim!==null?wavePrice(lim)+" — "+String(w.hardLimit?.label||"").toUpperCase():"NOT SET"}]),
          ...(w.overlap?.label?[{label:"Overlap",value:String(w.overlap.label).toUpperCase()}]:[]),
          ...(w.bearCase?.label?[{label:"Bear case",value:String(w.bearCase.label).toUpperCase()}]:[]),
          {label:"Next",value:String(w.next?.label||"").toUpperCase()},
          {label:"Authority",value:"NO TRADING SIGNAL / NO ENGINE6 PERMISSION"}
        ],levels:rLv,
        rules:["Owner recount 12/06: "+mk(4)+" end is a CANDIDATE until a 10m close above B; nothing auto-confirms."]
      };
    }
    return {
      degree,label,active:true,direction:"UP",badge:degree==="minor"?"1 UP":String(waves.find(x=>x?.status==="IN_PROGRESS")?.mark||"")+" UP",hideLegacyFib:true,
      subtitle:"Owner degree recount 12/03 — research only",
      headline:w.headline,
      rows:[
        {label:"Parent",value:String(w.parentLabel||"").toUpperCase()},
        ...(w.start?[{label:"Start",value:at(w.start)}]:[]),
        ...(done.length?[{label:"Waves",value:done.join(" · ")}]:[]),
        ...(w.innerDegree?.label?[{label:"Inside",value:String(w.innerDegree.label).toUpperCase()}]:[]),
        ...(w.endNote?[{label:"Ends",value:String(w.endNote).toUpperCase()}]:[]),
        ...(w.note?[{label:"Next",value:String(w.note).toUpperCase()}]:[]),
        ...(w.stopLineOff?.removedLabel?[{label:"Stop line",value:String(w.stopLineOff.removedLabel).toUpperCase()}]:[]),
        {label:"Targets",value:nextRowLevels(w).length?w.next?.rows?.[0]?.status==="IN_PROGRESS"?"SEE THE BOXES BELOW (DISPLAY ONLY)":String(w.next?.rows?.[0]?.mark||"NEXT")+" — NOT STARTED (OWNER CONFIRMS; DISPLAY ONLY)":"NONE PUBLISHED (OWNER GAVE NO LEVELS FOR THIS DEGREE)"},
        {label:"Authority",value:"NO TRADING SIGNAL / NO ENGINE6 PERMISSION"}
      ],levels:nextRowLevels(w),
      ...(nextRowLevels(w).length?{fibTitle:String(w.next?.rows?.[0]?.label||w.next?.label||"NEXT").toUpperCase()}:{}),
      rules:["Owner degree recount 12/03: Primary > Intermediate > Minor > Minute > Micro > Submicro; five waves make one wave of the next degree."]
    };
  };
  const clearedMinorState=recountDegreeState("minor")||currentCleared("minor");
  const clearedMinuteState=recountDegreeState("minute")||currentCleared("minute");
  // Owner 12/08 15:03 AZ (backend from 22:03Z): the Subminute card replaces the RECOUNT card when the backend sends one.
  // Backend says a Subminute count is in force but its card could not be built (owner points failed the checks): the count gate reads
  // UNKNOWN (stand down). Say so instead of the old RECOUNT fallback (Sentinel #701).
  const subminuteMissingState=recountNov29?.subminuteExpected===true&&!recountNov29.subminute?{
    degree:"subminute",label:"Subminute",active:false,direction:"NEUTRAL",badge:"CARD MISSING",hideLegacyFib:true,hideV3Shadow:true,
    subtitle:"Owner Subminute count in force — card not built, research only",
    headline:"SUBMINUTE CARD MISSING — COUNT GATE UNKNOWN (NO NEW TRADES)",
    rows:[{label:"Status",value:"SUBMINUTE CARD MISSING — GATE UNKNOWN"},{label:"Levels",value:"NONE"},{label:"Authority",value:"NO TRADING SIGNAL / NO ENGINE6 PERMISSION"}],
    levels:[],rules:["Subminute card missing: the count gate reads UNKNOWN until the owner points are fixed."]
  }:null;
  const clearedSubminuteState=recountDegreeState("subminute")||subminuteMissingState||currentCleared("subminute");
  // Owner Nov 29 lower-degree research: Micro + Submicro W2 DOWN developing, Intermediate-card layout.
  const nov29=currentWavelength?.ownerNov29LowerDegree?.schema==="engine22.ownerNov29LowerDegreeResearch.v1" &&
    currentWavelength.ownerNov29LowerDegree.noExecution===true ? currentWavelength.ownerNov29LowerDegree : null;
  const nov29State=(degree,parentText)=>{
    const w=nov29?.[degree]; if(!w) return null;
    const label=degree.charAt(0).toUpperCase()+degree.slice(1);
    const at=p=>!p?"N/A":wavePrice(p.price)+" ("+String(p.dateAz||"").slice(5).replace("-","/")+(p.timeAz?" "+p.timeAz+" AZ":" TIME UNKNOWN")+")";
    // A11: decision date / parent / transition come from the backend packet, not hard-coded.
    const ownerTag=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)?" (OWNER "+d.slice(5).replace("-","/")+")":"";
    const parentOf=fallback=>typeof w.parentLabel==="string"&&w.parentLabel?w.parentLabel.toUpperCase():fallback;
    // A11 Part 2: a broken owner count shows the pre-registered alternate, clearly unconfirmed.
    const alt=w.transitionState==="PROPOSED_PENDING_OWNER"&&w.proposedAlternate?w.proposedAlternate:null;
    const altRows=alt?[
      {label:"Transition",value:(alt.kind==="NESTING"?"WAVE COMPLETE? — ":alt.kind==="W3_END"?"W3 END TEST PASSED — ":"OWNER COUNT INVALIDATED — ")+String(alt.invalidation?.rule||"KILL RULE").toUpperCase()+
        (Number.isFinite(alt.invalidation?.closePrice)?" (CLOSE "+wavePrice(alt.invalidation.closePrice)+(alt.invalidation?.barStartAz?", "+alt.invalidation.barStartAz+" BAR":"")+")":"")},
      {label:"Alternate",value:String(alt.label||"ALTERNATE PROPOSED, needs owner confirm").toUpperCase()+": "+String(alt.alternateLabel||"").toUpperCase()+
        (alt.w2Low&&Number.isFinite(alt.w2Low.price)?" — W2 "+wavePrice(alt.w2Low.price):"")+
        (alt.kind==="W3_END"&&Number.isFinite(alt.hardFloor?.price)?" — HARD FLOOR "+wavePrice(alt.hardFloor.price)+" (W1 HIGH)":"")+
        (alt.kind==="NESTING"?" (5 SUBMICRO WAVES = 1 MICRO WAVE)":"")+
        (!alt.w2Low&&Number.isFinite(alt.structuralReference)&&alt.kind!=="NESTING"&&alt.kind!=="W3_END"?" — STRUCTURAL REFERENCE "+wavePrice(alt.structuralReference):"")}
    ]:[];
    // Owner action while an alternate is proposed (review FE L2), and the per-degree watch status
    // from the backend (review M5 / FE L1): is any armed kill rule watching the count shown?
    const confirmRow=alt?[{label:"Next",value:"OWNER: COMMENT CONFIRM OR REJECT ON THE TRANSITION ISSUE"}]:[];
    // A14: rules registered with a watch label list each armed kill rule.
    const armed=Array.isArray(w.armedRules)&&w.armedRules.length?" — "+w.armedRules.map(r=>String(r.rule||"").toUpperCase()+" → "+String(r.alternateLabel||r.alternateType||"").toUpperCase()).join(" · "):"";
    const watchRow=typeof w.watchStatus==="string"&&!alt?[{label:"Watch",value:w.watching===true?(typeof w.watchLabel==="string"?w.watchLabel.toUpperCase()+armed:"KILL RULE ARMED — WATCHING ON CLOSED BARS"):
      w.watchStatus==="NO_KILL_RULE_REGISTERED"?"NOT WATCHED — NO KILL RULE REGISTERED (OWNER TO ADD)":String(w.watchStatus).replace(/_/g," ")}]:[];
    const altGroups=alt&&Array.isArray(alt.levels)&&alt.levels.length?[{key:"alt",title:"ALTERNATE PROPOSED, NEEDS OWNER CONFIRM — "+
      (alt.kind==="NESTING"?String(alt.activeWave||"NEXT WAVE").toUpperCase()+" LEVELS":alt.kind==="W3_END"?"W4 RETRACEMENT (PROPOSED)":
        alt.alternateType==="W2_EXTENDING"?"W2 SUPPORT WATCH LEVELS":alt.alternateType==="W3_EXTENDING"?"W3 EXTENDING — NEXT LEVELS":
        alt.alternateType==="W4_EXTENDING"?"W4 STILL EXTENDING — C DEEPER LEVELS":"W3 UP TARGETS"),levels:alt.levels}]:[];
    // Owner 2026-12-01 (A11): W3 UP. Any W3 stage uses the W3 layout (review F2), even with incomplete data.
    // Owner-confirmed COUNT_INVALID (follow-up): no W3 targets until the owner marks a recount.
    const ca=w.confirmedAlternate&&typeof w.confirmedAlternate==="object"?w.confirmedAlternate:null;
    if(w.ownerCountStatus==="INVALIDATED_CONFIRMED"&&ca){
      const tag=ownerTag(ca.decidedOn);
      return {
        degree,label,active:true,direction:"NEUTRAL",badge:"COUNT INVALID",hideLegacyFib:true,
        subtitle:"Owner confirmed the count is invalid — recount pending, research only",
        headline:`${degree.toUpperCase()} COUNT INVALID${tag} — RECOUNT PENDING`,
        rows:[
          {label:"Parent",value:parentOf(degree==="micro"?parentText:"MICRO W3 UP")},
          {label:"Was",value:"W1 "+at(w.w1?.low)+" → "+at(w.w1?.high)+(w.w2Low?" · W2 "+at(w.w2Low):"")+" · W3 UP"},
          {label:"Status",value:String(ca.label||"COUNT INVALID").toUpperCase()},
          {label:"Reference",value:Number.isFinite(ca.structuralReference)?wavePrice(ca.structuralReference)+" — STRUCTURAL REFERENCE":"NOT SET"},
          {label:"Targets",value:"NONE — W3 TARGETS WITHDRAWN UNTIL THE RECOUNT"},
          {label:"Next",value:"OWNER TO MARK THE RECOUNT"},
          {label:"Authority",value:"NO TRADING SIGNAL / NO ENGINE6 PERMISSION"}
        ],levels:[],
        rules:["The owner confirmed this "+label+" count is invalid; nothing is projected until the recount."]
      };
    }
    // W5 UP (owner 12/02 20:49 AZ): owner W4 low -> W5 up developing. W5 targets from the W4 low (nearest to price
    // highlighted, cluster noted), the W5 inner 1-2-3-4-5 and the W5-end check, minimum (W3 high, truncation flag),
    // cap, kill rule; the W4 correction and W3 map collapsed as history. Only when the backend sends this stage.
    // Owner degree recount 12/03 15:44 AZ (backend from 22:44Z): W5 end zone off an owner W4 low marked as a point only
    // ("MICRO ⑤ UP — ④ COMPLETE AT 7318.00"): ①-④, the ⑤ cap, the kill line and WHERE ⑤ ENDS. Only for this stage.
    // Owner recount 12/06 (backend from 21:01Z): Micro ①-⑤ complete (= Minute (iii) end) and the Submicro card = the C targets
    // of Minute (iv)'s C leg (owner 14:01 AZ). Only for these stages.
    if((w.stage==="W5_COMPLETE_PARENT_W3_END"||w.stage==="W5_COMPLETE_PARENT_W1_END")&&Array.isArray(w.waves)){
      const mk=n=>engine22WaveMark(w.waves,n);
      // Owner 12/07: Micro ①-⑤ = Minute (i) (W1 end); 12/06: = Minute (iii) (W3 end).
      const w1End=w.stage==="W5_COMPLETE_PARENT_W1_END";
      const wRow=n=>{const x=w.waves.find(y=>y?.wave===n); return x&&x.to&&Number.isFinite(x.to.price)?mk(n)+" "+at(x.to)+(Number.isFinite(x.length)?" ("+wavePrice(x.length)+" PTS)":""):mk(n)+" N/A";};
      return {
        degree,label,active:true,direction:"NEUTRAL",badge:mk(5)+" DONE",hideLegacyFib:true,
        subtitle:"Owner recount "+(w1End?"12/07":"12/06")+" — red count = what happened, research only",
        headline:typeof w.headline==="string"?w.headline:`${degree.toUpperCase()} ${mk(5)} COMPLETE`,
        fibTitle:"NO MICRO LEVELS — THE COUNT IS COMPLETE",
        rows:[
          {label:"Parent",value:parentOf(w1End?"MINUTE (I)":"MINUTE (III)")},
          {label:"Waves",value:[1,2,3,4,5].map(wRow).join(" · ")},
          {label:"Rules",value:String(w.ruleNote||"").toUpperCase()},
          {label:"Status",value:String(w.waveEnd?.label||"").toUpperCase()},
          {label:"Next",value:String(w.next?.label||"").toUpperCase()},
          {label:"Authority",value:"NO TRADING SIGNAL / NO ENGINE6 PERMISSION"}
        ],levels:[],
        rules:[w1End?"Owner recount 12/07: Micro ①-⑤ = "+String(w.parentLabel||"Minute (i)")+".":"Owner recount 12/06: Micro ①-⑤ = Minute (iii). The black ⑤ from 7318 is retired."]
      };
    }
    // Owner 12/08 06:12 AZ (backend from 13:12Z): Submicro 1 up (candidate) / Submicro 2 down in motion. Owner rule: a wave in motion shows
    // only its own fibs (the Submicro 2 retrace + hard limit); the next wave is one "NEXT: Submicro 3 up" row.
    // Owner 12/08 15:03 AZ (backend from 22:03Z): the Submicro 1 / 2 count is superseded by the Subminute A-B-C. Neutral: no levels, no
    // kill line; the kept Minute (ii) C wave end is shown as a row.
    if(w.stage==="SUPERSEDED_BY_SUBMINUTE_ABC"){
      return {
        degree,label,active:false,direction:"NEUTRAL",badge:"SUPERSEDED",hideLegacyFib:true,hideV3Shadow:true,
        subtitle:"Owner 12/08 15:03 AZ — Submicro count superseded by the Subminute A-B-C, research only",
        headline:typeof w.headline==="string"&&w.headline?w.headline:"SUBMICRO — SUPERSEDED BY SUBMINUTE A-B-C",
        fibTitle:String(w.levelsLabel||"NO SUBMICRO LEVELS").toUpperCase(),
        rows:[
          {label:"Parent",value:String(w.parentLabel||"").toUpperCase()||"N/A"},
          {label:"Status",value:String(w.supersededBy?.label||"SUPERSEDED").toUpperCase()},
          ...(w.supersededBy?.missingLabel?[{label:"Flag",value:String(w.supersededBy.missingLabel).toUpperCase()}]:[]),
          {label:"Levels",value:"NONE — SEE THE SUBMINUTE CARD"},
          ...(w.waveEnd?.label?[{label:"(ii) C end",value:String(w.waveEnd.label).toUpperCase()}]:[]),
          {label:"Authority",value:"NO TRADING SIGNAL / NO ENGINE6 PERMISSION"}
        ],levels:[],
        rules:[String(w.completionRule||"Submicro waves inside Subminute (2) not labelled by the owner.")]
      };
    }
    if(w.stage==="W2_DOWN_AFTER_W1_UP_CANDIDATE"){
      const fin=x=>typeof x==="number"&&Number.isFinite(x)&&x>0;
      const r3=x=>Number.isFinite(Number(x))?Number(x).toFixed(3):"";
      const cp=currentWavelength?.currentPrice;
      const livePrice=typeof cp==="number"&&Number.isFinite(cp)&&cp>0?cp:null;
      const lv=[...(Array.isArray(w.levels)?w.levels:[])].filter(l=>fin(l?.price)).sort((a,b)=>b.price-a.price).map(l=>({...l,compactStatus:true,label:r3(l.ratio)}));
      const nearest=livePrice!==null&&lv.length?lv.reduce((x,y)=>Math.abs(y.price-livePrice)<Math.abs(x.price-livePrice)?y:x):null;
      const lim=fin(w.hardLimit?.price)?w.hardLimit.price:null;
      const nx=w.next&&typeof w.next==="object"?w.next:{};
      const nLv=(Array.isArray(nx.levels)?nx.levels:[]).filter(l=>fin(l?.price)).map(l=>r3(l.ratio)+" "+wavePrice(l.price));
      const lo=w.w2LowRunning&&fin(w.w2LowRunning.price)?w.w2LowRunning.price:fin(w.w2LowSoFar?.price)?w.w2LowSoFar.price:null;
      // Owner 12/08 08:41 AZ (backend from 15:41Z): owner invalidation 7190.00 replaces the hard limit (C low 7209.50 kept as the rule-based limit).
      const ovr=w.hardLimit?.ownerOverride?w.hardLimit:null, rb=ovr&&fin(ovr.ruleBasedLimit?.price)?ovr.ruleBasedLimit.price:null;
      const title="SUBMICRO 2 RETRACE OF 1 "+wavePrice(w.w1?.low?.price)+" → "+wavePrice(w.w1?.high?.price)+(lim!==null?(ovr?" · OWNER INVALIDATION "+wavePrice(lim)+(rb!==null?" (C LOW "+wavePrice(rb)+")":""):" · HARD LIMIT "+wavePrice(lim)):"");
      return {
        degree,label,active:true,direction:"DOWN",badge:w.killRule?.firedAtUtc?(ovr?"OWNER INVALIDATION BROKEN":"SUBMICRO 1 BROKEN"):w.countVoid?"SUBMICRO COUNT VOID — C EXTENDING":w.cExtending?"C EXTENDING — OWNER TO CONFIRM":w.status==="HARD_LIMIT_BREACHED_BY_WICK"?"SUBMICRO 2 — WICK BELOW LIMIT":"SUBMICRO 2 DOWN",hideLegacyFib:true,
        subtitle:"Owner 12/08 06:12 AZ — Submicro 1 up (candidate), Submicro 2 down in motion, research only",
        headline:typeof w.headline==="string"&&w.headline?w.headline:`${degree.toUpperCase()} 2 DOWN IN MOTION`,
        fibTitle:title,fibGroups:[{key:"s2",title,levels:lv.map(l=>l===nearest?{...l,nearest:true}:l)}],
        rows:[
          {label:"Parent",value:String(w.parentLabel||"").toUpperCase()||"N/A"},
          {label:"Submicro 1",value:at(w.w1?.low)+" → "+at(w.w1?.high)+(fin(w.w1?.length)?" ("+wavePrice(w.w1.length)+" PTS) — CANDIDATE":"")},
          {label:"Submicro 2",value:w.countVoid?"VOID — "+String(w.countVoid.label||"").toUpperCase():"DOWN IN MOTION"+(lo!==null?" — LOW SO FAR "+wavePrice(lo):"")},
          {label:"Status",value:String(w.status||"W2_IN_PROGRESS").replace(/_/g," ")+(w.killRule?.firedAtUtc?" — FIRED "+e22AzShort(w.killRule.firedAtUtc)+" (10M CLOSE "+wavePrice(w.killRule.firedBar?.close)+")":"")},
          ...((Array.isArray(w.flags)?w.flags:[]).length?[{label:"Flag",value:w.flags.map(x=>String(x?.label||x?.type||"").toUpperCase()).join(" · ")}]:[]),
          {label:ovr?"Owner invalidation":"Hard limit",value:lim!==null?(w.killRule?.firedAtUtc?"FIRED "+e22AzShort(w.killRule.firedAtUtc)+" — ":"")+"10M CLOSE BELOW "+wavePrice(lim)+(ovr?" → "+String(w.killRule?.alternate||"").toUpperCase():" → SUBMICRO 1 BROKEN: "+String(w.killRule?.alternate||"").replace(/->/g,"→").toUpperCase()):"NOT SET"},
          ...(ovr&&rb!==null?[{label:"C low",value:String(ovr.ruleBasedLimit.label||(wavePrice(rb)+" = RULE-BASED WAVE-2 LIMIT")).toUpperCase()}]:[]),
          ...(w.submicroRestart?.label?[{label:"C extending",value:String(w.submicroRestart.label).toUpperCase()}]:[]),
          {label:"Next",value:nx.notValid?String(nx.notValidLabel||"NO SUBMICRO 3 TARGETS").toUpperCase():
            "SUBMICRO 3 UP FROM "+(fin(nx.fromLow)?wavePrice(nx.fromLow):"THE 2 LOW")+(nLv.length?": "+nLv.join(" · "):"")+(fin(nx.mustExceed?.price)?" — MUST EXCEED "+wavePrice(nx.mustExceed.price):"")},
          ...(nx.note?[{label:"Note",value:String(nx.note).toUpperCase()}]:[]),
          ...(w.waveEnd?.label?[{label:"(ii) C end",value:String(w.waveEnd.label).toUpperCase()}]:[]),
          {label:"Authority",value:"NO TRADING SIGNAL / NO ENGINE6 PERMISSION"}
        ],levels:lv,
        rules:[w.countVoid?String(w.countVoid.label||"Submicro count void: owner to set the new Submicro 1 start."):String(w.completionRule||"Submicro 2 is done only when the owner confirms its low.")]
      };
    }
    if((w.stage==="PARENT_W4_C_TARGETS"||w.stage==="PARENT_W2_C_TARGETS")&&w.parentLegs&&typeof w.parentLegs==="object"){
      const fin=x=>typeof x==="number"&&Number.isFinite(x)&&x>0;
      // Owner 12/07 08:34 AZ: Submicro = ALL the C fibs of Minute (ii)'s C leg (C still in progress: low so far, no end candidate).
      const p2=w.stage==="PARENT_W2_C_TARGETS", pm=p2?"(II)":"(IV)";
      const cp=currentWavelength?.currentPrice;
      const livePrice=typeof cp==="number"&&Number.isFinite(cp)&&cp>0?cp:null;
      const lv=[...(w.levels||[]),...(Array.isArray(w.belowFloorLevels)?w.belowFloorLevels:[])].filter(l=>fin(l?.price)).sort((a,b)=>b.price-a.price).map(l=>({...l,compactStatus:true,
        label:"C "+(Number.isFinite(Number(l?.ratio))?Number(l.ratio).toFixed(3):String(l?.label||"")),
        ...(l.hit===true?{priority:String(l.hitLabel||"HIT").toUpperCase()}:{})}));
      const flo=w.floor&&fin(w.floor.price)?w.floor:null;
      const liveLv=lv.filter(l=>l.belowFloor!==true);
      const nearest=livePrice!==null&&liveLv.length?liveLv.reduce((x,y)=>Math.abs(y.price-livePrice)<Math.abs(x.price-livePrice)?y:x):null;
      const L=w.parentLegs, g=w.abc||{}, pl=String(w.parentLabel||("MINUTE "+pm+" C")).toUpperCase();
      const cSoFar=!L.cLow&&L.cLowSoFar&&fin(L.cLowSoFar.price)?L.cLowSoFar:null;
      const fiveUp=w.confirmRule?.type==="FIVE_WAVES_UP_AND_CLOSE_ABOVE";
      const own={key:"c",title:"C TARGETS — "+String(w.levelsLabel||"").toUpperCase(),levels:lv.map(l=>l===nearest?{...l,nearest:true}:l),
        note:String(w.waveEnd?.label||"").toUpperCase()||null};
      return {
        degree,label,active:true,direction:"DOWN",badge:pm+" C TARGETS",hideLegacyFib:true,
        subtitle:p2?"Owner 12/07 08:34 AZ — Submicro card = all the C fibs of Minute (ii)'s C leg, research only":
          "Owner 12/06 14:01 AZ — Submicro card = the C targets of Minute (iv)'s C leg, research only",
        headline:typeof w.headline==="string"?w.headline:`${degree.toUpperCase()} — ${pl} TARGETS`,
        fibTitle:own.title,fibGroups:[own],
        rows:[
          {label:"Parent",value:pl},
          {label:"A",value:fin(g.a?.start)?wavePrice(g.a.start)+" → "+at(L.aLow)+" ("+wavePrice(g.a.length)+" PTS)":"N/A"},
          {label:"B",value:at(L.bHigh)+(Number.isFinite(g.b?.percentOfA)?" ("+g.b.percentOfA+"% OF A)":"")+(w.parentPattern==="FLAT"?" · REGULAR FLAT":"")},
          {label:"C",value:cSoFar?"DOWN IN PROGRESS — LOW SO FAR "+at(cSoFar):
            at(L.cLow)+(fin(g.c?.length)?" ("+wavePrice(g.c.length)+" PTS = "+Number(g.c.ratioOfA).toFixed(2)+" × A)":"")+" — END CANDIDATE"},
          {label:"Confirm",value:w.confirmRule?(fiveUp?"5 WAVES UP + ":"")+"10M CLOSE ABOVE "+wavePrice(w.confirmRule.price):"NOT SET"},
          {label:"Kill",value:w.killRule?"10M CLOSE BELOW "+wavePrice(w.killRule.price)+" → "+String(w.killRule.alternate||"").toUpperCase():"NOT SET"},
          ...(flo?[{label:"Floor",value:wavePrice(flo.price)+" — 10M CLOSE BELOW = COUNT DEAD, OWNER RECOUNTS"},
            ...(w.w1TopLimit?.label?[{label:"Hard limit",value:String(w.w1TopLimit.label).toUpperCase()}]:[])]
            :[{label:"Hard limit",value:w.hardLimit?wavePrice(w.hardLimit.price)+" — "+String(w.hardLimit.label||"").toUpperCase():"NOT SET"}]),
          {label:"Next",value:String(w.next?.label||"").toUpperCase()},
          {label:"Authority",value:"NO TRADING SIGNAL / NO ENGINE6 PERMISSION"}
        ],levels:lv,
        rules:[p2?"Owner 12/07: this card shows all the C fibs of Minute (ii)'s C leg (B − A × ratio); no C end until C's inner a-b-c completes.":
          "Owner 12/06: Submicro (1)/(2) retired; this card shows the C targets of Minute (iv)'s C leg (B − A × ratio)."]
      };
    }
    if(w.stage==="W5_UP_END_ZONE"&&Array.isArray(w.waves)){
      const cp=currentWavelength?.currentPrice;
      const livePrice=typeof cp==="number"&&Number.isFinite(cp)&&cp>0?cp:null;
      const fin=x=>typeof x==="number"&&Number.isFinite(x)&&x>0;
      const mk=n=>engine22WaveMark(w.waves,n);
      const capPx=fin(w.cap?.below)?w.cap.below:null, kill=fin(w.killRule?.price)?w.killRule.price:null;
      const capHit=typeof w.cap?.status==="string"&&w.cap.status.startsWith("REACHED");
      const lv=[...(w.levels||[])].filter(l=>fin(l?.price)).sort((a,b)=>b.price-a.price).map(l=>({...l,compactStatus:true,
        label:String(l.basisLabel||l.basis||"")+" × "+(Number.isFinite(Number(l?.ratio))?Number(l.ratio).toFixed(3):String(l?.label||"")),
        ...(l.capFlag==="AT_CAP"?{countBreakZone:true,zoneLabel:"= THE CAP "+wavePrice(capPx)+": "+mk(5)+" STAYS BELOW"}:
          l.capFlag==="ABOVE_CAP"?{countBreakZone:true,zoneLabel:"ABOVE THE CAP "+wavePrice(capPx)+": OUT OF REACH WHILE THE COUNT HOLDS"}:{})}));
      const nearest=livePrice!==null&&lv.length?lv.reduce((x,y)=>Math.abs(y.price-livePrice)<Math.abs(x.price-livePrice)?y:x):null;
      const bound=w.endZone?.bound&&fin(w.endZone.bound.low)&&fin(w.endZone.bound.high)?w.endZone.bound:null;
      const own={key:"w5end",title:String(w.endZone?.title||(degree.toUpperCase()+" "+mk(5)+" END")).toUpperCase(),badge:null,
        levels:lv.map(l=>l===nearest?{...l,nearest:true}:l),
        note:[bound?String(bound.label||""):null,w.endZone?.label?String(w.endZone.label):null,w.endZone?.remeasure?.label?String(w.endZone.remeasure.label):null].filter(Boolean).join(" · ")||null,
        ...(capHit?{brokenNote:"CAP REACHED — "+mk(5)+" not shorter than "+mk(3)+": count rule broken, owner recounts"}:{})};
      const wv=n=>w.waves.find(x=>x?.wave===n);
      const wRow=n=>{const x=wv(n); return x&&x.to&&fin(x.to.price)?mk(n)+" "+at(x.to)+(fin(x.length)?" ("+wavePrice(x.length)+" PTS)":""):mk(n)+" N/A";};
      const current=alt?mk(5)+" COUNT CHALLENGED — "+String(alt.alternateLabel||"ALTERNATE").toUpperCase():
        capHit?mk(5)+" REACHED THE CAP "+wavePrice(capPx)+" — OWNER RECOUNTS":mk(5)+" UP DEVELOPING FROM "+(fin(w.w4Low?.price)?wavePrice(w.w4Low.price):"N/A");
      return {
        degree,label,active:true,direction:"UP",badge:alt?(alt.alternateType==="W4_EXTENDING"?mk(4)+" EXTENDING?":"COUNT BROKEN?"):mk(5)+" UP",hideLegacyFib:true,
        subtitle:"Owner degree recount 12/03 — "+mk(4)+" complete, "+mk(5)+" up, research only",
        headline:alt?`${degree.toUpperCase()} ${mk(5)} COUNT CHALLENGED — ALTERNATE PROPOSED, NEEDS OWNER CONFIRM`:
          (typeof w.headline==="string"&&w.headline?w.headline:`${degree.toUpperCase()} ${mk(5)} UP`),
        fibTitle:own.title,
        fibGroups:[{key:"w5endbox",kind:"scenarioPair",groups:[own]},...altGroups],
        rows:[
          {label:"Parent",value:parentOf(parentText)},
          {label:"Waves",value:[1,2,3,4].map(wRow).join(" · ")},
          ...(w.overlap?.label?[{label:"Overlap",value:String(w.overlap.label).toUpperCase()}]:[]),
          {label:"Cap",value:capPx!==null?"BELOW "+wavePrice(capPx)+" — "+String(w.ruleNote||"").toUpperCase():"NOT SET"},
          {label:"Kill",value:kill!==null?"10M CLOSE BELOW "+wavePrice(kill)+" → "+String(w.killRule?.alternate||"OWNER RECOUNTS").toUpperCase():"NOT SET"},
          {label:"Current",value:current},
          ...(w.endZone?.remeasure?.label?[{label:"End zone",value:String(w.endZone.remeasure.label).toUpperCase()}]:[]),
          ...(w.innerDegree?.label?[{label:"Inside",value:String(w.innerDegree.label).toUpperCase()}]:[]),
          {label:"Nesting",value:String(w.nesting?.label||"").toUpperCase()},
          ...altRows,
          ...confirmRow,
          ...watchRow,
          {label:"Authority",value:"NO TRADING SIGNAL / NO ENGINE6 PERMISSION"}
        ],levels:lv,
        rules:["Owner degree recount 12/03: "+mk(4)+" complete at "+(fin(w.w4Low?.price)?wavePrice(w.w4Low.price):"the W4 low")+", "+mk(5)+" up. Its end is proposed to the owner; nothing auto-confirms."]
      };
    }
    if(w.stage==="W5_UP_DEVELOPING"){
      const cp=currentWavelength?.currentPrice;
      const livePrice=typeof cp==="number"&&Number.isFinite(cp)&&cp>0?cp:null;
      const rendered=l=>typeof l?.price==="number"&&Number.isFinite(l.price)&&l.price>0;
      const byPrice=ls=>[...(ls||[])].filter(rendered).sort((a,b)=>b.price-a.price);
      const basisTxt={W3:"W3",W1:"W1",W1_START_TO_W3_HIGH:"W1 START → W3 HIGH"};
      const w5Lv=byPrice(w.levels).map(l=>({...l,label:(Number.isFinite(Number(l?.ratio))?Number(l.ratio).toFixed(3):String(l?.label||""))+
        (l.basis?" × "+(basisTxt[l.basis]||String(l.basisLabel||l.basis)):""),compactStatus:true}));
      const nearest=livePrice!==null&&w5Lv.length?w5Lv.reduce((x,y)=>Math.abs(y.price-livePrice)<Math.abs(x.price-livePrice)?y:x):null;
      const fin=x=>typeof x==="number"&&Number.isFinite(x)&&x>0;
      const clusters=(Array.isArray(w.targetClusters)?w.targetClusters:[]).filter(c=>Array.isArray(c?.prices)&&c.prices.every(fin))
        .map(c=>c.prices.map(wavePrice).join(" / "));
      const iw=w.innerWaves&&typeof w.innerWaves==="object"?w.innerWaves:null;
      const inner=iw?(()=>{
        const endRow=w.w5End&&typeof w.w5End.label==="string"?[{k:"end",tone:w.w5End.status==="BLOCKED"?"warn":null,text:w.w5End.label}]:[];
        if(!Array.isArray(iw.waves)) return {title:"W5 INNER 1-2-3-4-5 — NOT READ ("+String(iw.coverage||"UNAVAILABLE").replace(/_/g," ")+")",
          rows:[{k:"cov",tone:"warn",text:String(iw.coverageNote||"Inner waves not read: bars do not reach the W5 start.")},...endRow]};
        const pts=iw.waves.filter(x=>x&&fin(x.price)).map(x=>"inner "+x.wave+" "+wavePrice(x.price)+(x.timeAz?" ("+x.timeAz+" AZ)":"")+(x.confirmed===true?"":" — developing"));
        const flags=(Array.isArray(iw.flags)?iw.flags:[]).map(f=>typeof f==="string"?f:f?.label||f?.code).filter(Boolean);
        const bad=(Array.isArray(iw.innerCountInvalidReasons)?iw.innerCountInvalidReasons:Array.isArray(iw.reasons)?iw.reasons:[]).map(r=>typeof r==="string"?r:r?.code).filter(Boolean);
        // Owner 12/02 (Q3): the swing size is the engine default, labelled as such.
        const swing=typeof iw.minSwing==="number"&&Number.isFinite(iw.minSwing)?[{k:"sw",text:"Swing size "+wavePrice(iw.minSwing)+(typeof iw.minSwingNote==="string"&&iw.minSwingNote?" ("+iw.minSwingNote+")":"")}]:[];
        return {title:"W5 INNER 1-2-3-4-5 — "+(iw.activeInnerWave?"INNER "+iw.activeInnerWave+" IN PROGRESS":String(iw.status||"").replace(/_/g," ")),
          rows:[{k:"pts",text:pts.length?pts.join(" · "):"inner 1 —"},...swing,
            ...flags.map((f,i)=>({k:"f"+i,tone:"warn",text:String(f).replace(/_/g," ")})),
            ...(iw.innerCountValid===false?[{k:"inv",tone:"warn",text:"Inner count invalid: "+bad.join(", ").replace(/_/g," ")}]:[]),
            ...endRow]};
      })():null;
      const minPx=fin(w.minimum?.above)?w.minimum.above:null, capPx=fin(w.cap?.below)?w.cap.below:null;
      const cleared=w.minimum?.status==="CLEARED";
      const capHit=typeof w.cap?.status==="string"&&w.cap.status.startsWith("REACHED");
      const note=[clusters.length?"Cluster "+clusters.join(" · "):null,minPx!==null?(cleared?wavePrice(minPx)+" cleared (no truncation)":"Must clear "+wavePrice(minPx)+" (below = possible truncation)"):null,
        capPx!==null?"Cap below "+wavePrice(capPx):null].filter(Boolean).join(" · ")||null;
      const own={key:"w5",title:"W5 UP TARGETS FROM W4 LOW "+(fin(w.w4Low?.price)?wavePrice(w.w4Low.price):""),levels:w5Lv.map(l=>l===nearest?{...l,nearest:true}:l),note,
        ...(capHit?{brokenNote:"CAP REACHED — W5 not shorter than W3: count rule broken, owner recounts"}:{}),...(inner?{inner}:{})};
      const h=w.w4History&&typeof w.w4History==="object"?w.w4History:null;
      const hc=h?.scenarios?.w4AbcBuilding?.cTargets?.levels;
      const h3=h?.w3History&&typeof h.w3History==="object"?h.w3History:null;
      const hist=[
        ...(Array.isArray(hc)&&hc.length?[{key:"w4c",title:"W4 "+String(w.w4?.pattern||"CORRECTION").replace(/_/g," ")+" (HISTORY) — C DOWN FIBS",levels:byPrice(hc),collapsed:true}]:[]),
        ...(Array.isArray(h?.levels)&&h.levels.length?[{key:"w4r",title:"W4 RETRACEMENT MAP (HISTORY)",levels:byPrice(h.levels),collapsed:true}]:[]),
        ...(Array.isArray(h3?.levels)&&h3.levels.length?[{key:"w3hist",title:"W3 MAP (HISTORY) — EXTENSION",levels:byPrice(h3.levels),collapsed:true}]:[]),
      ];
      // Owner 12/03 12:20 AZ: W5 inner retrace (inner 2 / inner 4) box — levels, status, zone position, hard limit, pivot
      // source (OWNER / AUTO), next inner targets. Only when the backend sends innerRetrace (else the card is unchanged).
      const ir=w.innerRetrace&&typeof w.innerRetrace==="object"&&Array.isArray(w.innerRetrace.levels)?w.innerRetrace:null;
      const irBox=ir?(()=>{
        const n=ir.innerWave, src=ir.pivotSource==="OWNER"?"OWNER":"AUTO";
        const lv=ir.levels.filter(rendered).map(l=>({key:"ir"+l.key,label:(Number.isFinite(Number(l.ratio))?Number(l.ratio).toFixed(3):String(l.label||""))+(src==="AUTO"?" (AUTO)":""),
          price:l.price,compactStatus:true,
          ...(l.status==="TOUCHED"||l.status==="BROKEN"?{status:"TOUCHED",touchEvidenceAvailable:true,touchEvidenceType:"ES_10M_COMPLETED_OHLC",touchEvidence:{verified:true}}:{status:"WATCH"}),
          ...(l.status==="BROKEN"?{priority:"BROKEN · 10M CLOSE THROUGH"}:{})}));
        const posTxt={ABOVE_ZONE:"above the zone",IN_ZONE:"in the 0.382-0.618 zone",BELOW_ZONE:"below the zone (above the hard limit)",BELOW_HARD_LIMIT:"below the hard limit"};
        const leg=ir.measuredLeg||{};
        const tg=Array.isArray(ir.nextTargets?.levels)?ir.nextTargets.levels.filter(rendered):[];
        const rows=[
          {k:"st",tone:/HARD_LIMIT/.test(String(ir.status))?"warn":null,text:String(ir.label||ir.status||"").trim()},
          {k:"pos",text:"Zone "+wavePrice(ir.zone?.from)+"-"+wavePrice(ir.zone?.to)+": "+(ir.zoneTouched?"touched":"not touched")+(ir.zonePosition?" · last close "+(posTxt[ir.zonePosition]||String(ir.zonePosition)):"")},
          ...(Number.isFinite(ir.hardLimit?.price)?[{k:"hl",tone:ir.hardLimit.brokenAt?"warn":null,text:"Hard limit "+wavePrice(ir.hardLimit.price)+(ir.hardLimit.brokenAt?" — BROKEN (10m close)":"")}]:[]),
          ...(tg.length?[{k:"tg",text:"Inner "+ir.nextTargets.innerWave+" targets: "+tg.map(t=>Number(t.ratio).toFixed(3)+" "+wavePrice(t.price)).join(" · ")+(tg.some(t=>t.provisional)?" (provisional)":"")}]:[]),
          {k:"ro",text:"Research only — for the owner and other engines; no Engine 6 permission."}];
        return {key:"w5ir",kind:"scenarioPair",groups:[{key:"ir",badge:null,levels:lv,
          title:"INNER "+n+" RETRACE OF INNER "+(n-1)+" "+(leg.from&&leg.to?wavePrice(leg.from.price)+" → "+wavePrice(leg.to.price):"")+" ("+src+")",
          ...(/HARD_LIMIT_BROKEN/.test(String(ir.status))?{brokenNote:"HARD LIMIT BROKEN — 10m close beyond "+wavePrice(ir.hardLimit?.price)}:{}),
          inner:{title:"INNER "+n+" — "+String(ir.status||"").replace(/_/g," "),rows}}]};
      })():null;
      const W=w.w4&&typeof w.w4==="object"?w.w4:null;
      const kill=fin(w.killRule?.price)?w.killRule.price:null;
      const current=alt?"W5 COUNT CHALLENGED — "+String(alt.alternateLabel||"ALTERNATE").toUpperCase():
        capHit?"W5 REACHED THE CAP "+wavePrice(capPx)+" — OWNER RECOUNTS":
        cleared?"W5 UP DEVELOPING — ABOVE THE W3 HIGH "+wavePrice(minPx):"W5 UP DEVELOPING — BELOW THE W3 HIGH"+(minPx!==null?" "+wavePrice(minPx):"")+" (POSSIBLE TRUNCATION)";
      return {
        degree,label,active:true,direction:"UP",badge:alt?(alt.alternateType==="W4_EXTENDING"?"W4 EXTENDING?":"COUNT BROKEN?"):"W5 UP",hideLegacyFib:true,
        subtitle:"Owner — W4 complete, W5 up developing, research only",
        headline:alt?`${degree.toUpperCase()} W5 COUNT CHALLENGED — ALTERNATE PROPOSED, NEEDS OWNER CONFIRM`:
          (typeof w.headline==="string"&&w.headline?w.headline:`${degree.toUpperCase()} W5 UP`),
        fibTitle:own.title,
        // One box (with the inner-wave block and notes) via the scenario renderer; history folds below.
        fibGroups:[{key:"w5box",kind:"scenarioPair",groups:[{...own,badge:null}]},...(irBox?[irBox]:[]),...altGroups,...hist],
        rows:[
          {label:"Parent",value:parentOf(degree==="micro"?parentText:"MICRO W3 UP")},
          {label:"Origin",value:"W1 "+at(w.w1?.low)+" → "+at(w.w1?.high)+(w.w2Low?" · W2 "+at(w.w2Low):"")},
          {label:"W3 high",value:w.w3High?at(w.w3High)+(fin(w.w3?.length)?" · W3 "+wavePrice(w.w3.length)+" PTS":""):"N/A"},
          {label:"W4",value:W?String(W.pattern||"").replace(/_/g," ")+" (HISTORY): A "+wavePrice(W.a?.start)+" → "+wavePrice(W.a?.end)+" · B "+wavePrice(W.b?.price)+
            " · C → "+wavePrice(W.c?.end)+(typeof W.c?.ratioOfA==="number"?" ("+W.c.ratioOfA.toFixed(2)+" × A)":""):"N/A"},
          {label:"W4 low",value:w.w4Low?at(w.w4Low)+" — W4 COMPLETE"+ownerTag(w.w4CompletedOwnerDecisionDate):"N/A"},
          // Owner recount 12/03: a DIAGONAL (W4 overlapped W1; owner kept the 5-wave label).
          ...(w.waveStructure==="DIAGONAL"?[{label:"Structure",value:String(w.diagonalNote||"DIAGONAL — W4 overlaps W1").toUpperCase()}]:[]),
          {label:"Minimum",value:minPx!==null?wavePrice(minPx)+" — W5 MUST CLEAR THE W3 HIGH"+(cleared?" (CLEARED)":" (NOT YET: POSSIBLE TRUNCATION)"):"NOT SET"},
          {label:"Cap",value:capPx!==null?"BELOW "+wavePrice(capPx)+" — W5 SHORTER THAN W3 (W3 CANNOT BE THE SHORTEST)":"NOT SET"},
          {label:"Kill",value:kill!==null?"10M CLOSE BELOW "+wavePrice(kill)+" → "+String(w.killRule?.alternate||"W4 STILL EXTENDING").toUpperCase():"NOT SET"},
          {label:"Current",value:current},
          {label:"Nesting",value:String(w.nesting?.label||"W5 complete = parent wave complete: owner confirms").toUpperCase()},
          ...altRows,
          ...confirmRow,
          ...watchRow,
          {label:"Authority",value:"NO TRADING SIGNAL / NO ENGINE6 PERMISSION"}
        ],levels:w5Lv,
        rules:["Owner: W4 complete at "+(fin(w.w4Low?.price)?wavePrice(w.w4Low.price):"the W4 low")+", W5 up. W5 end is proposed to the owner; nothing auto-confirms."]
      };
    }
    // A14 (owner 12/01): an owner W3 high -> W4 DOWN developing. W4 retracement (developing) with the
    // count-break zone, overlap floor, W3 map collapsed as history, nearest level to price highlighted.
    if(w.stage==="W4_DOWN_DEVELOPING"){
      const cp=currentWavelength?.currentPrice;
      const livePrice=typeof cp==="number"&&Number.isFinite(cp)&&cp>0?cp:null;
      const rendered=l=>typeof l?.price==="number"&&Number.isFinite(l.price)&&l.price>0;
      const byPrice=ls=>[...(ls||[])].filter(rendered).sort((a,b)=>b.price-a.price);
      const w4Levels=byPrice(w.levels);
      const nearest=livePrice!==null&&w4Levels.length?w4Levels.reduce((x,y)=>Math.abs(y.price-livePrice)<Math.abs(x.price-livePrice)?y:x):null;
      const own={key:"w4",title:"W4 RETRACEMENT (DEVELOPING)",levels:w4Levels.map(l=>l===nearest?{...l,nearest:true}:l)};
      const h=w.w3History&&typeof w.w3History==="object"?w.w3History:null;
      const hist=h?[
        ...(Array.isArray(h.levels)&&h.levels.length?[{key:"w3hist",title:"W3 MAP (HISTORY) — EXTENSION",levels:byPrice(h.levels),collapsed:true}]:[]),
        ...(Array.isArray(h.retracementLevels)&&h.retracementLevels.length?[{key:"w2hist",title:"W3 MAP (HISTORY) — W2 RETRACEMENT (LOCKED)",levels:byPrice(h.retracementLevels),collapsed:true}]:[]),
      ]:[];
      const w3ok=w.w3High&&Number.isFinite(w.w3High.price);
      const floor=Number.isFinite(w.hardFloor?.price)?w.hardFloor.price:w.structuralReference;
      // A15 (owner 2026-12-02): two options from the owner W4 first low. Option A = W4 wave A finished,
      // Wave B up Fibs; Option B = W4 finished, Wave 5 Fibs. The owner decides; the card never picks one.
      // Reads the snapshot shape (cap.below / minimum.above) and the wave-read-inputs shape (capBelow / minimumAbove).
      const sc=w.scenarios&&typeof w.scenarios==="object"?w.scenarios:null;
      const s1=sc?.w4AbcBuilding&&typeof sc.w4AbcBuilding==="object"?sc.w4AbcBuilding:null;
      const s2=sc?.w4CompleteW5Up&&typeof sc.w4CompleteW5Up==="object"?sc.w4CompleteW5Up:null;
      const fin=(...xs)=>xs.find(x=>typeof x==="number"&&Number.isFinite(x)&&x>0)??null;
      const lowPx=sc?fin(w.w4FirstLow?.price,sc.ownerPoint?.price,s1?.waveA?.low,s2?.w4Low):null;
      // A16 (owner 2026-12-02 10:20 AZ): the owner marked B and chose scenario 1 (e.g. W4 EXPANDED FLAT, C down).
      // The card shows the C-down Fib box from B (nearest to price highlighted) and Option B dimmed NOT CHOSEN.
      const chosen=sc?.ownerChosenScenario==="W4_ABC_BUILDING"&&s1?.bOwner&&Number.isFinite(s1.bOwner.price)?s1:null;
      const flatCeil=chosen?fin(s1.bCeiling?.price):null;
      const flat=chosen?(()=>{
        const cLv=byPrice(s1.cTargets?.levels).map(l=>({...l,label:Number.isFinite(Number(l?.ratio))?Number(l.ratio).toFixed(3):String(l?.label||""),compactStatus:true}));
        const near=livePrice!==null&&cLv.length?cLv.reduce((x,y)=>Math.abs(y.price-livePrice)<Math.abs(x.price-livePrice)?y:x):null;
        const conf=(Array.isArray(s1.cTargets?.confluence)?s1.cTargets.confluence:[]).filter(c=>Number.isFinite(c?.price)&&Number.isFinite(c?.nearestC?.price))
          .map(c=>String(c.nearestC.label)+" "+wavePrice(c.nearestC.price)+" ~ "+String(c.label||"")+" "+wavePrice(c.price)+" ("+wavePrice(c.distance)+")");
        const pattern=String(s1.pattern||"FLAT").replace(/_/g," ");
        const w5Lv=s2?[...(s2.w5Levels||[])].filter(rendered).sort((a,b)=>a.price-b.price)
          .map(l=>({...l,label:(Number.isFinite(Number(l?.ratio))?Number(l.ratio).toFixed(3):String(l?.label||""))+(l.basis?" × "+l.basis:""),compactStatus:true})):[];
        // A18 (owner rule 12/02: every corrective leg subdivides): active leg's inner a / b / c targets + clusters.
        const inner=(()=>{
          const g=w.legs&&typeof w.legs==="object"?w.legs:null;
          const L=g&&g[g.activeLeg]&&typeof g[g.activeLeg]==="object"?g[g.activeLeg]:null;
          if(!L) return null;
          const ceRow=w.correctionEnd&&typeof w.correctionEnd.label==="string"?[{k:"ce",tone:w.correctionEnd.status==="BLOCKED"?"warn":null,text:w.correctionEnd.label}]:[];
          // Inner pattern not readable (bars do not reach the leg start): say so, and keep the gate line (Sentinel F2).
          if(!L.inner) return {title:String(g.activeLeg)+" LEG INNER A-B-C — NOT READ ("+String(L.coverage||"UNAVAILABLE").replace(/_/g," ")+")",
            rows:[{k:"cov",tone:"warn",text:String(L.coverageNote||"Inner pattern not read: bars do not reach the leg start.")},...ceRow]};
          const pt=(n,p)=>p&&Number.isFinite(p.price)?"inner "+n+" "+wavePrice(p.price)+(p.timeAz?" ("+p.timeAz+" AZ)":"")+(p.confirmed===true?"":" — developing"):"inner "+n+" —";
          const tg=(L.inner.cTargets||[]).filter(t=>Number.isFinite(t?.price));
          const cl=(L.inner.clusters||[]).filter(c=>Number.isFinite(c?.innerC?.price)&&Number.isFinite(c?.bigger?.price));
          const rows=[{k:"ab",text:pt("a",L.inner.a)+" · "+pt("b",L.inner.b)+(L.inner.c&&Number.isFinite(L.inner.c.price)?" · "+pt("c",L.inner.c):"")},
            ...(tg.length?[{k:"tg",text:"Inner c targets: "+tg.map(t=>Number(t.ratio).toFixed(3)+" "+wavePrice(t.price)).join(" · ")+(tg.some(t=>t.provisional)?" (provisional: inner b still developing)":"")}]:[]),
            ...(cl.length?[{k:"cl",text:"Clusters: "+cl.map(c=>wavePrice(c.innerC.price)+" ~ "+String(c.bigger.label||"")+" "+wavePrice(c.bigger.price)+" ("+wavePrice(c.distance)+")").join(" · ")}]:[]),
            ...(L.innerCountValid===false?[{k:"inv",tone:"warn",text:"Inner count invalid: "+String(L.innerCountInvalidReason||"").replace(/_/g," ")}]:[]),
            ...ceRow];
          return {title:String(g.activeLeg)+" LEG INNER A-B-C — "+String(L.status||"").replace(/_/g," "),rows};
        })();
        const cBroken=s1.status==="BROKEN"&&flatCeil!==null?"BROKEN — 10m close above "+wavePrice(flatCeil)+" (flat invalid)":null;
        return {key:"scenarioPair",kind:"scenarioPair",groups:[
          {key:"flatC",title:"W4 "+pattern+" — C DOWN FIBS FROM B "+wavePrice(s1.bOwner.price),badge:null,
            levels:cLv.map(l=>l===near?{...l,nearest:true}:l),note:conf.length?"Confluence: "+conf.join(" · "):null,...(cBroken?{brokenNote:cBroken}:{}),...(inner?{inner}:{})},
          {key:"optB",title:"OPTION B — W4 finished ("+wavePrice(lowPx)+") · Wave 5 Fibs",badge:null,levels:w5Lv,brokenNote:"NOT CHOSEN — owner chose W4 "+pattern.toLowerCase()}]};
      })():null;
      const pair=flat?flat:sc&&lowPx!==null&&(s1||s2)?(()=>{
        const r3=l=>Number.isFinite(Number(l?.ratio))?Number(l.ratio).toFixed(3):String(l?.label||"");
        const byRatio=ls=>[...(ls||[])].filter(rendered).sort((a,b)=>Number(a.ratio)-Number(b.ratio));
        const ceil=fin(s1?.bCeiling?.price,s1?.waveA?.high,w3ok?w.w3High.price:null);
        // compactStatus: one touch line per tile in the two option boxes (owner: very easy to read).
        const bLv=s1?[...byRatio(s1.bUpLevels).map(l=>({...l,label:r3(l),compactStatus:true})),
          ...(ceil!==null?[{key:"bCeiling",label:"1.000",price:ceil,boundaryLabel:"W3 HIGH: B CANNOT EXCEED"}]:[])]:[];
        const w5Lv=s2?[...(s2.w5Levels||[])].filter(rendered).sort((a,b)=>a.price-b.price)
          .map(l=>({...l,label:r3(l)+(l.basis?" × "+l.basis:""),compactStatus:true})):[];
        const minA=fin(s2?.minimum?.above,s2?.minimumAbove,ceil), capB=fin(s2?.cap?.below,s2?.capBelow);
        // Backend scenario statuses (closed 10m bars): BROKEN boxes are dimmed with a red line; Option B's
        // minimum shows as cleared once a close tops the W3 high.
        const minMet=s2?.status==="MINIMUM_MET_OWNER_TO_DECIDE";
        const note=[minA!==null?(minMet?wavePrice(minA)+" cleared (minimum met)":"Must top "+wavePrice(minA)):null,capB!==null?"Cap below "+wavePrice(capB):null].filter(Boolean).join(" · ")||null;
        const aBroken=s1?.status==="BROKEN"?"BROKEN — 10m close above "+(ceil!==null?wavePrice(ceil):"the W3 high"):null;
        const bBroken=s2?.status==="BROKEN"?"BROKEN — 10m close below "+wavePrice(lowPx):null;
        return {key:"scenarioPair",kind:"scenarioPair",ceil,aBroken:Boolean(aBroken),groups:[
          {key:"optA",title:"OPTION A — W4 wave A finished ("+wavePrice(lowPx)+") · Wave B up Fibs",badge:null,levels:bLv,...(aBroken?{brokenNote:aBroken}:{})},
          {key:"optB",title:"OPTION B — W4 finished ("+wavePrice(lowPx)+") · Wave 5 Fibs",badge:null,levels:w5Lv,note,...(bBroken?{brokenNote:bBroken}:{})}]};
      })():null;
      // With the two options shown, the W4 retracement map folds into a closed section (data kept).
      // "Current" follows the backend decider (closed 10m bars); UNDECIDED keeps the A15 wording.
      const dStatus=sc?.decider?.status;
      const hiTxt=pair&&Number.isFinite(pair.ceil)?wavePrice(pair.ceil):"THE W3 HIGH";
      const pattern=chosen?String(s1.pattern||"FLAT").replace(/_/g," "):"";
      const current=!pair?"W4 DOWN DEVELOPING — W4 LOW NOT ESTABLISHED":
        chosen?(s1.status==="BROKEN"?"W4 "+pattern+" BROKEN — 10M CLOSE ABOVE "+(flatCeil!==null?wavePrice(flatCeil):"THE B LIMIT")+", OWNER DECIDES":
          s1.status==="C_LEG"?"W4 "+pattern+" — C DOWN, BELOW THE A LOW "+wavePrice(lowPx):"W4 "+pattern+" — C DOWN (OWNER CHOSE OPTION A)"):
        dStatus==="SCENARIO_1_C_LEG"?"OPTION A: C LEG DOWN (Option B broken)":
        dStatus==="SCENARIO_1_BROKEN_OWNER_TO_DECIDE"?"OPTION B: W5 UNDER WAY OR W3 EXTENDING (Option A broken), OWNER DECIDES":
        dStatus==="BOTH_BROKEN_OWNER_TO_RECOUNT"?"OPTION A AND OPTION B BROKEN — OWNER TO RECOUNT":
        "W4 FIRST LOW "+wavePrice(lowPx)+" (OWNER) — OPTION A OR B, OWNER DECIDES";
      // A W3_EXTENDING alternate and a broken Option A come from the same close: say how they fit together.
      // Only when Option A is actually BROKEN (review nit).
      const overlapRow=pair&&!chosen&&pair.aBroken&&alt?.alternateType==="W3_EXTENDING"?[{label:"Note",value:"Close above "+hiTxt+": Option A broken; W3 extending (alternate) or W5 under way (Option B), owner decides."}]:[];
      // While the C leg is active (owner-chosen flat), only the C box carries the nearest-to-price marker.
      const folded=chosen?{...own,levels:own.levels.map(({nearest,...l})=>l)}:own;
      const fibGroups=pair?[pair,{...folded,title:"W4 RETRACEMENT MAP",collapsed:true},...altGroups,...hist]:[own,...altGroups,...hist];
      return {
        degree,label,active:true,direction:"DOWN",badge:alt?(alt.alternateType==="W3_EXTENDING"?"W3 EXTENDING?":"COUNT BROKEN?"):"W4 DOWN",hideLegacyFib:true,
        subtitle:"Owner — W3 complete, W4 down developing, research only",
        headline:alt?`${degree.toUpperCase()} W4 COUNT ${alt.alternateType==="W3_EXTENDING"?"CHALLENGED":"INVALIDATED"} — ALTERNATE PROPOSED, NEEDS OWNER CONFIRM`:
          (typeof w.headline==="string"&&w.headline?w.headline:`${degree.toUpperCase()} W4 DOWN — W3 COMPLETE${w3ok?" AT "+wavePrice(w.w3High.price):""}`),
        fibTitle:own.title,
        fibGroups,
        rows:[
          {label:"Parent",value:parentOf(degree==="micro"?parentText:"MICRO W3 UP")},
          {label:"Origin",value:"W1 "+at(w.w1?.low)+" → "+at(w.w1?.high)+(w.w2Low?" · W2 "+at(w.w2Low):"")},
          {label:"W3 high",value:w3ok?at(w.w3High)+" — W3 COMPLETE"+ownerTag(w.w3CompletedOwnerDecisionDate)+(Number.isFinite(w.w3?.length)?" · W3 "+wavePrice(w.w3.length)+" PTS":""):"W3 HIGH DATA INCOMPLETE"},
          {label:"Overlap",value:Number.isFinite(floor)?wavePrice(floor)+" — "+String(w.hardFloor?.label||"W1 high: W4 must not close below").toUpperCase():"NOT SET"},
          {label:"Zone",value:String(w.countBreakZone?.label||"BELOW W1 HIGH: COUNT BREAK ZONE").toUpperCase()+(Number.isFinite(floor)?" (AT OR BELOW "+wavePrice(floor)+")":"")},
          ...(typeof w.ruleNote==="string"&&w.ruleNote?[{label:"Rule",value:w.ruleNote.toUpperCase()}]:[]),
          ...(chosen?[
            {label:"W4 A",value:wavePrice(s1.waveA?.high)+" → "+wavePrice(s1.waveA?.low)+(Number.isFinite(s1.waveA?.length)?" ("+wavePrice(s1.waveA.length)+" PTS)":"")},
            {label:"W4 B",value:wavePrice(s1.bOwner.price)+(Number.isFinite(s1.bOwner.percentOfA)?" ("+s1.bOwner.percentOfA+"% OF A)":"")+
              (s1.bOwner.priceToConfirm===true?" — OWNER SAID "+(Number.isFinite(s1.bOwner.ownerSaidPrice)?s1.bOwner.ownerSaidPrice:"A DIFFERENT PRICE")+", PRICE TO CONFIRM":"")},
            {label:"Invalid",value:flatCeil!==null?"10M CLOSE ABOVE "+wavePrice(flatCeil)+" — FLAT INVALID: W3 EXTENDING OR W5 UP, OWNER DECIDES":"NOT SET"},
          ]:[]),
          {label:"Current",value:current},
          ...overlapRow,
          {label:"Next",value:String(w.next?.label||"W5 projection after W4 low confirmed").toUpperCase()},
          ...altRows,
          ...confirmRow,
          ...watchRow,
          {label:"Authority",value:"NO TRADING SIGNAL / NO ENGINE6 PERMISSION"}
        ],levels:w4Levels,
        // The bottom rule line follows decider.status (review nit); UNDECIDED keeps the A15 wording.
        rules:[chosen?"Owner chose Option A: W4 "+pattern.toLowerCase()+", C down from B "+wavePrice(s1.bOwner.price)+". W5 projection after the owner confirms the C low.":
          pair&&dStatus==="SCENARIO_1_C_LEG"?"Close below "+wavePrice(lowPx)+": Option A C leg down; Option B broken.":
          pair&&dStatus==="SCENARIO_1_BROKEN_OWNER_TO_DECIDE"?"Close above "+hiTxt+": Option A broken; W3 extending or W5 under way, owner decides.":
          pair&&dStatus==="BOTH_BROKEN_OWNER_TO_RECOUNT"?"Option A and Option B broken: owner to recount.":
          pair?"W4 first low "+wavePrice(lowPx)+" confirmed by owner. Option A or B: owner decides.":
          "W4 retracement levels only; the "+label+" W4 low is unknown. W5 targets after the owner confirms the W4 low."]
      };
    }
    // Owner 12/03 16:19 AZ (backend from 23:19Z): wave 2 marked by its legs — "(2) DOWN — ABC, C IN PROGRESS": A / B, C targets,
    // the (2) retracements, the C leg's inner a-b-c (A18), hard limit, kill, early warning; (3) levels once the C end is proposed.
    if(w.stage==="W2_DOWN_DEVELOPING_NOT_COMPLETE"&&w.recountFromUtc&&w.w2ALow&&Array.isArray(w.waves)){
      const cp=currentWavelength?.currentPrice;
      const livePrice=typeof cp==="number"&&Number.isFinite(cp)&&cp>0?cp:null;
      const fin=x=>typeof x==="number"&&Number.isFinite(x)&&x>0;
      const mk=n=>engine22WaveMark(w.waves,n);
      const desc=ls=>[...(ls||[])].filter(l=>fin(l?.price)).sort((a,b)=>b.price-a.price);
      const cLv=desc(w.cTargets?.levels).map(l=>({...l,compactStatus:true,label:"C "+(Number.isFinite(Number(l?.ratio))?Number(l.ratio).toFixed(3):String(l?.label||""))}));
      // Owner one-list standard (12/03 16:29 AZ): a C target is only a tag on the nearest retracement level (cConfirms).
      const std=!!w.retraceStandard;
      const rLv=desc(w.levels).map(l=>({...l,compactStatus:true,label:(Number.isFinite(Number(l?.ratio))?Number(l.ratio).toFixed(3):String(l?.label||"")),
        ...(std&&l.cConfirms?.label?{priority:String(l.cConfirms.label).toUpperCase()}:{})}));
      const nLv=desc(w.next?.levels).map(l=>({...l,compactStatus:true,label:(Number.isFinite(Number(l?.ratio))?Number(l.ratio).toFixed(3):String(l?.label||"")),
        ...(l.aboveParentCap===true?{countBreakZone:true,zoneLabel:String(l.capLabel||"AT/ABOVE THE PARENT CAP").toUpperCase()}:{})}));
      const all=[...cLv,...rLv];
      const nearest=livePrice!==null&&all.length?all.reduce((x,y)=>Math.abs(y.price-livePrice)<Math.abs(x.price-livePrice)?y:x):null;
      const mark=ls=>ls.map(l=>l===nearest?{...l,nearest:true}:l);
      const g=w.legs&&typeof w.legs==="object"?w.legs:null, C=g?.C;
      const ip=p=>p&&fin(p.price)?wavePrice(p.price):"—";
      const cInner=C?.inner?"C inner a "+ip(C.inner.a)+" · b "+ip(C.inner.b)+" · c "+ip(C.inner.c)+(C.vsA?" · C "+(C.vsA.reached?"reached":"not yet")+" 1.0 × A "+wavePrice(C.vsA.cMinimum?.price):""):null;
      const ce=w.correctionEnd&&typeof w.correctionEnd.label==="string"?w.correctionEnd.label:null;
      const ew=Number.isFinite(w.earlyWarning)?w.earlyWarning:null, trig=w.earlyWarningRule?.status==="TRIGGERED";
      const hardTxt=w.hardLimit&&fin(w.hardLimit.price)?"Hard limit "+wavePrice(w.hardLimit.price):null;
      const groups=[
        ...(!std&&cLv.length?[{key:"c",title:String(w.cTargets?.label||"C DOWN TARGETS").toUpperCase(),levels:mark(cLv),...(cInner?{note:cInner}:{})}]:[]),
        {key:"r",title:mk(2)+" RETRACEMENT OF "+mk(1)+" "+wavePrice(w.w1?.low?.price)+" → "+wavePrice(w.w1?.high?.price)+(std?" — ONE LIST"+(hardTxt?" · "+hardTxt.toUpperCase():""):""),levels:mark(rLv),
          ...(std?{note:[hardTxt,cInner].filter(Boolean).join(" · ")||null}:{})},
        ...(nLv.length?[{key:"n",title:mk(3)+" W2 EXTENSION FROM THE PROPOSED C LOW "+wavePrice(w.next?.cLow)+" (NEEDS OWNER CONFIRM)",levels:nLv}]:[]),
        ...altGroups];
      return {
        degree,label,active:true,direction:"DOWN",badge:alt?"COUNT BROKEN?":mk(2)+" ABC",hideLegacyFib:true,
        subtitle:"Owner 12/03 — "+mk(2)+" not complete, zigzag ABC, research only",
        headline:alt?`${degree.toUpperCase()} ${mk(2)} COUNT INVALIDATED — ALTERNATE PROPOSED, NEEDS OWNER CONFIRM`:
          (typeof w.headline==="string"&&w.headline?w.headline:`${degree.toUpperCase()} ${mk(2)} DOWN`),
        fibTitle:groups[0]?.title||"",
        fibGroups:groups,
        rows:[
          {label:"Parent",value:parentOf("MICRO")},
          {label:"Count",value:mk(1)+" "+at(w.w1?.low)+" → "+at(w.w1?.high)+(fin(w.w1?.length)?" ("+wavePrice(w.w1.length)+" PTS)":"")},
          {label:"A",value:fin(w.abc?.a?.start)?wavePrice(w.abc.a.start)+" → "+at(w.w2ALow)+" ("+wavePrice(w.abc.a.length)+" PTS)":"N/A"},
          {label:"B",value:w.w2BHigh?at(w.w2BHigh)+(Number.isFinite(w.w2BHigh.percentOfA)?" ("+w.w2BHigh.percentOfA+"% OF A)":"")+(w.w2Pattern?" · "+String(w.w2Pattern).replace(/_/g," "):""):"B UP IN PROGRESS"},
          {label:"C",value:w.abc?.c?.status==="IN_PROGRESS"?"DOWN IN PROGRESS"+(cInner?" — "+cInner.toUpperCase():""):"NOT STARTED"},
          ...(ce?[{label:"Complete?",value:ce.toUpperCase()}]:[]),
          {label:"Hard limit",value:w.hardLimit?wavePrice(w.hardLimit.price)+" — "+String(w.hardLimit.label||"").toUpperCase():"NOT SET"},
          {label:"Kill",value:w.killRule?"10M CLOSE BELOW "+wavePrice(w.killRule.price)+" → "+String(w.killRule.alternate||"OWNER RECOUNTS").toUpperCase():"NOT SET"},
          {label:"Warning",value:ew!==null?(trig?"TRIGGERED — ":"")+String(w.earlyWarningLabel||wavePrice(ew)).toUpperCase():"NOT SET"},
          {label:"Next",value:String(w.next?.label||"").toUpperCase()},
          ...altRows,
          ...confirmRow,
          ...watchRow,
          {label:"Authority",value:"NO TRADING SIGNAL / NO ENGINE6 PERMISSION"}
        ],levels:std||!cLv.length?rLv:cLv,
        rules:[String(w.completionRule||(mk(2)+" is complete only when C's inner a-b-c is done (owner confirms)."))]
      };
    }
    // Owner degree recount 12/03 (backend from 22:44Z): a W3 card of the recount shows only the count ((1), (2)) and the W2
    // extension for (3); levels at or above the parent cap are flagged. Only when the backend marks the card (recountFromUtc).
    if(w.stage==="W3_UP_DEVELOPING"&&w.recountFromUtc&&Array.isArray(w.waves)){
      const cp=currentWavelength?.currentPrice;
      const livePrice=typeof cp==="number"&&Number.isFinite(cp)&&cp>0?cp:null;
      const fin=x=>typeof x==="number"&&Number.isFinite(x)&&x>0;
      const mk=n=>engine22WaveMark(w.waves,n);
      const pc=fin(w.parentCap?.below)?w.parentCap.below:null;
      const lv=[...(w.levels||[])].filter(l=>fin(l?.price)).sort((a,b)=>b.price-a.price).map(l=>({...l,compactStatus:true,
        label:(Number.isFinite(Number(l?.ratio))?Number(l.ratio).toFixed(3):String(l?.label||"")),
        ...(l.aboveParentCap===true?{countBreakZone:true,zoneLabel:"AT/ABOVE THE "+String(w.parentLabel||"PARENT").toUpperCase()+" CAP "+wavePrice(pc)}:{})}));
      const nearest=livePrice!==null&&lv.length?lv.reduce((x,y)=>Math.abs(y.price-livePrice)<Math.abs(x.price-livePrice)?y:x):null;
      const title=String(w.levelsLabel||("W2 EXTENSION FOR "+mk(3))).toUpperCase();
      const own={key:"own",title,levels:lv.map(l=>l===nearest?{...l,nearest:true}:l)};
      const len=fin(w.w1?.length)?" ("+wavePrice(w.w1.length)+" PTS)":"";
      return {
        degree,label,active:true,direction:"UP",badge:alt?(alt.kind==="W3_END"?mk(3)+" DONE?":"COUNT BROKEN?"):mk(3)+" UP",hideLegacyFib:true,
        subtitle:"Owner degree recount 12/03 — "+mk(2)+" complete, "+mk(3)+" up next, research only",
        headline:alt?`${degree.toUpperCase()} ${String(alt.alternateLabel||"ALTERNATE PROPOSED").replace(/\s*\(needs owner confirm\)\s*/gi," ").trim().replace(/\bW([1-5])\b/g,(x,n)=>mk(Number(n))).toUpperCase()} — NEEDS OWNER CONFIRM`:
          (typeof w.headline==="string"&&w.headline?w.headline:`${degree.toUpperCase()} ${mk(3)} UP`),
        fibTitle:own.title,
        ...(altGroups.length?{fibGroups:[own,...altGroups]}:{}),
        rows:[
          {label:"Parent",value:parentOf("MICRO")},
          {label:"Count",value:mk(1)+" "+at(w.w1?.low)+" → "+at(w.w1?.high)+len+" · "+mk(2)+" "+at(w.w2Low)},
          {label:"Method",value:title},
          ...(pc!==null?[{label:"Parent cap",value:String(w.parentCap?.label||("BELOW "+wavePrice(pc))).toUpperCase()}]:[]),
          {label:"Current",value:mk(3)+" UP NEXT — END HIGH NOT ESTABLISHED"},
          ...altRows,
          ...confirmRow,
          ...watchRow,
          {label:"Authority",value:"NO TRADING SIGNAL / NO ENGINE6 PERMISSION"}
        ],levels:lv,
        rules:[mk(3)+" extension levels only (owner degree recount 12/03); the "+mk(3)+" high is unknown."]
      };
    }
    if(w.stage==="W3_UP_DEVELOPING"){
      const w2ok=w.w2Low&&Number.isFinite(w.w2Low.price)&&typeof w.w2Low.dateAz==="string";
      const tag=ownerTag(w.w2CompletedOwnerDecisionDate);
      const ratios=(w.levels||[]).map(l=>Number(l?.ratio)).filter(Number.isFinite).map(r=>r.toFixed(3));
      // A12: both maps of the Engine 22 method when the backend sends them (locked W2 retracement +
      // provisional W3 extension), each ordered by price (high to low), nearest to the live price highlighted.
      const dual=Array.isArray(w.retracementLevels)&&w.retracementLevels.length>0;
      // Review F1: only a real live price (finite number > 0) is used; nearest among the rendered levels only.
      const cp=currentWavelength?.currentPrice;
      const livePrice=typeof cp==="number"&&Number.isFinite(cp)&&cp>0?cp:null;
      const rendered=l=>typeof l?.price==="number"&&Number.isFinite(l.price)&&l.price>0;
      const byPrice=ls=>[...(ls||[])].filter(rendered).sort((a,b)=>b.price-a.price);
      const all=dual?[...(w.levels||[]),...w.retracementLevels].filter(rendered):[];
      const nearest=livePrice!==null&&all.length?all.reduce((x,y)=>Math.abs(y.price-livePrice)<Math.abs(x.price-livePrice)?y:x):null;
      const mark=ls=>byPrice(ls).map(l=>l===nearest?{...l,nearest:true}:l);
      const own=dual?{key:"own",title:"W3 EXTENSION (PROVISIONAL)",levels:mark(w.levels)}:{key:"own",title:"W3 UP — EXTENSION TARGETS (NOT W3 END)",levels:w.levels||[]};
      const ret=dual?[{key:"ret",title:"W2 RETRACEMENT (LOCKED)",levels:mark(w.retracementLevels)}]:[];
      return {
        degree,label,active:true,direction:"UP",badge:alt?(alt.kind==="NESTING"||alt.kind==="W3_END"?"W3 DONE?":"COUNT BROKEN?"):"W3 UP",hideLegacyFib:true,
        subtitle:"Owner"+(tag?tag.replace(" (OWNER","").replace(")",""):"")+" — W2 complete, W3 up developing, research only",
        headline:alt?(alt.kind==="W3_END"?`${degree.toUpperCase()} ${String(alt.alternateLabel||"W3 END PROPOSED — W4 DOWN (needs owner confirm)").toUpperCase()}`:
          alt.kind==="NESTING"?`${degree.toUpperCase()} W3 COMPLETE? — ALTERNATE PROPOSED, NEEDS OWNER CONFIRM`:`${degree.toUpperCase()} W3 COUNT INVALIDATED — ALTERNATE PROPOSED, NEEDS OWNER CONFIRM`):
          w2ok?`${degree.toUpperCase()} W3 UP — W2 COMPLETE AT ${wavePrice(w.w2Low.price)}${tag}`:`${degree.toUpperCase()} W3 UP — W2 LOW DATA INCOMPLETE`,
        fibTitle:own.title,
        ...(altGroups.length||ret.length?{fibGroups:[own,...ret,...altGroups]}:{}),
        rows:[
          {label:"Parent",value:parentOf(degree==="micro"?parentText:"MICRO W3 UP")},
          {label:"Origin",value:"W1 "+at(w.w1?.low)+" → "+at(w.w1?.high)},
          {label:"W2 low",value:w2ok?at(w.w2Low)+" — W2 COMPLETE"+tag:"W2 LOW DATA INCOMPLETE — CHECK OWNER ANCHORS"},
          {label:"Method",value:dual?"W2 RETRACEMENT FROM W1 HIGH (LOCKED) + W3 EXTENSION FROM W2 LOW, W1 "+wavePrice(w.w1?.length)+" PTS × "+(ratios.length?ratios.join(" / "):"RATIOS N/A")+"; NEAR LEVELS 0.382 / 0.500 / 0.618":
            "W2 LOW + "+label.toUpperCase()+" W1 ("+wavePrice(w.w1?.length)+" PTS) × "+(ratios.length?ratios.join(" / "):"RATIOS N/A")},
          {label:"Current",value:"W3 UP DEVELOPING — END HIGH NOT ESTABLISHED"},
          ...altRows,
          ...confirmRow,
          ...watchRow,
          {label:"Authority",value:"NO TRADING SIGNAL / NO ENGINE6 PERMISSION"}
        ],levels:w.levels||[],
        rules:["W3 extension targets only; the completed "+label+" W3 high is unknown."]
      };
    }
    // Nested sequence (owner rule 12/01): new W1 inside the parent wave, no targets until the owner marks the W1 high.
    if((w.stage==="W1_UP_DEVELOPING"||w.stage==="W1_DOWN_DEVELOPING")&&w.sequenceOrigin){
      const up=w.direction!=="DOWN";
      return {
        degree,label,active:true,direction:up?"UP":"DOWN",badge:up?"W1 UP?":"W1 DOWN?",hideLegacyFib:true,
        subtitle:"New "+label+" sequence inside "+parentOf(parentText)+" — research only",
        headline:`${degree.toUpperCase()} W1 ${up?"UP":"DOWN"} DEVELOPING (INSIDE ${parentOf(parentText)}), ORIGIN ${wavePrice(w.sequenceOrigin.price)}`,
        ...(altGroups.length?{fibGroups:altGroups}:{}),
        rows:[
          {label:"Parent",value:parentOf(parentText)},
          {label:"Origin",value:at(w.sequenceOrigin)+" — "+parentOf(parentText)+" START"},
          {label:"Targets",value:"NONE YET — OWNER TO MARK THE W1 "+(up?"HIGH":"LOW")},
          {label:"Invalid",value:(up?"BELOW ":"ABOVE ")+wavePrice(w.structuralReference)},
          ...altRows,
          ...confirmRow,
          ...watchRow,
          {label:"Authority",value:"NO TRADING SIGNAL / NO ENGINE6 PERMISSION"}
        ],levels:[],
        rules:["Degrees nest: five "+label+" waves make one "+String(w.parentDegree||"parent")+" wave."]
      };
    }
    if(alt){
      const own={key:"own",title:`${degree.toUpperCase()} W2 DOWN — RETRACEMENT SUPPORT (OWNER COUNT INVALIDATED)`,levels:w.levels||[]};
      return {
        degree,label,active:true,direction:"NEUTRAL",badge:"COUNT BROKEN?",hideLegacyFib:true,
        subtitle:"Owner count broken on a closed bar — alternate needs owner confirm, research only",
        headline:`${degree.toUpperCase()} OWNER COUNT INVALIDATED — ALTERNATE PROPOSED, NEEDS OWNER CONFIRM`,
        fibTitle:own.title,fibGroups:[own,...altGroups],
        rows:[
          {label:"Parent",value:parentText},
          {label:"Origin",value:"W1 "+at(w.w1?.low)+" → "+at(w.w1?.high)},
          ...altRows,
          ...confirmRow,
          {label:"Authority",value:"NO TRADING SIGNAL / NO ENGINE6 PERMISSION"}
        ],levels:w.levels||[],
        rules:["The alternate is not confirmed until the owner confirms it."]
      };
    }
    // Owner-confirmed W2_EXTENDING (follow-up): W2 still developing, with the owner's watch levels.
    if(ca&&ca.alternateType==="W2_EXTENDING"){
      const tag=ownerTag(ca.decidedOn);
      const own={key:"own",title:`${degree.toUpperCase()} W2 DOWN — RETRACEMENT SUPPORT (NOT W2 END)`,levels:w.levels||[]};
      const watch=Array.isArray(ca.watchLevels)&&ca.watchLevels.length?[{key:"ownerWatch",title:"W2 EXTENDING — OWNER WATCH LEVELS",levels:ca.watchLevels}]:[];
      return {
        degree,label,active:true,direction:"DOWN",badge:"W2 EXTENDING",hideLegacyFib:true,
        subtitle:"Owner confirmed: W2 extending deeper, W3 not started — research only",
        headline:`${degree.toUpperCase()} W2 EXTENDING${tag} — W3 NOT STARTED`,
        fibTitle:own.title,fibGroups:[own,...watch],
        rows:[
          {label:"Parent",value:parentText},
          {label:"Origin",value:"W1 "+at(w.w1?.low)+" → "+at(w.w1?.high)},
          {label:"Current",value:String(ca.label||"W2 EXTENDING").toUpperCase()},
          {label:"Watch",value:(ca.watchLevels||[]).map(l=>String(l.label)+" "+wavePrice(l.price)).join(" / ")||"NONE"},
          {label:"Invalid",value:Number.isFinite(ca.structuralReference)?"BELOW "+wavePrice(ca.structuralReference)+" (W1 ORIGIN)":"BELOW W1 ORIGIN"},
          ...watchRow,
          {label:"Authority",value:"NO TRADING SIGNAL / NO ENGINE6 PERMISSION"}
        ],levels:w.levels||[],
        rules:["Potential support only; completed "+label+" W2 low is unknown."]
      };
    }
    // Owner 12/07: a stage this dashboard version does not know (or a packet without W1) never falls into the old
    // Nov 29 "W2 DOWN DEVELOPING" layout — show the backend headline and the owner levels as sent, never crash.
    const knownGeneric=!w.stage||w.stage==="W2_DOWN_DEVELOPING"||w.stage==="W2_DOWN_DEVELOPING_NOT_COMPLETE";
    if(!knownGeneric||!w.w1||typeof w.w1!=="object"){
      const lv=(Array.isArray(w.levels)?w.levels:[]).filter(l=>typeof l?.price==="number"&&Number.isFinite(l.price)&&l.price>0);
      return {
        degree,label,active:true,direction:w.direction==="UP"?"UP":w.direction==="DOWN"?"DOWN":"NEUTRAL",badge:String(w.activeWave||"OWNER")+" (RESEARCH)",hideLegacyFib:true,
        subtitle:"Owner research — card layout not published for this stage, research only",
        headline:typeof w.headline==="string"&&w.headline?w.headline:`${degree.toUpperCase()} — OWNER COUNT (STAGE ${String(w.stage||"UNKNOWN").replace(/_/g," ")})`,
        fibTitle:String(w.levelsLabel||(degree.toUpperCase()+" OWNER LEVELS")).toUpperCase(),
        rows:[
          {label:"Parent",value:parentOf(parentText)},
          ...(w.w1&&typeof w.w1==="object"?[{label:"Origin",value:"W1 "+at(w.w1.low)+" → "+at(w.w1.high)}]:[]),
          ...(w.waveEnd?.label?[{label:"Status",value:String(w.waveEnd.label).toUpperCase()}]:[]),
          ...(w.next?.label?[{label:"Next",value:String(w.next.label).toUpperCase()}]:[]),
          ...(w.stopLineOff?.removedLabel?[{label:"Stop line",value:String(w.stopLineOff.removedLabel).toUpperCase()}]:[]),
          {label:"Authority",value:"NO TRADING SIGNAL / NO ENGINE6 PERMISSION"}
        ],levels:lv,
        // Owner 12/14: a NEXT row with numbers (e.g. Micro (C) up, not started) is drawn as a second box group, display only.
        ...(nextRowLevels(w).length?{fibGroups:[...(lv.length?[{key:"current",title:String(w.levelsLabel||(degree.toUpperCase()+" OWNER LEVELS")).toUpperCase(),levels:lv}]:[]),
          {key:"next",title:String(w.next?.rows?.[0]?.label||"NEXT").toUpperCase(),levels:nextRowLevels(w)}]}:{}),
        rules:["Owner count shown as sent by the backend; nothing auto-confirms."]
      };
    }
    return {
      degree,label,active:true,direction:"DOWN",badge:"W2 DOWN?",hideLegacyFib:true,
      subtitle:"Owner Nov 29 research — W2 pullback developing, research only",
      headline:`${degree.toUpperCase()} W2 DOWN DEVELOPING — W2 LOW NOT ESTABLISHED`,
      fibTitle:`${degree.toUpperCase()} W2 DOWN — RETRACEMENT SUPPORT (NOT W2 END)`,
      rows:[
        {label:"Parent",value:parentText},
        {label:"Origin",value:"W1 "+at(w.w1?.low)+" → "+at(w.w1?.high)},
        {label:"Method",value:"RETRACE "+label.toUpperCase()+" W1 ("+wavePrice(w.w1?.length)+" PTS); WICK EXTREMES"},
        {label:"Current",value:"W2 DOWN DEVELOPING — NOT COMPLETE (OWNER 11/29)"},
        {label:"Next",value:"CONFIRM W2 LOW BEFORE ANY W3 PROJECTION"},
        {label:"Authority",value:"NO TRADING SIGNAL / NO ENGINE6 PERMISSION"}
      ],levels:w.levels||[],
      rules:["Potential support only; completed "+label+" W2 low is unknown."]
    };
  };
  const nov29MicroState=nov29State("micro","MINOR W3 UP (FROM MINOR W2 LOW 6982.75)");
  const nov29SubmicroState=nov29State("submicro","MICRO W2 DOWN");
  const recountedMicroState=recount?.micro ? {
    degree:"micro",label:"Micro",active:true,badge:"W1 UP?",direction:"UP",
    subtitle:"Owner research — new upward impulse candidate, not confirmed",
    headline:"MICRO W1 UP — CANDIDATE / W2 DOWN POSSIBLE",
    rows:[
      {label:"W1 high",value:wavePrice(recount.micro.candidateHigh?.price)+" — NOV 23 CHART REFERENCE"},
      {label:"W1 low",value:"NOT VERIFIED ON MATCHING MICRO PRICE BASIS"},
      {label:"Current",value:"W1 COMPLETION UNCONFIRMED — MAY BE AN INTERNAL CORRECTION"},
      {label:"Next",value:"WATCH FOR VALIDATED MICRO W1 HIGH / NEXT PULLBACK"},
      {label:"W2 Fibonacci",value:"WITHHELD UNTIL OWNER-CONFIRMED W1 LOW AND HIGH"},
      {label:"Engine6",value:"RESEARCH ADVISORY — NO LONG PERMISSION CREATED"}
    ],
    levels:[],rules:["Research candidate, not an authorized Engine 6 directional trade signal."]
  } : null;
  const recountedSubmicroState=recount?.submicro ? {
    degree:"submicro",label:"Submicro",active:false,badge:"UNRESOLVED",direction:"NEUTRAL",
    subtitle:"Owner research — no verified current subdivision",
    headline:"SUBMICRO CONSOLIDATION — DIRECTION UNRESOLVED",
    rows:[
      {label:"Scenario A",value:"POSSIBLE INTERNAL W4 BEFORE UPWARD CONTINUATION"},
      {label:"Scenario B",value:"POSSIBLE MICRO W2 DOWN CORRECTION"},
      {label:"Current",value:"NO CONFIRMED ENDING PIVOT OR WAVE LABEL"},
      {label:"Fibonacci",value:"NO NEW LEVELS PUBLISHED"},
      {label:"Engine6",value:"NEUTRAL RESEARCH CONTEXT — DO NOT FORCE A DIRECTION"}
    ],
    levels:[],rules:["Wait for smaller-wave evidence; trade-zone rules remain with Engines 3, 4 and 6."]
  } : null;
  const ownerMicro = v3ShadowDegrees?.micro;
  const ownerSubmicro = v3ShadowDegrees?.intraday_submicro;
  const ownerSubminute = v3ShadowDegrees?.subminute;
  const submicroABC = ownerSubmicro?.ownerCorrectionState === "SUBMICRO_ABC_INSIDE_MICRO_W2";
  const microW2 = ownerMicro?.ownerCorrectionState === "MICRO_W2_OWNER_RECOUNT";
  const subminuteW3 = ownerSubminute?.ownerCorrectionState === "SUBMINUTE_W3_OWNER_CONTEXT";
  // Owner-directed current count, presentation only. The previous V3 shadow
  // remains unconfirmed in the backend and never supplies execution authority.
  // Owner-directed new Submicro cycle (Oct 15). Prior C ended at 7718.00,
  // while the new five-wave move is assessed as Submicro W1 near 8000.
  // Do not fabricate an exact W1 high or W2 Fib geometry without its pivot.
  // This presentation is not a canonical candle-confirmed count.
  // Engine 22's owner-locked Submicro W1 pivot and W2 retracement map.
  // No Fibonacci computation or touch inference in the frontend.
  const submicroW2 = currentWavelength?.degrees?.submicro?.ownerSubmicroW2;
  const submicroW2Levels =
    submicroW2?.version === "engine22.submicroW2OwnerProjection.v1" &&
    Array.isArray(submicroW2.levels)
      ? submicroW2.levels : [];
  const minuteW2Hypothesis =
    currentWavelength?.degrees?.minute?.ownerMinuteW2Hypothesis;
  const parentMinuteW2 = minuteW2Hypothesis?.version ===
    "engine22.minuteW2ComplexCorrectionWatch.v1";
  const parentReviewRow = degree => parentMinuteW2 &&
    minuteW2Hypothesis?.childDegreeContext?.[degree]?.noReset === true
      ? [{label:"Minute Parent",value:"W2 COMPLEX CORRECTION CANDIDATE — LOWER-WAVE RECOUNT PENDING; HISTORY PRESERVED"}]
      : [];
  const workingMicroW4 = currentWavelength?.degrees?.micro?.ownerMicroW4Down;
  const workingSubmicroA = currentWavelength?.degrees?.submicro?.ownerSubmicroADownInsideMicroW4;
  const microW4Active = workingMicroW4?.version === "engine22.microW4DownOct28OwnerWorking.v1" &&
    workingMicroW4?.activeWave === "W4" && workingMicroW4?.stage === "DEVELOPING_CANDIDATE";
  const submicroCorrectionAActive = workingSubmicroA?.version === "engine22.submicroADownMicroW4Oct28OwnerWorking.v1" &&
    workingSubmicroA?.parentWave === "W4" && microW4Active;
  const microW4State = microW4Active ? {
    degree:"micro",label:"Micro",active:true,badge:"W4 DOWN",
    headline:"MICRO W4 DOWN — DEVELOPING CORRECTION / NOT CONFIRMED COMPLETE",
    rows:[
      {label:"Parent",value:"SUBMINUTE D UP — MINUTE W2 UNFINISHED"},
      {label:"W3 end",value:"7820.00 — OCT 28, 1:00 PM AZ — OWNER MARK"},
      {label:"Current",value:"W4 DOWN — DEVELOPING"},
      {label:"Internal",value:"SUBMICRO ABC DOWN — A DEVELOPING; B AND C PENDING"},
      {label:"Next",value:"MICRO W5 UP POSSIBLE — NOT STARTED"},
      {label:"Fibonacci",value:"W4 DOWN RETRACEMENTS OF MICRO W3 (7699.50 TO 7820.00)"},
      {label:"History",value:"MICRO W3 AND HISTORICAL FIB TOUCHES PRESERVED"},
    ],levels:workingMicroW4.levels,rules:[],
  } : null;
  const submicroCorrectionAState = submicroCorrectionAActive ? {
    degree:"submicro",label:"Submicro",active:true,badge:"A DOWN",
    headline:"SUBMICRO A DOWN — DEVELOPING INSIDE MICRO W4 / NOT COMPLETE",
    rows:[
      {label:"Parent",value:"MICRO W4 DOWN — DEVELOPING"},
      {label:"Prior W5",value:"7820.00 — OCT 28, 1:00 PM AZ — OWNER MARK"},
      {label:"Current",value:"A DOWN — DEVELOPING"},
      {label:"Next",value:"B UP PENDING; C DOWN PENDING"},
      {label:"Fibonacci",value:"A DOWN PROJECTIONS FROM 7820.00 USING 116.25 POINT PRIOR ADVANCE"},
      {label:"History",value:"PRIOR SUBMICRO W5 AND TOUCHES PRESERVED"},
    ],levels:workingSubmicroA.levels,rules:[],
  } : null;
  const microW3Owner = currentWavelength?.degrees?.micro?.ownerMicroW3Up;
  const microW3OwnerActive =
    microW3Owner?.version === "engine22.microW3UpOct27Owner.v1" &&
    microW3Owner?.activeWave === "W3" &&
    microW3Owner?.parentWave === "D" &&
    microW3Owner?.stage === "DEVELOPING_CANDIDATE" &&
    currentWavelength?.degrees?.subminute?.ownerCurrentDUp?.version ===
      "engine22.subminuteDUpOwnerWorking.v1";
  const microW3OwnerState = microW3OwnerActive ? {
    degree:"micro",label:"Micro",
    subtitle:"Bullish Micro structure developing inside Subminute D UP",
    active:true,badge:microW3Owner.wave3?.ownerEnding ? "W3 OWNER COMPLETE" : "W3 UP CANDIDATE",
    headline:microW3Owner.wave3?.ownerEnding ? "MICRO W3 UP — OWNER-MARKED COMPLETE / CANDLE UNVERIFIED" : "MICRO W3 UP — DEVELOPING / UNCONFIRMED",
    rows:[
      {label:"Parent",value:"SUBMINUTE D UP — DEVELOPING / MINUTE W2 NOT COMPLETE"},
      {label:"W1 low",value:wavePrice(microW3Owner.wave1?.low)},
      {label:"W1 low time",value:"OCT 25 2026, 3:00 PM AZ — OWNER REFERENCE"},
      {label:"W1 high",value:wavePrice(microW3Owner.wave1?.high)},
      {label:"W1 high time",value:"OCT 26 2026, 8:00 AM AZ — OWNER REFERENCE"},
      {label:"W2 low",value:wavePrice(microW3Owner.wave2?.low)},
      {label:"W2 low time",value:"OCT 27 2026, 1:00 AM AZ — OWNER REFERENCE"},
      {label:"Current",value:microW3Owner.wave3?.ownerEnding ? "W3 OWNER-MARKED COMPLETE — NOT INDEPENDENTLY VERIFIED" : "W3 UP — OWNER WORKING CANDIDATE / NOT CONFIRMED"},
      ...(microW3Owner.wave3?.ownerEnding ? [{label:"W3 ending",value:wavePrice(microW3Owner.wave3.ownerEnding.price)+" — OCT 28 1:00 PM AZ — OWNER MARK"}] : []),
      {label:"Fibonacci",value:"W3 UP EXTENSIONS — OWNER ANCHORS / PROVISIONAL"},
      {label:"History",value:"OLDER MICRO C DOWN COUNT AND FIB TOUCHES PRESERVED"},
    ],
    levels:Array.isArray(microW3Owner.levels)?microW3Owner.levels:[],
    rules:[],
  } : null;
  const microCDown = currentWavelength?.degrees?.micro?.ownerMicroCDown;
  const microCDownActive = microCDown?.version === "engine22.microCDownOwnerWatch.v1";
  const microCDownState = microCDownActive ? {
    degree:"micro",label:"Micro",
    subtitle:"Current corrective subdivision of Subminute C DOWN",
    active:true,badge:"C DOWN WATCH",
    headline:"MICRO C DOWN — DEVELOPING / ABCDE WATCH",
    rows:[
      {label:"Parent",value:"SUBMINUTE C DOWN / MINUTE W2 CORRECTION"},
      {label:"A high",value:wavePrice(microCDown.waveA.high)},
      {label:"A low",value:wavePrice(microCDown.waveA.low)},
      {label:"A low time",value:microCDown.waveA.lowLocalTime},
      {label:"B high",value:wavePrice(microCDown.waveB.high)},
      {label:"B high time",value:microCDown.waveB.highLocalTime},
      {label:"Current",value:"C DOWN DEVELOPING — NOT CONFIRMED COMPLETE"},
      {label:"Pattern",value:"ABC / ABCDE CORRECTIVE ALTERNATIVE — UNCONFIRMED"},
      {label:"Next",value:"D / E ONLY IF CORRECTIVE STRUCTURE CONFIRMS; NOT STARTED"},
      {label:"History",value:"OLDER MICRO B DOWN AND C UP MODELS RETAINED"},
    ],
    levels:microCDown.levels,rules:[],
  } : null;
  const microBDown = currentWavelength?.degrees?.micro?.ownerMicroBDown;
  const submicroFiveUp=currentWavelength?.degrees?.submicro?.ownerSubmicroFiveUp;
  const submicroFiveUpActive=
    submicroFiveUp?.version==="engine22.submicroFiveUpOct27OwnerWatch.v1" &&
    submicroFiveUp?.stage==="PROJECTED_W5_WATCH" &&
    currentWavelength?.degrees?.micro?.ownerMicroW3Up?.version==="engine22.microW3UpOct27Owner.v1" &&
    currentWavelength?.degrees?.subminute?.ownerCurrentDUp?.version==="engine22.subminuteDUpOwnerWorking.v1";
  const submicroFiveUpState=submicroFiveUpActive?{
    degree:"submicro",label:"Submicro",active:true,badge:submicroFiveUp.wave5?.ownerEnding?.price != null ? "W5 OWNER COMPLETE" : "W5 UP WATCH",
    subtitle:"Bullish subdivisions developing inside Micro W3 UP",
    headline:submicroFiveUp.wave5?.ownerEnding?.price != null ? "SUBMICRO W5 UP — OWNER-MARKED COMPLETE / CANDLE UNVERIFIED" : "SUBMICRO UPWARD FIVE-WAVE SCENARIO — W5 WATCH / NOT CONFIRMED",
    rows:[
      {label:"Parent",value:"MICRO W3 UP / SUBMINUTE D UP — DEVELOPING"},
      {label:"W1 low",value:wavePrice(submicroFiveUp.wave1?.low)+" — OCT 27 1:45 AM AZ"},
      {label:"W1 high",value:wavePrice(submicroFiveUp.wave1?.high)+" — OCT 27 5:15 AM AZ"},
      {label:"W2 low",value:wavePrice(submicroFiveUp.wave2?.low)+" — OCT 27 7:15 AM AZ"},
      {label:"W3 high",value:wavePrice(submicroFiveUp.wave3?.high)+" — OCT 27 9:00 AM AZ"},
      {label:"W4 low",value:wavePrice(submicroFiveUp.wave4?.low)+" — OCT 27 11:30 AM AZ"},
      {label:"W5",value:submicroFiveUp.wave5?.ownerEnding?.price != null ? wavePrice(submicroFiveUp.wave5.ownerEnding.price)+" — OCT 28 1:00 PM AZ — OWNER COMPLETE / CANDLE UNVERIFIED" : "UPWARD WATCH — NOT CONFIRMED COMPLETE"},
      {label:"Prior C reference",value:"7648.50 / OCT 23, 7:00 AM AZ — OWNER NOMINATED"},
      {label:"Fibonacci",value:"W5 UP EXTENSIONS FROM W4 LOW + W1 LENGTH — PROVISIONAL"},
      {label:"History",value:"PRIOR SUBMICRO C DOWN AND ALL TOUCHES PRESERVED"},
    ],
    levels:Array.isArray(submicroFiveUp.levels)?submicroFiveUp.levels:[],rules:[],
  }:null;
  const submicroCDown = currentWavelength?.degrees?.submicro?.ownerSubmicroCDown;
  const submicroCActive = submicroCDown?.version === "engine22.submicroCDownOwnerWatch.v1";
  const submicroCState = submicroCActive ? {
    degree:"submicro",label:"Submicro",active:true,badge:"C DOWN WATCH",
    subtitle:"Fast corrective C leg inside Micro C DOWN",
    headline:"SUBMICRO C DOWN — DEVELOPING / ABCDE WATCH",
    rows:[
      {label:"Parent",value:"MICRO C DOWN — SUBMINUTE C DOWN"},
      {label:"A high",value:wavePrice(submicroCDown.waveA.high)},
      {label:"A time",value:submicroCDown.waveA.highLocalTime},
      {label:"A low",value:wavePrice(submicroCDown.waveA.low)},
      {label:"A low time",value:submicroCDown.waveA.lowLocalTime},
      {label:"B high",value:wavePrice(submicroCDown.waveB.high)},
      {label:"B time",value:submicroCDown.waveB.highLocalTime},
      {label:"Current",value:"C DOWN DEVELOPING — COMPLETION NOT CONFIRMED"},
      {label:"Pattern",value:"ABC / ABCDE ALTERNATIVE — UNCONFIRMED"},
      {label:"History",value:"OLDER SUBMICRO A DOWN / C UP LEVELS PRESERVED"},
    ],
    levels:submicroCDown.levels,rules:[],
  } : null;
  const submicroADown = currentWavelength?.degrees?.submicro?.ownerSubmicroADown;
  const microBActive = microBDown?.version === "engine22.microBDownOwnerWatch.v1";
  const submicroAActive = submicroADown?.version === "engine22.submicroADownOwnerWatch.v1";
  const microBState = microBActive ? {
    degree:"micro",label:"Micro",active:true,badge:"B DOWN WATCH",
    subtitle:"Micro ABC inside Minute D — owner working count",
    headline:"MICRO A COMPLETED — B DOWN DEVELOPING",
    rows:[
      {label:"A low",value:wavePrice(microBDown.waveA.low)},
      {label:"A high",value:wavePrice(microBDown.waveA.high)},
      {label:"A high time",value:microBDown.waveA.highLocalTime},
      {label:"Current",value:"B DOWN — DEVELOPING / NOT STRUCTURALLY CONFIRMED"},
      {label:"Historical",value:"OLDER MICRO C UP LEVELS RETAINED IN BACKEND"},
    ],
    levels:microBDown.levels,rules:[],
  } : null;
  const submicroAState = submicroAActive ? {
    degree:"submicro",label:"Submicro",active:true,badge:"A DOWN WATCH",
    subtitle:"Immediate correction inside Micro B",
    headline:"SUBMICRO A DOWN — DEVELOPING / WATCH",
    rows:[
      {label:"Parent",value:"MICRO B DOWN"},
      {label:"Origin high",value:wavePrice(submicroADown.originHigh)},
      {label:"Reference low",value:wavePrice(submicroADown.referenceLow)},
      {label:"Basis",value:"PROVISIONAL DOWNSIDE RETRACEMENT REFERENCES"},
      {label:"Completion",value:"NOT CONFIRMED"},
      {label:"Historical",value:"OLDER SUBMICRO C UP LEVELS RETAINED"},
    ],
    levels:submicroADown.levels,rules:[],
  } : null;
  const submicroAbc = currentWavelength?.degrees?.submicro?.ownerSubmicroAbc;
  const submicroAbcActive = parentMinuteW2 &&
    submicroAbc?.version === "engine22.submicroAbcMicroC.v1";
  const submicroAbcState = submicroAbcActive ? {
    degree:"submicro",label:"Submicro",
    subtitle:"ABC UP nested within Micro C UP",
    active:true,badge:"C UP WATCH",
    headline:"SUBMICRO C UP — DEVELOPING (OWNER WORKING COUNT)",
    rows:[
      {label:"Parent",value:"MICRO C UP — INSIDE MINUTE D UP"},
      {label:"A start",value:wavePrice(submicroAbc.waveA.startPrice)},
      {label:"A high",value:wavePrice(submicroAbc.waveA.high)},
      {label:"A time",value:submicroAbc.waveA.highLocalTime},
      {label:"B low",value:wavePrice(submicroAbc.waveB.low)},
      {label:"B time",value:submicroAbc.waveB.lowLocalTime},
      {label:"Current",value:"C UP DEVELOPING — COMPLETION NOT CONFIRMED"},
      {label:"History",value:"OLDER SUBMICRO W2 MODEL PRESERVED — NOT CURRENT COUNT"},
    ],
    levels:submicroAbc.levels,rules:[],
  } : null;
  const submicroState = {
    degree:"submicro",label:"Submicro",subtitle:"Owner-locked W1 / W2 retracement watch",
    active:true,badge:parentMinuteW2 ? "TIMING WATCH" : "W2 DOWN WATCH",
    headline:parentMinuteW2
      ? "SUBMICRO — IMMEDIATE WAVES INSIDE MINUTE W2"
      : "SUBMICRO W1 COMPLETE — W2 RETRACEMENT WATCH",
    rows:[
      {label:"Prior Wave C",value:"COMPLETED AT 7718.00 — OWNER COUNT"},
      {label:"W1 Low",value:wavePrice(submicroW2?.anchors?.w1Low)},
      {label:"W1 High",value:wavePrice(submicroW2?.anchors?.w1High)},
      {label:"W1",value:"COMPLETE — OWNER WORKING COUNT"},
      {label:"Current",value:parentMinuteW2 ? "IMMEDIATE WAVE TURN WATCH; OLD W2 COUNT PRESERVED" : "W2 DOWN — WATCH"},
      ...parentReviewRow("submicro"),
      {label:"W2 observed low",value:"7772.50 — OWNER CHART"},
      {label:"Touches",value:"0.236 CROSSED ON OWNER CHART; LIVE VERIFICATION PENDING"},
    ],
    levels:submicroW2Levels,rules:[],
  };
  // Read corrected owner projection directly from the Engine 22 backend.
  // Display-only: all levels WATCH until a separately verified touch contract exists.
  const microW3 = currentWavelength?.degrees?.micro?.ownerMicroW3;
  const microW3Levels = microW3?.version === "engine22.microW3OwnerProjection.v1" &&
    Array.isArray(microW3?.levels)
    ? microW3.levels
    : [];
  const microAbc = currentWavelength?.degrees?.micro?.ownerMicroAbc;
  const microAbcActive = parentMinuteW2 &&
    microAbc?.version === "engine22.microAbcMinuteD.v1";
  const microAbcState = microAbcActive ? {
    degree:"micro",label:"Micro",
    subtitle:"Internal ABC UP inside Minute D",
    active:true,badge:"C UP WATCH",
    headline:"MICRO C UP — DEVELOPING (OWNER WORKING COUNT)",
    rows:[
      {label:"Parent",value:"MINUTE W2 INTERNAL D UP"},
      {label:"A start",value:wavePrice(microAbc.waveA.startPrice)},
      {label:"A high",value:wavePrice(microAbc.waveA.high)},
      {label:"A time",value:microAbc.waveA.highLocalTime},
      {label:"B low",value:wavePrice(microAbc.waveB.low)},
      {label:"B time",value:microAbc.waveB.lowLocalTime},
      {label:"Current",value:"MICRO C UP — DEVELOPING / NOT CONFIRMED"},
      {label:"History",value:"OLDER MICRO W3 MODEL PRESERVED — NOT CURRENT COUNT"},
      ...parentReviewRow("micro"),
    ],
    levels:microAbc.levels,rules:[],
  } : null;
  const microW3State = {
    degree:"micro",label:"Micro",subtitle:parentMinuteW2 ? "Smaller subdivisions of Subminute corrective swings" : "Owner-locked W3 projection",
    active:true,
    badge:parentMinuteW2 ? "RECOUNT WATCH" : "W3 UP WATCH",
    headline:parentMinuteW2
      ? "MICRO — INTERNAL WAVES / CURRENT RECOUNT PENDING"
      : "MICRO W3 UP — OWNER PROJECTION",
    rows:[
      {label:"W1 Low",value:wavePrice(microW3?.anchors?.w1Low)},
      {label:"W1 High",value:wavePrice(microW3?.anchors?.w1High)},
      {label:"W2 State",value:"COMPLETED — OWNER WORKING COUNT"},
      {label:"W2 Low",value:wavePrice(microW3?.anchors?.w2Low)},
      {label:"W2 Time",value:microW3?.anchors?.w2LowLocalTime || "—"},
      ...(parentMinuteW2 ? [{label:"Old Fib Model",value:"HISTORICAL MICRO W3 PROJECTION — NOT CURRENT COUNT"}] : []),
      ...parentReviewRow("micro"),
      {label:"Touches",value:"WATCH — CANDLE VERIFICATION PENDING"},
    ],
    levels:microW3Levels,rules:[],
  };
  const microW2State = {
    degree:"micro",label:"Micro",subtitle:"Independent MICRO corrective structure",
    active:true,badge:"W2 DOWN",headline:"W2 DOWN — DEVELOPING (OWNER SHADOW)",
    rows:[
      {label:"W1 Low",value:"7677.25"},
      {label:"W1 High",value:String(ownerMicro?.ownerW1HighPrice ?? "PENDING")},
      {label:"Current",value:"W2 CORRECTIVE RETRACEMENT"},
    ],
    levels:[],rules:[],
  };
  // Prefer the Engine 22-owned Minute W2 hypothesis for this owner's
  // presentation. The historical W3 context and Fibs remain in the backend
  // but cannot be presented as the CURRENT wave while W2 is under review.
  const minuteW2Owner = currentWavelength?.degrees?.minute?.ownerMinuteW2Retracement;
  const ownerMinuteReady = minuteW2Owner?.version === "engine22.minuteW2RetracementOwner.v1";
  const minuteW2Watch = ownerMinuteReady ||
    minuteW2Hypothesis?.version === "engine22.minuteW2ComplexCorrectionWatch.v1";
  const largerCDown = currentWavelength?.degrees?.minute?.ownerLargerCDownScenario;
  const largerCDownWatch = largerCDown?.version === "engine22.largerCorrectionCDownWatch.v1";
  const minuteW2State = minuteW2Watch ? {
    degree:"minute",label:"Minute",
    subtitle:"Owner working count — larger correction",
    active:true,badge:ownerMinuteReady ? "W2 DOWN" : largerCDownWatch ? "C DOWN WATCH" : "D UP WATCH",
    headline:ownerMinuteReady ? "MINUTE W1 COMPLETE — W2 DOWN DEVELOPING — W3 NOT STARTED" :
      largerCDownWatch ? "MINUTE W2 — LARGER C DOWN SCENARIO / ABCDE ALTERNATIVE" : "MINUTE W2 — INTERNAL D UP DEVELOPING (TRIANGLE CANDIDATE)",
    rows:[
      ...(ownerMinuteReady ? [
        {label:"W1",value:"COMPLETE — JUL 30 12:00 → AUG 13 09:00 AZ"},
        {label:"W1 low",value:wavePrice(minuteW2Owner.anchors.w1Low)},
        {label:"W1 high",value:wavePrice(minuteW2Owner.anchors.w1High)},
        {label:"Current",value:"W2 DOWN — DEVELOPING / RETRACEMENT IN PROGRESS"},
        {label:"W3",value:"NOT STARTED"},
        {label:"Invalidation",value:"BELOW 7419.50 — MINUTE W1 ORIGIN"},
        {label:"Internal",value:"ABC / ABCDE STRUCTURES UNCONFIRMED — SECONDARY DETAIL"},
      ] : [
        {label:"Current",value:largerCDownWatch ? "C DOWN — PROVISIONAL LARGER CORRECTION; DEGREE NOT YET CONFIRMED" : "MINUTE W2 STILL DEVELOPING — OWNER WORKING COUNT"},
      ]),
      ...(!ownerMinuteReady ? [
      ...(largerCDownWatch ? [
        {label:"A high",value:wavePrice(largerCDown.anchors.aHigh)},
        {label:"A low",value:wavePrice(largerCDown.anchors.aLow)},
        {label:"B high",value:wavePrice(largerCDown.anchors.bHigh)},
        {label:"Support",value:"7618 BODY / 7575 WICK — WATCH ONLY"},
        {label:"ABC/ABCDE",value:"COMPETING CORRECTION PATTERNS — UNCONFIRMED"},
        {label:"Old D UP",value:"PREVIOUS HYPOTHESIS PRESERVED FOR RECOUNT"},
      ] : []),
      {label:"Internal",value:"CONTRACTING ABCDE TRIANGLE CANDIDATE (B/X PLACEMENT UNRESOLVED)"},
      {label:"Wave A",value:"COMPLETION CANDIDATE"},
      {label:"Wave B",value:"COMPLETION CANDIDATE"},
      {label:"Wave C",value:largerCDownWatch?"C DOWN — DEVELOPING / NOT CONFIRMED":"COMPLETION CANDIDATE"},
      {label:"Wave D",value:largerCDownWatch?"POTENTIAL NEXT LEG — NOT STARTED":"UP DEVELOPING — OWNER WORKING COUNT"},
      {label:"B high",value:wavePrice(minuteW2Hypothesis?.priorPivotB?.price)},
      {label:"C low",value:wavePrice(minuteW2Hypothesis?.priorPivotC?.price)},
      {label:"C low time",value:minuteW2Hypothesis?.priorPivotC?.localTime || "PENDING"},
      {label:"Wave E",value:"ANTICIPATED — NOT STARTED"},
      {label:"Minute W3",value:"NOT CONFIRMED / NOT STARTED IN CURRENT OWNER HYPOTHESIS"},
      {label:"Range",value:"~7910 UPPER / ~7557 LOWER — REFERENCES ONLY"},
      {label:"Authority",value:"OWNER HYPOTHESIS — CANDLE / PATTERN CONFIRMATION PENDING"},
      ] : []),
    ],levels:ownerMinuteReady ? minuteW2Owner.levels :
      largerCDownWatch ? largerCDown.levels : (minuteW2Hypothesis?.internalDProjection?.levels || []),
      rules:ownerMinuteReady ? ["Minute W2 invalid below W1 origin 7419.50 — structural boundary only; not a trade stop."] : [],

  } : null;
  const approvedMinor = currentWavelength?.degrees?.minor?.ownerW5StructuralReference;
  const minorDisplay = engine22Display?.degrees?.minor;
  const minorW5State = approvedMinor?.version === "engine22.minorW5StructuralReference.v1"
    && minorDisplay ? {
    ...minorDisplay,
    rows:[...(minorDisplay.rows || []).filter(row=>String(row?.label||"").toLowerCase()!=="invalidation"),
      {label:"W4 origin",value:"7398.00 — OWNER APPROVED REFERENCE"},
      {label:"W5 risk",value:"BELOW 7398.00 → RECOUNT / STRUCTURAL REVIEW"}],
    rules:[...(minorDisplay.rules || []),
      "Minor W5 active candidate: a breach below 7398.00 requires structural review; not a trade stop."],
  } : null;
  const minuteW1Nov9=currentWavelength?.degrees?.minute?.ownerMinuteW1FormingNov9Research;
  const minuteW1Nov9State=minuteW1Nov9?.version==="engine22.minuteW1FormingNov9Research.v1" &&
    minuteW1Nov9.selectionStatus==="RESEARCH_ONLY" ? {
    degree:"minute",label:"Minute",
    active:true,badge:"W2 DOWN",direction:"DOWN",
    subtitle:"Owner working interpretation — research only; not the trading count",
    headline:"MINUTE W1 OWNER-MARKED COMPLETE → W2 DOWN DEVELOPING / RESEARCH",
    fibTitle:"MINUTE W2 DOWN — W1 RETRACEMENTS (PROVISIONAL START)",
    rows:[
      {label:"Parent",value:"MINOR W3 UP — OWNER WORKING COUNT"},
      {label:"W1 start reference",value:wavePrice(minuteW1Nov9.anchors.w1StartReference)+" — "+minuteW1Nov9.anchors.w1StartReferenceLocalTime+" — PROPOSED SHARED PARENT"},
      {label:"W1 ending high",value:wavePrice(minuteW1Nov9.anchors.w1EndingHigh)+" — "+minuteW1Nov9.anchors.w1EndingHighLocalTime+" — OWNER MARK"},
      {label:"Current",value:"W2 DOWN / POTENTIAL ENDING LOW — NOT OWNER-CONFIRMED"},
      {label:"Bottom review",value:"NEW 7305.25 CHART LOW BELOW 7322.25 PROPOSED START — RECOUNT REQUIRED"},
      {label:"Internals",value:"SUBMINUTE W1–W5 SEQUENCE DEVELOPING"},
      {label:"W1 completion",value:"OWNER-MARKED COMPLETE — INTERNAL CHILD SEQUENCE NOT INDEPENDENTLY VALIDATED"},
      {label:"Next",value:"W2 DOWN UNDER OBSERVATION"},
      {label:"Fibonacci",value:"W2 RETRACEMENTS FROM OWNER W1 HIGH / PROPOSED START — RESEARCH"},
      {label:"Review",value:"MICRO BLUE W1 LOW 15:20 AZ PRECEDES PARENT 16:00 AZ — RECONCILE"},
      {label:"History",value:"OLDER MINUTE W2 / ABC C DOWN COUNTS AND TOUCHES PRESERVED"},
      {label:"Fib touches",value:"AMBER WATCH → GREEN WHEN ES REACHES W2 LEVEL AFTER W1 HIGH"},
      {label:"Authority",value:"RESEARCH CARD ONLY — ENGINE 27 / CANONICAL COUNT UNCHANGED"},
    ],
    levels:minuteW1Nov9.levels??[],
    rules:["Minute W1 high is owner-marked at 7671.00 (Nov 11, 08:00 AZ). Its proposed start 7322.25 is undercut by the new 7305.25 chart low: reassess the Minute W1/W2 count before treating its existing Fib ladder as active trade targets. No owner-confirmed W2 ending."],
  } : null;
  const subminuteAbcNov16=currentWavelength?.degrees?.subminute?.ownerSubminuteAbcDownNov16Research;
  const subminuteAbcNov16State=subminuteAbcNov16?.version==="engine22.ownerSubminuteAbcDownNov16Research.v1" &&
    subminuteAbcNov16.selectionStatus==="RESEARCH_ONLY" ? {
    degree:"subminute",label:"Subminute",active:true,badge:"C DOWN",direction:"DOWN",
    subtitle:"Owner-marked Nov 12–15 ABC correction — research only",
    headline:"SUBMINUTE A DOWN → B UP COMPLETE → C DOWN DEVELOPING / RESEARCH",
    fibTitle:"SUBMINUTE C DOWN — B HIGH MINUS A LENGTH FIB EXTENSIONS (WATCH)",
    rows:[
      {label:"Parent",value:"MINUTE W2 DOWN — RESEARCH"},
      {label:"A high",value:wavePrice(subminuteAbcNov16.anchors.aHigh)+" — "+subminuteAbcNov16.anchors.aHighLocalTime},
      {label:"A low",value:wavePrice(subminuteAbcNov16.anchors.aLow)+" — "+subminuteAbcNov16.anchors.aLowLocalTime},
      {label:"B high",value:wavePrice(subminuteAbcNov16.anchors.bHigh)+" — "+subminuteAbcNov16.anchors.bHighLocalTime},
      {label:"Wave A length",value:wavePrice(subminuteAbcNov16.aLength)+" ES POINTS"},
      {label:"Current",value:"C DOWN / POTENTIAL TERMINATION — ENDING LOW UNCONFIRMED"},
      {label:"Bottom review",value:"7305.25 CHART LOW AT RISING SUPPORT — REQUIRES OWNER PIVOT TIME"},
      {label:"History",value:"OLDER SUBMINUTE W1 FORMING AND ABC RESEARCH PRESERVED"},
      {label:"Authority",value:"RESEARCH ONLY — CANONICAL COUNT / ENGINE 27 UNCHANGED"},
    ],
    levels:subminuteAbcNov16.levels??[],
    rules:["C-down Fib touches remain historical evidence. A 7305.25 chart low and sharp bounce suggest a possible ending C, but exact pivot time and an owner-confirmed completion are still required. No stop or trading permission."],
  } : null;
  const subminuteW1Nov9=currentWavelength?.degrees?.subminute?.ownerSubminuteW1FormingNov9Research;
  const subminuteW1Nov9State=subminuteW1Nov9?.version==="engine22.subminuteW1FormingNov9Research.v1" &&
    subminuteW1Nov9.selectionStatus==="RESEARCH_ONLY" ? {
    degree:"subminute",label:"Subminute",
    active:true,badge:"W1 UP",direction:"UP",
    subtitle:"Owner working interpretation — research only; not the trading count",
    headline:"SUBMINUTE W1 UP — FORMING / COMPLETION NOT CONFIRMED",
    fibTitle:"SUBMINUTE FIB EXTENSIONS — PENDING W1 AND W2 ANCHORS",
    rows:[
      {label:"Parent",value:"MINUTE W1 UP — FORMING"},
      {label:"W1 start reference",value:wavePrice(subminuteW1Nov9.anchors.w1StartReference)+" — "+subminuteW1Nov9.anchors.w1StartReferenceLocalTime+" — PROPOSED SHARED PARENT"},
      {label:"Current",value:"W1 UP — FORMING / ENDING HIGH NOT CONFIRMED"},
      {label:"Internals",value:"MICRO W1–W5 BLUE SEQUENCE DEVELOPING"},
      {label:"W1 completion",value:"NOT CONFIRMED — NO FINISHED FIVE-WAVE CHILD SEQUENCE"},
      {label:"Next",value:"W2 DOWN ONLY AFTER W1 COMPLETE"},
      {label:"Fibonacci",value:"PENDING W1 END AND W2 LOW — NO TARGETS INVENTED"},
      {label:"Review",value:"MICRO BLUE W1 LOW 15:20 AZ PRECEDES PARENT 16:00 AZ — RECONCILE"},
      {label:"History",value:"OLDER SUBMINUTE C DOWN / ABC COUNTS AND TOUCHES PRESERVED"},
      {label:"Authority",value:"RESEARCH CARD ONLY — ENGINE 27 / CANONICAL COUNT UNCHANGED"},
    ],
    levels:[],
    rules:["7322.25 is a provisional common Minor W2 reference, not a confirmed subminute starting anchor or approved trading invalidation."],
  } : null;
  const minuteABC=currentWavelength?.degrees?.minute?.ownerMinuteAbcResearch;
  const minuteABCState=minuteABC?.version==="engine22.minuteAbcDownNov5Research.v1" && minuteABC.selectionStatus==="RESEARCH_ONLY" ? {
    degree:"minute",label:"Minute",active:true,badge:"C DOWN",
    subtitle:"Major ABC inside proposed Minor W2 — research only",
    headline:"MINUTE A-B-C DOWN — C DEVELOPING / COMPLETION NOT CONFIRMED",
    fibTitle:"MINUTE C DOWN — A-LENGTH FIB EXTENSIONS",
    rows:[
      {label:"Parent",value:"MINOR W2 DOWN — RESEARCH"},
      {label:"A high",value:wavePrice(minuteABC.anchors.aHigh)+" — "+minuteABC.anchors.aHighLocalTime},
      {label:"A low",value:wavePrice(minuteABC.anchors.aLow)+" — "+minuteABC.anchors.aLowLocalTime},
      {label:"B high",value:wavePrice(minuteABC.anchors.bHigh)+" — "+minuteABC.anchors.bHighLocalTime},
      {label:"C low",value:wavePrice(minuteABC.anchors.cObservedCandidateLow)+" — "+minuteABC.anchors.cCandidateLocalTime+" — CANDIDATE"},
      {label:"Current",value:"C DOWN — DEVELOPING / NOT CONFIRMED"},
      {label:"ABC",value:"CORRECTIVE PATTERN CLASSIFICATION / C INTERNAL FIVE UNVERIFIED"},
      {label:"History",value:"OLDER MINUTE W2 MODEL AND FIB TOUCHES PRESERVED"},
      {label:"Anchor",value:"A HIGH 07:00 VS MINOR W1 HIGH 03:00 — REVIEW"},
      {label:"Authority",value:"RESEARCH CARD ONLY — LIVE MINUTE SELECTION UNCHANGED"},
    ],
    levels:minuteABC.levels,
    rules:["7890.25 B-high structural review only; no hard invalidation or trading permission."],
  } : null;
  const minorW3Nov9=currentWavelength?.degrees?.minor?.ownerMinorW3Nov9Research;
  const minorW3Nov9State=minorW3Nov9?.version==="engine22.minorW3Nov9Research.v1" &&
    minorW3Nov9.selectionStatus==="RESEARCH_ONLY" ? {
    degree:"minor",label:"Minor",active:true,badge:"W3 UP",
    subtitle:"Owner marks revised lower Minor W2 price; W3 UP working research, event clock pending",
    headline:"MINOR W2 REVISED LOWER END PRICE → W3 UP DEVELOPING / RESEARCH",
    fibTitle:"MINOR W3 UP — REVISED W2 LOW + ORIGINAL W1 LENGTH (WATCH)",
    rows:[
      {label:"Parent",value:"INTERMEDIATE W3 UP — UNCHANGED"},
      {label:"W1 low",value:wavePrice(minorW3Nov9.anchors.w1Low)+" — "+minorW3Nov9.anchors.w1LowLocalTime},
      {label:"W1 high",value:wavePrice(minorW3Nov9.anchors.w1High)+" — "+minorW3Nov9.anchors.w1HighLocalTime},
      {label:"W1 length",value:wavePrice(minorW3Nov9.anchors.w1Length)+" ES POINTS"},
      {label:"Revised W2 low",value:wavePrice(minorW3Nov9.anchors.w2EndingLow)+" — OWNER RECOUNT / EXACT AZ TIME PENDING"},
      {label:"Prior W2 mark",value:wavePrice(minorW3Nov9.anchors.priorW2Ending?.price)+" — "+minorW3Nov9.anchors.priorW2Ending?.localTime+" — SUPERSEDED"},
      {label:"First smaller W1",value:"UP DEVELOPING CANDIDATE — ENDING HIGH NOT SUPPLIED"},
      {label:"Early resistance",value:"7446.00 (0.236) / 7533.00 (0.382) — WATCH"},
      {label:"Further resistance",value:"7603.50 (0.500) / 7674.00 (0.618) — WATCH"},
      {label:"Higher references",value:"7774.00 (0.786) / 7901.75 (prior W1 high)"},
      {label:"Reference method",value:"RETRACE PRECEDING MINOR W2 DECLINE; NOT AN ACTUAL W1 END"},
      {label:"Current",value:"W3 UP — OWNER WORKING COUNT / IMPULSE UNCONFIRMED"},
      {label:"Next",value:"MARK ACTUAL FIRST SMALLER W1 HIGH AND FOLLOWING W2 HIGHER LOW"},
      {label:"History",value:"OLDER MINOR W5 AND W2 RETRACEMENT HISTORY PRESERVED"},
      {label:"Authority",value:"OWNER-MARKED RESEARCH CARD; LIVE MINOR SELECTION UNCHANGED"}
    ],
    levels:minorW3Nov9.levels??[],
    // Distinct Fib grids: the nearer-term retracement references for the
    // FIRST smaller upward W1 are NOT the larger Minor W3 extensions.
    // All remain WATCH until eligible post-pivot evidence exists.
    fibGroups:[
      {key:"first-internal-wave1",title:"FIRST SMALLER W1 UP — PROVISIONAL RESISTANCE (NOT W1 END)",
        levels:minorW3Nov9.firstInternalWaveResistance??[]},
      {key:"minor-wave3-extensions",title:"MINOR W3 UP — W2 LOW + MINOR W1 LENGTH EXTENSIONS",
        levels:minorW3Nov9.levels??[]},
    ],
    rules:["Owner working revision places Minor W2 ending price at 7305.25, but the exact Arizona timestamp remains unavailable. Minor W3 Fibonacci extensions are provisional research, not a forecast of the first smaller W1 high. Do not publish an invented pivot, confirm internal waves, or grant trading permission."]
  } : null;
  const minorResearch=currentWavelength?.degrees?.minor?.ownerMinorW2Research;
  const minorW2State=minorResearch?.version==="engine22.minorW2ResearchCardNov5.v1" && minorResearch.selectionStatus==="RESEARCH_ONLY" ? {
    degree:"minor",label:"Minor",active:true,badge:"W2 DOWN",subtitle:"Owner research working count — not production count selection",
    headline:"MINOR W1 UP COMPLETE CANDIDATE — W2 DOWN DEVELOPING",
    rows:[
      {label:"Parent",value:"INTERMEDIATE W3 UP — UNCHANGED"},
      {label:"W1 low",value:wavePrice(minorResearch.anchors.w1Low)+" — "+minorResearch.anchors.w1LowLocalTime},
      {label:"W1 high",value:wavePrice(minorResearch.anchors.w1High)+" — "+minorResearch.anchors.w1HighLocalTime},
      {label:"W2 start",value:wavePrice(minorResearch.anchors.w2Start)+" — "+minorResearch.anchors.w2StartLocalTime},
      {label:"W2 candidate",value:"~"+wavePrice(minorResearch.anchors.w2ObservedCandidateLow)+" — NOV 5, TIME UNKNOWN"},
      {label:"Current",value:"W2 DOWN — DEVELOPING / NOT CONFIRMED"},
      {label:"Next",value:"W3 UP — NOT STARTED"},
      {label:"History",value:"OLDER MINOR W5 MODEL / TOUCHES PRESERVED"},
      {label:"Authority",value:"RESEARCH CARD ONLY — LIVE MINOR SELECTION UNCHANGED"},
    ],
    levels:minorResearch.levels,
    rules:["6485.00 W1 origin: review/reference only; no automatic wave completion or trading permission."],
  } : null;
  const minuteW3Owner = v3ShadowDegrees?.minute?.ownerCorrectionState ===
    "MINUTE_W3_OWNER_CONTEXT" &&
    v3ShadowDegrees?.minute?.activeWave === "W3";
  const minuteW3State = minuteW3Owner ? {
    ...(engine22Display.degrees?.minute || {}),
    degree:"minute",
    label:"Minute",
    active:true,
    badge:"W3 UP",
    subtitle:"Tactical wave — owner W3 context",
    headline:"WAVE 3 UP — STARTED, CONFIRMATION PENDING",
    rows:[
      {label:"Current wave",value:"W3 UP — DEVELOPING"},
      {label:"Confirmation",value:"7848.50 RECLAIM / 7906.25 CONFIRM"},
      ...(engine22Display.degrees?.minute?.rows || []).filter(
        row => !/^(current wave|confirmation)$/i.test(String(row.label||""))
      ),
    ],
  } : null;
  const microAbcNov16=currentWavelength?.degrees?.micro?.ownerMicroAbcDownNov16Research;
  const microAbcNov16State=microAbcNov16?.version==="engine22.ownerMicroAbcDownNov16Research.v1" &&
    microAbcNov16.selectionStatus==="RESEARCH_ONLY" ? {
    degree:"micro",label:"Micro",active:true,badge:"C DOWN",direction:"DOWN",
    subtitle:"Owner-marked Micro ABC, November 15–16 — research only",
    headline:"MICRO A DOWN → B UP COMPLETE → C DOWN DEVELOPING / RESEARCH",
    fibTitle:"MICRO C DOWN — B HIGH MINUS A LENGTH EXTENSIONS (WATCH)",
    rows:[
      {label:"Parent",value:"SUBMINUTE C DOWN — RESEARCH"},
      {label:"A high",value:wavePrice(microAbcNov16.anchors.aHigh)+" — "+microAbcNov16.anchors.aHighLocalTime},
      {label:"A low",value:wavePrice(microAbcNov16.anchors.aLow)+" — "+microAbcNov16.anchors.aLowLocalTime},
      {label:"B high",value:wavePrice(microAbcNov16.anchors.bHigh)+" — "+microAbcNov16.anchors.bHighLocalTime},
      {label:"Wave A length",value:wavePrice(microAbcNov16.aLength)+" ES POINTS"},
      {label:"Current",value:"C DOWN / BOTTOM CANDIDATE — ENDING LOW UNCONFIRMED"},
      {label:"Bottom review",value:"7305.25 CHART LOW / RED SUPPORT-LINE REACTION — UNVERIFIED PIVOT"},
      {label:"History",value:"OLDER MICRO W5 UP AND ABC MODELS PRESERVED"},
      {label:"Fib touches",value:"AMBER WATCH → GREEN WHEN ES REACHES C LEVEL AFTER B HIGH"},
      {label:"Authority",value:"RESEARCH ONLY — CANONICAL COUNT / ENGINE 27 UNCHANGED"},
    ],
    levels:microAbcNov16.levels??[],
    rules:["Touched C-down Fibonacci levels stay green in history. The chart shows a possible 7305.25 bottom, not an owner-confirmed C completion or a validated new UP wave. Keep authorization and trading permission unchanged."],
  } : null;
  const microW3ReclassifiedNov9=currentWavelength?.degrees?.micro?.ownerMicroW3Nov9ReclassifiedResearch;
  const microW3ReclassifiedNov9State=microW3ReclassifiedNov9?.version==="engine22.ownerMicroW3Nov9ReclassifiedResearch.v1" && microW3ReclassifiedNov9.selectionStatus==="RESEARCH_ONLY" ? {
    degree:"micro",label:"Micro",active:true,badge:"W5 UP",
    subtitle:"Owner-marked Micro W4 completed; W5 upward research targets",
    headline:"MICRO W4 COMPLETE → W5 UP DEVELOPING / RESEARCH",
    fibTitle:"MICRO W5 UP — W4 LOW + W1 LENGTH EXTENSIONS (WATCH)",
    rows:[
      {label:"Parent",value:"SUBMINUTE W1 FORMING — RESEARCH"},
      {label:"W1 low",value:wavePrice(microW3ReclassifiedNov9.anchors.w1Low)+" — "+microW3ReclassifiedNov9.anchors.w1LowLocalTime},
      {label:"W1 high",value:wavePrice(microW3ReclassifiedNov9.anchors.w1High)+" — "+microW3ReclassifiedNov9.anchors.w1HighLocalTime},
      {label:"W2 low",value:wavePrice(microW3ReclassifiedNov9.anchors.w2Low)+" — "+microW3ReclassifiedNov9.anchors.w2LowLocalTime},
      {label:"W3 ending high",value:wavePrice(microW3ReclassifiedNov9.anchors.w3High)+" — "+microW3ReclassifiedNov9.anchors.w3HighLocalTime},
      {label:"W4 ending low",value:wavePrice(microW3ReclassifiedNov9.anchors.w4Low)+" — "+microW3ReclassifiedNov9.anchors.w4LowLocalTime+" — OWNER COMPLETE"},
      {label:"Current",value:"W5 UP DEVELOPING — ENDING HIGH NOT CONFIRMED"},
      {label:"History",value:"OLDER W3 UP AND W4 DOWN FIBONACCI LEVELS PRESERVED"},
      {label:"Fib touches",value:"AMBER WATCH → GREEN WHEN ES REACHES LEVEL (POST-WAVE START)"},
      {label:"Authority",value:"RESEARCH CARD ONLY — CANONICAL COUNT UNCHANGED"},
    ],
    levels:microW3ReclassifiedNov9.w5UpExtensionLevels??[],
    rules:["Owner-marked W4 low; W5 projection is WATCH only and cannot authorize execution."],
  } : null;
  const submicroW3InternalNov9=currentWavelength?.degrees?.submicro?.ownerSubmicroW3Nov9InternalResearch;
  const submicroW3InternalNov9State=submicroW3InternalNov9?.version==="engine22.ownerSubmicroW3Nov9InternalResearch.v1" && submicroW3InternalNov9.selectionStatus==="RESEARCH_ONLY" ? {
    degree:"submicro",label:"Submicro",active:true,badge:"DOWN WATCH",
    subtitle:"Downside correction — waiting for owner-confirmed W2 low before a new UP wave",
    headline:"SUBMICRO W2 DOWN — LOW NOT CONFIRMED / NEXT UP PENDING",
    fibTitle:"PREVIOUS SUBMICRO W2 FIBS — HISTORICAL OBSERVATIONS",
    rows:[
      {label:"Parent",value:"MICRO / SUBMINUTE C DOWN — RESEARCH"},
      {label:"W1 start low",value:wavePrice(submicroW3InternalNov9.anchors.w1StartLow)+" — "+submicroW3InternalNov9.anchors.w1StartLocalTime},
      {label:"W1 ending high",value:wavePrice(submicroW3InternalNov9.anchors.newW1High)+" — "+submicroW3InternalNov9.anchors.newW1HighLocalTime+" — OWNER COMPLETE"},
      {label:"W1 length",value:wavePrice(submicroW3InternalNov9.anchors.newW1Length)+" ES POINTS"},
      {label:"Current",value:"W2 DOWN / POSSIBLE BOTTOM — ENDING LOW UNCONFIRMED"},
      {label:"Bottom review",value:"7305.25 CHART LOW — AWAIT OWNER-VERIFIED AZ TIME / UP STRUCTURE"},
      {label:"Previous Fibonacci",value:(submicroW3InternalNov9.w2DownRetracementLevels??[]).filter(l=>l.status==="TOUCHED").length+" OF "+(submicroW3InternalNov9.w2DownRetracementLevels??[]).length+" RETRACEMENT LEVELS OBSERVED — HISTORICAL"},
      {label:"Next",value:"W3 UP ONLY AFTER OWNER CONFIRMS W2 LOW"},
      {label:"New UP Fibs",value:"PENDING W2 LOW — NO TARGETS INVENTED"},
      {label:"History",value:"OLDER W2 FIB TOUCHES, ABC COUNTS AND CORRECTIONS PRESERVED"},
      {label:"Authority",value:"RESEARCH ONLY — CANONICAL COUNT / ENGINE 27 UNCHANGED"},
    ],
    // Current W2 ladder has already been penetrated; don't keep showing
    // previous all-green Fib cards as active downside targets. Keep them in
    // Engine22 source/history. A future owner W2 low starts a NEW ladder.
    levels:[],
    rules:["Possible bottom is being monitored, but there is no owner-confirmed Submicro W2 low or new W3 UP. Historical W2 touches remain archived. Do not invent upward Fibonacci targets or trading permission."],
  } : null;
  const microW2Nov6=currentWavelength?.degrees?.micro?.ownerMicroW2Nov6Research;
  const microW2Nov6State=microW2Nov6?.version==="engine22.microW2Nov6Research.v1" &&
    microW2Nov6.selectionStatus==="RESEARCH_ONLY" ? {
    degree:"micro",label:"Micro",active:true,badge:"W2 DOWN",
    subtitle:"Blue W1/W2 scenario — research only",
    headline:"MICRO W1 UP COMPLETION CANDIDATE — W2 DOWN DEVELOPING",
    fibTitle:"MICRO W2 RETRACEMENT FIB LEVELS",
    rows:[
      {label:"Parent",value:"SUBMINUTE REVERSAL CANDIDATE — UNCONFIRMED"},
      {label:"W1 low",value:wavePrice(microW2Nov6.anchors.w1Low)+" — "+microW2Nov6.anchors.w1LowLocalTime},
      {label:"W1 high",value:wavePrice(microW2Nov6.anchors.w1High)+" — "+microW2Nov6.anchors.w1HighLocalTime},
      {label:"W1 range",value:"148.00 ES POINTS — OWNER ANCHORS"},
      {label:"Current",value:"W2 DOWN — DEVELOPING / NOT CONFIRMED"},
      {label:"W2 low",value:"NOT CONFIRMED"},
      {label:"Next",value:"W3 UP — NOT STARTED"},
      {label:"History",value:"PRIOR MICRO C DOWN AND FIB TOUCHES PRESERVED"},
      {label:"Authority",value:"RESEARCH CARD ONLY — LIVE MICRO SELECTION UNCHANGED"}
    ],
    levels:microW2Nov6.levels,
    rules:["7321.75 W1 origin is conventional W2 structural limit; not a broker stop."]
  } : null;
  const submicroW3Nov9=currentWavelength?.degrees?.submicro?.ownerSubmicroW3Nov9Research;
  const submicroW3Nov9State=submicroW3Nov9?.version==="engine22.submicroW3Nov9Research.v1" &&
    submicroW3Nov9.selectionStatus==="RESEARCH_ONLY" ? {
    degree:"submicro",label:"Submicro",active:true,badge:"W3 UP",
    subtitle:"Nov 9 W1/W2 owner anchors — W3 upward projection research only",
    headline:"SUBMICRO W1 UP → W2 DOWN → W3 UP CANDIDATE / NOT CONFIRMED",
    fibTitle:"SUBMICRO W3 UP — W2 LOW + W1 LENGTH FIB EXTENSIONS",
    rows:[
      {label:"Parent",value:"MICRO W2 — RESEARCH; CLASSIFICATION PROVISIONAL"},
      {label:"W1 low",value:wavePrice(submicroW3Nov9.anchors.w1Low)+" — "+submicroW3Nov9.anchors.w1LowLocalTime},
      {label:"W1 high",value:wavePrice(submicroW3Nov9.anchors.w1High)+" — "+submicroW3Nov9.anchors.w1HighLocalTime},
      {label:"W2 low",value:wavePrice(submicroW3Nov9.anchors.w2Low)+" — "+submicroW3Nov9.anchors.w2LowLocalTime},
      {label:"W1 range",value:wavePrice(submicroW3Nov9.anchors.w1Length)+" ES POINTS — OWNER ANCHORS"},
      {label:"Current",value:"W3 UP PROJECTION CANDIDATE — START NOT CONFIRMED"},
      {label:"History",value:"PRIOR SUBMICRO ABC COUNTS AND TOUCHES PRESERVED"},
      {label:"Authority",value:"RESEARCH CARD ONLY — LIVE SUBMICRO SELECTION UNCHANGED"}
    ],
    levels:submicroW3Nov9.levels,
    rules:["7324.00 W1 origin is a conventional structural review reference only; not a broker stop or trading permission."]
  } : null;
  const submicroAbcNov6=currentWavelength?.degrees?.submicro?.ownerSubmicroNov6AbcResearch;
  const submicroAbcNov6State=submicroAbcNov6?.version==="engine22.submicroNov6AbcResearch.v1" &&
    submicroAbcNov6.selectionStatus==="RESEARCH_ONLY" ? {
    degree:"submicro",label:"Submicro",active:true,badge:"C DOWN",
    subtitle:"Nov 6 ABC inside proposed Micro W2 — research only",
    headline:"SUBMICRO A-B-C DOWN — C DEVELOPING / NOT CONFIRMED",
    fibTitle:"SUBMICRO C DOWN — A-LENGTH FIB EXTENSIONS",
    rows:[
      {label:"Parent",value:"MICRO W2 DOWN — RESEARCH"},
      {label:"A high",value:wavePrice(submicroAbcNov6.anchors.aHigh)+" — "+submicroAbcNov6.anchors.aHighLocalTime},
      {label:"A low",value:wavePrice(submicroAbcNov6.anchors.aLow)+" — "+submicroAbcNov6.anchors.aLowLocalTime},
      {label:"B high",value:wavePrice(submicroAbcNov6.anchors.bHigh)+" — "+submicroAbcNov6.anchors.bHighLocalTime},
      {label:"Current",value:"C DOWN — DEVELOPING / C LOW NOT CONFIRMED"},
      {label:"C low",value:"UNKNOWN — DO NOT INFER FROM PRE-B LOW"},
      {label:"History",value:"PRIOR SUBMICRO ABC ALTERNATIVES AND TOUCHES PRESERVED"},
      {label:"Authority",value:"RESEARCH CARD ONLY — LIVE SUBMICRO SELECTION UNCHANGED"}
    ],
    levels:submicroAbcNov6.levels,
    rules:["7436.75 B high recount review only; not a confirmed invalidation or trade permission."]
  } : null;
  const newMicroC=currentWavelength?.degrees?.micro?.ownerMicroCDownOct31;
  const newMicroCActive=newMicroC?.version==="engine22.microCDownOct31OwnerWorking.v1" &&
    newMicroC.activeWave==="C" && newMicroC.direction==="DOWN";
  const newMicroCState=newMicroCActive?{
    degree:"micro",label:"Micro",active:true,badge:"C DOWN — DEVELOPING",
    subtitle:"Owner working ABC inside Subminute C",
    headline:"MICRO C DOWN — A AND B OWNER-MARKED COMPLETE; C DEVELOPING",
    rows:[
      {label:"Parent",value:"SUBMINUTE C DOWN — DEVELOPING"},
      {label:"A high",value:"7810.00 — OCT 21, 11 AM AZ"},
      {label:"A low",value:"7663.25 — OCT 26, 3 AM AZ"},
      {label:"B high",value:"7814.75 — OCT 28, 1 PM AZ"},
      {label:"Current",value:"C DOWN — COMPLETION UNCONFIRMED"},
      {label:"History",value:"PRIOR MICRO W4 PRESERVED"}
    ],levels:newMicroC.levels||[],ownerReviewZone:{price:7814.75},rules:[],
  }:null;
  // Owner-approved Submicro comparison. Neither scenario is a confirmed wave ending.
  const submicroCompare=currentWavelength?.degrees?.submicro?.submicroCompare;
  const submicroCompareActive=submicroCompare?.version==="engine22.submicroCompareNov1.v1" &&
    submicroCompare?.parentWave==="C";
  const submicroCompareState=submicroCompareActive?{
    degree:"submicro",label:"Submicro",active:true,badge:"TWO OPTIONS — UNCONFIRMED",
    subtitle:"Two owner working alternatives inside Micro C DOWN",
    headline:"SUBMICRO — COMPARE ABC C DOWN VS A DOWN ENDING",
    rows:[
      {label:"Parent",value:"MICRO C DOWN — DEVELOPING"},
      {label:"Option 1",value:"ABC DOWN — A/B OWNER-MARKED COMPLETE; C DEVELOPING"},
      {label:"Option 1 anchors",value:"A 7819.50 → 7664.50; B 7696.00"},
      {label:"Option 2",value:"A DOWN ENDING CANDIDATE AT 7558.25"},
      {label:"Option 2 next",value:"B UP POSSIBLE — NOT CONFIRMED OR STARTED"},
      {label:"History",value:"PRIOR SUBMICRO A DOWN MODEL PRESERVED"},
    ],
    fibGroups:[
      {key:"abc",title:"OPTION 1 — C DOWN FIBONACCI",levels:submicroCompare.option1?.levels||[]},
      {key:"aonly",title:"OPTION 2 — POSSIBLE B UP RETRACEMENTS",levels:submicroCompare.option2?.levels||[]},
    ],
    ownerReviewZone:{price:7696.00},
    levels:[],rules:[],
  }:null;
  const nov2Submicro=currentWavelength?.degrees?.submicro?.ownerSubmicroCDownNov2;
  const nov2SubmicroActive=nov2Submicro?.version==="engine22.submicroCDownNov2OwnerWorking.v1" &&
    nov2Submicro.activeWave==="C" && nov2Submicro.direction==="DOWN";
  const nov2SubmicroState=nov2SubmicroActive?{
    degree:"submicro",label:"Submicro",active:true,badge:"C DOWN — DEVELOPING",
    subtitle:"Owner working ABC inside Micro C DOWN",
    headline:"SUBMICRO C DOWN — A AND B OWNER-MARKED COMPLETE; C DEVELOPING",
    rows:[
      {label:"Parent",value:"MICRO C DOWN — DEVELOPING"},
      {label:"A high",value:"7819.50"},
      {label:"A low",value:"7664.50"},
      {label:"B high",value:"7692.00 — NOV 2, 8 AM AZ"},
      {label:"Current",value:"C DOWN — COMPLETION NOT CONFIRMED"},
      {label:"History",value:"PRIOR TWO SUBMICRO ALTERNATIVES PRESERVED"}
    ],levels:nov2Submicro.levels||[],ownerReviewZone:{price:7692.00},rules:[],
  }:null;
  const subminuteW3Levels = currentWavelength?.degrees?.subminute
    ?.fibAnchorStatus === "OWNER_COORDINATES_CONFIRMED_PRICE_BASIS_PENDING" &&
    Array.isArray(currentWavelength?.degrees?.subminute?.levels)
      ? currentWavelength.degrees.subminute.levels : [];
  const subNov5=currentWavelength?.degrees?.subminute?.ownerSubminuteNov5AbcResearch;
  const subNov5State=subNov5?.version==="engine22.subminuteNov5AbcResearch.v1" &&
    subNov5.selectionStatus==="RESEARCH_ONLY" ? {
    degree:"subminute",label:"Subminute",active:true,badge:"C DOWN",
    subtitle:"Nov 5 internal ABC inside Minute C — research only",
    headline:"SUBMINUTE A-B-C DOWN — C DEVELOPING / COMPLETION UNCONFIRMED",
    fibTitle:"SUBMINUTE C DOWN — A-LENGTH FIB EXTENSIONS",
    rows:[
      {label:"Parent",value:"MINUTE C DOWN — RESEARCH"},
      {label:"A high",value:wavePrice(subNov5.anchors.aHigh)+" — "+subNov5.anchors.aHighLocalTime},
      {label:"A low",value:wavePrice(subNov5.anchors.aLow)+" — "+subNov5.anchors.aLowLocalTime},
      {label:"B high",value:wavePrice(subNov5.anchors.bHigh)+" — "+subNov5.anchors.bHighLocalTime},
      {label:"C reference",value:wavePrice(subNov5.anchors.observedLowReference)+" — "+subNov5.anchors.observedLowLocalTime+" (OWNER CHART; NOT C END)"},
      {label:"Current",value:"C DOWN — DEVELOPING / NOT CONFIRMED"},
      {label:"History",value:"OLDER SUBMINUTE C WICK/BODY & D MODELS PRESERVED"},
      {label:"Review",value:"A LOW TIME AND INTERNAL MOTIVE SUBDIVISIONS UNVERIFIED"},
      {label:"Authority",value:"RESEARCH CARD ONLY — LIVE SUBMINUTE SELECTION UNCHANGED"}
    ],
    levels:subNov5.levels,
    rules:["7542.00 B high: recount review only; not an approved hard invalidation or trade permission."],
  } : null;
  const proposedSubminuteC = currentWavelength?.degrees?.subminute?.ownerSubminuteCDownOct31;
  const proposedSubminuteCReady = proposedSubminuteC?.version === "engine22.subminuteCDownOct31OwnerWorking.v1" &&
    proposedSubminuteC?.activeWave === "C" && proposedSubminuteC?.direction === "DOWN" &&
    proposedSubminuteC?.parentWave === "W2";
  const proposedSubminuteCState = proposedSubminuteCReady ? {
    degree:"subminute",label:"Subminute",active:true,badge:"C DOWN — DEVELOPING",
    subtitle:"Owner working C DOWN inside Minute W2 • unconfirmed completion",
    headline:"SUBMINUTE C DOWN — A / B OWNER-MARKED COMPLETE; C DEVELOPING",
    rows:[
      {label:"Parent",value:"MINUTE W2 — NOT COMPLETE"},
      {label:"A high",value:"7901.00 — AUG 14 2026"},
      {label:"A wick low",value:"7558.75 — SEP 16 2026"},
      {label:"A body reference",value:"7617.50 — ALTERNATIVE RESEARCH"},
      {label:"B high",value:"7895.00 — OCT 6 2026"},
      {label:"Current",value:"C DOWN — DEVELOPING / COMPLETION NOT CONFIRMED"},
      {label:"Fibonacci",value:"WICK PRIMARY + BODY ALTERNATIVE; PRICE TOUCH REQUIRES EVIDENCE"},
      {label:"Wave history",value:"PREVIOUS D UP MODEL PRESERVED"},
    ],
    fibGroups:[
      {key:"wick",title:"SUBMINUTE C DOWN — WICK FIBS",levels:proposedSubminuteC.fibReferences?.wick?.levels || []},
      {key:"body",title:"SUBMINUTE C DOWN — BODY FIBS (ALTERNATIVE)",levels:proposedSubminuteC.fibReferences?.body?.levels || []},
    ],
    ownerReviewZone:{price:7895.00},
    levels:[],rules:[],
  } : null;
  const subminuteDUp = currentWavelength?.degrees?.subminute?.ownerCurrentDUp;
  const subminuteDUpActive = subminuteDUp?.version === "engine22.subminuteDUpOwnerWorking.v1" &&
    subminuteDUp?.activeWave === "D" && subminuteDUp?.direction === "UP" &&
    subminuteDUp?.parentWave === "W2" && subminuteDUp?.minuteW3Started === false &&
    minuteW2Watch;
  const subminuteDUpState = subminuteDUpActive ? {
    degree:"subminute",label:"Subminute",
    subtitle:"Owner working D UP inside unfinished Minute W2",
    active:true,badge:"D UP CANDIDATE",
    headline:"SUBMINUTE D UP — DEVELOPING / MINUTE W2 NOT COMPLETE",
    rows:[
      {label:"Parent",value:"MINUTE W2 — COMPLEX CORRECTION NOT COMPLETE"},
      {label:"Current",value:"D UP — OWNER WORKING CANDIDATE / UNCONFIRMED"},
      {label:"Prior C low",value:wavePrice(subminuteDUp.proposedPriorC?.endingPrice)},
      {label:"C low time",value:"OCT 23 2026, 7:00 AM ARIZONA — OWNER REFERENCE"},
      {label:"Prior C status",value:"ENDING NOMINATED — NOT STRUCTURALLY VERIFIED"},
      {label:"Structure",value:"ABCDE TRIANGLE CANDIDATE — UNCONFIRMED"},
      {label:"Next",value:"E DOWN POSSIBLE — NOT STARTED"},
      {label:"History",value:"PRIOR C DOWN FIB LEVELS AND OLD SUBMINUTE W3 PRESERVED"},
      {label:"Minute W3",value:"NOT STARTED"},
      {label:"D Fibonacci basis",value:"B HIGH 7897.50 → C LOW 7648.50 / PROVISIONAL"},
      {label:"D completion watch",value:"7865.00–7875.00 — WATCH ONLY / NOT CONFIRMED"},
    ],
    levels:Array.isArray(subminuteDUp.levels)?subminuteDUp.levels:[],
    rules:[],
  } : null;
  const subminuteCDown = currentWavelength?.degrees?.subminute?.ownerCurrentCDown;
  const subminuteCDownActive = subminuteCDown?.version === "engine22.subminuteCurrentCDownReference.v1" &&
    largerCDownWatch && Array.isArray(largerCDown?.levels);
  const subminuteCDownState = subminuteCDownActive ? {
    degree:"subminute",label:"Subminute",
    subtitle:"Current corrective leg of unfinished Minute W2",
    active:true,badge:"C DOWN WATCH",
    headline:"SUBMINUTE C DOWN — DEVELOPING / MINUTE W2 ABCDE WATCH",
    rows:[
      {label:"Parent",value:"MINUTE W2 — COMPLEX CORRECTION NOT COMPLETE"},
      {label:"Current",value:"C DOWN — PROVISIONAL WORKING LEG / NOT CONFIRMED"},
      {label:"A high",value:wavePrice(largerCDown.anchors.aHigh)},
      {label:"A low",value:wavePrice(largerCDown.anchors.aLow)},
      {label:"B high",value:wavePrice(largerCDown.anchors.bHigh)},
      {label:"Structure",value:"ABC OR ABCDE — C LEG DEVELOPING; D/E NOT CONFIRMED"},
      {label:"Degree",value:"PROVISIONAL PLACEMENT — OWNER WORKING INTERPRETATION"},
      {label:"History",value:"OLDER SUBMINUTE W3 PROJECTION PRESERVED"},
    ],
    levels:largerCDown.levels,
    rules:[],
  } : null;
  const subminuteW3State = {
    degree:"subminute",label:"Subminute",subtitle:parentMinuteW2 ? "Larger internal swings of Minute W2" : "Owner-locked W3 projection",
    active:true,
    badge:parentMinuteW2 ? "ABCDE WATCH" : "W3 UP WATCH",
    headline:parentMinuteW2
      ? "SUBMINUTE ABC UP — BUILDING MINUTE D"
      : "SUBMINUTE W3 — PRIOR C COMPLETION (OWNER ASSESSMENT)",
    rows:[
      {label:"Prior Wave C",value:"COMPLETE — OWNER WORKING COUNT; NOT CANDLE-CONFIRMED"},
      {label:"W1 Low",value:"7616.25"},
      {label:"W1 High",value:"7847.00"},
      {label:"W2 Low",value:"7673.25"},
      ...(parentMinuteW2 ? [{label:"Old Fib Model",value:"HISTORICAL SUBMINUTE W3 PROJECTION — NOT CURRENT COUNT"}] : []),
      ...(parentMinuteW2 ? [{label:"Current ABC",value:"ABC UP — DEVELOPING INSIDE MINUTE D; A CANDIDATE / B,C PENDING"}] : []),
      ...parentReviewRow("subminute"),
      {label:"Touches",value:"WATCH — CANDLE VERIFICATION PENDING"},
    ],
    levels:subminuteW3Levels,rules:[],
  };
  return (
    <div
      style={{
        marginTop: 10,
        border: "1px solid #1f2937",
        borderRadius: 14,
        padding: 10,
        background: "#080d14",
        display: "flex",
        flexDirection: "column",
        gap: 8,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 8,
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        <div
          style={{
            fontWeight: 1000,
            fontSize: FS.title,
            color: "#e5e7eb",
          }}
        >
          Engine 22 Wave Degrees
        </div>

        <div
          style={{
            color: "#9ca3af",
            fontSize: FS.tiny,
            fontWeight: 900,
          }}
        >
          Structural display only — no execution permission
        </div>
      </div>

      {ownerNov23Research ? (
        <div role="note" data-testid="engine22-nov23-consolidation-context"
          style={{border:"1px solid #9a7415",borderRadius:10,background:"#231b0a",padding:"9px 12px",color:"#fcd34d",fontSize:12,lineHeight:1.45}}>
          <strong>OWNER RESEARCH — {ownerNov23Research.observedOn} (NOT LIVE) · MICRO UP CANDIDATE / SUBMICRO UNRESOLVED</strong>
          <div>Screenshot observation: ES {wavePrice(ownerNov23Research.consolidation.priceAtScreenshot)} inside ~{ownerNov23Research.consolidation.observedBand?.join("–")}; 7,313.25 prior rally high; ~7,240 lower reference. These are not confirmed pivots, trading zones or live signals.</div>
          <div>Engine 6 research advisory: Micro W1 UP is a candidate only; Submicro may be internal W4 or starting Micro W2 DOWN. Old published counts below can differ until a verified owner-authorized wave revision.</div>
          <div>Primary W4 owner-marked at 6,899; W5 UP proposed. No execution authority, no new Fibonacci completion or green touch evidence.</div>
        </div>
      ) : null}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${columnCount}, minmax(180px,1fr))`,
          overflowX: "auto",
          gap: 8,
        }}
      >
        {degreeOrder.map((degree) => (
          <Engine22DegreeCard
            key={degree}
            degree={degree}
            state={degree === "minor" && clearedMinorState ? clearedMinorState :
              degree === "minute" && clearedMinuteState ? clearedMinuteState :
              degree === "subminute" && clearedSubminuteState ? clearedSubminuteState :
              degree === "micro" && nov29MicroState ? nov29MicroState :
              degree === "submicro" && nov29SubmicroState ? nov29SubmicroState :
              degree === "micro" && recountedMicroState ? recountedMicroState :
              degree === "submicro" && recountedSubmicroState ? recountedSubmicroState :
              degree === "primary" && primaryW5OwnerState ? primaryW5OwnerState :
              degree === "intermediate" && intermediateW1OwnerState ? intermediateW1OwnerState :
              degree === "micro" && microW1RoadmapState ? microW1RoadmapState :
              degree === "micro" && nov23MicroState ? nov23MicroState :
              degree === "submicro" && nov23SubmicroState ? nov23SubmicroState :
              degree === "submicro" && submicroW3InternalNov9State ? submicroW3InternalNov9State :
              degree === "micro" && microAbcNov16State ? microAbcNov16State :
              degree === "micro" && microW3ReclassifiedNov9State ? microW3ReclassifiedNov9State :
              degree === "submicro" && submicroW3Nov9State ? submicroW3Nov9State :
              degree === "submicro" && submicroAbcNov6State ? submicroAbcNov6State :
              degree === "micro" && microW2Nov6State ? microW2Nov6State :
              degree === "submicro" && nov2SubmicroActive ? nov2SubmicroState :
              degree === "submicro" && submicroCompareActive ? submicroCompareState :
              degree === "micro" && newMicroCActive ? newMicroCState :
              degree === "micro" && microW4Active ? microW4State :
              degree === "submicro" && submicroCorrectionAActive ? submicroCorrectionAState :
              degree === "micro" && microW3OwnerActive ? microW3OwnerState :
              degree === "micro" && microCDownActive ? microCDownState :
              degree === "micro" && microBActive ? microBState :
              degree === "submicro" && submicroFiveUpActive ? submicroFiveUpState :
              degree === "submicro" && submicroCActive ? submicroCState :
              degree === "submicro" && submicroAActive ? submicroAState :
              degree === "micro" && microAbcActive ? microAbcState :
              degree === "micro" && microW3Levels.length ? microW3State :
              degree === "subminute" && subminuteAbcNov16State ? subminuteAbcNov16State :
              degree === "subminute" && subminuteW1Nov9State ? subminuteW1Nov9State :
              degree === "subminute" && subNov5State ? subNov5State :
              degree === "subminute" && proposedSubminuteCReady ? proposedSubminuteCState :
              degree === "subminute" && subminuteDUpActive ? subminuteDUpState :
              degree === "subminute" && subminuteCDownActive ? subminuteCDownState :
              degree === "subminute" && subminuteW3Levels.length ? subminuteW3State :
              degree === "submicro" && submicroAbcActive ? submicroAbcState :
              degree === "submicro" ? submicroState :
              degree === "micro" && microW2 ? microW2State :
              degree === "subminute" && subminuteW3 ? subminuteW3State :
              degree === "minute" && minuteW1Nov9State ? minuteW1Nov9State :
              degree === "minute" && minuteABCState ? minuteABCState :
              degree === "minute" && minuteW2Watch ? minuteW2State :
              degree === "minor" && minorW3Nov9State ? minorW3Nov9State :
              degree === "minor" && minorW2State ? minorW2State :
              degree === "minor" && minorW5State ? minorW5State :
              degree === "minute" && minuteW3Owner ? minuteW3State :
              engine22Display.degrees?.[degree] || {
                degree,label:degree,active:false,
                headline:`${String(degree).toUpperCase()} structure not published.`,
                rows:[],levels:[],rules:[],
              }}
            v3Shadow={degree === "submicro" && submicroW3InternalNov9State ? null :
              degree === "micro" && microAbcNov16State ? null :
              degree === "micro" && microW3ReclassifiedNov9State ? null :
              degree === "submicro" && submicroAbcNov6State ? null :
              degree === "micro" && microW2Nov6State ? null :
              degree === "submicro" && submicroABC ? null :
              degree === "micro" && microW3Levels.length ? null :
              degree === "subminute" && subminuteAbcNov16State ? null :
              degree === "subminute" && subminuteW1Nov9State ? null :
              degree === "minute" && minuteW1Nov9State ? null :
              degree === "subminute" && subminuteW3Levels.length ? null :
              degree === "minute" && (minuteABCState || minuteW2Watch) ? null :
              degree === "minor" && (minorW3Nov9State || minorW2State) ? null :
              degree === "submicro" ? ownerSubmicro :
              degree === "micro" ? ownerMicro :
              degree === "subminute" && subNov5State ? null :
              degree === "subminute" ? ownerSubminute :
              v3ShadowDegrees?.[degree] || null}
            wavelength={currentWavelength}
            higherDegreeBearishProtection={higherDegreeBearishProtection}
            sevenDegreeInvalidations={sevenDegreeInvalidations}
            waveDegreeOverride={["submicro","micro","subminute"].includes(degree) || (degree === "minute" && (minuteW1Nov9State || minuteABCState || minuteW2Watch)) || (degree === "minor" && (minorW3Nov9State || minorW2State)) ? null : undefined}
            legacyMicroWidgets={degree === "micro" && !microW2 && !microW2Nov6State}
            microW2W3TransitionFibs={microW2W3TransitionFibs}
            microMidlineConfluence={microMidlineConfluence}
            microPositionContext={microPositionContext}
            microW3TouchW4Shadow={degree === "micro" && !microW2 ? microW3TouchW4Shadow : null}
          />
        ))}
      </div>
    </div>
  );
}
