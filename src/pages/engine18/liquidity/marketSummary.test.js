import {buildMarketSummary,describeTape,describeZone,nearbyLevels} from "./marketSummaryModel";
const snap={price:7238,time:"10:10 MST",last15:{changePts:4.25,delta:113},trend:{lows:"RISING",highs:"MIXED"},volumeVsNormal:{ratio:1.34},
  currentRead:{tone:"NEUTRAL",line:"No notable flow read right now"},
  lines:[{id:"S1",side:"SELL",price:7250,state:"SWEPT_AND_HELD",restingSize:{available:true,qty:229,side:"ASK",huge:true}},
    {id:"B1",side:"BUY",price:7230.5,state:"DEFENDED",restingSize:{available:true,qty:33,side:"BID",huge:false}},
    {id:"X",side:"BUY",price:7300,state:"BROKEN"}],
  zones:{neg:[{id:"z1",lo:7186,hi:7226,mid:7206,position:"ABOVE"},{id:"z2",lo:7268,hi:7308,mid:7288}]},
  zoneFeed:{zones:[{zoneId:"z1",levels:{TOP:{price:7226,restingSize:{available:true,qty:32,side:"BID",huge:false}}}}]},
  watchedLevels:[{id:"A",price:7223.5,state:"ARMED",restingOrders:{available:true,qty:32,side:"BID",huge:false}}]};
const tv={verdict:{state:"NO_TRADE",label:"NO TRADE — WAITING"},sections:{reaction:{label:"No call · LONG forming"}},
  pipeline:[{key:"location",status:"READY"},{key:"reaction",status:"WAITING"},{key:"participation",status:"WAITING"},{key:"permission",status:"BLOCKED"}]};
test("tape words",()=>{const t=describeTape(snap);expect(t.move).toBe("Drifting up");expect(t.who).toBe("buyers slightly ahead");expect(t.shape).toBe("lows are rising");expect(t.vol).toBe("a bit busier than normal")});
test("zone position",()=>{expect(describeZone(snap)).toBe("Price is 12 pts above your 7186–7226 zone and 30 pts below your 7268–7308 zone.");
  expect(describeZone({...snap,price:7200})).toBe("Price is inside your 7186–7226 zone, 6 pts below the midline.")});
test("levels near price exclude broken and far ones; sizes attached",()=>{const l=nearbyLevels(snap);expect(l.map(x=>x.price)).toEqual([7206,7223.5,7226,7230.5,7250,7268]);
  expect(l.find(x=>x.price===7250).size.qty).toBe(229)});
test("full summary: HUGE seller wall above, support below, engines, what would change it; never buy/sell advice",()=>{
  const s=buildMarketSummary(snap,tv);
  expect(s.headline).toBe("Price 7238. Drifting up, buyers slightly ahead (lows are rising); a bit busier than normal.");
  const by=Object.fromEntries(s.lines.map(l=>[l.label,l.text]));
  expect(by["Above you"]).toMatch(/^7250 \(seller line, 12 pts away\): 229 contracts of sellers waiting \(est\.\) — HUGE/);
  expect(by["Below you"]).toMatch(/^7230.5 \(buyer line, 7.5 pts away\): 33 contracts of buyers waiting \(est\.\)\.$/);
  expect(by["Engines"]).toBe("location ready · reaction waiting · volume waiting · permission blocked. Reaction: No call · LONG forming. No trade setup yet.");
  expect(by["What would change it"]).toBe("a clean break and hold above 7250 (that size gets absorbed), or a 10-minute close below 7230.5.");
  expect(by["Order flow"]).toBeUndefined();
  expect(JSON.stringify(s)).not.toMatch(/\b(buy now|sell now|go long|go short|enter)\b/i);
});
test("public snapshot (no sizes) still summarizes; no data -> waiting",()=>{
  const pub={...snap,lines:snap.lines.map(({restingSize,...l})=>l),zoneFeed:{zones:[]},watchedLevels:[]};
  const s=buildMarketSummary(pub,null);expect(s.lines[0].text).toBe("7250 (seller line, 12 pts away).");expect(s.note).toBe("Confirmation only, not a trade signal.");
  expect(buildMarketSummary(null).headline).toBe("Waiting for live Engine 18 data.");
});
