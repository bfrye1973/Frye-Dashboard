// Engine 2F: read-only, owner-authorized ES Fibonacci display adapter.
// No Fibonacci math, model selection heuristics, or trading authority.
// The backend authorized selection owns current model identity and price updates.
const DEGREES = ["primary", "intermediate", "minor", "minute", "subminute", "micro", "submicro"];

// W5 UP (owner 12/02): W5 targets, W3-high minimum (truncation line) and cap lines use their own colors.
// Owner 12/03: W5 inner retrace lines (inner 2 / inner 4 levels, inner-3 targets, inner-4 hard limit).
const LINE_COLORS = { HARD_FLOOR: "#ef4444", INVALIDATION: "#f97316", TRUNCATION_LINE: "#facc15", CAP: "#a78bfa",
  INNER_RETRACE: "#38bdf8", INNER_TARGET: "#34d399", INNER_HARD_LIMIT: "#ef4444", CONFIRM: "#22c55e" };
// Owner recount 12/06: CONFIRM = the Minute (iv) end confirms on a 10m close above this line (B), on the Submicro C-targets card.
const LINE_KINDS = ["C_TARGET", "HARD_FLOOR", "INVALIDATION", "W5_TARGET", "TRUNCATION_LINE", "CAP", "INNER_RETRACE", "INNER_TARGET", "INNER_HARD_LIMIT", "CONFIRM"];
const tickPrice = v => typeof v === "number" && Number.isFinite(v) && v > 0 && Math.abs(v * 4 - Math.round(v * 4)) < 1e-8;
// Validated read of the Engine 22 Submicro level lines (fails closed: null).
export function engine22FlatLevelLines(packet) {
  if (!packet || packet.schema !== "engine22.workingWaveNodes.v1" || packet.authority !== "ENGINE22" || packet.available !== true ||
      packet.readOnly !== true || packet.noExecution !== true || packet.ownerCountPromotion !== false) return null;
  const section = packet.degrees?.submicro;
  const lines = Array.isArray(section?.levelLines) ? section.levelLines : [];
  const ok = lines.filter(l => l && l.displayOnly === true && l.noExecution === true && tickPrice(l.price) &&
    typeof l.label === "string" && l.label && LINE_KINDS.includes(l.kind));
  if (!ok.length) return null;
  const model = (section.models || []).find(m => Array.isArray(m?.levelLines) && m.levelLines.length);
  return {
    ...(ok.some(l => l.kind === "W5_TARGET") ? { activeWave: "W5", direction: "UP" } : {}),
    label: typeof section.levelLinesLabel === "string" ? section.levelLinesLabel : null,
    modelVersion: model?.modelVersion ?? null,
    levels: ok.map(l => ({ ratio: l.label, price: l.price, status: l.status === "TOUCHED" ? "TOUCHED" : "WATCH", kind: l.kind,
      ...(l.kind.startsWith("INNER_") && (l.pivotSource === "OWNER" || l.pivotSource === "AUTO") ? { pivotSource: l.pivotSource } : {}),
      // An inner level closed through (BROKEN) was reached: drawn as touched and flagged broken.
      ...(l.kind.startsWith("INNER_") && l.status === "BROKEN" ? { status: "TOUCHED", broken: true } : {}),
      ...(LINE_COLORS[l.kind] ? { color: LINE_COLORS[l.kind] } : {}) })),
  };
}

