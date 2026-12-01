// Engine 22 A11 Part 1 (owner 2026-12-01): Micro + Submicro W2 complete at 7223.50, W3 UP.
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import Engine22MarketStructureCard from "./Engine22MarketStructureCard";
import {currentEngine22DegreeAnchors} from "../engine22WorkingNodeReader";

const lvl=(prices)=>prices.map((price,i)=>({key:["x1000","x1272","x1618"][i],ratio:[1,1.272,1.618][i],
  label:[1,1.272,1.618][i].toFixed(3),price,status:"WATCH",levelType:"W3_UP_EXTENSION_TARGET"}));
const w3=(degree,low,length,prices)=>({degree,activeWave:"W3",direction:"UP",stage:"W3_UP_DEVELOPING",
  w1:{low:{price:low,dateAz:"2026-11-25",timeAz:"07:30"},high:{price:7340.5,dateAz:"2026-11-27",timeAz:"01:50"},length},
  w2Low:{price:7223.5,dateAz:"2026-11-27",timeAz:"08:00"},levels:lvl(prices),
  structuralReference:7223.5,structuralReferenceLabel:"W2 low (W3 count invalid below)",
  earlyWarning:7359.25,noExecution:true,noPermissionCreated:true});
const nov29={schema:"engine22.ownerNov29LowerDegreeResearch.v1",noExecution:true,noPermissionCreated:true,
  micro:w3("micro",6982.75,357.75,[7581.25,7678.5,7802.25]),
  submicro:w3("submicro",7005.25,335.25,[7558.75,7650,7766])};
const render=(degree)=>renderToStaticMarkup(<Engine22MarketStructureCard engine22Display={{
  version:"engine22Display.v1",degreeOrder:[degree],
  degrees:{[degree]:{label:degree,headline:"OLD "+degree.toUpperCase()+" W2 DOWN DEVELOPING",levels:[],rows:[]}}
}} currentWavelength={{ownerNov29LowerDegree:nov29,degrees:{}}}/>);

test("Micro and Submicro cards show W3 UP with the owner's targets, reference and early warning",()=>{
  const exp={micro:["7581.25","7678.50","7802.25"],submicro:["7558.75","7650.00","7766.00"]};
  for(const d of ["micro","submicro"]){
    const html=render(d).toUpperCase();
    for(const t of ["W3 UP — EXTENSION TARGETS (NOT W3 END)",d.toUpperCase()+" W3 UP — W2 COMPLETE AT 7223.50",
      "7223.50","7359.25","EARLY WARNING","STRUCTURAL REFERENCE","W3 UP DEVELOPING","NO ENGINE6 PERMISSION",...exp[d]])
      expect(html).toContain(t.toUpperCase());
    expect(html).not.toContain("W2 DOWN DEVELOPING");
    expect(html).not.toContain("NOT SET");
  }
});

test("W2 DOWN view still renders when the backend sends it (before the owner decision)",()=>{
  const down=w=>({...w,stage:"W2_DOWN_DEVELOPING_NOT_COMPLETE",activeWave:"W2",direction:"DOWN",w2Low:null,earlyWarning:null,
    structuralReference:w.w1.low.price,structuralReferenceLabel:"W1 origin",levels:[{key:"r0236",ratio:.236,label:"0.236",price:7256,status:"WATCH"}]});
  const w2={...nov29,micro:down(nov29.micro),submicro:down(nov29.submicro)};
  const html=renderToStaticMarkup(<Engine22MarketStructureCard engine22Display={{version:"engine22Display.v1",degreeOrder:["micro"],
    degrees:{micro:{label:"micro",headline:"x",levels:[],rows:[]}}}} currentWavelength={{ownerNov29LowerDegree:w2,degrees:{}}}/>);
  expect(html).toContain("MICRO W2 DOWN DEVELOPING");
  expect(html).not.toContain("EXTENSION TARGETS");
});

