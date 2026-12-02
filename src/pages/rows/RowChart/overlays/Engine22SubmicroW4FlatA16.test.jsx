// Engine 22 A16 FE (owner 2026-12-02 10:20 AZ): Submicro W4 EXPANDED FLAT, B 7438.25, C down Fibs.
// Synthetic fixtures only.
import {scenariosFixture,submicroW4,cardMarkup} from "./Engine22SubmicroScenariosA15.test";

const c=(key,ratio,price,extra={})=>({key,ratio,label:ratio.toFixed(3),price,status:"WATCH",levelType:"W4_C_DOWN_FROM_OWNER_B_HIGH",touchedAt:null,...extra});
const flatCard=({s1Status="OWNER_CHOSEN",decider="OWNER_CHOSE_SCENARIO_1"}={})=>{
  const sc=scenariosFixture();
  sc.ownerChosenScenario="W4_ABC_BUILDING";sc.labelStatus="OWNER_CHOSE_SCENARIO_1";sc.decider={status:decider,rules:[],events:[]};
  Object.assign(sc.w4AbcBuilding,{status:s1Status,pattern:"EXPANDED_FLAT",label:"W4 EXPANDED FLAT — C DOWN",
    bOwner:{price:7438.25,dateAz:"2026-12-02",timeAz:"06:30",percentOfA:121,priceToConfirm:true,ownerSaidPrice:7439},
    bCeiling:{price:7457.75,label:"1.618 x A = 7457.75: flat B limit",killRule:"FLAT_INVALID"},
    cTargets:{status:"C_DOWN_FROM_OWNER_B",levels:[c("c1000",1,7390.5,{status:"TOUCHED",touchEvidenceAvailable:true,touchEvidenceType:"ES_10M_COMPLETED_OHLC",touchEvidence:{verified:true}}),
      c("c1272",1.272,7377.5),c("c1618",1.618,7361),c("c2000",2,7342.75,{})],
      confluence:[{price:7350,label:"W4 0.382",nearestC:{label:"2.000",price:7342.75},distance:7.25},
        {price:7359.25,label:"Owner early warning",nearestC:{label:"1.618",price:7361},distance:1.75},
        {price:7378.5,label:"Engine 26 zone top (12/02)",nearestC:{label:"1.272",price:7377.5},distance:1}]}});
  sc.w4CompleteW5Up.status="NOT_CHOSEN";sc.w4CompleteW5Up.ownerDecision="NOT_CHOSEN";
  return submicroW4({scenarios:sc,headline:"SUBMICRO W4 EXPANDED FLAT — C DOWN (OWNER 12/02)",w4Pattern:"EXPANDED_FLAT",w4ActiveSubwave:"C",
    w4FirstLow:{price:7380.5,dateAz:"2026-12-02",timeAz:"00:10"},w4BHigh:{price:7438.25,percentOfA:121,priceToConfirm:true,ownerSaidPrice:7439},
    next:{label:"W5 projection after C low confirmed by owner",levels:[]},
    armedRules:[{rule:"10m close below 7340.50",alternateType:"COUNT_INVALID",alternateLabel:"W4 overlapped W1: 5-wave count invalid, possible diagonal"},
      {rule:"10m close above 7457.75",alternateType:"COUNT_INVALID",alternateLabel:"Flat invalid: W3 extending or W5 up, owner decides"}]});
};

