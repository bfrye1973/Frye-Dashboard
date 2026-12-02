// Engine 22 A15 FE (owner 2026-12-02): Submicro W4 dual scenario shown as two boxes only.
// "Option A: A finished give me fibs for wave B up. Option B: wave 4 finish give wave 5 fibs."
// Synthetic fixtures only.
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import Engine22MarketStructureCard from "./Engine22MarketStructureCard";

const touched=(key,ratio,price)=>({key,ratio,label:ratio.toFixed(3),price,status:"TOUCHED",levelType:"W4_B_UP_RETRACEMENT_OF_A",
  touchEvidenceAvailable:true,touchEvidenceType:"ES_10M_COMPLETED_OHLC",touchEvidence:{verified:true},touchedAt:"2026-12-02T12:00:00.000Z"});
const watch=(key,ratio,price,basis)=>({key,ratio,label:ratio.toFixed(3),price,status:"WATCH",levelType:"W5_UP_PROJECTION_"+basis+"_LENGTH",basis,touchedAt:null});
const w4lv=(key,ratio,price)=>({key,ratio,label:ratio.toFixed(3),price,status:"WATCH",levelType:"W4_DOWN_RETRACEMENT_DEVELOPING"});

export const scenariosFixture=(shape="snapshot")=>({
  label:"SCENARIO — owner-confirmed point; research only, never trade permission, not a probability",
  labelStatus:"DUAL_SCENARIO_OWNER_TO_DECIDE",ownerChosenScenario:null,
  ownerPoint:{price:7380.5,dateAz:"2026-12-02",timeAz:"00:10"},
  decider:{status:"UNDECIDED",rules:[{id:"CLOSE_BELOW_W4_FIRST_LOW",price:7380.5,rule:"10m close below 7380.50 -> scenario 1 (C leg)"}],events:[]},
  w4AbcBuilding:{scenario:"W4_ABC_BUILDING",status:"OPEN",waveA:{high:7428.25,low:7380.5,length:47.75},
    bUpLevels:[touched("b0900",.9,7423.5),touched("b0382",.382,7398.75),touched("b0500",.5,7404.5),touched("b0618",.618,7410),touched("b0786",.786,7418)],
    bCeiling:{price:7428.25,label:"1.000 = W3 high 7428.25: B cannot exceed it",killRule:"W3_EXTENDING"},
    bHigh:{price:7423.75,locked:false},
    cTargets:{status:"B_HIGH_CONFIRMED",levels:[{key:"c1272",ratio:1.272,label:"1.272",price:7363,status:"WATCH"}]}},
  w4CompleteW5Up:{scenario:"W4_COMPLETE_W5_UP",status:"OPEN",w4Low:7380.5,
    w5Levels:[watch("w3x0382",.382,7458.75,"W3"),watch("w3x0500",.5,7483,"W3"),watch("w3x0618",.618,7507,"W3"),watch("w1x0382",.382,7508.5,"W1"),watch("w1x0500",.5,7548.25,"W1")],
    ...(shape==="snapshot"?{cap:{below:7585.25},minimum:{above:7428.25}}:{capBelow:7585.25,minimumAbove:7428.25})},
  noExecution:true,noPermissionCreated:true,notProbabilities:true,
});
export const submicroW4=(extra={})=>({degree:"submicro",activeWave:"W4",direction:"DOWN",stage:"W4_DOWN_DEVELOPING",
  headline:"SUBMICRO W4 DOWN — W3 COMPLETE AT 7428.25 (OWNER 12/01)",parentLabel:"Micro W3",
  w1:{low:{price:7005.25,dateAz:"2026-11-25",timeAz:"09:30"},high:{price:7340.5,dateAz:"2026-11-27",timeAz:"01:50"},length:335.25},
  w2Low:{price:7223.5,dateAz:"2026-11-27",timeAz:"08:00"},w3High:{price:7428.25,dateAz:"2026-12-01",timeAz:"13:45"},
  w3:{origin:7223.5,high:7428.25,length:204.75},w3CompletedOwnerDecisionDate:"2026-12-01",
  levels:[w4lv("r236",.236,7380),w4lv("r382",.382,7350),w4lv("r500",.5,7326)],
  hardFloor:{price:7340.5,label:"W1 high: W4 must not close below"},countBreakZone:{atOrBelow:7340.5,label:"BELOW W1 HIGH: COUNT BREAK ZONE"},
  next:{label:"Owner decides: W4 ABC building (C below 7380.50) or W4 done (W5 up)",levels:[]},
  w3History:{collapsed:true,levels:[{key:"e382",ratio:.382,label:"0.382",price:7351.5,status:"WATCH"}],retracementLevels:[]},
  transitionState:"CURRENT",ownerCountStatus:"CURRENT",watching:true,watchStatus:"WATCHING",watchLabel:"KILL RULE ARMED",
  armedRules:[{rule:"10m close above 7428.25",alternateType:"W3_EXTENDING",alternateLabel:"W3 not complete: extending"}],
  noExecution:true,noPermissionCreated:true,...extra});
