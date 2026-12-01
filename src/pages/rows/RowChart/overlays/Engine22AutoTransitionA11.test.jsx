// Engine 22 A11 Part 2: W3 card text from backend data (review F1-F3) and the PROPOSED alternate.
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import Engine22MarketStructureCard from "./Engine22MarketStructureCard";
import {currentEngine22DegreeAnchors} from "../engine22WorkingNodeReader";

const lvl=(prices,prefix="x")=>prices.map((price,i)=>({key:prefix+i,ratio:[1,1.272,1.618][i],label:[1,1.272,1.618][i].toFixed(3),price,status:"WATCH"}));
const w1=(low)=>({low:{price:low,dateAz:"2026-11-25",timeAz:"07:30"},high:{price:7340.5,dateAz:"2026-11-27",timeAz:"01:50"},length:7340.5-low});
const w3=(degree,low,prices,extra={})=>({degree,activeWave:"W3",direction:"UP",stage:"W3_UP_DEVELOPING",w1:w1(low),
  w2Low:{price:7223.5,dateAz:"2026-11-27",timeAz:"08:00"},w2CompletedOwnerDecisionDate:"2026-12-01",
  parentDegree:degree==="micro"?"minor":"micro",parentWave:"W3",parentLabel:degree==="micro"?"Minor W3 UP":"Micro W3 (owner to confirm)",
  levels:lvl(prices),structuralReference:7223.5,earlyWarning:7359.25,noExecution:true,noPermissionCreated:true,...extra});
const pack=(micro,submicro)=>({schema:"engine22.ownerNov29LowerDegreeResearch.v1",noExecution:true,noPermissionCreated:true,micro,submicro});
const render=(nov29)=>renderToStaticMarkup(<Engine22MarketStructureCard engine22Display={{version:"engine22Display.v1",degreeOrder:["micro","submicro"],
  degrees:{micro:{label:"micro",headline:"x",levels:[],rows:[]},submicro:{label:"submicro",headline:"x",levels:[],rows:[]}}}}
  currentWavelength={{ownerNov29LowerDegree:nov29,degrees:{}}}/>).toUpperCase();
const M=[7581.25,7678.5,7802.25], S=[7558.75,7650,7766];

test("parent and owner date come from backend fields (F1, F3)",()=>{
  const html=render(pack(w3("micro",6982.75,M),w3("submicro",7005.25,S)));
  expect(html).toContain("MICRO W3 (OWNER TO CONFIRM)");
  expect(html).toContain("MINOR W3 UP");
  expect(html).toContain("W2 COMPLETE AT 7223.50 (OWNER 12/01)");
  const later=render(pack(w3("micro",6982.75,M,{w2CompletedOwnerDecisionDate:"2026-12-05"}),w3("submicro",7005.25,S,{w2CompletedOwnerDecisionDate:"2026-12-05"})));
  expect(later).toContain("(OWNER 12/05)");
  expect(later).not.toContain("(OWNER 12/01)");
});

test("W3 stage with a missing W2 low still renders the W3 layout, never the W2 DOWN view (F2)",()=>{
  const html=render(pack(w3("micro",6982.75,M,{w2Low:null}),w3("submicro",7005.25,S,{w2Low:undefined})));
  expect(html).toContain("W3 UP — W2 LOW DATA INCOMPLETE");
  expect(html).toContain("W3 UP — EXTENSION TARGETS (NOT W3 END)");
  expect(html).not.toContain("W2 DOWN — RETRACEMENT SUPPORT");
  expect(html).not.toContain("W2 DOWN DEVELOPING");
});

