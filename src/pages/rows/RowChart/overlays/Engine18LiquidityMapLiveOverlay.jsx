import React,{useEffect,useRef,useState} from "react";
import LiquidityLinesOverlay from "../../../engine18/liquidity/LiquidityLinesOverlay";
import LiquidityLevelCard from "../../../engine18/liquidity/LiquidityLevelCard";
import WatchedLevelCard from "../../../engine18/liquidity/WatchedLevelCard";
import ZoneCard from "../../../engine18/liquidity/ZoneCard";
import ZoneFinderCard from "../../../engine18/liquidity/ZoneFinderCard";
import MarketSummaryPanel from "../../../engine18/liquidity/MarketSummaryPanel";
import {activeSirens,sirenBannerText,sirenMarkers} from "../../../engine18/liquidity/sirenModel";
import {buildLineSpecs,buildWatchedSpecs,collectAirPockets,bookBadge,buildProfileSpec,fmtK,buildZoneSpecs,buildZoneFinderSpecs,buildWatchLineSpecs,applyMajorView,shortWatchedLabel,majorSummary,withRestingSize,getOwnerKey,setOwnerKey,clearOwnerKey} from "../../../engine18/liquidity/liquidityIndicatorModel";

// Engine 18 Liquidity Map — LIVE chart overlay (owner-authorized live test, Nov 30 2026).
// Independent, read-only, confirmation only. Draws EXACTLY the lines the Engine 18 live worker sends
// (no client-side re-picking). Never touches Engine 11 candles, Engine 22 nodes or the price series.
// Toggle default OFF. Fails closed: on any error only the status badge is shown.
export const ENGINE18_LIVE_URL="https://frye-engine18-rithmic-test-probe.onrender.com/engine18/live";
export const POLL_MS=20000;
export const STALE_MS=180000;
// v2 (Nov 30) is a superset of v1: adds votes, strengthExOwnerZone, 5-min break rule fields.
export const LIVE_SCHEMAS=["engine18.live.v1","engine18.live.v2"];

// Pure: decide what to show from a fetched packet.
export function readLivePacket(packet,now=Date.now()){
  if(!packet||typeof packet!=="object")return {status:"DISCONNECTED",snapshot:null,reason:"NO_DATA"};
  if(packet.status==="WARMING_UP")return {status:"WARMING_UP",snapshot:null,reason:"WARMING_UP"};
  const s=packet.snapshot;
  if(packet.status!=="LIVE"||!s||!LIVE_SCHEMAS.includes(s.schema)||!Array.isArray(s.lines))
    return {status:"DISCONNECTED",snapshot:null,reason:"BAD_SCHEMA"};
  const ageMs=Number.isFinite(s.t)?now-s.t*1000:Infinity;
  const h=packet.health||{};
  if(ageMs>STALE_MS||h.connected===false)return {status:"STALE",snapshot:s,reason:h.phase||"OLD_SNAPSHOT",ageMs};
  return {status:"LIVE",snapshot:s,reason:null,ageMs};
}
// The live worker sends currentFlowRead as a list; the card expects one {read}.
export function cardLevel(level){
  if(!level)return null;
  const f=level.currentFlowRead;
  return Array.isArray(f)?{...level,currentFlowRead:f.length?{read:f.map(x=>x.read).join(" · ")}:null}:level;
}

