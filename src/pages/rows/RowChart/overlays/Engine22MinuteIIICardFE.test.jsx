// Engine 22 FE: owner 2026-12-08 06:12 AZ (backend from 13:12Z): "put next levels to look for in minute 3 up and submicro 1 up in strategy
// card". Minute card = "MINUTE (ii) C END CANDIDATE 7209.50 — MINUTE (iii) UP CANDIDATE" ((iii) targets, hurdles, must hold, (ii) backstop);
// Submicro card = Submicro 1 up (candidate) / Submicro 2 down in motion (only the Submicro 2 fibs + NEXT Submicro 3 up).
// Fixture = the backend packet built from the owner anchors only (no market data). Research only.
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import Engine22MarketStructureCard from "./Engine22MarketStructureCard";
import packet from "./Engine22MinuteIIICardFE.fixture.json";
import breach from "./Engine22MinuteIIIBreachFE.fixture.json";

const order=["minor","minute","subminute","micro","submicro"];
const clone=x=>JSON.parse(JSON.stringify(x));
const html=(nov29=packet,price=7250)=>renderToStaticMarkup(<Engine22MarketStructureCard
  engine22Display={{version:"engine22Display.v1",degreeOrder:order,degrees:Object.fromEntries(order.map(d=>[d,{label:d,headline:"OLD "+d.toUpperCase(),levels:[],rows:[]}]))}}
  engine22V3Projection={{available:true,shadowOnly:true,v3LiveShadow:{shadowOnly:true,degrees:{minute:{shadowOnly:true,activeWave:"W3",dataStatus:"EVIDENCE_PENDING",levels:[]}}}}}
  currentWavelength={{ownerNov29LowerDegree:nov29,degrees:{minute:{activeWave:"W3",state:"OLD",levels:[{key:"x",label:"W3 1.618",price:7999.25,status:"WATCH"}]}},currentPrice:price,
    ownerRecountV8:{micro:{version:"engine22.ownerRecountNov23.v8.micro",noExecution:true},minor:{},minute:{},subminute:{}}}}/>);
