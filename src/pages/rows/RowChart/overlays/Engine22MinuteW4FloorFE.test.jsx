// Engine 22 FE: owner correction 2026-12-06 15:19 AZ (backend from 22:19Z): a wave 4's hard limit is the wave 1 top. Minute (iv)
// floor / kill = C low 7278.75 (count dead below); rows below the C low and Submicro C targets below the floor are greyed, not
// WATCH; no 6982.75 hard limit. Chart (owner 15:36 AZ): Minute nodes from ownerNov29LowerDegree.minute are read; Minute = red.
// Fixture = the backend packet (ownerNov29LowerDegree at 23:00Z, after the owner 15:39 AZ corrections; synthetic tape). Research only.
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import Engine22MarketStructureCard from "./Engine22MarketStructureCard";
import packet from "./Engine22MinuteW4FloorFE.fixture.json";
import {validatedEngine22WorkingNodeAnchors} from "../engine22WorkingNodeReader";
import {createDefaultWaveNodeStyles} from "../waveNodePresentation";

const order=["minor","minute","subminute","micro","submicro"];
const markup=(nov29=packet,price=7301)=>renderToStaticMarkup(<Engine22MarketStructureCard
  engine22Display={{version:"engine22Display.v1",degreeOrder:order,degrees:Object.fromEntries(order.map(d=>[d,{label:d,headline:"OLD "+d.toUpperCase(),levels:[],rows:[]}]))}}
  currentWavelength={{ownerNov29LowerDegree:nov29,degrees:{},currentPrice:price,
    ownerRecountV8:{micro:{version:"engine22.ownerRecountNov23.v8.micro",noExecution:true},minor:{},minute:{},subminute:{}}}}/>);
const card=(v,head)=>{const i=v.indexOf(head);expect(i).toBeGreaterThan(-1);const rest=v.slice(i);
  const m=/">(MINOR|MINUTE|SUBMINUTE|MICRO|SUBMICRO)<\/DIV>/i.exec(rest);return m?rest.slice(0,m.index):rest;};

test("MINUTE (iv): floor 7278.75 = count dead; (i) top 7314.25 passed; rows below the C low greyed; no 6982.75 hard limit",()=>{
  const m=card(markup(),"MINUTE (iv) DOWN — FIBS IN, MIGHT BE DONE (CANDIDATE)"),up=m.toUpperCase();
  for(const t of ["FLOOR 7278.75 (COUNT DEAD BELOW)","7278.75 — 10M CLOSE BELOW = COUNT DEAD, OWNER RECOUNTS","(I) TOP 7314.25: ALREADY PASSED BY 35.50",
    "FLOOR — COUNT DEAD BELOW","(I) TOP — PASSED","COUNT DEAD: OWNER TO RECOUNT","BEAR CASE ONLY"]) expect(up).toContain(t);
  expect(up.split("BELOW THE C LOW: COUNT DEAD").length-1).toBe(4);
  for(const p of ["7330.25","7264.00","7210.50","7157.00","7080.75","7535.25","7611.50","7694.00"]) expect(m).toContain(p);
  expect(up).toContain("(III) 7437.25 (12/02 10:00 AZ) (453.50 PTS)");
  expect(up).toContain("(II) 6983.75 (11/25 07:00 AZ)");
  expect(up).not.toContain("HARD LIMIT 6982.75");
  expect(up).not.toContain("HARD LIMIT 6983.75");
  expect(up).not.toContain("C EXTENDING");
  expect(up.split(">WATCH<").length-1).toBe(3); // only the three (v) "next if (iv) holds" targets are WATCH
});

test("SUBMICRO: 1.0 reached, 1.272 HIT; 1.618 / 2.0 below the floor (not valid); kill = count dead",()=>{
  const s=card(markup(),"SUBMICRO — MINUTE (iv) C TARGETS"),up=s.toUpperCase();
  for(const p of ["7311.75","7278.75","7236.50","7190.00"]) expect(s).toContain(p);
  expect(up).toContain("C CONFIRMS (1.272 × A AT 7278.75)");
  expect(up.split("BELOW THE FLOOR: NOT VALID").length-1).toBe(2);
  expect(up).toContain("COUNT DEAD: OWNER TO RECOUNT");
  expect(up).not.toContain("NEXT C TARGETS");
  expect(up).not.toContain("6982.75");
  expect(up).not.toContain("6983.75");
});

test("chart: Minute nodes from the owner-anchor Minute card are read; Minute default colour is red",()=>{
  const node=(label,price,az,utc)=>({degree:"minute",approvalStatus:"RESEARCH",selectedForResearchDisplay:true,sourcePath:"currentWavelength.ownerNov29LowerDegree.minute",
    nodeId:"n-"+label,modelVersion:"engine22.ownerNov29LowerDegreeResearch.v1.minute.w4EndCandidate",sourceRevision:"r",label,priceBasisStatus:"UNVERIFIED",price,
    marketAtUtc:utc,ownerArizonaTime:az,presentationAllowed:true,plotAllowed:false,noExecution:true,waveCompletionConfirmed:false});
  const pkt={schema:"engine22.workingWaveNodes.v1",authority:"ENGINE22",available:true,symbol:"ES",readOnly:true,noExecution:true,ownerCountPromotion:false,fingerprint:"f",
    degrees:{minute:{degree:"minute",nodes:[node("(i)",7314.25,"2026-11-23 08:30 AZ","2026-11-23T15:30:00.000Z"),node("(iv) C = (iv) end (CANDIDATE)",7278.75,"2026-12-04 13:00 AZ","2026-12-04T20:00:00.000Z")]}}};
  expect(validatedEngine22WorkingNodeAnchors(pkt,"minute").map(n=>[n.label,n.price])).toEqual([["(i)",7314.25],["(iv) C = (iv) end (CANDIDATE)",7278.75]]);
  const bad={...pkt,degrees:{minute:{degree:"minute",nodes:[{...pkt.degrees.minute.nodes[0],sourcePath:"currentWavelength.ownerNov29LowerDegree.submicro"}]}}};
  expect(validatedEngine22WorkingNodeAnchors(bad,"minute")).toEqual([]);
  expect(createDefaultWaveNodeStyles().MINUTE.color).toBe("#ef4444");
});

test("MICRO ⑤ status reads the owner-set 7437.25 at 12/02 10:00 (no pending 06:30 / 10:30 text)",()=>{
  const m=card(markup(),"MICRO ⑤ COMPLETE AT 7437.25"),up=m.toUpperCase();
  expect(up).toContain("MICRO ⑤ HIGH 7437.25 = MINUTE (III) END (12/02 10:00 AZ, OWNER-SET)");
  expect(up).not.toContain("OWNER TO CONFIRM 06:30 VS 10:30");
});
