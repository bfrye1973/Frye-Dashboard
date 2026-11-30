import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {buildWatchedSpecs,watchedStateText,COLORS,fmtK,watchedActionParts,mapLineNumbers,buildLineSpecs} from "./liquidityIndicatorModel";
import {layoutLabels} from "./LiquidityLinesOverlay";
import WatchedLevelCard,{restingOrdersText,sweepLine} from "./WatchedLevelCard";

// Shaped like the backend watched-levels snapshot for the Nov 30 B sweeps (synthetic numbers).
const B={id:"E22_MICRO_W2_B",price:7374.5,side:"RESISTANCE",source:"E22_WAVE_B",degree:"Micro",label:"B",armedAt:"02:00",
  state:"SWEPT_AND_HELD",sweepExtreme:7379.5,sweepCount:2,
  sweeps:[{classification:"SWEEP_RECLAIMED",penetratedAt:"10:55",resolvedAt:"10:57",extreme:7375.25,penetrationPts:0.75,
      flowWhileBeyond:{volume:7929,buyAtAsk:4046,sellAtBid:3883,delta:163},secondsBeyond:60,ownerRule:{fullBodyClosesBeyond:[],reading:"No full-body close above 7374.5: wick only"}},
    {classification:"SWEEP_RECLAIMED",penetratedAt:"11:18",resolvedAt:"11:23",extreme:7379.5,penetrationPts:5,
      flowWhileBeyond:{volume:11125,buyAtAsk:5446,sellAtBid:5679,delta:-233},secondsBeyond:240,ownerRule:{fullBodyClosesBeyond:["11:19","11:20","11:21"],reading:"Break by the owner's full-body rule (11:19, 11:20, 11:21), then failed: reclaimed"}}],
  invalidation:"Sweep fails if price holds above 7374.5: full-body 1-min closes above for 5+ min (accepted beyond)",
  restingOrders:null,restingOrdersReason:"ORDER_BOOK_NOT_LIVE",restingOrdersBand:{lo:7374.5,hi:7379.5}};

test("watched specs: purple E22 line with state label and a sweep-extreme marker; expired levels hidden",()=>{
  const {specs,markers}=buildWatchedSpecs({watchedLevels:[B,{...B,id:"X",state:"EXPIRED"}]});
  expect(specs).toHaveLength(1);
  expect(specs[0].color).toBe(COLORS.WATCHED);
  expect(specs[0].label).toBe("B 7374.5 · swept & held (E22) · swept 2× · high 7379.5 · vol 19.1K · buy 9.5K / sell 9.6K · Δ −70");
  expect(specs[0].dash).toEqual([]);
  expect(specs[0].level.kind).toBe("WATCHED");
  expect(markers).toEqual([{id:"M:E22_MICRO_W2_B",price:7379.5,color:COLORS.WATCHED,label:"sweep high 7379.5"}]);
  expect(buildWatchedSpecs({}).specs).toEqual([]);
  expect(watchedStateText("BROKEN_FLIP")).toBe("broken");
});

test("watched card: history, owner rule, waiting-for-book row; huge order badge when data arrives",()=>{
  const html=renderToStaticMarkup(<WatchedLevelCard level={B}/>);
  expect(html).toMatch(/B 7374.5 · swept &amp; held/);
  expect(html).toMatch(/Sweep extreme.*7379.5/);
  expect(html).toMatch(/11:18–11:23<\/td><td[^>]*>swept &amp; reclaimed<\/td><td[^>]*>7379.5/);
  expect(html).toMatch(/full-body rule \(11:19, 11:20, 11:21\), then failed: reclaimed/);
  expect(html).toMatch(/Waiting for order book/);
  expect(html).not.toMatch(/\b(buy now|sell now|go short|go long)\b/i);
  const withBook={...B,restingOrders:{qty:500,orders:38,band:{lo:7374.5,hi:7379.5},relativeSize:3.4,hugeOrderLevel:true,
    quality:{label:"EMPIRICALLY_RECONCILED_UNVERIFIED"}}};
  const h2=renderToStaticMarkup(<WatchedLevelCard level={withBook}/>);
  expect(h2).toMatch(/HUGE ORDER LEVEL/);
  expect(restingOrdersText(withBook)).toBe("500 contracts / 38 orders in 7374.5–7379.5 · 3.4× normal at this distance · empirically reconciled unverified");
  expect(buildWatchedSpecs({watchedLevels:[withBook]}).specs[0].label).toMatch(/HUGE ORDER LEVEL/);
  expect(sweepLine(B.sweeps[0])).toBe("10:55–10:57 swept & reclaimed (extreme 7375.25) · flow beyond Δ +163");
});

