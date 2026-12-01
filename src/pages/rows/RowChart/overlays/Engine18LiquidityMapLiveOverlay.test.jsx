import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {createRoot} from "react-dom/client";
import {act} from "react";
import Engine18LiquidityMapLiveOverlay,{readLivePacket,cardLevel,STALE_MS} from "./Engine18LiquidityMapLiveOverlay";

const NOW=Date.UTC(2026,10,30,19,0);
const snap=(over={})=>({schema:"engine18.live.v1",t:NOW/1000-60,time:"11:59 MST",price:7360,
  lines:[{id:"L1",side:"BUY",price:7300,strength:2,sources:["PROVEN","REFERENCE"],state:"SWEPT_AND_HELD",
    currentFlowRead:[{type:"ABSORPTION_BUYERS",time:"11:58",read:"Buyers absorbing"}]}],
  currentRead:{tone:"CONFIRMATION",line:"Buyers absorbing at 7300"},profile:{poc:7340,vah:7365,val:7320},...over});

test("packet reading: live, warming up, stale (old or disconnected), bad schema fails closed",()=>{
  expect(readLivePacket({status:"LIVE",snapshot:snap(),health:{connected:true}},NOW).status).toBe("LIVE");
  expect(readLivePacket({status:"WARMING_UP"},NOW).status).toBe("WARMING_UP");
  expect(readLivePacket({status:"LIVE",snapshot:snap({t:(NOW-STALE_MS-1000)/1000}),health:{}},NOW).status).toBe("STALE");
  expect(readLivePacket({status:"LIVE",snapshot:snap(),health:{connected:false,phase:"MARKET_CLOSED_IDLE"}},NOW).status).toBe("STALE");
  expect(readLivePacket({status:"LIVE",snapshot:{schema:"other",lines:[]}},NOW).status).toBe("DISCONNECTED");
  expect(readLivePacket({status:"LIVE",snapshot:snap({schema:"engine18.live.v2"}),health:{connected:true}},NOW).status).toBe("LIVE");
  expect(readLivePacket(null,NOW).status).toBe("DISCONNECTED");
});

test("card level: flow read list is joined for the card",()=>{
  expect(cardLevel(snap().lines[0]).currentFlowRead.read).toBe("Buyers absorbing");
  expect(cardLevel({side:"BUY",price:1,currentFlowRead:[]}).currentFlowRead).toBeNull();
});

const flush=()=>new Promise(r=>setTimeout(r,0));
async function mount(el){const div=document.createElement("div");document.body.appendChild(div);const root=createRoot(div);
  await act(async()=>{root.render(el);await flush();await flush();});return {div,root};}

test("hidden when the toggle is off; badge shows Disconnected on fetch error (fail closed)",async()=>{
  expect(renderToStaticMarkup(<Engine18LiquidityMapLiveOverlay visible={false}/>)).toBe("");
  const {div,root}=await mount(<Engine18LiquidityMapLiveOverlay visible={true} fetchImpl={()=>Promise.reject(new Error("down"))}/>);
  expect(div.querySelector('[data-testid="e18-live-badge"]').textContent).toMatch(/Disconnected/);
  act(()=>root.unmount());
});

test("badge shows live read and profile when the endpoint answers",async()=>{
  const realNow=Date.now;Date.now=()=>NOW;
  try{
    const fetchImpl=()=>Promise.resolve({ok:true,json:()=>Promise.resolve({status:"LIVE",snapshot:snap(),health:{connected:true}})});
    const {div,root}=await mount(<Engine18LiquidityMapLiveOverlay visible={true} fetchImpl={fetchImpl}/>);
    const t=div.querySelector('[data-testid="e18-live-badge"]').textContent;
    expect(t).toMatch(/Live/);expect(t).toMatch(/POC 7340/);expect(t).toMatch(/confirmation only/);
    act(()=>root.unmount());
  }finally{Date.now=realNow;}
});
