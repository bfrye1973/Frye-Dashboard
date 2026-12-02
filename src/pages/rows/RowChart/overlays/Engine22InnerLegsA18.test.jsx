// Engine 22 A18 FE (owner rule 2026-12-02: every corrective leg subdivides): the Submicro W4 C box shows the
// active leg's inner a / inner b / inner c targets and clusters, and the blocked W4-complete line.
// Synthetic fixtures only.
import {scenariosFixture,submicroW4,cardMarkup} from "./Engine22SubmicroScenariosA15.test";

const c=(key,ratio,price)=>({key,ratio,label:ratio.toFixed(3),price,status:"WATCH",levelType:"W4_C_DOWN_FROM_OWNER_B_HIGH",touchedAt:null});
const legs=(over={})=>({wave:"W4",activeLeg:"C",aLength:47.75,
  A:{leg:"A",status:"COMPLETE_OWNER_MARKED",inner:null},B:{leg:"B",status:"COMPLETE_OWNER_MARKED",inner:null},
  C:{leg:"C",status:"DEVELOPING",innerCountValid:true,inner:{
    a:{price:7393,timeAz:"07:40",confirmed:true},b:{price:7437.25,timeAz:"10:50",confirmed:false},c:null,
    cTargets:[{ratio:1,price:7392,provisional:true},{ratio:1.272,price:7379.75,provisional:true},{ratio:1.618,price:7364,provisional:true}],
    clusters:[{innerC:{label:"1.000",price:7392},bigger:{label:"C 1.000",price:7390.5},distance:1.5},
      {innerC:{label:"1.272",price:7379.75},bigger:{label:"C 1.272",price:7377.5},distance:2.25},
      {innerC:{label:"1.618",price:7364},bigger:{label:"C 1.618",price:7361},distance:3}]},...over}});
const card=(extra={})=>{
  const sc=scenariosFixture();
  sc.ownerChosenScenario="W4_ABC_BUILDING";sc.labelStatus="OWNER_CHOSE_SCENARIO_1";sc.decider={status:"OWNER_CHOSE_SCENARIO_1",rules:[],events:[]};
  Object.assign(sc.w4AbcBuilding,{status:"OWNER_CHOSEN",pattern:"EXPANDED_FLAT",
    bOwner:{price:7438.25,dateAz:"2026-12-02",timeAz:"06:30",percentOfA:121,priceToConfirm:true,ownerSaidPrice:7439},
    bCeiling:{price:7457.75,killRule:"FLAT_INVALID"},
    cTargets:{status:"C_DOWN_FROM_OWNER_B",levels:[c("c1000",1,7390.5),c("c1272",1.272,7377.5),c("c1618",1.618,7361),c("c2000",2,7342.75)],confluence:[]}});
  sc.w4CompleteW5Up.status="NOT_CHOSEN";
  return submicroW4({scenarios:sc,w4Pattern:"EXPANDED_FLAT",w4ActiveSubwave:"C",w4FirstLow:{price:7380.5},w4BHigh:{price:7438.25},...extra});
};

test("C box: inner a 7393.00 (07:40) / inner b 7437.25 (10:50, developing), inner c targets, clusters, W4 complete blocked",()=>{
  const v=cardMarkup(card({legs:legs(),correctionEnd:{status:"BLOCKED",label:"SUBMICRO W4 COMPLETE NOT PROPOSED: C inner a-b-c not complete; C shorter than 1.0 x A"}}),7430);
  const box=v.slice(v.indexOf("C DOWN FIBS FROM B"),v.indexOf("OPTION B —"));
  for(const t of ["C LEG INNER A-B-C — DEVELOPING","inner a 7393.00 (07:40 AZ)","inner b 7437.25 (10:50 AZ) — developing",
    "Inner c targets: 1.000 7392.00 · 1.272 7379.75 · 1.618 7364.00 (provisional: inner b still developing)",
    "Clusters: 7392.00 ~ C 1.000 7390.50 (1.50) · 7379.75 ~ C 1.272 7377.50 (2.25) · 7364.00 ~ C 1.618 7361.00 (3.00)",
    "SUBMICRO W4 COMPLETE NOT PROPOSED: C inner a-b-c not complete; C shorter than 1.0 x A"])
    expect(box).toContain(t);
  expect(v.split("data-e22-inner-legs").length-1).toBe(1); // only in the C box
});

test("inner count invalid line; no inner block without legs (A16 card unchanged)",()=>{
  const v=cardMarkup(card({legs:legs({innerCountValid:false,innerCountInvalidReason:"C_INNER_B_ABOVE_B_HIGH"})}),7430);
  expect(v).toContain("Inner count invalid: C INNER B ABOVE B HIGH");
  const plain=cardMarkup(card(),7430);
  expect(plain).not.toContain("data-e22-inner-legs");
  expect(plain).not.toContain("INNER A-B-C");
});

test("inner not read (coverage INCOMPLETE): coverage note and the BLOCKED reason stay on the C box (Sentinel F2)",()=>{
  const note="Closed 10m bars in the snapshot do not reach back to the leg start and no stored checkpoint continues them: inner pattern not read (fail closed).";
  const v=cardMarkup(card({legs:legs({status:"DEVELOPING",coverage:"INCOMPLETE",coverageNote:note,inner:null,innerCountValid:null}),
    correctionEnd:{status:"BLOCKED",label:"SUBMICRO W4 COMPLETE NOT PROPOSED: closed bars do not cover the C start; C inner a-b-c not complete"}}),7430);
  const box=v.slice(v.indexOf("C DOWN FIBS FROM B"),v.indexOf("OPTION B —"));
  expect(box).toContain("C LEG INNER A-B-C — NOT READ (INCOMPLETE)");
  expect(box).toContain(note);
  expect(box).toContain("SUBMICRO W4 COMPLETE NOT PROPOSED: closed bars do not cover the C start; C inner a-b-c not complete");
  expect(box).not.toContain("Inner c targets");
});