test("action numbers: only from real fields; approach distance; K format; missing flow omitted",()=>{
  expect(fmtK(19054)).toBe("19.1K");expect(fmtK(950)).toBe("950");expect(fmtK(undefined)).toBeNull();
  const noFlow={...B,sweeps:B.sweeps.map(s=>({...s,flowWhileBeyond:null}))};
  expect(watchedActionParts(noFlow)).toEqual(["swept 2×","high 7379.5"]);
  const appr={...B,state:"APPROACHING",distancePts:3.25};
  expect(watchedActionParts(appr).at(-1)).toBe("3.25 pts away");
  expect(buildWatchedSpecs({watchedLevels:[appr]}).specs[0].label).toMatch(/approaching \(E22\).*3.25 pts away/);
  const A={id:"A",price:7223.5,side:"SUPPORT",source:"E22_WAVE_A",label:"A",state:"ARMED",distancePts:139,sweeps:[],sweepCount:0,sweepExtreme:null};
  expect(buildWatchedSpecs({watchedLevels:[A]}).specs[0].label).toBe("A 7223.5 · watching (E22) · 139 pts away");
});

test("map lines append defense numbers only when present",()=>{
  const l={side:"BUY",price:7348,sources:["PROVEN","REFERENCE"],state:"SWEPT_AND_HELD",defenseHistory:[{type:"FLOOR_DEFENDED",touches:4},{type:"SWEEP_RECLAIMED",state:"SWEPT_AND_HELD"}]};
  expect(mapLineNumbers(l)).toEqual(["defended 4×","swept 1×"]);
  expect(buildLineSpecs({lines:[{...l,defenseHistory:[]}]}).specs[0].label).not.toMatch(/defended|swept \d/);
});

test("card sweep table shows per-sweep numbers; labels stack without overlap",()=>{
  const html=renderToStaticMarkup(<WatchedLevelCard level={B}/>);
  expect(html).toMatch(/e18-sweep-table/);
  expect(html).toMatch(/11:18–11:23/);expect(html).toMatch(/11.1K/);expect(html).toMatch(/5.4K/);expect(html).toMatch(/-233/);
  expect(html).toMatch(/vol 19.1K · buy 9.5K \/ sell 9.6K/);
  const out=layoutLabels([{y:100},{y:105},{y:300}]);
  expect(out[1].top).toBeGreaterThanOrEqual(out[0].top+20);
  expect(out[2].top).toBe(300-22);
});

test("relative ratings from backend: label shows x normal tier, dominant side, absorbed; card shows baseline",()=>{
  const rated={...B,actionSummary:{volPerMin:2722,xNormal:1.52,tier:"HEAVY",imbalancePct:0,oneSided:null,dominant:{side:"sellers",pct:50},
    absorbed:true,volume:19054,buyAtAsk:9492,sellAtBid:9562,delta:-70,minutesBeyond:7,
    baseline:{volMedPerMin:1789,minutes:60,basis:"median 1-min volume of the prior 60 session minutes"}},
    sweeps:B.sweeps.map((s,i)=>({...s,relative:i?{xNormal:1.24,tier:"NORMAL",dominant:{side:"sellers",pct:51},absorbed:false}
      :{xNormal:2.39,tier:"HEAVY",dominant:{side:"buyers",pct:51},absorbed:true}}))};
  expect(buildWatchedSpecs({watchedLevels:[rated]}).specs[0].label)
    .toBe("B 7374.5 · swept & held (E22) · swept 2× · high 7379.5 · vol 19.1K · 2.7K/min = 1.52× normal HEAVY · sellers 50% · Δ −70 · absorbed");
  const html=renderToStaticMarkup(<WatchedLevelCard level={rated}/>);
  expect(html).toMatch(/2.39× HEAVY/);expect(html).toMatch(/buyers 51% · absorbed/);
  expect(html).toMatch(/Normal = 1.8K\/min, median 1-min volume of the prior 60 session minutes/);
});