// opts: showMap (liquidity lines/profile), showZones (owner zone cards), zoneMode NEAR|ALL,
// showFinder (Zone Finder AI proposals), finderMode NEAR|ALL.
function pushData(ov,view,selected,opts={}){
  const {showMap=true,showZones=true,zoneMode="NEAR",showFinder=false,finderMode="NEAR",profileWindow="SESSION",detailed=false}=opts;
  const s=view?.status==="LIVE"?view.snapshot:null;
  const raw=showMap?buildLineSpecs(s):{specs:[]};
  const {specs,bands}=showMap?applyMajorView(raw.specs,s,{detailed}):{specs:[],bands:[]};
  const watched0=showMap?buildWatchedSpecs(s):{specs:[],markers:[]};
  const watched=detailed?watched0:{...watched0,specs:watched0.specs.map(w=>({...w,hoverLabel:w.label,label:shortWatchedLabel(w)}))};
  const zoneSpecs=showMap&&showZones&&s?buildZoneSpecs(s,{mode:zoneMode}):[];
  const finderSpecs=showFinder&&s?buildZoneFinderSpecs(s,{mode:finderMode}):[];
  const watchSpecs=showMap&&s?buildWatchLineSpecs(s):[];
  ov.setData({specs:s?withRestingSize([...specs,...watched.specs,...watchSpecs,...zoneSpecs,...finderSpecs],s):[...specs,...watched.specs,...watchSpecs,...zoneSpecs,...finderSpecs],bands,markers:[...watched.markers,...(s?sirenMarkers(s):[])],airPockets:showMap&&s?collectAirPockets(s):[],zones:[],
    profile:showMap&&s?buildProfileSpec(s,{window:profileWindow}):null,
    selectedId:selected?(selected.kind==="WATCHED"?`W:${selected.id}`:selected.kind==="ZONE"?`Z:${selected.id}`:selected.kind==="ZONE_FINDER"?`F:${selected.id}`:selected.id):null});
}
const BADGE_COLORS={LIVE:"#34d399",STALE:"#fbbf24",WARMING_UP:"#93c5fd",DISCONNECTED:"#f87171"};
const BADGE_TEXT={LIVE:"Live",STALE:"Stale",WARMING_UP:"Warming up",DISCONNECTED:"Disconnected"};

