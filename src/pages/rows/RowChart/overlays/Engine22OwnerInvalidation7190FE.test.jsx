// Engine 22 FE: owner 2026-12-08 08:41 AZ "lets make the invalidation zone 7190 not 7209" (backend from 15:41Z, owner override).
// The Minute must hold and the Submicro hard limit read "OWNER INVALIDATION 7190.00"; 7209.50 is shown as the C low (rule-based limit).
// Fixture = backend packets built from the owner anchors + synthetic 10m bars (holding / close 7195 = C extending / close 7189 = broken).
// No market data. Research only.
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import Engine22MarketStructureCard from "./Engine22MarketStructureCard";
import fx from "./Engine22OwnerInvalidation7190FE.fixture.json";

const order=["minor","minute","subminute","micro","submicro"];
const html=(nov29,price=7250)=>renderToStaticMarkup(<Engine22MarketStructureCard
  engine22Display={{version:"engine22Display.v1",degreeOrder:order,degrees:Object.fromEntries(order.map(d=>[d,{label:d,headline:"OLD "+d.toUpperCase(),levels:[],rows:[]}]))}}
  engine22V3Projection={{available:true,shadowOnly:true,v3LiveShadow:{shadowOnly:true,degrees:{minute:{shadowOnly:true,activeWave:"W3",dataStatus:"EVIDENCE_PENDING",levels:[]}}}}}
  currentWavelength={{ownerNov29LowerDegree:nov29,degrees:{minute:{activeWave:"W3",state:"OLD",levels:[]}},currentPrice:price,
    ownerRecountV8:{micro:{version:"engine22.ownerRecountNov23.v8.micro",noExecution:true},minor:{},minute:{},subminute:{}}}}/>);
const card=(v,head)=>{const i=v.indexOf(head);expect(i).toBeGreaterThan(-1);const rest=v.slice(i);
  const m=/">(MINOR|MINUTE|SUBMINUTE|MICRO|SUBMICRO)<\/DIV>/i.exec(rest);return m?rest.slice(0,m.index):rest;};

test("holding: both cards show OWNER INVALIDATION 7190.00; 7209.50 shown as the C low; no plain HARD LIMIT 7209.50",()=>{
  const v=html(fx.holding),up=v.toUpperCase();
  const s=card(v,"SUBMICRO 1 UP (candidate) 7209.50 → 7273.25").toUpperCase();
  expect(s).toContain("SUBMICRO 2 RETRACE OF 1 7209.50 → 7273.25 · OWNER INVALIDATION 7190.00 (C LOW 7209.50)");
  expect(s).toContain("10M CLOSE BELOW 7190.00 → MINUTE (II) C NOT DONE / COUNT WRONG, OWNER TO RECOUNT");
  expect(s).toContain("7209.50 = MINUTE (II) C LOW (RULE-BASED WAVE-2 LIMIT)");
  for(const p of ["7258.25","7249.00","7241.50","7233.75","7223.25"]) expect(s).toContain(p);
  expect(up).not.toContain("HARD LIMIT 7209.50");
  expect(up).toContain("OWNER INVALIDATION");
  const m=card(v,"MINUTE (ii) C END CANDIDATE 7209.50 — MINUTE (iii) UP CANDIDATE").toUpperCase();
  expect(m).toContain("MUST HOLD — OWNER INVALIDATION 7190.00 (OWNER 12/08 08:41 AZ)");
  expect(m).toContain("10M CLOSE BELOW 6982.50");
});

test("close 7195 (C extending): not broken; Submicro count VOID (no live Submicro 2 levels); Minute (ii) C EXTENDING; (iii) targets provisional",()=>{
  const v=html(fx.cExtending);
  const s=card(v,"SUBMICRO COUNT VOID — MINUTE (ii) C EXTENDING (C low so far 7193.00); owner to set the new Submicro 1 start").toUpperCase();
  expect(s).toContain("C EXTENDING — SUBMICRO COUNT RESTARTS FROM THE NEW C LOW 7193.00 (OWNER TO CONFIRM)");
  expect(s).toContain("VOID — SUBMICRO 1 / 2 FROM 7209.50 VOID: PRICE WENT BELOW THE SUBMICRO 1 START");
  expect(s).toContain("OWNER TO SET THE NEW SUBMICRO 1 START");
  expect(s).not.toContain("DOWN IN MOTION");
  expect(s).not.toContain("SUBMICRO 3 MUST EXCEED");
  expect(s).not.toContain("SUBMICRO 2 IS DONE ONLY WHEN");
  expect(s).not.toContain("FIRED");
  for(const p of ["7258.25","7249.00","7241.50","7233.75","7223.25"]) expect(s).not.toContain(p);
  const m=card(v,"MINUTE (ii) C EXTENDING — C low so far 7193.00 (was 7209.50)").toUpperCase();
  expect(m).toContain("PROVISIONAL — MEASURED FROM 7209.50");
  expect(m).toContain("7665.25");
});

test("close 7189: owner invalidation broken on both cards",()=>{
  const v=html(fx.broken);
  const m=card(v,"MINUTE (ii) C NOT DONE — COUNT WRONG, OWNER TO RECOUNT").toUpperCase();
  expect(m).toContain("BELOW OWNER INVALIDATION 7190.00 → MINUTE (II) C NOT DONE / COUNT WRONG, OWNER TO RECOUNT");
  expect(m).toContain("MUST HOLD — OWNER INVALIDATION — BROKEN");
  const s=card(v,"OWNER INVALIDATION 7190.00 BROKEN").toUpperCase();
  expect(s).toContain("OWNER INVALIDATION — FIRED");
  expect(s).toContain("NO SUBMICRO 3 TARGETS");
});
