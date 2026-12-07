// Engine 22 FE: owner recount 2026-12-07 (backend #655/#657, from 15:32Z). The Strategies page crashed
// ("Cannot read properties of undefined (reading 'low')"): the Submicro card's new stage PARENT_W2_C_TARGETS and the Micro
// card's W5_COMPLETE_PARENT_W1_END fell into the old Nov 29 "W2 DOWN DEVELOPING" layout, which read w.w1.low (Submicro has
// no w1). Owner 10:08 AZ: "Minute 2 is in motion right now. We should only see fibs for wave 2 down."
// Fixture = a synthetic copy of the ownerNov29LowerDegree packet shape (owner anchors only, no market data). Research only.
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import Engine22MarketStructureCard from "./Engine22MarketStructureCard";
import packet from "./Engine22MinuteIICardFE.fixture.json";

const order=["minor","minute","subminute","micro","submicro"];
const clone=x=>JSON.parse(JSON.stringify(x));
const markup=(nov29=packet,price=7262)=>renderToStaticMarkup(<Engine22MarketStructureCard
  engine22Display={{version:"engine22Display.v1",degreeOrder:order,degrees:Object.fromEntries(order.map(d=>[d,{label:d,headline:"OLD "+d.toUpperCase(),levels:[],rows:[]}]))}}
  engine22V3Projection={{available:true,shadowOnly:true,v3LiveShadow:{shadowOnly:true,degrees:{minute:{shadowOnly:true,activeWave:"W3",dataStatus:"EVIDENCE_PENDING",levels:[]}}}}}
  currentWavelength={{ownerNov29LowerDegree:nov29,degrees:{minute:{activeWave:"W3",state:"OLD",levels:[{key:"x",label:"W3 1.618",price:7999.25,status:"WATCH"}]}},currentPrice:price,
    ownerRecountV8:{micro:{version:"engine22.ownerRecountNov23.v8.micro",noExecution:true},minor:{},minute:{},subminute:{}}}}/>);
const card=(v,head)=>{const i=v.indexOf(head);expect(i).toBeGreaterThan(-1);const rest=v.slice(i);
  const m=/">(MINOR|MINUTE|SUBMINUTE|MICRO|SUBMICRO)<\/DIV>/i.exec(rest);return m?rest.slice(0,m.index):rest;};
const C_LADDER=["7357.75","7310.75","7277.25","7235.00","7188.00","7112.25"];
const RETRACE=["7330.75","7264.25","7210.50","7156.50","7080.00"];

test("live-shaped 12/07 packet renders without throwing; no card falls into the old W2 DOWN DEVELOPING layout",()=>{
  let v;
  expect(()=>{v=markup();}).not.toThrow();
  expect(v.toUpperCase()).not.toContain("W2 DOWN DEVELOPING — W2 LOW NOT ESTABLISHED");
  expect(v.toUpperCase()).not.toContain("OWNER NOV 29 RESEARCH");
});

test("MINUTE (ii): only the (ii) retracement of (i) 6982.50 → 7438.25, hard limit, kill and confirm",()=>{
  const m=card(markup(),"MINUTE (ii) DOWN — CANDIDATE"),up=m.toUpperCase();
  expect(up).toContain("(II) RETRACE OF (I) 6982.50 → 7438.25 — ONE LIST · HARD LIMIT 6982.50");
  for(const p of RETRACE) expect(m).toContain(p);
  for(const r of ["0.236","0.382","0.500","0.618","0.786"]) expect(m).toContain(r);
  expect(up).toContain("5 WAVES UP + 10M CLOSE ABOVE 7319.75");
  expect(up).toContain("10M CLOSE BELOW 6982.50 → COUNT DEAD: OWNER TO RECOUNT");
  expect(up).toContain("KILL — COUNT DEAD");
  expect(up).toContain("MINUTE (II) DOWN — OWNER 12/07");
  // nothing else: no C ladder, no W3 extensions, no old (iv)/(v), no legacy fib list, no V3 shadow "W3"
  for(const p of C_LADDER) expect(m).not.toContain(p);
  expect(m).not.toContain("7999.25");
  expect(up).not.toContain("FIB EXTENSIONS");
  expect(up).not.toContain("EXTENSION");
  expect(up).not.toContain("(IV)");
  expect(up).not.toContain("(V)");
  expect(up).not.toContain("(III) UP TARGETS");
  expect(up).not.toContain("V3 SHADOW");
  expect(up).not.toContain("NONE PUBLISHED");
  // one fib list on the card = exactly the five (ii) retracement rows
  const priced=(m.match(/\b7\d{3}\.\d{2}\b/g)||[]).filter(p=>!["7438.25","7315.50","7433.50","7241.25","7319.75"].includes(p));
  expect([...new Set(priced)].sort()).toEqual([...RETRACE].sort());
});

test("SUBMICRO keeps its Minute (ii) C ladder (B 7433.50 − A 122.75 × ratio)",()=>{
  const s=card(markup(),"SUBMICRO — MINUTE (ii) C DOWN"),up=s.toUpperCase();
  for(const p of C_LADDER) expect(s).toContain(p);
  expect(markup().toUpperCase()).toContain("(II) C TARGETS"); // badge (sits above the headline)
  expect(up).toContain("DOWN IN PROGRESS — LOW SO FAR 7241.25");
  expect(up).toContain("5 WAVES UP + 10M CLOSE ABOVE 7319.75");
  expect(up).not.toContain("(IV)");
});

test("MICRO ①-⑤ complete = Minute (i): shown as the completed count, not a W2 card",()=>{
  const m=card(markup(),"MICRO ⑤ COMPLETE AT 7438.25"),up=m.toUpperCase();
  expect(up).toContain("MINUTE (I)");
  expect(up).toContain("OWNER RECOUNT 12/07: MICRO ①-⑤ = MINUTE (I).");
  expect(up).not.toContain("W2 DOWN");
});

test("missing w1 / w2 fields never crash (Minute, Micro, Submicro, unknown stage)",()=>{
  const p=clone(packet);
  delete p.minute.w1; delete p.minute.w2ALow; delete p.minute.w2BHigh; delete p.minute.abc;
  delete p.micro.w1; delete p.micro.w2Low;
  expect(()=>markup(p)).not.toThrow();
  const m=card(markup(p),"MINUTE (ii) DOWN — CANDIDATE").toUpperCase();
  expect(m).toContain("(II) RETRACE OF (I) — → —");
  const q=clone(packet);
  q.submicro.stage="SOME_FUTURE_STAGE"; q.micro.stage="ANOTHER_FUTURE_STAGE"; delete q.micro.w1; delete q.submicro.parentLegs;
  let v; expect(()=>{v=markup(q);}).not.toThrow();
  expect(v.toUpperCase()).not.toContain("W2 DOWN DEVELOPING — W2 LOW NOT ESTABLISHED");
  const r=clone(packet);
  for(const d of ["micro","submicro"]) { r[d].stage="W3_UP_DEVELOPING"; delete r[d].w1; delete r[d].recountFromUtc; }
  expect(()=>markup(r)).not.toThrow();
  const t=clone(packet);
  t.submicro={degree:"submicro",noExecution:true}; t.micro={degree:"micro",noExecution:true}; t.minute={degree:"minute",noExecution:true,headline:"MINUTE",stage:"W2_DOWN_CANDIDATE"};
  expect(()=>markup(t)).not.toThrow();
});
