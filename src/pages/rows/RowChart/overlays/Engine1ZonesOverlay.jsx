import React,{useEffect,useRef,useState} from "react";
import {buildE1Specs,e1StatusText,E1_COLOR} from "../../../engine1/engine1ZonesModel";

// Engine 1 Zone Finder (SHADOW) — chart overlay. Read-only, display only, confirmation only.
// Draws the Engine 1 Surveyor's derived levels from the backend (GET /api/v1/engine1/zones and
// /api/v1/engine1/zones/replay?month=). Every toggle is default OFF. Fails soft: badge "E1 zones unavailable".
// Never touches the price series, the owner zones, Engine 18 or Engine 22 drawings.
export const E1_POLL_MS=5*60*1000;
const FONT="11px ui-monospace, SFMono-Regular, Menlo, monospace";

export function e1Urls(apiBase,month){
  const b=String(apiBase||"").replace(/\/+$/,"");
  return {current:`${b}/api/v1/engine1/zones`,replay:month?`${b}/api/v1/engine1/zones/replay?month=${encodeURIComponent(month)}`:null};
}

async function getJson(f,url){
  const r=await f(url,{cache:"no-store"});
  if(!r.ok)throw new Error("http "+r.status);
  const j=await r.json();
  if(!j||j.ok===false||!Array.isArray(j.zones))throw new Error("bad doc");
  return j;
}

function makeCanvas({chart,priceSeries,container}){
  const canvas=document.createElement("canvas");
  Object.assign(canvas.style,{position:"absolute",inset:0,pointerEvents:"none",zIndex:13});
  container.appendChild(canvas);
  let data={bands:[],lines:[],airPockets:[]};let raf=0;
  const y=p=>{const v=priceSeries.priceToCoordinate(Number(p));return Number.isFinite(v)?v:null;};
  const ts=chart.timeScale();
  const x0Of=t=>{
    if(!Number.isFinite(t))return 0;
    const x=ts.timeToCoordinate?.(t);
    if(Number.isFinite(x))return Math.max(0,x);
    const r=ts.getVisibleRange?.();
    if(r&&Number.isFinite(Number(r.to))&&t>=Number(r.to))return null; // starts after the visible bars
    return 0;
  };
  function draw(){
    raf=0;
    const dpr=window.devicePixelRatio||1;const rect=container.getBoundingClientRect();
    const w=Math.max(1,Math.floor(rect.width||1)),h=Math.max(1,Math.floor(rect.height||1));
    canvas.width=Math.floor(w*dpr);canvas.height=Math.floor(h*dpr);canvas.style.width=`${w}px`;canvas.style.height=`${h}px`;
    const ctx=canvas.getContext&&canvas.getContext("2d");if(!ctx)return;
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    const plotW=Math.max(1,w-70);
    const rectFill=(a)=>{const yt=y(a.hi),yb=y(a.lo),x0=x0Of(a.fromTime);if(yt==null||yb==null||x0==null)return;
      ctx.fillStyle=a.fill;ctx.fillRect(x0,Math.min(yt,yb),Math.max(0,plotW-x0),Math.max(1,Math.abs(yb-yt)));};
    data.airPockets.forEach(rectFill);
    data.bands.forEach(rectFill);
    ctx.font=FONT;
    const labels=[];
    for(const s of data.lines){
      const yy=y(s.price),x0=x0Of(s.fromTime);if(yy==null||x0==null)continue;
      ctx.globalAlpha=s.alpha;ctx.strokeStyle=s.color;ctx.lineWidth=s.width;ctx.setLineDash(s.dash);
      ctx.beginPath();ctx.moveTo(x0,yy);ctx.lineTo(plotW,yy);ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1;
      if(!s.noLabel)labels.push({s,y:yy,x0});
    }
    // Labels at the left end of each line (Engine 18 labels sit at the right), stacked so they never overlap.
    labels.sort((a,b)=>a.y-b.y);let last=-Infinity;
    for(const it of labels){
      const top=Math.max(it.y-8,last+2);last=top+16;
      const tw=ctx.measureText(it.s.label).width+12,lx=Math.min(Math.max(4,it.x0+4),Math.max(4,plotW-tw-4));
      ctx.fillStyle="rgba(8,11,18,0.85)";ctx.fillRect(lx,top,tw,16);
      ctx.strokeStyle=it.s.color;ctx.lineWidth=1;ctx.strokeRect(lx+0.5,top+0.5,tw-1,15);
      ctx.fillStyle=it.s.color;ctx.fillText(it.s.label,lx+6,top+12);
    }
  }
  const schedule=()=>{if(!raf)raf=requestAnimationFrame(draw);};
  ts.subscribeVisibleLogicalRangeChange?.(schedule);chart.subscribeCrosshairMove?.(schedule);
  const ro=typeof ResizeObserver!=="undefined"?new ResizeObserver(schedule):null;ro?.observe(container);
  return {
    setData(next){data=next;schedule();},
    hitTest(py,tol=6){let best=null,bd=Infinity;for(const s of data.lines){const yy=y(s.price);if(yy==null)continue;const d=Math.abs(yy-py);if(d<=tol&&d<bd){best=s;bd=d;}}return best;},
    destroy(){ts.unsubscribeVisibleLogicalRangeChange?.(schedule);chart.unsubscribeCrosshairMove?.(schedule);ro?.disconnect();if(raf)cancelAnimationFrame(raf);canvas.remove();},
  };
}

