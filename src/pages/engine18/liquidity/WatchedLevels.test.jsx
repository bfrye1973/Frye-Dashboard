import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {buildWatchedSpecs,watchedStateText,COLORS} from "./liquidityIndicatorModel";
import WatchedLevelCard,{restingOrdersText,sweepLine} from "./WatchedLevelCard";

// Shaped like the backend watched-levels snapshot for the Nov 30 B sweeps (synthetic numbers).
const B={id:"E22_MICRO_W2_B",price:7374.5,side:"RESISTANCE",source:"E22_WAVE_B",degree:"Micro",label:"B",armedAt:"02:00",
  state:"SWEPT_AND_HELD",sweepExtreme:7379.5,sweepCount:2,
  sweeps:[{classification:"SWEEP_RECLAIMED",penetratedAt:"10:55",resolvedAt:"10:57",extreme:7375.25,penetrationPts:0.75,
      flowWhileBeyond:{delta:163},ownerRule:{fullBodyClosesBeyond:[],reading:"No full-body close above 7374.5: wick only"}},
    {classification:"SWEEP_RECLAIMED",penetratedAt:"11:18",resolvedAt:"11:23",extreme:7379.5,penetrationPts:5,
      flowWhileBeyond:{delta:-233},ownerRule:{fullBodyClosesBeyond:["11:19","11:20","11:21"],reading:"Break by the owner's full-body rule (11:19, 11:20, 11:21), then failed: reclaimed"}}],
  invalidation:"Sweep fails if price holds above 7374.5: full-body 1-min closes above for 5+ min (accepted beyond)",
  restingOrders:null,restingOrdersReason:"ORDER_BOOK_NOT_LIVE",restingOrdersBand:{lo:7374.5,hi:7379.5}};

test("watched specs: purple E22 line with state label and a sweep-extreme marker; expired levels hidden",()=>{
  const {specs,markers}=buildWatchedSpecs({watchedLevels:[B,{...B,id:"X",state:"EXPIRED"}]});
  expect(specs).toHaveLength(1);
  expect(specs[0].color).toBe(COLORS.WATCHED);
  expect(specs[0].label).toBe("B 7374.5 · swept & held (E22)");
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
  expect(html).toMatch(/11:18–11:23 swept &amp; reclaimed \(extreme 7379.5\)/);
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
