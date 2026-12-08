import {restingSizeByPrice,restingSizeText,withRestingSize,getOwnerKey,setOwnerKey,clearOwnerKey,OWNER_KEY_STORAGE} from "./liquidityIndicatorModel";
const owner={lines:[{id:"L1",price:7250,restingSize:{available:true,qty:140,side:"ASK",huge:true}}],
  zoneFeed:{zones:[{zoneId:"Z",levels:{TOP:{price:7226,restingSize:{available:true,qty:85,side:"BID",huge:false}},
    MIDLINE:{price:7206,restingSize:{available:false,reason:"NOT_OBSERVED"}}}}]},
  watchedLevels:[{id:"w",price:7223.5,restingOrders:{available:true,qty:40,side:"BID",huge:false}}]};
test("price map uses only available readings",()=>{
  const m=restingSizeByPrice(owner);expect(m.get(7250).qty).toBe(140);expect(m.get(7226).qty).toBe(85);expect(m.get(7223.5).qty).toBe(40);expect(m.has(7206)).toBe(false);
});
test("label text: contracts, marked as estimate",()=>{
  expect(restingSizeText({available:true,qty:85,side:"BID",huge:false})).toBe("85 bid contracts · est.");
  expect(restingSizeText({available:true,qty:140,side:"ASK",huge:true})).toBe("140 ask contracts · est. · HUGE");
  expect(restingSizeText({available:false})).toBe(null);
});
test("specs get resting size appended; minor lines only on hover; public snapshot unchanged",()=>{
  const specs=[{price:7226,label:"7226 top"},{price:7250,label:"x",noLabel:true,hoverLabel:"SELL 7250"},{price:7206,label:"7206 mid"}];
  const out=withRestingSize(specs,owner);
  expect(out[0].label).toBe("7226 top · 85 bid contracts · est.");expect(out[1].label).toBe("x");
  expect(out[1].hoverLabel).toBe("SELL 7250 · 140 ask contracts · est. · HUGE");expect(out[2].label).toBe("7206 mid");
  expect(withRestingSize(specs,{lines:[{price:7226}]})).toBe(specs);
});
test("owner key is stored only via the private entry (no URL), validated, and removable",()=>{
  const store={};const win={localStorage:{setItem:(k,v)=>{store[k]=v},getItem:k=>store[k]??null,removeItem:k=>{delete store[k]}}};
  expect(setOwnerKey("short",win)).toBe(false);expect(getOwnerKey(win)).toBe(null);
  expect(setOwnerKey("  "+"k".repeat(32)+" ",win)).toBe(true);expect(store[OWNER_KEY_STORAGE]).toBe("k".repeat(32));expect(getOwnerKey(win)).toBe("k".repeat(32));
  clearOwnerKey(win);expect(getOwnerKey(win)).toBe(null);
});
