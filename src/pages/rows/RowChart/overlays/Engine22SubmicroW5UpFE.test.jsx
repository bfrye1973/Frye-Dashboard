// Engine 22 W5 UP FE (owner 2026-12-02 20:49 AZ; close-out 21:57 AZ): Submicro W4 complete at 7376.00, W5 up. The card
// shows the W5 box (fibs from 7376.00, cluster, minimum / truncation, cap, inner 1-2-3-4-5, W5-end line), the
// kill rule, nesting and the W4 expanded flat as history. Chart lines: W5 targets, truncation, cap. Synthetic only.
import {submicroW4,cardMarkup} from "./Engine22SubmicroScenariosA15.test";
import {normalizeEngine22FibPacket,engine22FlatLevelLines} from "../engine22FibDisplayPacket";

const lv=(key,ratio,price,basis,status="WATCH")=>({key,ratio,label:ratio.toFixed(3),price,basis,status,levelType:"W5_UP_PROJECTION_FROM_W4_LOW",touchedAt:null});
export const submicroW5=(extra={})=>{
  const w4=submicroW4({w4Pattern:"EXPANDED_FLAT",w4BHigh:{price:7438.25},w4FirstLow:{price:7380.5}});
  return {degree:"submicro",activeWave:"W5",direction:"UP",stage:"W5_UP_DEVELOPING",
    headline:"SUBMICRO W5 UP — W4 COMPLETE AT 7376.00 (OWNER 12/02)",parentLabel:"Micro W3",parentConfirmed:true,
    w1:w4.w1,w2Low:w4.w2Low,w3High:w4.w3High,w3:w4.w3,
    w4Low:{price:7376,dateAz:"2026-12-02",timeAz:"17:00"},w4CompletedOwnerDecisionDate:"2026-12-02",
    w4:{pattern:"EXPANDED_FLAT",a:{start:7428.25,end:7380.5,length:47.75},b:{price:7438.25,percentOfA:121},c:{start:7438.25,end:7376,length:62.25,ratioOfA:1.3}},
    levels:[lv("w3e0382",.382,7454.25,"W3"),lv("w3e0500",.5,7478.5,"W3"),lv("w3e0618",.618,7502.5,"W3"),lv("w1e0382",.382,7504,"W1"),
      lv("w3e0786",.786,7537,"W3"),lv("w13e0382",.382,7537.5,"W1_START_TO_W3_HIGH"),lv("w1e0500",.5,7543.75,"W1")],
    targetClusters:[{prices:[7502.5,7504],label:"W5 target cluster 7502.50 / 7504.00"},{prices:[7537,7537.5],label:"W5 target cluster 7537.00 / 7537.50"}],
    minimum:{above:7428.25,status:"NOT_CLEARED"},truncationFlag:{flag:"POSSIBLE_TRUNCATION",active:true},
    cap:{below:7580.75,status:"OK"},killRule:{rule:"10m close below 7376.00",price:7376,alternate:"W4 still extending (C deeper), floor 7340.50"},
    hardFloor:{price:7340.5},
    nesting:{parentLabel:"Micro W3",label:"When SUBMICRO W5 completes, Micro W3 is complete: proposed to the owner only, never auto-confirmed"},
    w4History:{...w4,collapsed:true},
    transitionState:"CURRENT",ownerCountStatus:"CURRENT",watching:true,watchStatus:"WATCHING",watchLabel:"KILL RULE ARMED",
    armedRules:[{rule:"10m close below 7376.00",alternateType:"W4_EXTENDING",alternateLabel:"W4 still extending (C deeper); floor 7340.50"}],
    noExecution:true,noPermissionCreated:true,...extra};
};