test("PROPOSED alternate: owner count invalidated, alternate W2 + W3 levels labeled 'needs owner confirm'",()=>{
  const alt=(prices)=>({label:"ALTERNATE PROPOSED, needs owner confirm",alternateLabel:"W2 complete at 7223.50; W3 UP",
    w2Low:{price:7223.5,dateAz:"2026-11-27",timeAz:"08:00"},levels:lvl(prices,"p"),earlyWarning:7359.25,
    invalidation:{rule:"10m close above 7412.75",closePrice:7415.5,barStartAz:"2026-12-01 09:00 AZ"},noExecution:true});
  const down=(degree,low,prices)=>({degree,activeWave:"W2",direction:"DOWN",stage:"W2_DOWN_DEVELOPING_NOT_COMPLETE",w1:w1(low),
    levels:[{key:"r0236",ratio:.236,label:"0.236",price:7256,status:"WATCH"}],structuralReference:low,
    transitionState:"PROPOSED_PENDING_OWNER",ownerCountStatus:"INVALIDATED",proposedAlternate:alt(prices),noExecution:true});
  const html=render(pack(down("micro",6982.75,M),down("submicro",7005.25,S)));
  for(const t of ["OWNER COUNT INVALIDATED — ALTERNATE PROPOSED, NEEDS OWNER CONFIRM","10M CLOSE ABOVE 7412.75","CLOSE 7415.50",
    "ALTERNATE PROPOSED, NEEDS OWNER CONFIRM — W3 UP TARGETS","W2 7223.50","COUNT BROKEN?","COMMENT CONFIRM OR REJECT",
    "7581.25","7678.50","7802.25","7558.75","7650.00","7766.00","7256.00"]) expect(html).toContain(t);
  // CURRENT: no alternate text.
  const calm=render(pack(w3("micro",6982.75,M,{transitionState:"CONFIRMED"}),w3("submicro",7005.25,S,{transitionState:"CURRENT"})));
  expect(calm).not.toContain("ALTERNATE PROPOSED");
});

test("map reader: reader contract unchanged (waveCompletionConfirmed must be false, review H2); proposed node accepted",()=>{
  const node=(degree,sourcePath,extra={})=>({nodeId:"n"+degree+sourcePath+JSON.stringify(extra),degree,approvalStatus:"RESEARCH",selectedForResearchDisplay:true,
    sourcePath,modelVersion:"m",sourceRevision:"r",label:"W2 Low",price:7223.5,priceBasisStatus:"UNVERIFIED",
    marketAtUtc:"2026-11-27T15:00:00.000Z",presentationAllowed:true,plotAllowed:false,noExecution:true,waveCompletionConfirmed:false,...extra});
  const packet=nodes=>({schema:"engine22.workingWaveNodes.v1",authority:"ENGINE22",available:true,symbol:"ES",readOnly:true,
    noExecution:true,ownerCountPromotion:false,fingerprint:"f",degrees:{micro:{degree:"micro",nodes}}});
  expect(currentEngine22DegreeAnchors(packet([node("micro","currentWavelength.ownerNov29LowerDegree.micro",{waveCompletionConfirmed:true})]),"micro").length).toBe(0);
  expect(currentEngine22DegreeAnchors(packet([node("micro","currentWavelength.ownerNov29LowerDegree.micro")]),"micro").length).toBe(1);
  expect(currentEngine22DegreeAnchors(packet([node("micro","currentWavelength.degrees.micro.legacy",{waveCompletionConfirmed:true})]),"micro").length).toBe(0);
  expect(currentEngine22DegreeAnchors(packet([node("micro","currentWavelength.ownerNov29LowerDegree.micro",{label:"W2 Low — ALTERNATE PROPOSED, needs owner confirm"})]),"micro")[0].label)
    .toContain("needs owner confirm");
});