export default function Engine18LiquidityMapLiveOverlay({visible,chart,priceSeries,url=ENGINE18_LIVE_URL,fetchImpl,showZones=true,
  showMap=true,zoneMode="NEAR",showFinder=false,finderMode="NEAR",profileWindow="SESSION",detailed=false}){
  const [view,setView]=useState({status:"WARMING_UP",snapshot:null});
  const [selected,setSelected]=useState(null);
  const [hover,setHover]=useState(null);
  // Owner key entry (private): double-click the Engine 18 badge (or Alt+Shift+K) opens a password field; stored only in this browser.
  const [summaryOpen,setSummaryOpen]=useState(false);
  const [keyOpen,setKeyOpen]=useState(false);const [keyMsg,setKeyMsg]=useState("");const keyRef=useRef(null);
  useEffect(()=>{if(!visible)return;const onKey=e=>{if(e.altKey&&e.shiftKey&&(e.code==="KeyK")){e.preventDefault();setKeyMsg(getOwnerKey()?"Owner key saved in this browser.":"");setKeyOpen(true)}};
    window.addEventListener("keydown",onKey);return()=>window.removeEventListener("keydown",onKey)},[visible]);
  const overlayRef=useRef(null);
  const viewRef=useRef(view);viewRef.current=view;
  const selRef=useRef(selected);selRef.current=selected;
  const opts={showMap,showZones,zoneMode,showFinder,finderMode,profileWindow,detailed};
  const optsRef=useRef(opts);optsRef.current=opts;

  // Poll the read-only endpoint while visible.
  useEffect(()=>{
    if(!visible){setView({status:"WARMING_UP",snapshot:null});setSelected(null);return;}
    let alive=true,timer=0;
    const f=fetchImpl||(typeof fetch==="function"?fetch:null);
    const load=async()=>{
      try{
        if(!f)throw new Error("no fetch");
        const ok=getOwnerKey();
        const r=await f(url,ok?{cache:"no-store",headers:{"x-engine18-owner-key":ok}}:{cache:"no-store"});
        if(!r.ok)throw new Error("http "+r.status);
        const j=await r.json();
        if(alive)setView(readLivePacket(j));
      }catch{ if(alive)setView({status:"DISCONNECTED",snapshot:null}); }
      if(alive)timer=setTimeout(load,POLL_MS);
    };
    load();
    return()=>{alive=false;clearTimeout(timer);};
  },[visible,url,fetchImpl]);

  // Canvas overlay lifecycle.
  useEffect(()=>{
    if(!visible||!chart||!priceSeries)return;
    const host=chart.chartElement?.()?.parentElement;
    if(!host)return;
    const ov=LiquidityLinesOverlay({chart,priceSeries,container:host});
    overlayRef.current=ov;
    pushData(ov,viewRef.current,selRef.current,optsRef.current);
    const onClick=e=>{
      const rect=host.getBoundingClientRect();
      const hit=ov.hitTest(e.clientY-rect.top);
      if(hit)setSelected(hit.level);
    };
    host.addEventListener("click",onClick);
    // Hover over the volume profile -> price, volume, buy/sell.
    const onMove=e=>{
      const rect=host.getBoundingClientRect();
      const bin=ov.profileHitTest?.(e.clientX-rect.left,e.clientY-rect.top);
      if(bin){setHover({bin,x:e.clientX-rect.left,y:e.clientY-rect.top});return;}
      const hit=ov.hitTest?.(e.clientY-rect.top,5);
      const txt=hit?.hoverLabel||null;
      setHover(txt?{text:txt,x:e.clientX-rect.left,y:e.clientY-rect.top}:null);
    };
    const onLeave=()=>setHover(null);
    host.addEventListener("mousemove",onMove);host.addEventListener("mouseleave",onLeave);
    return()=>{host.removeEventListener("click",onClick);host.removeEventListener("mousemove",onMove);
      host.removeEventListener("mouseleave",onLeave);ov.destroy();overlayRef.current=null;setHover(null);};
  },[visible,chart,priceSeries]);

  // Push data to the canvas. Stale or disconnected -> no lines (fail closed).
  useEffect(()=>{
    const ov=overlayRef.current;if(ov)pushData(ov,view,selected,optsRef.current);
  },[view,selected,showMap,showZones,zoneMode,showFinder,finderMode,profileWindow,detailed]);

  if(!visible)return null;
  const s=view.snapshot;
  const book=view.status==="LIVE"?bookBadge(s):null;
  const color=BADGE_COLORS[view.status]||"#94a3b8";
  const prof=view.status==="LIVE"?(profileWindow==="3D"?s?.profile3d:s?.profile):null;
  const profWord=profileWindow==="3D"?`${prof?.sessionsIncluded||3}-day`:"session";
  return(
    <>
      <div data-testid="e18-live-badge" onDoubleClick={()=>{setKeyMsg(getOwnerKey()?"Owner key saved in this browser.":"");setKeyOpen(true)}}
        style={{position:"absolute",top:76,left:60,zIndex:91,padding:"4px 8px",fontSize:11,borderRadius:6,
          color:"#e2e8f0",background:"rgba(15,23,42,0.88)",border:`1px solid ${color}`,maxWidth:420}}>
        <span style={{color,fontWeight:700}}>● Engine 18 Liquidity · {BADGE_TEXT[view.status]||view.status}</span>
        <span style={{color:"#94a3b8"}}> · confirmation only</span>
        <button type="button" data-testid="e18-summary-btn" onClick={()=>setSummaryOpen(o=>!o)} onDoubleClick={e=>e.stopPropagation()}
          style={{marginLeft:8,padding:"1px 8px",fontSize:11,fontWeight:700,borderRadius:5,cursor:"pointer",color:"#0f172a",background:"#93c5fd",border:"none"}}>Summary</button>
        {view.status==="LIVE"&&!detailed&&majorSummary(s)?(
          <div data-testid="e18-major-summary" style={{marginTop:2,color:"#e2e8f0",fontWeight:700}}>{majorSummary(s)}</div>):null}
        {view.status==="LIVE"?activeSirens(s).map(x=>(
          <div key={x.zoneId} data-testid="e18-siren-banner" style={{marginTop:3,padding:"2px 6px",borderRadius:4,fontWeight:700,
            color:"#0f172a",background:x.color}}>{sirenBannerText(x)} · confirmation only</div>)):null}
        {view.status==="LIVE"&&s?.currentRead?.line?(
          <div style={{marginTop:2,color:s.currentRead.tone==="WARNING"?"#fbbf24":"#cbd5e1"}}>
            {s.currentRead.tone==="WARNING"?"⚠ ":""}{s.currentRead.line}
          </div>):null}
        {view.status==="LIVE"&&!s?.lines?.length?(
          <div style={{marginTop:2,color:"#94a3b8"}}>No qualifying lines right now ({String(s?.noLineReason||"").replace(/_/g," ").toLowerCase()})</div>):null}
        {prof?(
          <div style={{marginTop:2,color:"#94a3b8"}}>Volume profile ({profWord}): POC {prof.poc} · {profWord} · VA {prof.val}–{prof.vah}
            {Number(prof.approxShare)>0?` · ${Math.round(Number(prof.approxShare)*100)}% from warm-start minutes (approx)`:""}</div>):null}
        {book?<div style={{marginTop:2,color:"#94a3b8"}}>{book}</div>:null}
        {view.status==="LIVE"&&s?.time?<div style={{marginTop:2,color:"#64748b"}}>as of {s.time}</div>:null}
      </div>
      {hover?(
        <div data-testid="e18-profile-hover" style={{position:"absolute",left:Math.max(0,hover.x-190),top:Math.max(0,hover.y-44),zIndex:96,
          padding:"4px 8px",fontSize:12,borderRadius:6,color:"#e2e8f0",background:"rgba(15,23,42,0.92)",border:"1px solid #475569",pointerEvents:"none"}}>
          {hover.bin?<><b>{hover.bin.price}</b> · vol {fmtK(hover.bin.volume)} · buy {fmtK(hover.bin.buy)} / sell {fmtK(hover.bin.sell)}</>:hover.text}
        </div>):null}
      {summaryOpen?<MarketSummaryPanel snapshot={view.status==="LIVE"?s:null} onClose={()=>setSummaryOpen(false)}/>:null}
      {keyOpen?(
        <form data-testid="e18-owner-key" onSubmit={e=>{e.preventDefault();const v=keyRef.current?.value||"";if(keyRef.current)keyRef.current.value="";
            if(setOwnerKey(v)){setKeyMsg("Saved. Order-book sizes appear on the next refresh.");}else setKeyMsg("Key must be 24+ characters.");}}
          style={{position:"absolute",top:120,left:60,zIndex:99,padding:10,borderRadius:8,background:"rgba(15,23,42,0.96)",border:"1px solid #475569",color:"#e2e8f0",fontSize:12}}>
          <div style={{fontWeight:700,marginBottom:6}}>Engine 18 owner key (this browser only)</div>
          <input ref={keyRef} type="password" autoComplete="off" spellCheck={false} aria-label="Owner key" style={{width:260}}/>
          <div style={{marginTop:6,display:"flex",gap:6}}>
            <button type="submit">Save</button>
            <button type="button" onClick={()=>{clearOwnerKey();setKeyMsg("Removed from this browser.");}}>Remove</button>
            <button type="button" onClick={()=>setKeyOpen(false)}>Close</button>
          </div>
          {keyMsg?<div style={{marginTop:6,color:"#94a3b8"}}>{keyMsg}</div>:null}
        </form>):null}
      {selected?(
        <div style={{position:"absolute",top:76,right:80,zIndex:95}}>
          {selected.kind==="ZONE_FINDER"
            ?<ZoneFinderCard zone={selected} onClose={()=>setSelected(null)}/>
            :selected.kind==="ZONE"
            ?<ZoneCard zone={selected} onClose={()=>setSelected(null)}/>
            :selected.kind==="WATCHED"
            ?<WatchedLevelCard level={selected} onClose={()=>setSelected(null)}/>
            :<LiquidityLevelCard level={cardLevel(selected)} onClose={()=>setSelected(null)}/>}
        </div>):null}
    </>
  );
}
