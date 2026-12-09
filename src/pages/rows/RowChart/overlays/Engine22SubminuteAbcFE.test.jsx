// Engine 22 FE: owner 2026-12-08 15:03 AZ "update strategy cards subminute" (backend from 22:03Z, WAVE_RULES P14). The Subminute card shows
// the A-B-C after the Minute (ii) low, Subminute (1) up, (2) down in motion with only its own fibs, the NEXT (3) row and the P5 completion
// levels; the Submicro card is neutral (superseded). Fixture = backend packets built from the owner anchors + synthetic 10m bars (holding /
// running low 7241 / 10m close 7212.50 below the must hold / 10m close 7189 below the owner invalidation). No market data. Research only.
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import Engine22MarketStructureCard from "./Engine22MarketStructureCard";
import fx from "./Engine22SubminuteAbcFE.fixture.json";

const order=["minor","minute","subminute","micro","submicro"];
const html=(nov29,price=7256)=>renderToStaticMarkup(<Engine22MarketStructureCard
  engine22Display={{version:"engine22Display.v1",degreeOrder:order,degrees:Object.fromEntries(order.map(d=>[d,{label:d,headline:"OLD "+d.toUpperCase(),levels:[],rows:[]}]))}}
  engine22V3Projection={{available:true,shadowOnly:true,v3LiveShadow:{shadowOnly:true,degrees:{minute:{shadowOnly:true,activeWave:"W3",dataStatus:"EVIDENCE_PENDING",levels:[]}}}}}
  currentWavelength={{ownerNov29LowerDegree:nov29,degrees:{minute:{activeWave:"W3",state:"OLD",levels:[]}},currentPrice:price,
    ownerRecountV8:{micro:{version:"engine22.ownerRecountNov23.v8.micro",noExecution:true},minor:{},minute:{},subminute:{}}}}/>);