test("generic nested sequence and nesting alternate render from backend fields",()=>{
  const seq={degree:"submicro",activeWave:"W1",direction:"UP",stage:"W1_UP_DEVELOPING",parentDegree:"micro",parentWave:"W3",parentLabel:"Micro W3",
    sequenceOrigin:{price:7223.5,dateAz:"2026-11-27",timeAz:"08:00"},w1:{low:{price:7223.5,dateAz:"2026-11-27",timeAz:"08:00"},high:null,length:null},
    levels:[],structuralReference:7223.5,noExecution:true};
  const nestAlt={label:"ALTERNATE PROPOSED, needs owner confirm",alternateLabel:"Micro W3 complete at 7600.00; Micro W4 next",kind:"NESTING",activeWave:"W4",
    levels:lvl([7511.25,7456.25,7411.75],"q"),invalidation:{rule:"5 Submicro waves complete Micro W3",closePrice:7600,barStartAz:"2026-12-03 10:00 AZ"},noExecution:true};
  const html=render(pack(w3("micro",6982.75,M,{transitionState:"PROPOSED_PENDING_OWNER",proposedAlternate:nestAlt}),seq));
  for(const t of ["SUBMICRO W1 UP DEVELOPING (INSIDE MICRO W3), ORIGIN 7223.50","NONE YET — OWNER TO MARK THE W1 HIGH","BELOW 7223.50",
    "MICRO W3 COMPLETE? — ALTERNATE PROPOSED","WAVE COMPLETE? — 5 SUBMICRO WAVES COMPLETE MICRO W3","ALTERNATE PROPOSED, NEEDS OWNER CONFIRM — W4 LEVELS","(5 SUBMICRO WAVES = 1 MICRO WAVE)","7511.25"])
    expect(html).toContain(t);
});

test("owner action row on the W3 alternate layout (L2) and watch status (L1)",()=>{
  const nestAlt={label:"ALTERNATE PROPOSED, needs owner confirm",alternateLabel:"Micro W3 complete at 7600.00; Micro W4 next",kind:"NESTING",activeWave:"W4",
    levels:lvl([7454.25,7364.25,7291.5],"q"),invalidation:{rule:"5 Submicro waves complete Micro W3",closePrice:7600,barStartAz:"2026-12-03 10:00 AZ"},noExecution:true};
  const proposed=render(pack(w3("micro",6982.75,M,{transitionState:"PROPOSED_PENDING_OWNER",proposedAlternate:nestAlt,watching:false,watchStatus:"NO_KILL_RULE_REGISTERED"}),
    w3("submicro",7005.25,S,{transitionState:"CONFIRMED",watching:false,watchStatus:"NO_KILL_RULE_REGISTERED"})));
  expect(proposed).toContain("OWNER: COMMENT CONFIRM OR REJECT ON THE TRANSITION ISSUE");
  expect(proposed).toContain("NOT WATCHED — NO KILL RULE REGISTERED (OWNER TO ADD)"); // Submicro row
  const armed=render(pack(w3("micro",6982.75,M,{transitionState:"CURRENT",watching:true,watchStatus:"WATCHING"}),w3("submicro",7005.25,S)));
  expect(armed).toContain("KILL RULE ARMED — WATCHING ON CLOSED BARS");
  expect(armed).not.toContain("COMMENT CONFIRM OR REJECT");
});

test("12/01 kill-rule alternates: Submicro W2 extending (watch levels) and Micro count invalid (6899)",()=>{
  const inv=(rule,close)=>({rule,closePrice:close,barStartAz:"2026-12-01 12:40 AZ"});
  const subAlt={label:"ALTERNATE PROPOSED, needs owner confirm",alternateLabel:"Submicro W2 extending deeper (W3 not started)",alternateType:"W2_EXTENDING",
    w2Low:null,structuralReference:7005.25,levels:[{key:"r0618",ratio:.618,label:"0.618",price:7133.25,status:"WATCH"},{key:"r0786",ratio:.786,label:"0.786",price:7077,status:"WATCH"}],
    invalidation:inv("10m close below 7223.50",7223.25),noExecution:true};
  const micAlt={label:"ALTERNATE PROPOSED, needs owner confirm",alternateLabel:"Micro count invalid; Primary ⑤ in question, back to the 6899 structural reference",
    alternateType:"COUNT_INVALID",w2Low:null,structuralReference:6899,levels:[],invalidation:inv("10m close below 6982.75",6982.5),noExecution:true};
  const html=render(pack(w3("micro",6982.75,M,{transitionState:"PROPOSED_PENDING_OWNER",proposedAlternate:micAlt}),
    w3("submicro",7005.25,S,{transitionState:"PROPOSED_PENDING_OWNER",proposedAlternate:subAlt})));
  for(const t of ["SUBMICRO W2 EXTENDING DEEPER (W3 NOT STARTED)","W2 SUPPORT WATCH LEVELS","7133.25","7077.00","STRUCTURAL REFERENCE 7005.25",
    "10M CLOSE BELOW 7223.50","MICRO COUNT INVALID; PRIMARY ⑤ IN QUESTION","STRUCTURAL REFERENCE 6899.00","10M CLOSE BELOW 6982.75",
    "OWNER: COMMENT CONFIRM OR REJECT ON THE TRANSITION ISSUE"]) expect(html).toContain(t);
  const armed=render(pack(w3("micro",6982.75,M,{transitionState:"CURRENT",watching:true,watchStatus:"WATCHING"}),w3("submicro",7005.25,S,{transitionState:"CONFIRMED",watching:true,watchStatus:"WATCHING"})));
  expect(armed.split("KILL RULE ARMED").length-1).toBe(2);
});

