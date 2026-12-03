import {activeSirens,sirenBannerText,sirenMarkers} from "./sirenModel";
const T=Date.parse("2026-12-03T14:30:00Z");
const snap=(siren)=>({zoneFeed:{zones:[{zoneId:"NEG_7325.25_7378.75",zone:{midline:7352},siren}]}});
test("FORMING banner and marker at the swept level",()=>{
  const s=snap({stage:"FORMING",side:"LONG",level:"BOTTOM",levelPrice:7325.25,sweepExtreme:7316,formedAtMs:T});
  const [x]=activeSirens(s);expect(x.stage).toBe("FORMING");
  expect(sirenBannerText(x)).toBe("🟡 SIREN FORMING LONG · bottom edge 7325.25 reclaimed (sweep 7316) · 07:30 AZ");
  expect(sirenMarkers(s)[0].price).toBe(7325.25);
});
test("GO and A++ markers at the midline",()=>{
  expect(sirenMarkers(snap({stage:"GO",side:"LONG",level:"BOTTOM",levelPrice:7325.25,goAtMs:T}))[0]).toMatchObject({price:7352,label:"🔴 SIREN GO LONG"});
  expect(sirenMarkers(snap({stage:"GO",kind:"APLUSPLUS_LONG",aPlusPlus:true,side:"LONG",levelPrice:7325.25,goAtMs:T}))[0].label).toBe("🔴🔴 A++ LONG");
});
test("no siren, no banner",()=>{expect(activeSirens(snap(null))).toEqual([]);expect(activeSirens({})).toEqual([]);});
