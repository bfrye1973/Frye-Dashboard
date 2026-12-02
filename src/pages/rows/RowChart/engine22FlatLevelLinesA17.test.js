// Engine 22 A17 (owner 2026-12-02): Submicro chart lines for the active C leg of the W4 expanded flat.
import {normalizeEngine22FibPacket,engine22FlatLevelLines} from "./engine22FibDisplayPacket";
import {currentEngine22DegreeAnchors} from "./engine22WorkingNodeReader";

const line=(key,kind,label,price,status="WATCH")=>({key,kind,label,price,status,displayOnly:true,noExecution:true});
const LINES=[line("c1000","C_TARGET","W4 expanded flat — C down 1.000",7390.5,"TOUCHED"),line("c1272","C_TARGET","W4 expanded flat — C down 1.272",7377.5),
  line("c1618","C_TARGET","W4 expanded flat — C down 1.618",7361),line("c2000","C_TARGET","W4 expanded flat — C down 2.000",7342.75),
  line("hardFloor","HARD_FLOOR","Hard floor (W1 high): W4 must not close below",7340.5),line("flatInvalid","INVALIDATION","Flat invalid (1.618 x A): 10m close above",7457.75)];
const node=(label,price,at,az)=>({nodeId:"n-"+label,degree:"submicro",approvalStatus:"RESEARCH",selectedForResearchDisplay:true,
  sourcePath:"currentWavelength.ownerNov29LowerDegree.submicro",modelVersion:"engine22.ownerNov29LowerDegreeResearch.v1.submicro.w4ExpandedFlat",
  sourceRevision:"r-"+label,label,price,priceBasisStatus:"UNVERIFIED",marketAtUtc:at,ownerArizonaTime:az,
  presentationAllowed:true,plotAllowed:false,noExecution:true,waveCompletionConfirmed:false});
const packet=(lines=LINES)=>({schema:"engine22.workingWaveNodes.v1",authority:"ENGINE22",available:true,symbol:"ES",readOnly:true,noExecution:true,
  ownerCountPromotion:false,fingerprint:"f",degrees:{submicro:{degree:"submicro",
    nodes:[node("W3 High",7428.25,"2026-12-01T20:45:00.000Z","2026-12-01 13:45 AZ"),node("W4 (a) Low",7380.5,"2026-12-02T07:10:00.000Z","2026-12-02 00:10 AZ"),
      node("W4 (b) High (owner said 7439)",7438.25,"2026-12-02T13:30:00.000Z","2026-12-02 06:30 AZ")],
    models:[{modelVersion:"engine22.ownerNov29LowerDegreeResearch.v1.submicro.w4ExpandedFlat",levelLines:lines}],
    ...(lines?{levelLines:lines,levelLinesLabel:"W4 expanded flat — C down"}:{})}}});

test("Submicro Fib layer draws the C targets, hard floor and flat-invalid line from workingWaveNodes",()=>{
  const p=normalizeEngine22FibPacket({workingWaveNodes:packet()});
  const s=p.degrees.submicro;
  expect(s.available).toBe(true);
  expect(s.label).toBe("W4 expanded flat — C down");
  expect(s.levels.map(l=>[l.ratio,l.price])).toEqual(LINES.map(l=>[l.label,l.price]));
  expect(s.levels[0].status).toBe("TOUCHED");
  expect(s.levels.find(l=>l.kind==="HARD_FLOOR").color).toBe("#ef4444");
  expect(s.levels.find(l=>l.kind==="INVALIDATION").color).toBe("#f97316");
  // Other degrees unaffected; missing/unsafe lines fail closed.
  expect(p.degrees.micro.available).toBe(false);
  expect(engine22FlatLevelLines(packet(null))).toBe(null);
  expect(engine22FlatLevelLines({...packet(),ownerCountPromotion:true})).toBe(null);
  expect(engine22FlatLevelLines(packet([{...LINES[0],noExecution:false}]))).toBe(null);
  expect(normalizeEngine22FibPacket({workingWaveNodes:packet(null)}).degrees.submicro.available).toBe(false);
});

test("W4 (a) Low and W4 (b) High nodes pass the chart node reader",()=>{
  const a=currentEngine22DegreeAnchors(packet(),"submicro");
  expect(a.map(n=>[n.label,n.price,n.time])).toEqual([["W3 High",7428.25,"13:45"],["W4 (a) Low",7380.5,"00:10"],["W4 (b) High (owner said 7439)",7438.25,"06:30"]]);
});
