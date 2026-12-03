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
const card=(v,head)=>{const i=v.indexOf(head);expect(i).toBeGreaterThan(-1);return v.slice(i,i+20000);};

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
