// Engine 22 FE: owner degree recount 2026-12-03 15:44 AZ (backend from 22:44Z). Ladder Primary > Intermediate > Minor >
// Minute > Micro > Submicro. Cards: MINOR 1 UP, MINUTE (iii) UP, MICRO ⑤ UP end zone, SUBMICRO (3) W2 extension only.
// Fixture = the backend packet (ownerNov29LowerDegree at 23:30Z on a synthetic tape). Research only.
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import Engine22MarketStructureCard from "./Engine22MarketStructureCard";
import packet from "./Engine22DegreeRecountFE.fixture.json";

const order=["minor","minute","subminute","micro","submicro"];
const markup=(nov29=packet,price=7440)=>renderToStaticMarkup(<Engine22MarketStructureCard
  engine22Display={{version:"engine22Display.v1",degreeOrder:order,degrees:Object.fromEntries(order.map(d=>[d,{label:d,headline:"OLD "+d.toUpperCase(),levels:[],rows:[]}]))}}
  currentWavelength={{ownerNov29LowerDegree:nov29,degrees:{},currentPrice:price,
    ownerRecountV8:{micro:{version:"engine22.ownerRecountNov23.v8.micro",noExecution:true},minor:{},minute:{},subminute:{}}}}/>);
// One card: from its headline to the next card's label element (cards render as separate blocks).
const card=(v,head)=>{const i=v.indexOf(head);expect(i).toBeGreaterThan(-1);const rest=v.slice(i);
  const m=/">(MINOR|MINUTE|SUBMINUTE|MICRO|SUBMICRO)<\/DIV>/i.exec(rest);return m?rest.slice(0,m.index):rest;};

test("SUBMICRO: only (1) 7432.00 / (2) 7394.25 and the W2 extension for (3); levels at or above 7532.75 flagged; no W5 / diagonal / W4 / inner content",()=>{
  const v=markup(),s=card(v,"SUBMICRO (3) UP — (2) COMPLETE AT 7394.25 (OWNER 12/03)"),up=s.toUpperCase();
  expect(up).toContain("W2 EXTENSION FOR (3): (2) LOW 7394.25 + (1) 114.00 X RATIO");
  for(const p of ["7437.75","7451.25","7464.75","7508.25","7539.25","7578.75","7622.25"]) expect(s).toContain(p);
  expect(up.split("AT/ABOVE THE MICRO ⑤ CAP 7532.75").length-1).toBe(3);
  expect(up).toContain("(1) 7318.00");
  expect(up).toContain("7432.00");
  for(const gone of ["DIAGONAL","W5 UP TARGETS","W4 LOW","INNER 2 RETRACE","W5 INNER","W2 RETRACEMENT (LOCKED)"]) expect(up).not.toContain(gone);
});

test("MICRO: ⑤ UP — ④ COMPLETE AT 7318.00; ①-④, cap below 7532.75, kill line, WHERE MICRO ⑤ ENDS with the end-zone bound",()=>{
  const v=markup(),m=card(v,"MICRO ⑤ UP — ④ COMPLETE AT 7318.00 (OWNER 12/03)"),up=m.toUpperCase();
  for(const t of ["① 7340.50","② 7223.50","③ 7438.25","④ 7318.00","WHERE MICRO ⑤ ENDS","BELOW 7532.75","10M CLOSE BELOW 7315.50",
    "④ DIPPED BELOW THE ① HIGH 7340.50 (OVERLAP)","MINUTE (III)","LIKELY END ZONE: SUBMICRO (3) 1.000 7508.25 UP TO THE CAP 7532.75 (BELOW)"]) expect(up).toContain(t);
  for(const p of ["7450.75","7532.75","7539.00"]) expect(m).toContain(p);
  expect(up).toContain("= THE CAP 7532.75");
  expect(up).toContain("ABOVE THE CAP 7532.75");
  expect(up).toContain("KILL RULE ARMED");
  expect(up).not.toContain("W5 INNER");
});

test("MINUTE (iii) and MINOR 1 replace the RECOUNT cards; Subminute stays RECOUNT",()=>{
  const v=markup(),up=v.toUpperCase();
  const mi=card(up,"MINUTE (III) UP — (II) COMPLETE AT 6982.75");
  expect(mi).toContain("(I) 7314.25");
  expect(mi).toContain("(III) ENDS WHERE MICRO ⑤ ENDS");
  const mn=card(up,"MINOR 1 UP — IN PROGRESS FROM 6899 (= MINUTE I–V)");
  expect(mn).toContain("INTERMEDIATE (1)");
  expect(up).toContain("SUBMINUTE — RECOUNT PENDING");
  expect(up).not.toContain(">MINOR — RECOUNT PENDING");
  expect(up).not.toContain(">MINUTE — RECOUNT PENDING");
});

test("without the recount packet (before 22:44Z) the Minor / Minute cards stay RECOUNT",()=>{
  const {minute,minor,...pre}=packet;
  const up=markup({...pre,micro:undefined,submicro:undefined}).toUpperCase();
  expect(up).toContain(">MINOR — RECOUNT PENDING");
  expect(up).toContain(">MINUTE — RECOUNT PENDING");
});

// ---- Sentinel #281 fixes, owner 12/03 16:19 AZ (Submicro (2) ABC) and the owner one-list standard (16:29 AZ) ----
const abcPacket=require("./Engine22DegreeRecountAbcFE.fixture.json");
const cEndPacket=require("./Engine22DegreeRecountCEndFE.fixture.json");

test("Minor / Minute risk strips come from the recount data (no stale W4/W5 or W1/W2 strip)",()=>{
  const up=markup().toUpperCase();
  const mi=card(up,"MINUTE (III) UP — (II) COMPLETE AT 6982.75");
  expect(mi).toContain("(II) MUST HOLD ABOVE 6899.00");
  const mn=card(up,"MINOR 1 UP — IN PROGRESS FROM 6899 (= MINUTE I–V)");
  expect(mn).toContain("MINOR 1 START 6899.00 (PRIMARY W4 LOW)");
  for(const stale of ["W4 ORIGIN • W5 REVIEW","BELOW W4 ORIGIN REQUIRES W5 RECOUNT REVIEW","W1 ORIGIN • W2 COUNT","BELOW W1 ORIGIN BREACHES CURRENT MINUTE W2 COUNT"]) expect(up).not.toContain(stale);
});

test("Submicro (3) strip: 'Below the (1) start 7318.00 breaks the count'",()=>{
  const s=card(markup().toUpperCase(),"SUBMICRO (3) UP — (2) COMPLETE AT 7394.25 (OWNER 12/03)");
  expect(s).toContain("BELOW THE (1) START 7318.00 BREAKS THE COUNT");
  expect(s).not.toContain("BELOW THE W2 LOW BREAKS THE W3 COUNT");
});

test("W3-end proposal on a recount card: (3)/(4) marks, 'NEEDS OWNER CONFIRM' once",()=>{
  for(const lbl of ["(3) END PROPOSED 7450.00 — (4) DOWN (needs owner confirm)","W3 END PROPOSED 7450.00 — W4 DOWN (needs owner confirm)"]){
    const sub={...packet.submicro,transitionState:"PROPOSED_PENDING_OWNER",ownerCountStatus:"W3_END_PROPOSED",
      proposedAlternate:{kind:"W3_END",label:"ALTERNATE PROPOSED, needs owner confirm",alternateLabel:lbl,levels:[],invalidation:{rule:"W3-end test (a)"}}};
    const up=markup({...packet,submicro:sub}).toUpperCase();
    expect(up).toContain("SUBMICRO (3) END PROPOSED 7450.00 — (4) DOWN — NEEDS OWNER CONFIRM");
    const h=up.indexOf("SUBMICRO (3) END PROPOSED");
    expect(up.slice(h,h+120).split("NEEDS OWNER CONFIRM").length-1).toBe(1);
  }
});

test("SUBMICRO (2) DOWN — ABC, C IN PROGRESS: one list (retracement 0.236-0.786 with C tags) + hard limit; early warning / kill strip; Micro re-measure note",()=>{
  const up=markup(abcPacket,7400).toUpperCase(),s=card(up,"SUBMICRO (2) DOWN — ABC, C IN PROGRESS");
  expect(s).toContain("(2) RETRACEMENT OF (1) 7318.00 → 7432.00 — ONE LIST");
  for(const p of ["7405.00","7388.50","7375.00","7361.50","7342.50"]) expect(s).toContain(p);
  expect(s).toContain("C CONFIRMS (1.272 × A AT 7372.50)");
  expect(s).toContain("C CONFIRMS (1.618 × A AT 7359.00)");
  expect(s).toContain("HARD LIMIT 7318.00");
  // Sentinel #281: shown once in the (2) group (title only); the strip and the Hard limit row are separate.
  const grp=s.slice(s.indexOf("(2) RETRACEMENT OF (1)"),s.indexOf("INVALIDATION ZONES"));
  expect(grp.split("HARD LIMIT 7318.00").length-1).toBe(1);
  expect(s).not.toContain("C DOWN FROM B 7422.50");
  for(const t of ["7392.75","7422.50","EARLY WARNING","7359.00","HARD LIMIT (KILL)","BELOW THE (1) START 7318.00 BREAKS THE COUNT","KILL RULE ARMED"]) expect(s).toContain(t);
  const m=card(up,"MICRO ⑤ UP — ④ COMPLETE AT 7318.00 (OWNER 12/03)");
  expect(m).toContain("RE-MEASURED ONCE SUBMICRO (3) STARTS");
  expect(m).toContain("AS BUILT FROM SUBMICRO (2) 7394.25");
});

test("C end proposed: (3) W2 extension from the proposed C low 7378.00, flagged at/above the Micro ⑤ cap",()=>{
  const s=card(markup(cEndPacket,7415).toUpperCase(),"SUBMICRO (2) DOWN — ABC, C IN PROGRESS");
  expect(s).toContain("(3) W2 EXTENSION FROM THE PROPOSED C LOW 7378.00 (NEEDS OWNER CONFIRM)");
  for(const p of ["7421.50","7435.00","7448.50","7492.00","7523.00","7562.50","7606.00"]) expect(s).toContain(p);
  expect(s.split("AT OR ABOVE THE MICRO ⑤ CAP 7532.75").length-1).toBe(2);
  expect(s).toContain("SUBMICRO (2) END PROPOSED 7378.00 — (3) UP (NEEDS OWNER CONFIRM)");
});