const card=(v,head)=>{const i=v.indexOf(head);expect(i).toBeGreaterThan(-1);const rest=v.slice(i);
  const m=/">(MINOR|MINUTE|SUBMINUTE|MICRO|SUBMICRO)<\/DIV>/i.exec(rest);return m?rest.slice(0,m.index):rest;};
const SM_HEAD="SUBMINUTE (A) 7212.25 · (B) 7273.25 · (C) 7212.75 (CANDIDATE) — (1) UP 7212.75 → 7272.25 (59.50 pts, candidate) — (2) DOWN in motion";

test("holding: Subminute card = A-B-C list, (2) fibs only, hard limit 7212.75, NEXT (3) row, completion levels, owner drawn note; no RECOUNT PENDING",()=>{
  const view=html(fx.holding),up=view.toUpperCase();
  const s=card(view,SM_HEAD).toUpperCase();
  expect(s).toContain("SUBMINUTE (2) RETRACE OF (1) 7212.75 → 7272.25 (59.50); HARD LIMIT 7212.75");
  for(const p of ["7258.25","7249.50","7242.50","7235.50","7225.50"]) expect(s).toContain(p);
  expect(s).toContain("(A) 7212.25 (12/07 17:00 AZ) · (B) 7273.25 (12/08 02:00 AZ) · (C) 7212.75 (12/08 09:00 AZ) — CANDIDATE");
  expect(s).toContain("DOWN IN MOTION — LOW SO FAR 7250.50");
  expect(s).toContain("OWNER DRAWN (2) ≈ 7228 (BETWEEN 0.618 7235.50 AND 0.786 7225.50)");
  expect(s).toContain("(3) UP FROM 7250.50: 1.000 7310.00 · 1.272 7326.25 · 1.618 7346.75 · 2.000 7369.50 · 2.618 7406.25 — MUST EXCEED 7272.25");
  expect(s).toContain("MUST HOLD 7212.75 · BEST ZONE 7242.50–7235.50 · DEEPEST 7225.50 · BREAK 7272.25 · HOLDING");
  expect(s).toContain("5 WAVES UP FROM (C) + 10M CLOSE ABOVE (B) 7273.25 — OWNER CONFIRMS");
  expect(s).toContain("10M CLOSE BELOW 7190.00 (OWNER: &QUOT;USE 7190 CURRENT LINE&QUOT;)");
  expect(s).toContain("10M CLOSE BELOW 7190.00 (OWNER INVALIDATION — THE ONLY LINE THAT STOPS NEW TRADES)");
  expect(s).toContain("MUST HOLD (C) — DISPLAY");
  expect(s).toContain("C EXTENDING, COUNT VOID (NOT A KILL)");
  expect(s).toContain("KILL — OWNER INVALIDATION");
  expect(s).not.toContain("RECOUNT PENDING");
  // Submicro: neutral, no levels.
  const sm=card(view,"Submicro: owner count superseded by Subminute A-B-C (owner 12/08 15:03); Submicro waves inside Subminute (2) not labelled").toUpperCase();
  expect(sm).toContain("SUPERSEDED");
  expect(sm).toContain("NONE — SEE THE SUBMINUTE CARD");
  for(const p of ["7258.25","7249.00","7241.50","7233.75","7223.25"]) expect(sm).not.toContain(p);
  expect(sm).not.toContain("SUBMICRO 3");
  // Minute (iii) card still there.
  expect(up).toContain("MINUTE (II) C END CANDIDATE 7209.50 — MINUTE (III) UP CANDIDATE");
});

test("running low 7241: 0.382 / 0.5 touched, NEXT from 7241.00, completion TOUCHED",()=>{
  const s=card(html(fx.touched),SM_HEAD).toUpperCase();
  expect(s).toContain("LOW SO FAR 7241.00");
  expect(s).toContain("(3) UP FROM 7241.00: 1.000 7300.50");
  expect(s).toContain("· TOUCHED");
});

test("10m close 7212.50 below (C): count void, C extending — not a kill (owner 12/08 16:43 AZ); no (3) targets, no levels",()=>{
  const s=card(html(fx.countVoid),"SUBMINUTE COUNT VOID — (C) EXTENDING (C low so far 7212.50); owner to set the new (C)").toUpperCase();
  expect(s).toContain("VOID — SUBMINUTE (1) / (2) FROM 7212.75 VOID");
  expect(s).toContain("NO (3) TARGETS UNTIL THE OWNER SETS THE NEW (C)");
  expect(s).toContain("MUST HOLD (C) — DISPLAY — COUNT VOID");
  expect(s).not.toContain("KILL — OWNER INVALIDATION — FIRED");
  for(const p of ["7258.25","7249.50","7242.50"]) expect(s).not.toContain(p+" —");
});

test("10m close 7189 below the owner invalidation: kill fired on the Subminute card",()=>{
  const s=card(html(fx.killed),"OWNER INVALIDATION 7190.00 BROKEN").toUpperCase();
  expect(s).toContain("FIRED 12/08 16:10 AZ — 10M CLOSE BELOW 7190.00");
  expect(s).toContain("KILL — OWNER INVALIDATION — FIRED");
  expect(s).toContain("A-B-C PATTERN DEAD: 10M CLOSE 7189.00 BELOW THE OWNER LINE 7190.00");
});

test("unknown Subminute stage: neutral card, no crash, no levels",()=>{
  const odd={...fx.holding,subminute:{...fx.holding.subminute,stage:"SOMETHING_NEW",headline:"SUBMINUTE ODD STAGE"}};
  const s=card(html(odd),"SUBMINUTE ODD STAGE").toUpperCase();
  expect(s).toContain("STAGE NOT RECOGNISED BY THIS CARD: NO LEVELS SHOWN");
  expect(s).toContain("SOMETHING NEW");
  expect(s).not.toContain("7258.25");
  // Missing pieces never crash.
  const thin={...fx.holding,subminute:{degree:"subminute",stage:"W2_DOWN_AFTER_W1_UP_AFTER_ABC_CANDIDATE",headline:"SUBMINUTE THIN",noExecution:true}};
  expect(()=>html(thin)).not.toThrow();
  expect(()=>html({...fx.holding,subminute:null})).not.toThrow();
});

test("Subminute expected but card missing: \"Subminute card missing — gate UNKNOWN\", not the old RECOUNT fallback",()=>{
  const view=html({...fx.holding,subminute:null,subminuteExpected:true}).toUpperCase();
  const s=card(view,"SUBMINUTE CARD MISSING — COUNT GATE UNKNOWN (NO NEW TRADES)");
  expect(s).toContain("SUBMINUTE CARD MISSING — GATE UNKNOWN");
  expect(s).not.toContain("RECOUNT PENDING");
});