test("owner-confirmed COUNT_INVALID: COUNT INVALID (OWNER mm/dd) — RECOUNT PENDING, 6899, no W3 targets",()=>{
  const ci={alternateType:"COUNT_INVALID",label:"Micro count invalid; Primary ⑤ in question, back to the 6899 structural reference",decidedOn:"2026-12-02",
    structuralReference:6899,watchLevels:[],recountPending:true,noExecution:true};
  const m=w3("micro",6982.75,M,{transitionState:"CONFIRMED",ownerCountStatus:"INVALIDATED_CONFIRMED",confirmedAlternate:ci,levels:[],structuralReference:6899,
    earlyWarning:null,watching:false,watchStatus:"NO_KILL_RULE_REGISTERED"});
  const html=render(pack(m,w3("submicro",7005.25,S)));
  for(const t of ["MICRO COUNT INVALID (OWNER 12/02) — RECOUNT PENDING","6899.00 — STRUCTURAL REFERENCE","NONE — W3 TARGETS WITHDRAWN UNTIL THE RECOUNT",
    "OWNER TO MARK THE RECOUNT","COUNT INVALID — RECOUNT PENDING","MICRO COUNT INVALID; PRIMARY ⑤ IN QUESTION"]) expect(html).toContain(t);
  for(const t of ["7398.00","7654.50","8069.75","MICRO W3 UP — W2 COMPLETE AT 6982.75"]) expect(html).not.toContain(t);
});

test("owner-confirmed W2_EXTENDING: W2-developing view keeps the watch levels 7133.25 / 7077.00",()=>{
  const ext={alternateType:"W2_EXTENDING",label:"Submicro W2 extending deeper (W3 not started)",decidedOn:"2026-12-02",structuralReference:7005.25,
    watchLevels:[{key:"r0618",ratio:.618,label:"0.618",price:7133.25,status:"WATCH"},{key:"r0786",ratio:.786,label:"0.786",price:7077,status:"WATCH"}],recountPending:false,noExecution:true};
  const s={degree:"submicro",activeWave:"W2",direction:"DOWN",stage:"W2_DOWN_DEVELOPING_NOT_COMPLETE",w1:{low:{price:7005.25,dateAz:"2026-11-25",timeAz:"09:30"},high:{price:7340.5,dateAz:"2026-11-27",timeAz:"01:50"},length:335.25},
    levels:[7261.5,7212.5,7173,7133.25,7077,7005.25].map((price,i)=>({key:"r"+i,ratio:[.236,.382,.5,.618,.786,1][i],label:[.236,.382,.5,.618,.786,1][i].toFixed(3),price,status:"WATCH"})),
    structuralReference:7005.25,transitionState:"CONFIRMED",ownerCountStatus:"CURRENT",confirmedAlternate:ext,watching:false,watchStatus:"NO_KILL_RULE_REGISTERED",noExecution:true};
  const html=render(pack(w3("micro",6982.75,M),s));
  for(const t of ["SUBMICRO W2 EXTENDING (OWNER 12/02) — W3 NOT STARTED","W2 EXTENDING — OWNER WATCH LEVELS","0.618 7133.25 / 0.786 7077.00","BELOW 7005.25 (W1 ORIGIN)",
    "SUBMICRO W2 DOWN — RETRACEMENT SUPPORT (NOT W2 END)"]) expect(html).toContain(t);
});

