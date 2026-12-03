import {applyMajorView,shortWatchedLabel,majorSummary,MAJOR_COLORS} from "./liquidityIndicatorModel";

const snap={majorLevels:{above:{id:"L7400",price:7400,side:"ABOVE",shortLabel:"7,400 · SELL WALL · held 8×",band:{lo:7398,hi:7402}},
  below:{id:"L7355.75",price:7355.75,side:"BELOW",shortLabel:"7,355.75 · BUY FLOOR · held 3× · POC",band:{lo:7353.75,hi:7359}},
  summary:"MAJOR above: 7,400 (strong) · MAJOR below: 7,355.75 (strong) · price between",
  ranked:[{id:"L7400"},{id:"L7355.75"},{id:"L7420.25",excluded:true},{id:"L7380"}]}};
const specs=[{id:"L7400",price:7400,label:"long",color:"#f00",width:2,alpha:1,dash:[],level:{state:"SWEPT_AND_HELD"}},
  {id:"L7355.75",price:7355.75,label:"long2",level:{}},{id:"L7420.25",price:7420.25,label:"x",level:{state:"BROKEN_FLIP"}},
  {id:"L7380",price:7380,label:"minor long label",level:{state:"SWEPT_AND_HELD"}}];

test("major levels get short label + band; minor grey without text; broken hidden",()=>{
  const {specs:o,bands}=applyMajorView(specs,snap);
  expect(o[0].label).toBe("7,400 · SELL WALL · held 8×");expect(o[0].color).toBe(MAJOR_COLORS.ABOVE);
  expect(o[1].label).toMatch(/BUY FLOOR/);
  expect(o[2].hidden).toBe(true);
  expect(o[3].noLabel).toBe(true);expect(o[3].hoverLabel).toBe("minor long label");expect(o[3].color).toBe(MAJOR_COLORS.MINOR);
  expect(bands).toHaveLength(2);expect(bands[1]).toMatchObject({lo:7353.75,hi:7359,side:"BELOW"});
  expect(majorSummary(snap)).toMatch(/MAJOR above: 7,400/);
});
test("detailed or missing majorLevels returns the original view",()=>{
  expect(applyMajorView(specs,snap,{detailed:true}).specs).toBe(specs);
  expect(applyMajorView(specs,{}).bands).toEqual([]);
  expect(shortWatchedLabel({price:7374.5,level:{id:"E22_MICRO_W2_B"}})).toBe("B 7374.5 · E22");
});
