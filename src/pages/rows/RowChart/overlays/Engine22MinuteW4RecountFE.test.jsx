// Engine 22 FE: owner recount 2026-12-06 (13:26 / 14:01 AZ; backend from 21:01Z). Cards: MINUTE (iv) DOWN — regular flat, end
// CANDIDATE (one list + hard limit, confirm / kill, R2 overlap, (v) targets); MICRO ①-⑤ complete; SUBMICRO = the (iv) C targets.
// Fixture = the backend packet (ownerNov29LowerDegree at 23:00Z on a synthetic tape). Research only.
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import Engine22MarketStructureCard from "./Engine22MarketStructureCard";
import packet from "./Engine22MinuteW4RecountFE.fixture.json";

const order=["minor","minute","subminute","micro","submicro"];
const markup=(nov29=packet,price=7301)=>renderToStaticMarkup(<Engine22MarketStructureCard
  engine22Display={{version:"engine22Display.v1",degreeOrder:order,degrees:Object.fromEntries(order.map(d=>[d,{label:d,headline:"OLD "+d.toUpperCase(),levels:[],rows:[]}]))}}
  currentWavelength={{ownerNov29LowerDegree:nov29,degrees:{},currentPrice:price,
    ownerRecountV8:{micro:{version:"engine22.ownerRecountNov23.v8.micro",noExecution:true},minor:{},minute:{},subminute:{}}}}/>);
const card=(v,head)=>{const i=v.indexOf(head);expect(i).toBeGreaterThan(-1);const rest=v.slice(i);
  const m=/">(MINOR|MINUTE|SUBMINUTE|MICRO|SUBMICRO)<\/DIV>/i.exec(rest);return m?rest.slice(0,m.index):rest;};

test("MINUTE (iv) DOWN: one list 7329.75 / 7263.50 / 7210.00 / 7156.25 / 7080.00, hard limit 6982.75, confirm / kill, overlap, (v) targets",()=>{
  const v=markup(),m=card(v,"MINUTE (iv) DOWN — FIBS IN, MIGHT BE DONE (CANDIDATE)"),up=m.toUpperCase();
  for(const p of ["7329.75","7263.50","7210.00","7156.25","7080.00"]) expect(m).toContain(p);
  for(const t of ["(IV) RETRACE OF (III) 6982.75 → 7437.00 — ONE LIST · HARD LIMIT 6982.75","10M CLOSE ABOVE 7433.50","10M CLOSE BELOW 7278.75",
    "(I) HIGH 7314.25 (R2 OVERLAP): OWNER ACCEPTED","REGULAR FLAT","(97% OF A)","1.27 × A","END CANDIDATE","06:30 KEPT; 10:30 PENDING OWNER",
    "NEXT IF (IV) HOLDS: (V) UP — TARGETS FROM THE (IV) LOW 7278.75 (PROVISIONAL)","CONFIRM (ABOVE)","KILL — (IV) DONE"]) expect(up).toContain(t);
  for(const p of ["7535.25","7611.25","7694.00"]) expect(m).toContain(p);
  expect(up).not.toContain("(III) UP");
  // the (iv) table comes before the (v) "next if (iv) holds" list
  expect(up.indexOf("0.786")).toBeLessThan(up.indexOf("NEXT IF (IV) HOLDS: (V) UP — TARGETS"));
});

test("SUBMICRO = (iv) C targets: 7312.00 / 7279.00 HIT / 7237.00 / 7190.50; no Submicro (1)/(2) content",()=>{
  const v=markup(),s=card(v,"SUBMICRO — MINUTE (iv) C TARGETS"),up=s.toUpperCase();
  for(const p of ["7312.00","7279.00","7237.00","7190.50"]) expect(s).toContain(p);
  for(const t of ["HIT: C LOW 7278.75","TOUCHED · OWNER C LOW","B 7433.50 - A 121.50 X RATIO","MINUTE (IV) C","HARD LIMIT"]) expect(up).toContain(t);
  for(const gone of ["7392.75","7422.50","7394.25","7532.75","(2) DOWN","(3) UP"]) expect(up).not.toContain(gone);
});

test("MICRO ①-⑤ complete = Minute (iii) end; no ⑤ UP end zone, cap or 7315.50 kill",()=>{
  const v=markup(),m=card(v,"MICRO ⑤ COMPLETE AT 7437.00 = MINUTE (iii) END"),up=m.toUpperCase();
  for(const t of ["① 7340.50","② 7223.50","③ 7428.25","④ 7380.50","⑤ 7437.00"]) expect(up).toContain(t);
  for(const gone of ["7532.75","7315.50","WHERE MICRO ⑤ ENDS","7438.25","7318.00"]) expect(up).not.toContain(gone);
  const mn=card(v.toUpperCase(),"MINOR 1 UP — IN PROGRESS FROM 6899 (= MINUTE I–V)");
  expect(mn).toContain("INTERMEDIATE (1)");
});

test("chart lines: the Submicro C-targets card draws its C targets, the kill line and the confirm line",()=>{
  const {engine22FlatLevelLines}=require("../engine22FibDisplayPacket");
  const lines=[["C_TARGET",7312,"Minute (iv) C 1.000"],["C_TARGET",7279,"Minute (iv) C 1.272 (HIT)"],["C_TARGET",7237,"Minute (iv) C 1.618"],["C_TARGET",7190.5,"Minute (iv) C 2.000"],
    ["INVALIDATION",7278.75,"Minute (iv) end kill: 10m close below 7278.75"],["CONFIRM",7433.5,"Minute (iv) end confirms: 10m close above 7433.50"]]
    .map(([kind,price,label],i)=>({key:"k"+i,kind,label,price,status:"WATCH",displayOnly:true,noExecution:true}));
  const packet={schema:"engine22.workingWaveNodes.v1",authority:"ENGINE22",available:true,readOnly:true,noExecution:true,ownerCountPromotion:false,
    degrees:{submicro:{levelLines:lines,levelLinesLabel:"SUBMICRO — MINUTE (iv) C TARGETS",models:[{modelVersion:"engine22.ownerNov29LowerDegreeResearch.v1.submicro.parentW4C",levelLines:lines}]}}};
  const out=engine22FlatLevelLines(packet);
  expect(out.levels.map(l=>[l.kind,l.price])).toEqual(lines.map(l=>[l.kind,l.price]));
  expect(out.levels.find(l=>l.kind==="CONFIRM").color).toBe("#22c55e");
});