const nov29=s=>({schema:"engine22.ownerNov29LowerDegreeResearch.v1",noExecution:true,noPermissionCreated:true,submicro:s});
export const cardMarkup=(s,price=7412)=>renderToStaticMarkup(<Engine22MarketStructureCard engine22Display={{version:"engine22Display.v1",degreeOrder:["submicro"],
  degrees:{submicro:{label:"submicro",headline:"OLD",levels:[],rows:[]}}}}
  currentWavelength={{ownerNov29LowerDegree:nov29(s),degrees:{},currentPrice:price}}/>);
const withScenarios=(shape="snapshot",extra={})=>submicroW4({scenarios:scenariosFixture(shape),
  w4FirstLow:{price:7380.5,dateAz:"2026-12-02",timeAz:"00:10",labelStatus:"DUAL_SCENARIO_OWNER_TO_DECIDE"},...extra});

test("scenarios present: Option A (wave B up fibs + 1.0 ceiling) and Option B (W5 fibs, must top / cap)",()=>{
  for(const shape of ["snapshot","waveReadInputs"]){
    const view=cardMarkup(withScenarios(shape));
    const up=view.toUpperCase();
    expect(up).toContain("OPTION A — W4 WAVE A FINISHED (7380.50) · WAVE B UP FIBS");
    expect(up).toContain("OPTION B — W4 FINISHED (7380.50) · WAVE 5 FIBS");
    // Option A tiles in ratio order, then the 1.0 ceiling tile.
    const a=view.indexOf("OPTION A —"),b=view.indexOf("OPTION B —");
    const order=["7398.75","7404.50","7410.00","7418.00","7423.50","7428.25"].map(p=>view.indexOf(p,a));
    order.forEach(i=>{expect(i).toBeGreaterThan(a);expect(i).toBeLessThan(b);});
    order.slice(1).forEach((i,k)=>expect(i).toBeGreaterThan(order[k]));
    for(const r of ["0.382","0.500","0.618","0.786","0.900","1.000"]) expect(view.slice(a,b)).toContain(r);
    expect(up.slice(a,b)).toContain("W3 HIGH: B CANNOT EXCEED");
    expect(up.slice(a,b).split("TOUCHED · ES PRICE").length-1).toBe(5);
    // One touch line per option tile (no duplicate VERIFIED line).
    expect(up.slice(a,b)).not.toContain("TOUCHED · VERIFIED");
    // Option B tiles labelled by basis, all WATCH, plus the must-top / cap line.
    const sb=view.slice(b);
    for(const t of ["0.382 × W3","0.500 × W3","0.618 × W3","0.382 × W1","0.500 × W1","7458.75","7483.00","7507.00","7508.50","7548.25",
      "Must top 7428.25 · Cap below 7585.25"]) expect(sb).toContain(t);
    // Nothing else from the scenario block: no C targets, no decider panel.
    expect(view).not.toContain("7363.00");
    expect(up).not.toContain("UNDECIDED");
    expect(up).not.toContain("CLOSE_BELOW_W4_FIRST_LOW");
    // W4 retracement map folded closed (data kept), after the two options; history and invalidation box kept.
    const det=view.indexOf("<details");
    expect(det).toBeGreaterThan(b);
    expect(up).toContain("W4 RETRACEMENT MAP");
    expect(up).not.toContain("W4 RETRACEMENT (DEVELOPING)");
    expect(view.indexOf("W4 RETRACEMENT MAP")).toBeGreaterThan(det);
    for(const p of ["7380.00","7350.00","7326.00"]) expect(view).toContain(p);
    expect(up).toContain("W3 MAP (HISTORY) — EXTENSION");
    expect(up).toContain("INVALIDATION ZONES");
    // Structural rules updated from the data price.
    expect(view).toContain("W4 first low 7380.50 confirmed by owner. Option A or B: owner decides.");
    expect(view).not.toContain("W4 low is unknown");
    expect(up).toContain("W4 FIRST LOW 7380.50 (OWNER) — OPTION A OR B, OWNER DECIDES");
  }
});