export function e1HoverText(level){
  if(!level)return null;
  if(level.kind==="E1_WATCH")return `E1 WATCH ${level.price} · round number the zone rules could not include${level.reason?` (${level.reason})`:""} · SHADOW`;
  const owner=level.matchedOwnerZone?.stableId?` · owner ${level.matchedOwnerZone.stableId}`:level.matchedOwnerZone?.needsOwnerMatch?` · owner decides (${(level.matchedOwnerZone.candidates||[]).join(", ")})`:" · no owner zone";
  return `E1 ${level.type} ${level.tier||""} ${level.low}–${level.high} mid ${(Number(level.low)+Number(level.high))/2} · width ${level.width}${level.lookLeft!=null?` · look-left ${level.lookLeft}`:""}${owner} · SHADOW, not a signal`;
}

export default function Engine1ZonesOverlay({visible,chart,priceSeries,apiBase,showCurrent=false,showReplay=false,replayMonth="2026-11",
  replayShift=false,showWatch=false,showAir=false,fetchImpl}){
  const [docs,setDocs]=useState({current:null,replay:null,error:null});
  const [hover,setHover]=useState(null);
  const ovRef=useRef(null);
  const wantCurrent=visible&&(showCurrent||showWatch||showAir);
  const wantReplay=visible&&showReplay&&!!replayMonth;

  useEffect(()=>{
    if(!wantCurrent&&!wantReplay){setDocs({current:null,replay:null,error:null});return;}
    let alive=true,timer=0;
    const f=fetchImpl||(typeof fetch==="function"?fetch:null);
    const u=e1Urls(apiBase,replayMonth);
    const load=async()=>{
      const next={current:null,replay:null,error:null};
      try{
        if(!f)throw new Error("no fetch");
        if(wantCurrent)next.current=await getJson(f,u.current);
        if(wantReplay)next.replay=await getJson(f,u.replay);
      }catch(e){next.error=String(e?.message||e);}
      if(alive){setDocs(next);timer=setTimeout(load,E1_POLL_MS);}
    };
    load();
    return()=>{alive=false;clearTimeout(timer);};
  },[wantCurrent,wantReplay,apiBase,replayMonth,fetchImpl]);

  useEffect(()=>{
    if(!visible||!chart||!priceSeries)return;
    const host=chart.chartElement?.()?.parentElement;if(!host)return;
    const ov=makeCanvas({chart,priceSeries,container:host});ovRef.current=ov;
    const onMove=e=>{const r=host.getBoundingClientRect();const hit=ov.hitTest(e.clientY-r.top);
      setHover(hit?{text:e1HoverText(hit.level),x:e.clientX-r.left,y:e.clientY-r.top}:null);};
    const onLeave=()=>setHover(null);
    host.addEventListener("mousemove",onMove);host.addEventListener("mouseleave",onLeave);
    return()=>{host.removeEventListener("mousemove",onMove);host.removeEventListener("mouseleave",onLeave);ov.destroy();ovRef.current=null;setHover(null);};
  },[visible,chart,priceSeries]);

  useEffect(()=>{
    const ov=ovRef.current;if(!ov)return;
    const merged={bands:[],lines:[],airPockets:[]};
    const add=s=>{merged.bands.push(...s.bands);merged.lines.push(...s.lines);merged.airPockets.push(...s.airPockets);};
    if(docs.error){ov.setData(merged);return;}
    if(docs.current)add(buildE1Specs(docs.current,{showZones:showCurrent,showWatch,showAir,prefix:"E1"}));
    if(docs.replay){
      const shift=replayShift?Number(docs.replay.offsetToCurrent)||0:0;
      const from=Date.parse(docs.replay.surveyTime);
      add(buildE1Specs(docs.replay,{showZones:true,showWatch,showAir,shift,prefix:`E1 ${docs.replay.month}`,fromTime:Number.isFinite(from)?from/1000:null}));
    }
    ov.setData(merged);
  },[docs,showCurrent,showWatch,showAir,replayShift,visible,chart,priceSeries]);

  if(!visible||(!wantCurrent&&!wantReplay))return null;
  const text=e1StatusText(docs);
  return(<>
    <div data-testid="e1-zones-badge" style={{position:"absolute",top:106,left:60,zIndex:91,padding:"3px 8px",fontSize:11,borderRadius:6,
      color:"#e2e8f0",background:"rgba(15,23,42,0.88)",border:`1px solid ${docs.error?"#94a3b8":E1_COLOR}`,maxWidth:460}}>
      <span style={{color:docs.error?"#94a3b8":E1_COLOR,fontWeight:700}}>{text}</span>
      <span style={{color:"#94a3b8"}}> · shadow, not your zones, confirmation only</span>
      {docs.replay&&!docs.error?<div style={{color:"#94a3b8",marginTop:2}}>
        Drawn from {String(docs.replay.surveyTime).slice(0,10)} in {replayShift?`today's contract prices (+${docs.replay.offsetToCurrent})`:`${docs.replay.contract} prices`}</div>:null}
    </div>
    {hover?.text?<div data-testid="e1-zones-hover" style={{position:"absolute",left:Math.max(0,hover.x-200),top:Math.max(0,hover.y-40),zIndex:96,
      padding:"4px 8px",fontSize:12,borderRadius:6,color:"#e2e8f0",background:"rgba(15,23,42,0.92)",border:`1px solid ${E1_COLOR}`,pointerEvents:"none"}}>{hover.text}</div>:null}
  </>);
}