test("W5 card: headline, W5 targets with basis, cluster, truncation flag, cap, kill rule, nesting, W4 history",()=>{
  const v=cardMarkup(submicroW5(),7420),up=v.toUpperCase();
  for(const t of ["SUBMICRO W5 UP — W4 COMPLETE AT 7376.00 (OWNER 12/02)","W5 UP TARGETS FROM W4 LOW 7376.00",
    "Cluster 7502.50 / 7504.00 · 7537.00 / 7537.50","Must clear 7428.25 (below = possible truncation)","Cap below 7580.75"]) expect(v).toContain(t);
  for(const t of ["EXPANDED FLAT (HISTORY): A 7428.25 → 7380.50 · B 7438.25 · C → 7376.00 (1.30 × A)",
    "7376.00 (12/02 17:00 AZ) — W4 COMPLETE (OWNER 12/02)","7428.25 — W5 MUST CLEAR THE W3 HIGH (NOT YET: POSSIBLE TRUNCATION)",
    "BELOW 7580.75 — W5 SHORTER THAN W3","10M CLOSE BELOW 7376.00 → W4 STILL EXTENDING (C DEEPER), FLOOR 7340.50",
    "W5 UP DEVELOPING — BELOW THE W3 HIGH 7428.25 (POSSIBLE TRUNCATION)","MICRO W3 IS COMPLETE: PROPOSED TO THE OWNER ONLY, NEVER AUTO-CONFIRMED",
    "KILL RULE ARMED — 10M CLOSE BELOW 7376.00 → W4 STILL EXTENDING (C DEEPER); FLOOR 7340.50","NO ENGINE6 PERMISSION"]) expect(up).toContain(t);
  const box=v.slice(v.indexOf("W5 UP TARGETS FROM W4 LOW"));
  for(const t of ["7454.25","7478.50","7502.50","7504.00","7537.00","7537.50","7543.75","0.786 × W3","0.618 × W3","0.382 × W1","0.500 × W1","0.382 × W1 START → W3 HIGH"]) expect(box).toContain(t);
  expect(v).not.toContain("OPTION B —");
  expect(v).not.toContain("W4 DOWN — DEVELOPING");
});

test("W5 inner 1-2-3-4-5 and the W5-end proposal line (owner confirms)",()=>{
  const innerWaves={status:"COMPLETE_PENDING_OWNER",coverage:"FULL",innerCountValid:true,activeInnerWave:null,flags:[],minSwing:11.5,minSwingNote:"engine choice, not owner-confirmed",
    waves:[1,2,3,4,5].map((n,i)=>({wave:n,price:[7412,7392,7460,7432,7490][i],timeAz:["18:30","19:30","22:00","23:00","01:00"][i],confirmed:true}))};
  const v=cardMarkup(submicroW5({innerWaves,w5End:{status:"PROPOSED_NEEDS_OWNER_CONFIRM",label:"SUBMICRO W5 END PROPOSED 7490.00 — MICRO W3 COMPLETE PROPOSED (needs owner confirm)"}}),7480);
  expect(v).toContain("W5 INNER 1-2-3-4-5 — COMPLETE PENDING OWNER");
  expect(v).toContain("Swing size 11.50 (engine choice, not owner-confirmed)");
  expect(v).toContain("inner 1 7412.00 (18:30 AZ) · inner 2 7392.00 (19:30 AZ) · inner 3 7460.00 (22:00 AZ) · inner 4 7432.00 (23:00 AZ) · inner 5 7490.00 (01:00 AZ)");
  expect(v).toContain("SUBMICRO W5 END PROPOSED 7490.00 — MICRO W3 COMPLETE PROPOSED (needs owner confirm)");
  const dev=cardMarkup(submicroW5({innerWaves:{...innerWaves,status:"DEVELOPING",activeInnerWave:3,waves:[...innerWaves.waves.slice(0,2),{wave:3,price:7460,timeAz:"22:00",confirmed:false},null,null],
    flags:[{code:"INNER_W4_OVERLAPS_INNER_W1",label:"Inner 4 in inner 1 territory: possible ending diagonal (owner reads)"}]}}),7450);
  expect(dev).toContain("W5 INNER 1-2-3-4-5 — INNER 3 IN PROGRESS");
  expect(dev).toContain("inner 3 7460.00 (22:00 AZ) — developing");
  expect(dev).toContain("possible ending diagonal");
  expect(cardMarkup(submicroW5(),7420)).not.toContain("W5 INNER");
});