test("prices come from the data, not hard-coded",()=>{
  const sc=scenariosFixture();
  sc.ownerPoint={price:7390};sc.w4AbcBuilding.bCeiling={price:7440};sc.w4CompleteW5Up.cap={below:7600};sc.w4CompleteW5Up.minimum={above:7440};
  const view=cardMarkup(submicroW4({scenarios:sc}));
  expect(view).toContain("OPTION A — W4 wave A finished (7390.00)");
  expect(view).toContain("W4 first low 7390.00 confirmed by owner.");
  expect(view).toContain("Must top 7440.00 · Cap below 7600.00");
  expect(view).toContain("7440.00");
});

test("scenarios absent: card renders exactly as before (A14 layout)",()=>{
  const base=submicroW4();
  const view=cardMarkup(base);
  // Identical to a render where the scenario fields are explicitly missing/null.
  expect(cardMarkup(submicroW4({scenarios:null}))).toBe(view);
  const up=view.toUpperCase();
  expect(up).not.toContain("OPTION A");
  expect(up).not.toContain("OPTION B");
  expect(up).toContain("W4 RETRACEMENT (DEVELOPING)");
  expect(view).toContain("W4 retracement levels only; the Submicro W4 low is unknown.");
  expect(up).toContain("W4 DOWN DEVELOPING — W4 LOW NOT ESTABLISHED");
  expect(up).toContain("LEVELS");
  // The W4 map stays open (first details is the W3 history, after the W4 map).
  expect(view.indexOf("<details")).toBeGreaterThan(view.indexOf("W4 RETRACEMENT (DEVELOPING)"));
});

// Reviewer HOLD fix: the card follows the backend scenario statuses (closed 10m bars).
const stateCard=({s1="OPEN",s2="OPEN",decider="UNDECIDED",events=[],alt=null}={})=>{
  const sc=scenariosFixture();
  sc.w4AbcBuilding.status=s1;sc.w4CompleteW5Up.status=s2;sc.decider={...sc.decider,status:decider,events};
  return cardMarkup(withScenarios("snapshot",{scenarios:sc,...(alt?{transitionState:"PROPOSED_PENDING_OWNER",proposedAlternate:alt}:{})}));
};
const optA=v=>v.slice(v.indexOf("OPTION A —"),v.indexOf("OPTION B —"));
const optB=v=>v.slice(v.indexOf("OPTION B —"),v.indexOf("<details"));
// Dimmed box: the opacity sits on the box container, just before its title.
const dimmed=v=>{const i=v.indexOf("opacity:0.55");if(i<0||v.indexOf("opacity:0.55",i+1)>=0)return i<0?null:"MANY";
  return i<v.indexOf("OPTION A —")?"A":i<v.indexOf("OPTION B —")?"B":"OTHER";};
const OVERLAP="Close above 7428.25: Option A broken; W3 extending (alternate) or W5 under way (Option B), owner decides.";