test("A12 dual Fib maps: W2 RETRACEMENT (LOCKED) + W3 EXTENSION (PROVISIONAL), ordered by price, nearest highlighted",()=>{
  const L=(prices,ratios,prefix,type)=>prices.map((price,i)=>({key:prefix+i,ratio:ratios[i],label:ratios[i].toFixed(3),price,status:"WATCH",levelType:type}));
  const ext=L([7141.5,7190.5,7239.25,7398,7511,7654.5,7813.25],[.382,.5,.618,1,1.272,1.618,2],"e","W3_UP_EXTENSION_PROVISIONAL");
  const ret=L([7216.25,7155.5,7106.75,7057.75,6987.75],[.236,.382,.5,.618,.786],"r","W2_RETRACEMENT_LOCKED");
  ext[3]={...ext[3],status:"TOUCHED",touchEvidenceAvailable:true,touchEvidenceType:"ES_10M_COMPLETED_OHLC"};
  const m=w3("micro",6899,M,{w1:{low:{price:6899,dateAz:"2026-11-20",timeAz:null},high:{price:7314.25,dateAz:"2026-11-23",timeAz:"08:30"},length:415.25},
    w2Low:{price:6982.75,dateAz:"2026-11-25",timeAz:"07:30"},levels:ext,retracementLevels:ret,structuralReference:6982.75,earlyWarning:null});
  const html=renderToStaticMarkup(<Engine22MarketStructureCard engine22Display={{version:"engine22Display.v1",degreeOrder:["micro"],
    degrees:{micro:{label:"micro",headline:"x",levels:[],rows:[]}}}} currentWavelength={{currentPrice:7380,ownerNov29LowerDegree:{...pack(m,w3("submicro",7005.25,S)),submicro:undefined},degrees:{}}}/>).toUpperCase();
  for(const t of ["W3 EXTENSION (PROVISIONAL)","W2 RETRACEMENT (LOCKED)","NEAR LEVELS 0.382 / 0.500 / 0.618","NEAREST TO PRICE"]) expect(html).toContain(t);
  // Ordered by price high -> low inside each group.
  const at=s=>html.indexOf(s);
  expect(at("7813.25")).toBeLessThan(at("7654.50"));
  expect(at("7654.50")).toBeLessThan(at("7141.50"));
  expect(at("7216.25")).toBeLessThan(at("6987.75"));
  // Nearest to 7380 is 7398.00: exactly one highlight, next to it.
  expect(html.split("NEAREST TO PRICE").length-1).toBe(1);
  const i=at("NEAREST TO PRICE");
  expect(html.lastIndexOf("7398.00",i)).toBeGreaterThan(html.lastIndexOf("7239.25",i));
  expect(html.slice(html.lastIndexOf("7398.00",i),i)).not.toContain("7511.00");
});

test("COUNT_INVALID card hides the watch row",()=>{
  const ci={alternateType:"COUNT_INVALID",label:"Micro count invalid",decidedOn:"2026-12-02",structuralReference:6899,watchLevels:[],recountPending:true,noExecution:true};
  const m=w3("micro",6982.75,M,{transitionState:"CONFIRMED",ownerCountStatus:"INVALIDATED_CONFIRMED",confirmedAlternate:ci,levels:[],structuralReference:6899,watching:false,watchStatus:"NO_KILL_RULE_REGISTERED"});
  const html=render(pack(m,w3("submicro",7005.25,S)));
  expect(html).toContain("COUNT INVALID (OWNER 12/02) — RECOUNT PENDING");
  expect(html).not.toContain("NOT WATCHED");
});