export function normalizeEngine22FibPacket(strategy, scenarioSelections = {}) {
  const authorized = strategy?.authorizedWorkingStructure;
  const valid = authorized?.schema === "engine22.authorizedWorkingStructure.v1" &&
    authorized?.mode === "READ_ONLY" && authorized?.noExecution === true &&
    Number.isInteger(authorized?.publicationRevision);
  const degrees = {};
  for (const degree of DEGREES) {
    const d = valid ? authorized?.degrees?.[degree] : null;
    let levels = d?.available === true && Array.isArray(d.levels)
      ? d.levels.map((level, i) => ({
          ratio: String(level?.label ?? level?.ratio ?? level?.key ?? i + 1),
          price: Number(level?.price),
          status: level?.status ?? null,
        })).filter(level => Number.isFinite(level.price) && level.price > 0)
      : [];
    // The owner-approved Submicro selection explicitly contains TWO alternatives.
    // Keep their labels and prices distinct; never combine them into one wave count.
    if (degree === "submicro" && valid && d?.available === true &&
        d?.sourcePath === "currentWavelength.degrees.submicro.submicroCompare" &&
        d?.modelVersion === "engine22.submicroCompareNov1.v1") {
      const selected = strategy?.currentWavelength?.degrees?.submicro?.submicroCompare;
      if (selected?.version === d.modelVersion &&
          selected?.activeWave === d.activeWave &&
          selected?.direction === d.direction) {
        const choice = scenarioSelections.submicro || "option1";
        levels = (choice === "both" ? ["option1","option2"] : [choice]).flatMap(option => {
          const group = selected[option];
          return Array.isArray(group?.levels) ? group.levels.map((level,i)=>({
            ratio: `${option.toUpperCase()} ${String(level?.label ?? level?.ratio ?? i+1)}`,
            price: Number(level?.price),
            status: level?.status ?? null,
          })).filter(level=>Number.isFinite(level.price)&&level.price>0) : [];
        });
      }
    }
    if (degree === "subminute" && valid && d?.available === true &&
        d?.sourcePath === "currentWavelength.degrees.subminute.ownerSubminuteCDownOct31" &&
        d?.modelVersion === "engine22.subminuteCDownOct31OwnerWorking.v1") {
      const model = strategy?.currentWavelength?.degrees?.subminute?.ownerSubminuteCDownOct31;
      if (model?.version === d.modelVersion && model?.activeWave === d.activeWave &&
          model?.direction === d.direction) {
        const choice = scenarioSelections.subminute || "wick";
        levels = (choice === "both" ? ["wick","body"] : [choice]).flatMap(method => {
          const group = model.fibReferences?.[method];
          return Array.isArray(group?.levels) ? group.levels.map((level,i)=>({
            ratio: method.toUpperCase() + " " + String(level?.label ?? level?.ratio ?? i+1),
            price: Number(level?.price), status: level?.status ?? null
          })).filter(level=>Number.isFinite(level.price)&&level.price>0) : [];
        });
      }
    }
    // Engine22's Nov 10 research Fib projections accompany the current
    // workingWaveNodes chart snapshot, while authorizedWorkingStructure may
    // still identify an older canonical count. These are WATCH display-only
    // projections, never replacement approvals or broker signals.
    if(valid && (degree==="micro"||degree==="submicro")){
      const current=strategy?.currentWavelength?.degrees?.[degree];
      const model=degree==="micro"
        ?current?.ownerMicroW3Nov9ReclassifiedResearch
        :current?.ownerSubmicroW3Nov9InternalResearch;
      const expected=degree==="micro"
        ?"engine22.ownerMicroW3Nov9ReclassifiedResearch.v1"
        :"engine22.ownerSubmicroW3Nov9InternalResearch.v1";
      const sourceLevels=degree==="micro"
        ?model?.w4RetracementLevels:model?.cDownExtensionLevels;
      const sourceAnchors=model?.anchors;
      const sourceKeys=degree==="micro"
        ?["w2Low","w3High"]:["aHigh","aLow","bHigh"];
      const validAnchors=sourceKeys.every(key=>Number.isFinite(sourceAnchors?.[key])&&
        sourceAnchors[key]>0&&Math.abs(sourceAnchors[key]*4-Math.round(sourceAnchors[key]*4))<1e-8);
      if(model?.version===expected&&model?.degree===degree&&
         model?.selectionStatus==="RESEARCH_ONLY"&&validAnchors&&
         Array.isArray(sourceLevels)&&sourceLevels.length===6&&
         sourceLevels.every(l=>l?.status==="WATCH"&&l?.provisional===true&&
           Number.isFinite(l?.price)&&l.price>0&&
           Number.isFinite(l?.ratio)&&
           (degree==="micro"?l.levelType==="MICRO_W4_DOWN_RETRACEMENT_RESEARCH":
              l.levelType==="SUBMICRO_C_DOWN_EXTENSION_RESEARCH"))){
        levels=sourceLevels.map(l=>({
          ratio:String(l.label??l.ratio),price:l.price,
          status:"WATCH",provisional:true,
        }));
      }
    }
    // A17 (owner 2026-12-02): the active Submicro C leg of the owner-chosen W4 flat, published by Engine 22
    // in workingWaveNodes (levelLines: C targets, hard floor, flat invalid). Display only; replaces the
    // older Submicro selection lines while it is published.
    const flatLines = degree === "submicro" ? engine22FlatLevelLines(strategy?.workingWaveNodes) : null;
    if (flatLines) {
      degrees[degree] = { degree, available: true, sourcePath: "workingWaveNodes.degrees.submicro.levelLines",
        modelVersion: flatLines.modelVersion, activeWave: flatLines.activeWave ?? "W4", direction: flatLines.direction ?? "DOWN", label: flatLines.label, levels: flatLines.levels };
      continue;
    }
    degrees[degree] = {
      degree, available: Boolean(valid && levels.length > 0),
      sourcePath: d?.sourcePath ?? null,
      modelVersion: d?.modelVersion ?? null,
      activeWave: d?.activeWave ?? null,
      direction: d?.direction ?? null,
      levels,
    };
  }
  return { schema: "engine2f.fibDisplay.v1", publicationRevision: valid ? authorized.publicationRevision : null, degrees };
}