test("cleared W3 high, cap reached and the W4_EXTENDING alternate",()=>{
  const c=cardMarkup(submicroW5({minimum:{above:7428.25,status:"CLEARED"},truncationFlag:{active:false}}),7450).toUpperCase();
  expect(c).toContain("7428.25 CLEARED (NO TRUNCATION)");
  expect(c).toContain("W5 UP DEVELOPING — ABOVE THE W3 HIGH 7428.25");
  expect(cardMarkup(submicroW5({cap:{below:7580.75,status:"REACHED_COUNT_RULE_BROKEN_OWNER_RECOUNTS"}}),7590)).toContain("CAP REACHED");
  const alt={label:"ALTERNATE PROPOSED, needs owner confirm",alternateLabel:"W4 still extending (C deeper); floor 7340.50",alternateType:"W4_EXTENDING",
    stage:"W4_EXTENDING_PROPOSED_PENDING_OWNER",structuralReference:7340.5,invalidation:{rule:"10m close below 7376.00",closePrice:7370,barStartAz:"2026-12-02 21:30 AZ"},
    levels:[{key:"c1618",ratio:1.618,label:"C 1.618",price:7361,status:"WATCH"},{key:"c2000",ratio:2,label:"C 2.000",price:7342.75,status:"WATCH"}]};
  const a=cardMarkup(submicroW5({transitionState:"PROPOSED_PENDING_OWNER",ownerCountStatus:"INVALIDATED",proposedAlternate:alt}),7370).toUpperCase();
  for(const t of ["SUBMICRO W5 COUNT CHALLENGED — ALTERNATE PROPOSED, NEEDS OWNER CONFIRM","W4 EXTENDING?","W4 STILL EXTENDING — C DEEPER LEVELS",
    "OWNER COUNT INVALIDATED — 10M CLOSE BELOW 7376.00 (CLOSE 7370.00","OWNER: COMMENT CONFIRM OR REJECT"]) expect(a).toContain(t);
});

test("chart lines: W5 targets, truncation line and cap from workingWaveNodes; W4 lines unchanged",()=>{
  const line=(key,kind,label,price,status="WATCH")=>({key,kind,label,price,status,displayOnly:true,noExecution:true});
  const lines=[line("w3e0618","W5_TARGET","W5 target 0.618 x W3",7502.5),line("w1e0382","W5_TARGET","W5 target 0.382 x W1",7504),
    line("w3e0786","W5_TARGET","W5 target 0.786 x W3",7537),line("w5Minimum","TRUNCATION_LINE","W3 high: W5 must clear (below = possible truncation)",7428.25,"TOUCHED"),
    line("w5Cap","CAP","W5 cap: shorter than W3 (below)",7580.75),line("w5Kill","INVALIDATION","W5 kill: 10m close below the W4 low",7376),
    line("hardFloor","HARD_FLOOR","Floor (W1 high): W4 C deeper must not close below",7340.5)];
  const packet={schema:"engine22.workingWaveNodes.v1",authority:"ENGINE22",available:true,readOnly:true,noExecution:true,ownerCountPromotion:false,
    degrees:{submicro:{models:[{modelVersion:"engine22.ownerNov29LowerDegreeResearch.v1.submicro.w5Up",levelLines:lines}],levelLines:lines,levelLinesLabel:"W5 up — targets"}}};
  const s=normalizeEngine22FibPacket({workingWaveNodes:packet}).degrees.submicro;
  expect([s.available,s.activeWave,s.direction,s.label]).toEqual([true,"W5","UP","W5 up — targets"]);
  expect(s.levels.map(l=>[l.kind,l.price,l.color??null])).toEqual([["W5_TARGET",7502.5,null],["W5_TARGET",7504,null],["W5_TARGET",7537,null],
    ["TRUNCATION_LINE",7428.25,"#facc15"],["CAP",7580.75,"#a78bfa"],["INVALIDATION",7376,"#f97316"],["HARD_FLOOR",7340.5,"#ef4444"]]);
  const flat=engine22FlatLevelLines({...packet,degrees:{submicro:{models:[],levelLines:[line("c1000","C_TARGET","W4 expanded flat — C down 1.000",7390.5)]}}});
  expect(flat.activeWave).toBeUndefined();
});

