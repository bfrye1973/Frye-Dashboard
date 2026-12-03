// Engine 22 FE (owner 2026-12-03 12:20 AZ: "update the retrace level so system knows when to get in"): the Submicro W5 card
// shows the inner-retrace box (levels, status, zone position, hard limit, pivot source, next targets) and the chart draws
// the inner lines. Without innerRetrace the card and the lines are unchanged. Synthetic fixtures only. Research only.
import {cardMarkup} from "./Engine22SubmicroScenariosA15.test";
import {submicroW5} from "./Engine22SubmicroW5UpFE.test";
import {normalizeEngine22FibPacket} from "../engine22FibDisplayPacket";

const lvl=(key,ratio,price,status="WATCH")=>({key,ratio,label:ratio.toFixed(3),price,status});
const IR=(over={})=>({innerWave:2,status:"INNER2_RETRACE_ZONE_ACTIVE",pivotSource:"OWNER",
  label:"SUBMICRO W5 inner 2 zone touched; last close in the 0.382-0.618 zone (zone 7361.50-7388.50)",
  measuredLeg:{from:{price:7318},to:{price:7432},length:114},
  levels:[lvl("r0236",.236,7405,"BROKEN"),lvl("r0382",.382,7388.5,"TOUCHED"),lvl("r0500",.5,7375),lvl("r0618",.618,7361.5),lvl("r0786",.786,7342.5)],
  zone:{from:7361.5,to:7388.5},zoneTouched:{at:"2026-12-03T21:00:00.000Z",level:7388.5},zonePosition:"IN_ZONE",
  hardLimit:{price:7315.5,brokenAt:null},nextTargets:null,...over});

test("inner-retrace box: owner levels 7405.00 / 7388.50 / 7375.00 / 7361.50 / 7342.50, status, zone position, hard limit",()=>{
  const v=cardMarkup(submicroW5({innerRetrace:IR()}),7380);
  const box=v.slice(v.indexOf("INNER 2 RETRACE OF INNER 1"));
  expect(v).toContain("INNER 2 RETRACE OF INNER 1 7318.00 → 7432.00 (OWNER)");
  for(const t of ["7405.00","7388.50","7375.00","7361.50","7342.50","BROKEN · 10M CLOSE THROUGH","INNER 2 — INNER2 RETRACE ZONE ACTIVE",
    "Zone 7361.50-7388.50: touched · last close in the 0.382-0.618 zone","Hard limit 7315.50","Research only — for the owner and other engines; no Engine 6 permission."]) expect(box).toContain(t);
  expect(box).not.toContain("(AUTO)");
  expect(box.toLowerCase()).not.toMatch(/\b(buy|sell)\b/);
});

test("AUTO pivot labelled; proposal with inner-3 targets; hard limit broken",()=>{
  const a=cardMarkup(submicroW5({innerRetrace:IR({pivotSource:"AUTO",measuredLeg:{from:{price:7318},to:{price:7432.25}}})}),7400);
  expect(a).toContain("INNER 2 RETRACE OF INNER 1 7318.00 → 7432.25 (AUTO)");
  expect(a).toContain("0.236 (AUTO)");
  const p=cardMarkup(submicroW5({innerRetrace:IR({status:"INNER2_COMPLETE_PROPOSED",label:"SUBMICRO W5 INNER 2 COMPLETE PROPOSED 7370.00 (owner decides)",zonePosition:"ABOVE_ZONE",
    nextTargets:{innerWave:3,levels:[{ratio:1,price:7484,provisional:true},{ratio:1.618,price:7554.5,provisional:true}]}})}),7400);
  expect(p).toContain("SUBMICRO W5 INNER 2 COMPLETE PROPOSED 7370.00 (owner decides)");
  expect(p).toContain("Inner 3 targets: 1.000 7484.00 · 1.618 7554.50 (provisional)");
  expect(p).toContain("last close above the zone");
  const h=cardMarkup(submicroW5({innerRetrace:IR({status:"INNER2_HARD_LIMIT_BROKEN",hardLimit:{price:7315.5,brokenAt:"2026-12-03T21:00:00.000Z"}})}),7310);
  expect(h).toContain("HARD LIMIT BROKEN — 10m close beyond 7315.50");
  expect(h).toContain("Hard limit 7315.50 — BROKEN (10m close)");
});

test("absent innerRetrace: card unchanged (no box)",()=>{
  const v=cardMarkup(submicroW5(),7420);
  expect(v).not.toContain("RETRACE OF INNER");
  expect(v).toBe(cardMarkup(submicroW5({innerRetrace:null}),7420));
});

test("chart: INNER_RETRACE / INNER_TARGET / INNER_HARD_LIMIT lines with pivot source and colors",()=>{
  const line=(key,kind,label,price,status="WATCH",pivotSource="OWNER")=>({key,kind,label,price,status,pivotSource,displayOnly:true,noExecution:true});
  const lines=[line("ir2r0236","INNER_RETRACE","Inner 2 retrace 0.236",7405,"BROKEN"),line("ir2r0382","INNER_RETRACE","Inner 2 retrace 0.382",7388.5,"TOUCHED"),
    line("it3x1000","INNER_TARGET","Inner 3 target 1.000 (provisional)",7484),line("ir4Limit","INNER_HARD_LIMIT","Inner-1 high 7432.00: inner 4 must stay above",7432)];
  const packet={schema:"engine22.workingWaveNodes.v1",authority:"ENGINE22",available:true,readOnly:true,noExecution:true,ownerCountPromotion:false,
    degrees:{submicro:{models:[{modelVersion:"engine22.ownerNov29LowerDegreeResearch.v1.submicro.w5Up",levelLines:lines}],levelLines:lines,levelLinesLabel:"W5 up — targets"}}};
  const s=normalizeEngine22FibPacket({workingWaveNodes:packet}).degrees.submicro;
  expect(s.levels.map(l=>[l.kind,l.price,l.status,l.broken===true,l.pivotSource,l.color])).toEqual([
    ["INNER_RETRACE",7405,"TOUCHED",true,"OWNER","#38bdf8"],["INNER_RETRACE",7388.5,"TOUCHED",false,"OWNER","#38bdf8"],
    ["INNER_TARGET",7484,"WATCH",false,"OWNER","#34d399"],["INNER_HARD_LIMIT",7432,"WATCH",false,"OWNER","#ef4444"]]);
});