const card=(v,head)=>{const i=v.indexOf(head);expect(i).toBeGreaterThan(-1);const rest=v.slice(i);
  const m=/">(MINOR|MINUTE|SUBMINUTE|MICRO|SUBMICRO)<\/DIV>/i.exec(rest);return m?rest.slice(0,m.index):rest;};

test("12/08 packet renders without throwing; no card falls into a generic or old layout",()=>{
  let v;
  expect(()=>{v=html();}).not.toThrow();
  const up=v.toUpperCase();
  expect(up).not.toContain("CARD LAYOUT NOT PUBLISHED FOR THIS STAGE");
  expect(up).not.toContain("W2 DOWN DEVELOPING — W2 LOW NOT ESTABLISHED");
});

test("MINUTE: (iii) targets from 7209.50, hurdles, must hold 7209.50, kill 6982.50, (ii) backstop line",()=>{
  const m=card(html(),"MINUTE (ii) C END CANDIDATE 7209.50 — MINUTE (iii) UP CANDIDATE"),up=m.toUpperCase();
  for(const p of ["7665.25","7789.25","7947.00","8121.00","8402.75"]) expect(m).toContain(p);
  for(const p of ["7319.75","7433.50","7438.25"]) expect(m).toContain(p);
  expect(up).toContain("(III) TARGETS FROM 7209.50 = (I) 455.75 X RATIO");
  expect(up).toContain("MUST HOLD 7209.50: A 10M CLOSE BELOW = (II) C NOT DONE → 7188.00 / 7156.50");
  expect(up).not.toContain("NONE PUBLISHED");
  expect(up).toContain("10M CLOSE BELOW 6982.50");
  expect(up).toContain("(II) BACKSTOP");
  for(const p of ["7330.75","7264.25","7210.50","7156.50","7080.00"]) expect(m).toContain(p);
  expect(up).toContain("MINUTE (III) UP CANDIDATE — OWNER 12/08");
  expect(m).not.toContain("7999.25");
  expect(up).not.toContain("V3 SHADOW");
});

test("SUBMICRO: only the Submicro 2 fibs + hard limit 7209.50; NEXT Submicro 3 up from 7244.75, must exceed 7273.25",()=>{
  const s=card(html(),"SUBMICRO 1 UP (candidate) 7209.50 → 7273.25"),up=s.toUpperCase();
  for(const p of ["7258.25","7249.00","7241.50","7233.75","7223.25"]) expect(s).toContain(p);
  // Owner low-so-far touches render as touched (Sentinel #681 finding 1), not WATCH.
  expect((up.match(/TOUCHED · OWNER W2 LOW SO FAR/g)||[]).length).toBe(2);
  expect((up.match(/>WATCH</g)||[]).length).toBe(3);
  expect(up).toContain("SUBMICRO 2 RETRACE OF 1 7209.50 → 7273.25 · HARD LIMIT 7209.50");
  expect(up).toContain("LOW SO FAR 7244.75");
  expect(up).toContain("SUBMICRO 3 UP FROM 7244.75: 1.000 7308.50 · 1.272 7325.75 · 1.618 7348.00 · 2.000 7372.25 · 2.618 7411.75 — MUST EXCEED 7273.25");
  expect(up).toContain("COULD BE AN A-B-C");
  expect(up).toContain("SUBMICRO 2 DOWN — OWNER 12/08");
  expect(up).toContain("SUBMICRO 1 BROKEN: (II) C NOT DONE → 7188.00 / 7156.50");
  // no Minute (ii) C ladder on this card
  for(const p of ["7357.75","7310.75","7277.25","7112.25"]) expect(s).not.toContain(p);
});

test("missing optional fields never crash (no next, no hurdles, no backstop)",()=>{
  const p=clone(packet);
  delete p.submicro.next; delete p.submicro.w1; delete p.minute.hurdles; delete p.minute.w2Backstop; delete p.minute.mustHold;
  expect(()=>html(p)).not.toThrow();
});

test("wick below 7209.50 (close held): both cards flag it; Submicro 3 targets hidden",()=>{
  const view=html(breach.wick),up=view.toUpperCase();
  const s=card(view,"SUBMICRO 1 UP (candidate) 7209.50 → 7273.25").toUpperCase();
  expect(s).toContain("HARD LIMIT BREACHED BY WICK");
  expect(s).toContain("HARD LIMIT — BREACHED BY WICK");
  expect(s).toContain("SUBMICRO 3 TARGETS HIDDEN");
  expect(s).not.toContain("7308.50");
  const m=card(view,"MINUTE (ii) C END CANDIDATE 7209.50").toUpperCase();
  expect(m).toContain("WICK BELOW 12/08 07:10 AZ (LOW 7205.00, CLOSE HELD)");
  expect(m).toContain("MUST HOLD — WICK BELOW 12/08 07:10 AZ");
  expect(m).toContain("7665.25");
  expect(up).not.toContain("NOT VALID UNTIL A NEW C LOW");
});

test("10m close below 7209.50: Minute (ii) C NOT DONE (targets not valid), Submicro 1 BROKEN with the fired time",()=>{
  const view=html(breach.broken);
  const m=card(view,"MINUTE (ii) C NOT DONE — C running (low so far 7199.00)"),mu=m.toUpperCase();
  expect(mu).toContain("(III) TARGETS NOT VALID UNTIL A NEW C LOW");
  expect(mu).toContain("BROKEN 12/08 07:10 AZ — 10M CLOSE 7205.00 BELOW 7209.50");
  expect(mu).toContain("MUST HOLD — BROKEN 12/08 07:10 AZ");
  for(const p of ["7665.25","7789.25","7947.00","8121.00","8402.75"]) expect(m).not.toContain(p);
  const s=card(view,"SUBMICRO 1 BROKEN — Minute (ii) C not done (low so far 7199.00)"),su=s.toUpperCase();
  expect(su).toContain("W1 BROKEN PARENT C NOT DONE — FIRED 12/08 07:10 AZ (10M CLOSE 7205.00)");
  expect(su).toContain("HARD LIMIT — FIRED 12/08 07:10 AZ");
  expect(su).toContain("NO SUBMICRO 3 TARGETS");
  expect(s).not.toContain("7308.50");
});
