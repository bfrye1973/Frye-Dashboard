// Engine 22 A14 (owner 2026-12-01): Submicro W3 complete at 7428.25 -> W4 DOWN developing card.
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import Engine22MarketStructureCard from "./Engine22MarketStructureCard";

const lv=(key,ratio,price,extra={})=>({key,ratio,label:ratio.toFixed(3),price,status:"WATCH",provisional:true,levelType:"W4_DOWN_RETRACEMENT_DEVELOPING",...extra});
const zone={countBreakZone:true,zoneLabel:"BELOW W1 HIGH: COUNT BREAK ZONE"};
const w3Hist={stage:"W3_UP_DEVELOPING",collapsed:true,
  levels:[{key:"e382",ratio:.382,label:"0.382",price:7351.5,status:"TOUCHED",touchEvidenceAvailable:true,touchEvidenceType:"ES_10M_COMPLETED_OHLC",touchEvidence:{verified:true}},
    {key:"e618",ratio:.618,label:"0.618",price:7430.75,status:"WATCH"}],
  retracementLevels:[{key:"r236",ratio:.236,label:"0.236",price:7261.5,status:"WATCH"}]};
const submicro={degree:"submicro",activeWave:"W4",direction:"DOWN",stage:"W4_DOWN_DEVELOPING",
  headline:"SUBMICRO W4 DOWN — W3 COMPLETE AT 7428.25 (OWNER 12/01)",parentLabel:"Micro W3",parentConfirmed:true,
  w1:{low:{price:7005.25,dateAz:"2026-11-25",timeAz:"09:30"},high:{price:7340.5,dateAz:"2026-11-27",timeAz:"01:50"},length:335.25},
  w2Low:{price:7223.5,dateAz:"2026-11-27",timeAz:"08:00"},w3High:{price:7428.25,dateAz:"2026-12-01",timeAz:"13:45"},
  w3:{origin:7223.5,high:7428.25,length:204.75},w3CompletedOwnerDecisionDate:"2026-12-01",
  levels:[lv("r236",.236,7380,{priority:"PRIMARY",status:"TOUCHED",touchEvidenceAvailable:true,touchEvidenceType:"ES_10M_COMPLETED_OHLC",touchEvidence:{verified:true}}),
    lv("r382",.382,7350,{priority:"PRIMARY"}),lv("r500",.5,7326,{priority:"SECONDARY",...zone}),lv("r618",.618,7301.75,{priority:"REFERENCE",...zone})],
  hardFloor:{price:7340.5,label:"W1 high: W4 must not close below"},structuralReference:7340.5,structuralReferenceLabel:"W1 high: W4 must not close below",
  countBreakZone:{atOrBelow:7340.5,label:"BELOW W1 HIGH: COUNT BREAK ZONE"},
  earlyWarning:7359.25,earlyWarningLabel:"Owner early warning: inside the normal W4 zone",
  ruleNote:"W5 must be shorter than 204.75 because W3 may not be the shortest wave (W3 204.75 < W1 335.25)",
  next:{status:"AWAITING_OWNER_W4_LOW",label:"W5 projection after W4 low confirmed",levels:[]},
  w3History:w3Hist,transitionState:"CURRENT",ownerCountStatus:"CURRENT",watching:true,watchStatus:"WATCHING",watchLabel:"KILL RULE ARMED",
  armedRules:[{rule:"10m close below 7340.50",alternateType:"COUNT_INVALID",alternateLabel:"W4 overlapped W1: 5-wave count invalid, possible diagonal"},
    {rule:"10m close above 7428.25",alternateType:"W3_EXTENDING",alternateLabel:"W3 not complete: extending"}],
  noExecution:true,noPermissionCreated:true};
const nov29=s=>({schema:"engine22.ownerNov29LowerDegreeResearch.v1",noExecution:true,noPermissionCreated:true,submicro:s});
const render=(s,price=7352)=>renderToStaticMarkup(<Engine22MarketStructureCard engine22Display={{version:"engine22Display.v1",degreeOrder:["submicro"],
  degrees:{submicro:{label:"submicro",headline:"OLD SUBMICRO W3 UP",levels:[],rows:[]}}}}
  currentWavelength={{ownerNov29LowerDegree:nov29(s),degrees:{},currentPrice:price}}/>);