test("owner recount 12/03: DIAGONAL card — W4 low 7318.00, C 2.52 × A, W3 high cleared, kill 7315.50 with no floor",()=>{
  const lv2=(key,ratio,price,basis)=>lv(key,ratio,price,basis);
  const v=cardMarkup(submicroW5({headline:"SUBMICRO W5 UP — W4 COMPLETE AT 7318.00 (OWNER 12/03) — DIAGONAL",
    waveStructure:"DIAGONAL",diagonalNote:"Owner keeps the 5-wave label: DIAGONAL, W4 overlaps W1 (W1-overlap rule does not apply; W4 stays above the W2 low 7223.50)",
    w4Low:{price:7318,dateAz:"2026-12-03",timeAz:"05:15"},w4CompletedOwnerDecisionDate:"2026-12-03",
    w4:{pattern:"EXPANDED_FLAT",a:{start:7428.25,end:7380.5,length:47.75},b:{price:7438.25},c:{start:7438.25,end:7318,length:120.25,ratioOfA:2.52}},
    levels:[lv2("w3e0382",.382,7396.25,"W3"),lv2("w3e0500",.5,7420.5,"W3"),lv2("w3e0618",.618,7444.5,"W3"),lv2("w1e0382",.382,7446,"W1"),
      lv2("w3e0786",.786,7479,"W3"),lv2("w13e0382",.382,7479.5,"W1_START_TO_W3_HIGH"),lv2("w1e0500",.5,7485.75,"W1")],
    targetClusters:[{prices:[7444.5,7446]},{prices:[7479,7479.5]}],
    minimum:{above:7428.25,status:"CLEARED",clearedBy:{source:"OWNER_RECORDED_FEED",high:7432.25,close:7429}},truncationFlag:{active:false},
    cap:{below:7522.75,status:"OK"},killRule:{rule:"10m close below 7315.50",price:7315.5,alternate:"C still extending: no floor, owner recounts"},hardFloor:null,
    armedRules:[{rule:"10m close below 7315.50",alternateType:"W4_EXTENDING",alternateLabel:"C still extending below 7315.50: no floor, owner recounts"}]}),7400);
  const up=v.toUpperCase();
  for(const t of ["SUBMICRO W5 UP — W4 COMPLETE AT 7318.00 (OWNER 12/03) — DIAGONAL","7318.00 (12/03 05:15 AZ) — W4 COMPLETE (OWNER 12/03)",
    "C → 7318.00 (2.52 × A)","DIAGONAL, W4 OVERLAPS W1","7428.25 — W5 MUST CLEAR THE W3 HIGH (CLEARED)","BELOW 7522.75",
    "10M CLOSE BELOW 7315.50 → C STILL EXTENDING: NO FLOOR, OWNER RECOUNTS","W5 UP DEVELOPING — ABOVE THE W3 HIGH 7428.25"]) expect(up).toContain(t);
  expect(v).toContain("Cluster 7444.50 / 7446.00 · 7479.00 / 7479.50");
  for(const p of ["7396.25","7420.50","7444.50","7446.00","7479.00","7479.50","7485.75"]) expect(v).toContain(p);
  expect(up).not.toContain("FLOOR 7340.50");
});
