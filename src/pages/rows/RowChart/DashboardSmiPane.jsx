import React,{useEffect,useMemo,useRef,useState} from "react";
import {createChart} from "lightweight-charts";
import {computeDashboardSmi} from "../../../indicators/smi/dashboardSmi";
import {rawContractBars,syncTimeRange} from "./dashboardSmiPaneModel";

// 4h SMI pane under the main chart (owner Dec 20 2026: "fix the smi underneath so I can see it when I zoom in/out").
// - Its own small lightweight-charts pane that follows the main chart's zoom and scroll (time range synced).
// - Same settings as TradingView (K 50 / D 5 / EMA 5) on the CONTRACT's own prices (ES1!-style): the back-adjusted
//   feed is turned back into each contract's price (price − adjustment), because the 63.75 roll gap inside the
//   50-candle window changed the reading (Dec 20: back-adjusted read ~65 / 43 vs TradingView 79.5 / 69).
// - The last 4h candle is still forming, like TradingView; it is labelled.
// Read-only study: no alerts, order controls or trade permissions.
const VALID_SYMBOLS=new Set(["ES","SPY","QQQ","NVDA","TLT"]);
const API=(process.env.REACT_APP_API_BASE||"https://frye-market-backend-1.onrender.com").replace(/\/+$/,"");
const fmt=v=>Number.isFinite(v)?v.toFixed(2):"—";
const HEIGHT=190;

async function load4h(symbol){
  const url=symbol==="ES"
    ?`${API}/api/v1/futures/ohlc?symbol=ES&timeframe=4h&continuous=back_adjusted&limit=600`
    :`${API}/api/v1/ohlc?symbol=${encodeURIComponent(symbol)}&timeframe=4h&limit=600`;
  const r=await fetch(url,{cache:"no-store"});
  if(!r.ok)throw Error(`OHLC ${r.status}`);
  const j=await r.json();
  return rawContractBars(Array.isArray(j)?j:(j?.bars??[]));
}

export default function DashboardSmiPane({visible=false,symbol="ES",kLength=50,dLength=5,emaLength=5,chart=null,chartReady=false}){
  const [bars,setBars]=useState([]);
  const [status,setStatus]=useState("LOADING");
  const el=useRef(null),own=useRef(null),mainS=useRef(null),sigS=useRef(null);
  const source=String(symbol||"").toUpperCase();

  useEffect(()=>{
    if(!visible)return undefined;
    let alive=true;
    const update=async()=>{
      if(!VALID_SYMBOLS.has(source)){if(alive)setStatus("UNSUPPORTED_SYMBOL");return;}
      try{const b=await load4h(source);if(!alive)return;
        if(b.length<55){setStatus("INSUFFICIENT_HISTORY");return;}
        setBars(b);setStatus("OK");}
      catch{if(alive)setStatus("FEED_UNAVAILABLE");}
    };
    update();
    const t=setInterval(update,5*60*1000);
    return()=>{alive=false;clearInterval(t);};
  },[visible,source]);

  const points=useMemo(()=>{
    if(!bars.length)return [];
    try{return computeDashboardSmi(bars,{kLength,dLength,emaLength}).filter(p=>Number.isFinite(p.main)&&Number.isFinite(p.signal));}
    catch{return [];}
  },[bars,kLength,dLength,emaLength]);

  // the pane's own chart
  useEffect(()=>{
    if(!visible||!el.current)return undefined;
    const c=createChart(el.current,{height:HEIGHT-34,width:el.current.clientWidth||800,
      layout:{background:{color:"#090d19"},textColor:"#cbd5e1",fontSize:11},
      grid:{vertLines:{color:"#141c2e"},horzLines:{color:"#141c2e"}},
      rightPriceScale:{borderColor:"#334155",scaleMargins:{top:0.06,bottom:0.06}},
      timeScale:{borderColor:"#334155",timeVisible:true,secondsVisible:false},
      handleScroll:false,handleScale:false, // it follows the main chart
      crosshair:{horzLine:{visible:true},vertLine:{visible:true}}});
    const fixed={autoscaleInfoProvider:()=>({priceRange:{minValue:-100,maxValue:100}})};
    mainS.current=c.addLineSeries({color:"#3b82f6",lineWidth:2,priceLineVisible:false,lastValueVisible:true,title:"SMI",...fixed});
    sigS.current=c.addLineSeries({color:"#f59e0b",lineWidth:2,priceLineVisible:false,lastValueVisible:true,title:"Signal",...fixed});
    for(const [p,col] of [[40,"#475569"],[0,"#64748b"],[-40,"#475569"]])
      mainS.current.createPriceLine({price:p,color:col,lineWidth:1,lineStyle:2,axisLabelVisible:false});
    own.current=c;
    const ro=new ResizeObserver(()=>c.applyOptions({width:el.current?.clientWidth||800}));
    ro.observe(el.current);
    return()=>{ro.disconnect();c.remove();own.current=null;mainS.current=null;sigS.current=null;};
  },[visible]);

  useEffect(()=>{
    if(!mainS.current||!sigS.current)return;
    mainS.current.setData(points.map(p=>({time:p.time,value:p.main})));
    sigS.current.setData(points.map(p=>({time:p.time,value:p.signal})));
  },[points,visible]);

  // follow the main chart's zoom / scroll, and line up the right price scale
  useEffect(()=>{
    if(!visible||!chart||!own.current)return undefined;
    const follow=()=>syncTimeRange(chart,own.current);
    follow();
    chart.timeScale().subscribeVisibleTimeRangeChange(follow);
    const t=setInterval(follow,2000); // price-scale width can change without a range change
    return()=>{try{chart.timeScale().unsubscribeVisibleTimeRangeChange(follow);}catch{} clearInterval(t);};
  },[visible,chart,chartReady,points]);

  if(!visible)return null;
  const last=points.at(-1),prior=points.at(-2);
  const direction=!last||!prior?"UNAVAILABLE":last.main>last.signal?"BLUE ABOVE ORANGE":"BLUE BELOW ORANGE";
  return <div data-testid="dashboard-smi-4h" style={{position:"absolute",bottom:0,left:0,right:0,height:HEIGHT,zIndex:118,
    background:"#090d19",borderTop:"1px solid #475569",color:"#e5e7eb",fontSize:12,pointerEvents:"auto"}}>
    <div style={{display:"flex",alignItems:"center",gap:14,flexWrap:"wrap",padding:"6px 10px"}}>
      <strong>SMI · {source} · 4H ({kLength}, {dLength}, {emaLength})</strong>
      <span style={{color:"#60a5fa"}}>SMI {fmt(last?.main)}</span>
      <span style={{color:"#f59e0b"}}>Signal {fmt(last?.signal)}</span>
      <span style={{color:direction.startsWith("BLUE ABOVE")?"#4ade80":"#fb7185"}}>{direction}</span>
      <span style={{color:"#94a3b8",fontSize:11}}>{status==="OK"?`${source==="ES"?"contract prices (TradingView ES1! style) · ":""}follows the chart zoom · last 4h candle still forming`:status}</span>
    </div>
    <div ref={el} style={{width:"100%",height:HEIGHT-34}}/>
  </div>;
}