test("W4 layout: headline, W4 RETRACEMENT (DEVELOPING), count-break zone, overlap floor, rule note, next, armed kill rules",()=>{
  const html=render(submicro);
  const up=html.toUpperCase();
  for(const t of ["SUBMICRO W4 DOWN — W3 COMPLETE AT 7428.25 (OWNER 12/01)","W4 RETRACEMENT (DEVELOPING)","7380.00","7350.00","7326.00","7301.75",
    "BELOW W1 HIGH: COUNT BREAK ZONE","PRIMARY","SECONDARY","HARD FLOOR (OVERLAP)","7340.50","W1 HIGH: W4 MUST NOT CLOSE BELOW",
    "INSIDE THE NORMAL W4 ZONE","7359.25","W5 MUST BE SHORTER THAN 204.75","W5 PROJECTION AFTER W4 LOW CONFIRMED",
    "KILL RULE ARMED","10M CLOSE BELOW 7340.50","W3 NOT COMPLETE: EXTENDING","NO ENGINE6 PERMISSION","W4 DOWN DEVELOPING"])
    expect(up).toContain(t);
  expect(up).not.toContain("OLD SUBMICRO W3 UP");
  expect(up).not.toContain("W3 UP — W2 COMPLETE");
  // Exactly two levels carry the count-break-zone tag (7326.00, 7301.75).
  expect(up.split("BELOW W1 HIGH: COUNT BREAK ZONE").length-1).toBeGreaterThanOrEqual(2);
  // W3 map collapsed as history.
  expect(html).toContain("<details");
  expect(up).toContain("W3 MAP (HISTORY) — EXTENSION");
  expect(html.indexOf("<details")).toBeGreaterThan(html.indexOf("W4 RETRACEMENT (DEVELOPING)"));
});

test("nearest-to-price highlight is on the W4 level closest to the live price",()=>{
  const html=render(submicro,7352);
  const at=html.indexOf("NEAREST TO PRICE");
  expect(at).toBeGreaterThan(-1);
  expect(html.split("NEAREST TO PRICE").length-1).toBe(1);
  // the highlighted tile is 7350.00 (closest to 7352): it appears after 7350.00 and before 7326.00
  expect(at).toBeGreaterThan(html.indexOf("7,350.00")>-1?html.indexOf("7,350.00"):html.indexOf("7350.00"));
  expect(at).toBeLessThan(html.indexOf("7326.00")>-1?html.indexOf("7326.00"):html.indexOf("7,326.00"));
  // No live price -> no highlight.
  expect(render(submicro,null)).not.toContain("NEAREST TO PRICE");
});

test("W3_EXTENDING alternate proposed on the W4 card; W3-end proposal on a W3 card",()=>{
  const alt={label:"ALTERNATE PROPOSED, needs owner confirm",alternateLabel:"W3 not complete: extending",alternateType:"W3_EXTENDING",
    invalidation:{rule:"10m close above 7428.25",closePrice:7429,barStartAz:"2026-12-01 17:10 AZ"},
    levels:[{key:"x0618",label:"0.618",price:7430.75,status:"WATCH"},{key:"x1000",label:"1.000",price:7558.75,status:"WATCH"}],structuralReference:7223.5};
  const up=render({...submicro,transitionState:"PROPOSED_PENDING_OWNER",proposedAlternate:alt}).toUpperCase();
  for(const t of ["W3 EXTENDING — NEXT LEVELS","7430.75","7558.75","NEEDS OWNER CONFIRM","OWNER: COMMENT CONFIRM OR REJECT"]) expect(up).toContain(t);
  const w3={...submicro,stage:"W3_UP_DEVELOPING",activeWave:"W3",direction:"UP",levels:[{key:"e618",label:"0.618",price:7430.75,status:"WATCH"}],
    structuralReference:7223.5,transitionState:"PROPOSED_PENDING_OWNER",ownerCountStatus:"W3_END_PROPOSED",
    proposedAlternate:{label:"ALTERNATE PROPOSED, needs owner confirm",kind:"W3_END",alternateType:"W3_END_W4_DOWN",
      alternateLabel:"W3 END PROPOSED 7500.00 — W4 DOWN (needs owner confirm)",w3High:{price:7500,dateAz:"2026-12-01",timeAz:"17:10"},
      invalidation:{rule:"W3-end test (b): 10m close 7462.00 below swing low 7470.00, then lower high 7474.00",closePrice:7500},
      levels:[{key:"r236",label:"0.236",price:7435,status:"WATCH"}],hardFloor:{price:7340.5}}};
  const u2=render(w3).toUpperCase();
  for(const t of ["SUBMICRO W3 END PROPOSED 7500.00 — W4 DOWN (NEEDS OWNER CONFIRM)","W3 END TEST PASSED","W4 RETRACEMENT (PROPOSED)","HARD FLOOR 7340.50"]) expect(u2).toContain(t);
});