describe("A12 review fixes",()=>{
  const L=(prices,ratios,prefix)=>prices.map((price,i)=>({key:prefix+i,ratio:ratios[i],label:ratios[i].toFixed(3),price,status:"WATCH"}));
  const card=(cp,extra={})=>{
    const ret=L([7216.25,7155.5,7106.75,7057.75,6987.75],[.236,.382,.5,.618,.786],"r").map(l=>({...l,status:"TOUCHED",touchEvidenceAvailable:true,touchEvidenceType:"OWNER_W2_LOW_ANCHOR",touchPhase:"W2"}));
    const m=w3("micro",6899,M,{w1:{low:{price:6899,dateAz:"2026-11-20",timeAz:null},high:{price:7314.25,dateAz:"2026-11-23",timeAz:"08:30"},length:415.25},
      w2Low:{price:6982.75,dateAz:"2026-11-25",timeAz:"07:30"},levels:L([7141.5,7190.5,7239.25,7398,7511,7654.5,7813.25],[.382,.5,.618,1,1.272,1.618,2],"e"),
      retracementLevels:ret,structuralReference:6982.75,earlyWarning:null,...extra});
    return renderToStaticMarkup(<Engine22MarketStructureCard engine22Display={{version:"engine22Display.v1",degreeOrder:["micro"],
      degrees:{micro:{label:"micro",headline:"x",levels:[],rows:[]}}}} currentWavelength={{currentPrice:cp,ownerNov29LowerDegree:{...pack(m,null),submicro:undefined},degrees:{}}}/>).toUpperCase();
  };
  test("F1: a null or empty-string price highlights nothing (6987.75 is never picked as 'nearest to 0')",()=>{
    for(const cp of [null,"",undefined,0,-5,"7380",NaN]) expect(card(cp).includes("NEAREST TO PRICE")).toBe(false);
    expect(card(7380).split("NEAREST TO PRICE").length-1).toBe(1);
  });
  test("F1: nearest is picked among rendered levels only",()=>{
    const html=card(7000,{retracementLevels:[{key:"bad",ratio:.786,label:"0.786",price:null,status:"WATCH"},{key:"r618",ratio:.618,label:"0.618",price:7057.75,status:"WATCH"}]});
    const i=html.indexOf("NEAREST TO PRICE");
    expect(i).toBeGreaterThan(-1);
    expect(html.lastIndexOf("7057.75",i)).toBeGreaterThan(-1);
  });
  test("owner W2-anchor touches, W3 pullbacks and count breaks are labeled",()=>{
    const html=card(7380);
    expect(html).toContain("TOUCHED · W2 (OWNER W2 LOW)");
    const brk=card(7380,{retracementLevels:[{key:"r382",ratio:.382,label:"0.382",price:7212.5,status:"BELOW_W2_LOW",countBreak:true},
      {key:"r236",ratio:.236,label:"0.236",price:7261.5,status:"TOUCHED",touchEvidenceAvailable:true,touchEvidenceType:"ES_10M_COMPLETED_OHLC",touchPhase:"W3_PULLBACK"}]});
    expect(brk).toContain("BELOW W2 LOW · COUNT BREAK");
    expect(brk).toContain("TOUCHED · ES PRICE · W3 PULLBACK");
  });
});

test("A12 re-review: a live-quote break is labeled separately from a closed-bar count break",()=>{
  const m=w3("micro",6899,M,{retracementLevels:[{key:"r382",ratio:.382,label:"0.382",price:7212.5,status:"LIVE_BELOW_W2_LOW",countBreak:true}],
    levels:[{key:"e382",ratio:.382,label:"0.382",price:7141.5,status:"WATCH"}]});
  const html=renderToStaticMarkup(<Engine22MarketStructureCard engine22Display={{version:"engine22Display.v1",degreeOrder:["micro"],
    degrees:{micro:{label:"micro",headline:"x",levels:[],rows:[]}}}} currentWavelength={{currentPrice:7205,ownerNov29LowerDegree:{...pack(m,null),submicro:undefined},degrees:{}}}/>).toUpperCase();
  expect(html).toContain("BELOW W2 LOW · LIVE QUOTE (NOT CLOSED)");
  expect(html).not.toContain("COUNT BREAK");
});