test("flat view: headline, A, B, C-down Fib box (nearest highlighted), floor 7340.50, invalidation 7457.75, Option B NOT CHOSEN",()=>{
  const v=cardMarkup(flatCard(),7380);
  const up=v.toUpperCase();
  for(const t of ["SUBMICRO W4 EXPANDED FLAT — C DOWN (OWNER 12/02)","W4 EXPANDED FLAT — C DOWN FIBS FROM B 7438.25",
    "7428.25 → 7380.50 (47.75 PTS)","7438.25 (121% OF A) — OWNER SAID 7439, PRICE TO CONFIRM",
    "10M CLOSE ABOVE 7457.75 — FLAT INVALID: W3 EXTENDING OR W5 UP, OWNER DECIDES","7340.50","W1 HIGH: W4 MUST NOT CLOSE BELOW",
    "7390.50","7377.50","7361.00","7342.75","W5 PROJECTION AFTER C LOW CONFIRMED BY OWNER",
    "W4 EXPANDED FLAT — C DOWN (OWNER CHOSE OPTION A)","NOT CHOSEN — OWNER CHOSE W4 EXPANDED FLAT",
    "1.272 7377.50 ~ ENGINE 26 ZONE TOP (12/02) 7378.50 (1.00)"])
    expect(up).toContain(t);
  // C box: ordered high -> low, nearest to 7380 is 1.272 7377.50.
  const cBox=v.slice(v.indexOf("C DOWN FIBS FROM B"),v.indexOf("OPTION B —"));
  const order=["7390.50","7377.50","7361.00","7342.75"].map(p=>cBox.indexOf(p));
  order.forEach(i=>expect(i).toBeGreaterThan(-1));
  order.slice(1).forEach((i,k)=>expect(i).toBeGreaterThan(order[k]));
  expect(cBox.split("NEAREST TO PRICE").length-1).toBe(1);
  expect(v.split("NEAREST TO PRICE").length-1).toBe(1); // only the C box while the C leg is active
  const n=cBox.indexOf("NEAREST TO PRICE");
  expect(n).toBeGreaterThan(cBox.indexOf("7377.50"));
  expect(n).toBeLessThan(cBox.indexOf("7361.00"));
  // Option B dimmed (the only dimmed box), A15 dual wording gone, B-up box gone.
  const dim=v.indexOf("opacity:0.55");
  expect(dim).toBeGreaterThan(v.indexOf("C DOWN FIBS FROM B"));
  expect(dim).toBeLessThan(v.indexOf("OPTION B —"));
  expect(v.indexOf("opacity:0.55",dim+1)).toBe(-1);
  expect(up).not.toContain("OPTION A OR B, OWNER DECIDES");
  expect(up).not.toContain("OPTION A — W4 WAVE A FINISHED");
  expect(up).not.toContain("B CANNOT EXCEED");
  expect(up).not.toContain("BROKEN —");
  expect(v).toContain("Owner chose Option A: W4 expanded flat, C down from B 7438.25. W5 projection after the owner confirms the C low.");
});

test("flat broken above 7457.75: C box dimmed with the red BROKEN line; Current says owner decides",()=>{
  const v=cardMarkup(flatCard({s1Status:"BROKEN",decider:"SCENARIO_1_BROKEN_OWNER_TO_DECIDE"}),7460);
  const up=v.toUpperCase();
  expect(up).toContain("BROKEN — 10M CLOSE ABOVE 7457.75 (FLAT INVALID)");
  expect(up).toContain("W4 EXPANDED FLAT BROKEN — 10M CLOSE ABOVE 7457.75, OWNER DECIDES");
});

test("A15 nits: Note row only when Option A is BROKEN; rules line follows decider.status",()=>{
  const alt={label:"ALTERNATE PROPOSED, needs owner confirm",alternateLabel:"W3 not complete: extending",alternateType:"W3_EXTENDING",
    invalidation:{rule:"10m close above 7428.25",closePrice:7429},levels:[{key:"x",label:"0.618",price:7430.75,status:"WATCH"}],structuralReference:7223.5};
  const card=(s1,s2,decider,withAlt)=>{const sc=scenariosFixture();sc.w4AbcBuilding.status=s1;sc.w4CompleteW5Up.status=s2;sc.decider={...sc.decider,status:decider};
    return cardMarkup(submicroW4({scenarios:sc,w4FirstLow:{price:7380.5},...(withAlt?{transitionState:"PROPOSED_PENDING_OWNER",proposedAlternate:alt}:{})}));};
  const NOTE="Option A broken; W3 extending (alternate) or W5 under way (Option B), owner decides.";
  expect(card("OPEN","OPEN","UNDECIDED",true)).not.toContain(NOTE);
  expect(card("BROKEN","MINIMUM_MET_OWNER_TO_DECIDE","SCENARIO_1_BROKEN_OWNER_TO_DECIDE",true)).toContain(NOTE);
  expect(card("OPEN","OPEN","UNDECIDED",false)).toContain("W4 first low 7380.50 confirmed by owner. Option A or B: owner decides.");
  expect(card("C_LEG","BROKEN","SCENARIO_1_C_LEG",false)).toContain("Close below 7380.50: Option A C leg down; Option B broken.");
  expect(card("BROKEN","MINIMUM_MET_OWNER_TO_DECIDE","SCENARIO_1_BROKEN_OWNER_TO_DECIDE",false)).toContain("Close above 7428.25: Option A broken; W3 extending or W5 under way, owner decides.");
  expect(card("BROKEN","BROKEN","BOTH_BROKEN_OWNER_TO_RECOUNT",false)).toContain("Option A and Option B broken: owner to recount.");
});