test("map reader accepts the owner W3 count nodes (W2 low 7223.50) for Micro/Submicro only",()=>{
  const node=(degree,label,price,at)=>({nodeId:"n-"+degree+label,degree,approvalStatus:"RESEARCH",selectedForResearchDisplay:true,
    sourcePath:"currentWavelength.ownerNov29LowerDegree."+degree,modelVersion:"m",sourceRevision:"r",label,price,
    priceBasisStatus:"UNVERIFIED",marketAtUtc:at,ownerArizonaTime:"2026-11-27 08:00 AZ",
    presentationAllowed:true,plotAllowed:false,noExecution:true,waveCompletionConfirmed:false});
  const packet={schema:"engine22.workingWaveNodes.v1",authority:"ENGINE22",available:true,symbol:"ES",readOnly:true,
    noExecution:true,ownerCountPromotion:false,fingerprint:"f",degrees:{
      micro:{degree:"micro",nodes:[node("micro","W2 Low (W2 complete)",7223.5,"2026-11-27T15:00:00.000Z")]},
      submicro:{degree:"submicro",nodes:[node("submicro","W2 Low (W2 complete)",7223.5,"2026-11-27T15:00:00.000Z")]},
      minor:{degree:"minor",nodes:[{...node("minor","W2",7223.5,"2026-11-27T15:00:00.000Z"),sourcePath:"currentWavelength.ownerNov29LowerDegree.minor"}]}}};
  for(const d of ["micro","submicro"]){
    const a=currentEngine22DegreeAnchors(packet,d);
    expect(a.length).toBe(1);
    expect(a[0].price).toBe(7223.5);
    expect(a[0].time).toBe("08:00");
  }
  expect(currentEngine22DegreeAnchors(packet,"minor")).toEqual([]);
});

test("owner mapping 12/01: Micro W3 from 6982.75 (1.0/1.618/2.618), parent/date from backend; W3 layout even without a W2 low",()=>{
  const m={...w3("micro",6899,415.25,[7398,7654.5,8069.75]),w1:{low:{price:6899,dateAz:"2026-11-20",timeAz:null},high:{price:7314.25,dateAz:"2026-11-23",timeAz:"08:30"},length:415.25},
    w2Low:{price:6982.75,dateAz:"2026-11-25",timeAz:"07:30"},structuralReference:6982.75,earlyWarning:null,w2CompletedOwnerDecisionDate:"2026-12-01",
    parentLabel:"Minor (owner to confirm)",levels:[1,1.618,2.618].map((ratio,i)=>({key:"x"+i,ratio,label:ratio.toFixed(3),price:[7398,7654.5,8069.75][i],status:i===0?"TOUCHED":"WATCH",touchEvidenceAvailable:i===0,touchEvidenceType:i===0?"ES_10M_COMPLETED_OHLC":null}))};
  const s2={...nov29.submicro,parentLabel:"Micro W3",w2CompletedOwnerDecisionDate:"2026-12-01"};
  const html=renderToStaticMarkup(<Engine22MarketStructureCard engine22Display={{version:"engine22Display.v1",degreeOrder:["micro","submicro"],
    degrees:{micro:{label:"micro",headline:"x",levels:[],rows:[]},submicro:{label:"submicro",headline:"x",levels:[],rows:[]}}}}
    currentWavelength={{ownerNov29LowerDegree:{...nov29,micro:m,submicro:s2},degrees:{}}}/>).toUpperCase();
  for(const t of ["MICRO W3 UP — W2 COMPLETE AT 6982.75 (OWNER 12/01)","MINOR (OWNER TO CONFIRM)","6899.00 (11/20 TIME UNKNOWN)","× 1.000 / 1.618 / 2.618",
    "7398.00","7654.50","8069.75","SUBMICRO W3 UP — W2 COMPLETE AT 7223.50 (OWNER 12/01)","MICRO W3","× 1.000 / 1.272 / 1.618"]) expect(html).toContain(t);
  const noW2=renderToStaticMarkup(<Engine22MarketStructureCard engine22Display={{version:"engine22Display.v1",degreeOrder:["micro"],
    degrees:{micro:{label:"micro",headline:"x",levels:[],rows:[]}}}} currentWavelength={{ownerNov29LowerDegree:{...nov29,micro:{...m,w2Low:null}},degrees:{}}}/>).toUpperCase();
  expect(noW2).toContain("MICRO W3 UP — W2 LOW DATA INCOMPLETE");
  const noRef=renderToStaticMarkup(<Engine22MarketStructureCard engine22Display={{version:"engine22Display.v1",degreeOrder:["micro"],
    degrees:{micro:{label:"micro",headline:"x",levels:[],rows:[]}}}} currentWavelength={{ownerNov29LowerDegree:{...nov29,micro:{...m,w2Low:null,structuralReference:null}},degrees:{}}}/>).toUpperCase();
  expect(noRef).toContain("MICRO W3 UP — W2 LOW DATA INCOMPLETE");
  // Only the (complete) Submicro card keeps its risk strip; the Micro card shows none.
  const strips=html=>html.split("INVALIDATION ZONES").length-1;
  const withRef=renderToStaticMarkup(<Engine22MarketStructureCard engine22Display={{version:"engine22Display.v1",degreeOrder:["micro"],
    degrees:{micro:{label:"micro",headline:"x",levels:[],rows:[]}}}} currentWavelength={{ownerNov29LowerDegree:{...nov29,micro:m},degrees:{}}}/>).toUpperCase();
  expect(strips(noRef)).toBe(strips(withRef)-1);
  expect(noW2).not.toContain("MICRO W2 DOWN");
});