test("state UNDECIDED: both boxes live, no BROKEN line, Current = Option A or B",()=>{
  const v=stateCard();
  expect(v).not.toContain("BROKEN —");
  expect(dimmed(v)).toBe(null);
  expect(v).toContain("Must top 7428.25");
  expect(v.toUpperCase()).toContain("W4 FIRST LOW 7380.50 (OWNER) — OPTION A OR B, OWNER DECIDES");
  expect(v).not.toContain(OVERLAP);
  // Same markup as the A15 fixture with no explicit statuses (default OPEN/UNDECIDED).
  expect(v).toBe(cardMarkup(withScenarios("snapshot")));
});

test("state close below 7380.50: Option B BROKEN (dimmed), Current = Option A C leg",()=>{
  const v=stateCard({s1:"C_LEG",s2:"BROKEN",decider:"SCENARIO_1_C_LEG",
    events:[{id:"CLOSE_BELOW_W4_FIRST_LOW",barStartUtc:"2026-12-02T15:00:00.000Z",close:7378,effect:"SCENARIO_1_C_LEG; SCENARIO_2_BROKEN"}]});
  expect(optB(v)).toContain("BROKEN — 10m close below 7380.50");
  expect(dimmed(v)).toBe("B");
  expect(optA(v)).not.toContain("BROKEN —");
  const up=v.toUpperCase();
  expect(up).toContain("OPTION A: C LEG DOWN (OPTION B BROKEN)");
  expect(up).not.toContain("OPTION A OR B, OWNER DECIDES");
  expect(v).not.toContain(OVERLAP);
  expect(v).not.toContain("7363.00"); // C targets stay off the card
});

test("state close above 7428.25, no alternate: Option A BROKEN (dimmed), Option B minimum met, Current = Option B",()=>{
  const v=stateCard({s1:"BROKEN",s2:"MINIMUM_MET_OWNER_TO_DECIDE",decider:"SCENARIO_1_BROKEN_OWNER_TO_DECIDE",
    events:[{id:"CLOSE_ABOVE_W3_HIGH",barStartUtc:"2026-12-02T15:00:00.000Z",close:7429,effect:"SCENARIO_1_BROKEN; SCENARIO_2_MINIMUM_MET"}]});
  expect(optA(v)).toContain("BROKEN — 10m close above 7428.25");
  expect(dimmed(v)).toBe("A");
  expect(optB(v)).not.toContain("BROKEN —");
  expect(optB(v)).toContain("7428.25 cleared (minimum met) · Cap below 7585.25");
  expect(optB(v)).not.toContain("Must top");
  const up=v.toUpperCase();
  expect(up).toContain("OPTION B: W5 UNDER WAY OR W3 EXTENDING (OPTION A BROKEN), OWNER DECIDES");
  expect(up).not.toContain("OPTION A OR B, OWNER DECIDES");
  expect(v).not.toContain(OVERLAP);
});

test("state close above 7428.25 with the W3_EXTENDING alternate proposed: overlap line explains both",()=>{
  const alt={label:"ALTERNATE PROPOSED, needs owner confirm",alternateLabel:"W3 not complete: extending",alternateType:"W3_EXTENDING",
    invalidation:{rule:"10m close above 7428.25",closePrice:7429,barStartAz:"2026-12-02 08:00 AZ"},
    levels:[{key:"x0618",label:"0.618",price:7430.75,status:"WATCH"},{key:"x1000",label:"1.000",price:7558.75,status:"WATCH"}],structuralReference:7223.5};
  const v=stateCard({s1:"BROKEN",s2:"MINIMUM_MET_OWNER_TO_DECIDE",decider:"SCENARIO_1_BROKEN_OWNER_TO_DECIDE",alt});
  expect(v).toContain(OVERLAP);
  expect(optA(v)).toContain("BROKEN — 10m close above 7428.25");
  expect(v).toContain("7428.25 cleared (minimum met)");
  const up=v.toUpperCase();
  expect(up).toContain("W3 EXTENDING — NEXT LEVELS");
  // "W3 COMPLETE" is shown only together with the overlap line, never beside a live "OPTION A OR B".
  expect(up).toContain("W3 COMPLETE");
  expect(up).not.toContain("OPTION A OR B, OWNER DECIDES");
});
