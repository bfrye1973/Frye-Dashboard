import React,{useEffect,useMemo,useState} from "react";
import {getOHLC} from "../../../lib/ohlcClient";
import {computeDashboardSmi} from "../../../indicators/smi/dashboardSmi";

// A compact, independent 4h SMI chart pane for the existing Indicators menu.
// Uses already-licensed OHLC via the dashboard's current getOHLC client.
// Read-only; no alerts, order controls or trade permissions.
const FRAME="4h";
const VALID_SYMBOLS=new Set(["ES","SPY","QQQ","NVDA","TLT"]);
const clock=t=>new Date(t*1000).toLocaleString("en-US",{
  timeZone:"America/Phoenix",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"
});
const fmt=v=>Number.isFinite(v)?v.toFixed(2):"—";

export default function DashboardSmiPane({
 visible=false,symbol="ES",kLength=50,dLength=5,emaLength=5
}){
 const [result,setResult]=useState({status:"LOADING",bars:[],checkedAt:null});
 const source=String(symbol||"").toUpperCase();
 useEffect(()=>{
  if(!visible)return undefined;
  let alive=true;
  const update=async()=>{
   if(!VALID_SYMBOLS.has(source)){
    if(alive)setResult({status:"UNSUPPORTED_SYMBOL",bars:[]});return;
   }
   try{
    const raw=await getOHLC(source,FRAME,250);
    if(!alive)return;
    if(!Array.isArray(raw))throw Error("No OHLC array");
    const ordered=raw.map(b=>({...b,time:Number(b.time)}))
      .filter(b=>Number.isFinite(b.time)&&b.time>0)
      .sort((a,b)=>a.time-b.time);
    // Exclude final bar: it may still be forming. Do not label completed
    // without actual exchange-session / TradingView bar finality verification.
    const older=ordered.slice(0,-1);
    if(older.length<55){setResult({status:"INSUFFICIENT_HISTORY",bars:[]});return;}
    setResult({status:"PROVISIONAL",bars:older,checkedAt:Date.now()});
   }catch{
    if(alive)setResult({status:"FEED_UNAVAILABLE",bars:[]});
   }
  };
  setResult({status:"LOADING",bars:[]});
  update();
  const timer=setInterval(update,5*60*1000);
  return ()=>{alive=false;clearInterval(timer);};
 },[visible,source]);
 const indicator=useMemo(()=>{
  if(!result.bars?.length)return [];
  try{return computeDashboardSmi(result.bars,{kLength,dLength,emaLength})}
  catch{return []}
 },[result.bars,kLength,dLength,emaLength]);
 if(!visible)return null;
 const points=indicator.filter(p=>Number.isFinite(p.main)&&Number.isFinite(p.signal)).slice(-100);
 const last=points.at(-1),prior=points.at(-2);
 const direction=!last||!prior?"UNAVAILABLE":
   last.main>prior.main?"RISING":last.main<prior.main?"FALLING":"FLAT";
 const w=1000,h=105,top=8,bot=h-8;
 const x=i=>i/(Math.max(1,points.length-1))*w;
 const y=v=>top+(100-Math.max(-100,Math.min(100,v)))/200*(bot-top);
 const path=key=>points.map((p,i)=>(i?"L":"M")+x(i).toFixed(2)+","+y(p[key]).toFixed(2)).join(" ");
 return <div data-testid="dashboard-smi-4h" style={{
   position:"absolute",bottom:0,left:0,right:0,height:154,zIndex:118,
   background:"rgba(9,13,25,0.97)",borderTop:"1px solid #475569",
   color:"#e5e7eb",padding:"7px 10px",fontSize:12,pointerEvents:"auto"
 }}>
  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}>
   <strong>SMI · {source} · 4H ({kLength}, {dLength}, {emaLength})</strong>
   <span style={{color:direction==="RISING"?"#4ade80":direction==="FALLING"?"#fb7185":"#cbd5e1"}}>
     SMI {fmt(last?.main)} · Signal {fmt(last?.signal)} · {direction}
   </span>
   <span style={{color:"#fbbf24"}}>{result.status==="PROVISIONAL"?"Provisional — latest candle excluded":result.status}</span>
  </div>
  <svg viewBox="0 0 1000 105" preserveAspectRatio="none"
    aria-label="Stochastic Momentum Index and signal, values from minus 100 to plus 100"
    style={{display:"block",width:"100%",height:104,marginTop:3}}>
   {[-40,0,40].map(level=><line key={level} x1="0" x2="1000" y1={y(level)} y2={y(level)}
      stroke={level===0?"#64748b":"#273347"} strokeDasharray={level===0?"4 4":"2 5"} strokeWidth="1"/>)}
   {points.length>1&&<>
     <path d={path("main")} fill="none" stroke="#60a5fa" strokeWidth="2" vectorEffect="non-scaling-stroke"/>
     <path d={path("signal")} fill="none" stroke="#f59e0b" strokeWidth="2" vectorEffect="non-scaling-stroke"/>
   </>}
  </svg>
  <div style={{display:"flex",gap:14,color:"#94a3b8",fontSize:10,justifyContent:"space-between"}}>
    <span>Blue: SMI · Amber: signal</span>
    <span>{last?.time?clock(last.time)+" AZ · source 4h candles, not TradingView-verified": "Awaiting 4-hour bars"}</span>
  </div>
 </div>;
}
