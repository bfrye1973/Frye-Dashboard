// src/pages/rows/RowChart/IndicatorsToolbar.jsx
// Engine 17 + Premarket Fib controls

import React from "react";
import { e1ReplayMonths } from "../../engine1/engine1ZonesModel";
import {WAVE_NODE_DEGREES,waveNodeDisplayStyle} from "./waveNodePresentation";
import { VOLUME_TURN_STORAGE_KEY } from "./volumeTurnOverlayModel";

// Ironbeam Level 2 test overlay is retired; keep the code, hide the menu item.
export const SHOW_IRONBEAM_LEVEL2_TEST=false;

function ColorInput({ value, onChange }) {
  return (
    <input
      type="color"
      value={value || "#ffd54a"}
      onChange={(e) => onChange?.(e.target.value)}
      style={{
        width: 34,
        height: 22,
        border: "1px solid #2b2b2b",
        background: "transparent",
        borderRadius: 6,
        cursor: "pointer",
      }}
      title="Pick color"
    />
  );
}

function Slider({ min, max, step, value, onChange }) {
  return (
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange?.(Number(e.target.value))}
      style={{ width: "100%" }}
    />
  );
}

function SettingsBlock({ styleObj, onPatch }) {
  const s = styleObj || {};

  const color = s.color || "#ffd54a";
  const fontPx = Number.isFinite(s.fontPx) ? s.fontPx : 18;
  const lineWidth = Number.isFinite(s.lineWidth) ? s.lineWidth : 3;


  return (
    <div
      style={{
        marginTop: 8,
        width: 300,
        background: "#0b0b0b",
        border: "1px solid #2b2b2b",
        borderRadius: 10,
        padding: 10,
      }}
    >
      <div style={{ color: "#9ca3af", fontSize: 12, fontWeight: 800, marginBottom: 8 }}>
        Fib Visuals
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "95px 1fr",
          alignItems: "center",
          gap: 10,
          marginBottom: 10,
        }}
      >
        <div style={{ color: "#9ca3af", fontSize: 12 }}>Color</div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <ColorInput value={color} onChange={(v) => onPatch?.({ color: v })} />
          <span style={{ color: "#9ca3af", fontSize: 12 }}>{color}</span>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "95px 1fr",
          gap: 10,
          marginBottom: 10,
        }}
      >
        <div style={{ color: "#9ca3af", fontSize: 12 }}>Font</div>
        <div>
          <Slider min={10} max={64} step={1} value={fontPx} onChange={(v) => onPatch?.({ fontPx: v })} />
          <div style={{ color: "#9ca3af", fontSize: 12, marginTop: 4 }}>{fontPx}px</div>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "95px 1fr",
          gap: 10,
          marginBottom: 10,
        }}
      >
        <div style={{ color: "#9ca3af", fontSize: 12 }}>Line</div>
        <div>
          <Slider min={1} max={12} step={0.5} value={lineWidth} onChange={(v) => onPatch?.({ lineWidth: v })} />
          <div style={{ color: "#9ca3af", fontSize: 12, marginTop: 4 }}>{lineWidth}px</div>
        </div>
      </div>

      <div style={{fontSize:11,color:"#94a3b8",marginTop:8}}>
        Engine 22 published WATCH lines only. This control never creates Elliott Wave nodes.
      </div>
    </div>
  );
}

// Chart wave anchors are not Fibonacci projections. Keep selection and
// cosmetics independent from all Fib (degree) toggles and Engine22 decisions.
function WaveNodeRow({degree,label,selected,styleObj,onSelect,onStylePatch, fibEnabled,fibStyle,onFibToggle,onFibStylePatch}){
  const s=waveNodeDisplayStyle({[degree]:styleObj},degree);
  return (
    <div style={{
      border:"1px solid #272f3d",borderRadius:6,padding:"5px 7px",
      background:selected?"#1c2737":"#101216"
    }}>
      <label style={{display:"flex",alignItems:"center",gap:7,cursor:"pointer",fontSize:12}}>
        <input type="checkbox" aria-label={label+" wave nodes"}
          checked={selected} onChange={e=>onSelect?.(e.target.checked)}/>
        <span style={{fontWeight:selected?800:600}}>{label}</span>
        {selected?<span style={{marginLeft:"auto",fontSize:10,color:"#facc15"}}>On</span>:null}
      </label>
      <div style={{marginLeft:20,marginTop:6,display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
        <label style={{display:"flex",alignItems:"center",gap:7,fontSize:13,fontWeight:700}}>
          <input type="checkbox" aria-label={degree+" Fibonacci extensions"}
            checked={!!fibEnabled} onChange={e=>onFibToggle?.(e.target.checked)}/>
          Fib extensions (Engine 22)
        </label>
        <details>
          <summary style={{fontSize:11,color:"#cbd5e1",cursor:"pointer"}}>
            ⚙ Fib appearance
          </summary>
          <SettingsBlock styleObj={fibStyle} onPatch={onFibStylePatch}/>
        </details>
      </div>
      <details style={{marginLeft:20,marginTop:3}}>
        <summary style={{fontSize:11,color:"#cbd5e1",cursor:"pointer"}}>
          ⚙ Node &amp; line appearance
        </summary>
        <div style={{padding:"7px 2px",display:"grid",gap:9,fontSize:12}}>
          <label style={{display:"flex",gap:7,alignItems:"center"}}>
            <input type="checkbox" checked={s.showDots}
              onChange={e=>onStylePatch({showDots:e.target.checked})}/>
            Show pivot dots
          </label>
          <label style={{display:"flex",gap:7,alignItems:"center"}}>
            <input type="checkbox" checked={s.showLabels}
              onChange={e=>onStylePatch({showLabels:e.target.checked})}/>
            Show wave labels &amp; prices
          </label>
          <label style={{display:"flex",gap:7,alignItems:"center"}}>
            <input type="checkbox" checked={s.showLines}
              onChange={e=>onStylePatch({showLines:e.target.checked})}/>
            Connect verified source anchors
          </label>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10}}>
            <span>Node / label color</span>
            <ColorInput value={s.color} onChange={color=>onStylePatch({color})}/>
          </div>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10}}>
            <span>Connecting line color</span>
            <ColorInput value={s.lineColor} onChange={lineColor=>onStylePatch({lineColor})}/>
          </div>
          <label style={{display:"grid",gap:3}}>
            <span>Pivot dot size: {s.markerRadius}px radius</span>
            <Slider min={2} max={12} step={1} value={s.markerRadius}
              onChange={markerRadius=>onStylePatch({markerRadius})}/>
          </label>
          <label style={{display:"grid",gap:3}}>
            <span>Label size: {s.labelFontPx}px</span>
            <Slider min={12} max={28} step={1} value={s.labelFontPx}
              onChange={labelFontPx=>onStylePatch({labelFontPx})}/>
          </label>
          <label style={{display:"grid",gap:3}}>
            <span>Line thickness: {s.lineWidth}px</span>
            <Slider min={1} max={8} step={0.5} value={s.lineWidth}
              onChange={lineWidth=>onStylePatch({lineWidth})}/>
          </label>
          <div style={{fontSize:10,color:"#94a3b8"}}>
            Only confirmed source-candle positions are connected. Fib targets are separate.
          </div>
        </div>
      </details>
    </div>
  );
}

export default function IndicatorsToolbar({
  showEma = true,
  ema10 = true,
  ema20 = true,
  ema50 = true,
  ema200 = true,
  volume = true,
  showSmi = false,
  smiKLength = 48,
  smiDLength = 3,
  smiEmaLength = 3,

  institutionalZonesAuto = false,
  smzShelvesAuto = false,

  fibPrimary = false,
  fibIntermediate = false,
  fibMinor = false,
  fibMinute = false,
  fibMicro = false,
  fibSubminute = false,
  fibSubmicro = false,
  fibSubmicroScenario = "option1",
  fibSubminuteScenario = "wick",

  fibPrimaryStyle,
  fibIntermediateStyle,
  fibMinorStyle,
  fibMinuteStyle,
  fibMicroStyle,
  fibSubminuteStyle,
  fibSubmicroStyle, 

  // Owner Nov 30: Engine 17 overlay/state/timeline/pills/signals and Engine 23 card
  // removed from the menu (off by default in RowChart). Trigger Line + Debug remain.
  engine17TriggerLine = true,
  engine17DebugPanel = false,

  engine26TradeGeometryTool = false,

  engine25CompositeOverlay = true,
  engine25Timeline = false,
  engine25VolumeTurn = false,
  volumeTurnOverlayFlag = false,
  esMasterLine = false,
  esMasterDayLine = false,
  esMasterNoVolLine = false,
  distributionPane = false,
  esMasterStrategyTrades = false,
  missedGos = false,
  fairValueGaps = false,

  engine29CrossMarketPanel = false,
  engine29ChartIndicator = false,
  traderViewPanel = true,
  engine18LiquidityZones = false,
  engine18LiquidityMap = false,
  engine18ZoneCards = true,
  engine18ZoneMode = "NEAR",
  engine18ProfileWindow = "SESSION",
  engine18DetailedLevels = false,
  engine2ZoneFinder = false,
  engine2ZoneFinderMode = "NEAR",
  e1ZonesCurrent = false,
  e1ZonesReplay = false,
  e1ReplayMonth = "2026-11",
  e1ReplayShift = false,
  e1WatchLines = false,
  e1AirPockets = false,
  
  showPremarketFibs = false,

  waveNodeDegrees = [],
  waveNodeStyles = {},
  waveNodeStatuses = {},
  waveNodeCounts = {},
  waveNodeReaderLines = {},
  waveNodeHistoryCursor = 0,
  waveNodeHistoricalRevisionCount = 0,
  onWaveNodeDegreeToggle,
  onWaveNodeHideAll,
  onWaveNodeStylePatch,

  onChange,
  onReset,
}) {
  const divider = <div style={{ height: 1, background: "#2b2b2b", margin: "10px 0" }} />;

  const wrap = (children) => (
    <div
      style={{
        position: "absolute",
        zIndex: 300, // above every chart overlay (engine panels and Trader View sit at ~108)
        marginTop: 6,
        background: "#111",
        border: "1px solid #2b2b2b",
        borderRadius: 8,
        padding: 10,
        minWidth: 420,
        maxHeight: "calc(100vh - 190px)",
        overflowY: "auto",
        overscrollBehavior: "contain",
        color: "#e5e7eb",
        boxShadow: "0 6px 24px rgba(0,0,0,0.35)",
      }}
    >
      {children}
    </div>
  );

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "8px 12px",
        borderBottom: "1px solid #2b2b2b",
        background: "#0f0f0f",
      }}
    >
      <label style={{ color: "#9ca3af", fontWeight: 600 }}>Indicators</label>

      <div style={{ position: "relative" }}>
        <details>
          <summary
            style={{
              listStyle: "none",
              cursor: "pointer",
              color: "#e5e7eb",
              background: "#0b0b0b",
              border: "1px solid #2b2b2b",
              padding: "6px 10px",
              borderRadius: 8,
              userSelect: "none",
            }}
          >
            Indicators ▾
          </summary>

          {wrap(
            <>
              <div style={{color:"#facc15",fontSize:12,fontWeight:800,margin:"5px 0 4px"}}>
                Engine 2 — Elliott Wave Nodes
              </div>
              <div style={{fontSize:11,color:"#94a3b8",marginBottom:7}}>
                Turn wave nodes and Engine 22 Fibonacci extensions on/off independently for each degree.
              </div>
              <div style={{display:"grid",gap:5}}>
                <button type="button" onClick={()=>onWaveNodeHideAll?.()}
                  style={{background:"#111827",color:"#e5e7eb",border:"1px solid #475569",
                    borderRadius:5,padding:6,cursor:"pointer",textAlign:"left"}}>
                  Off — hide all wave nodes
                </button>
                {WAVE_NODE_DEGREES.map(([degree,label])=>(
                  <WaveNodeRow
                    key={degree}
                    degree={degree}
                    label={Number.isInteger(waveNodeCounts[degree])
                      ?label+" ("+waveNodeCounts[degree]+")":label}
                    selected={waveNodeDegrees.includes(degree)}
                    styleObj={waveNodeStyles[degree]}
                    onSelect={checked=>onWaveNodeDegreeToggle?.(degree,checked)}
                    onStylePatch={patch=>onWaveNodeStylePatch?.(degree,patch)}
                    fibEnabled={({
                      PRIMARY:fibPrimary,INTERMEDIATE:fibIntermediate,MINOR:fibMinor,
                      MINUTE:fibMinute,SUBMINUTE:fibSubminute,
                      MICRO:fibMicro,SUBMICRO:fibSubmicro,
                    })[degree]}
                    fibStyle={({
                      PRIMARY:fibPrimaryStyle,INTERMEDIATE:fibIntermediateStyle,
                      MINOR:fibMinorStyle,MINUTE:fibMinuteStyle,
                      SUBMINUTE:fibSubminuteStyle,MICRO:fibMicroStyle,
                      SUBMICRO:fibSubmicroStyle,
                    })[degree]}
                    onFibToggle={enabled=>onChange?.({
                      [({PRIMARY:"fibPrimary",INTERMEDIATE:"fibIntermediate",MINOR:"fibMinor",
                         MINUTE:"fibMinute",SUBMINUTE:"fibSubminute",MICRO:"fibMicro",
                         SUBMICRO:"fibSubmicro"})[degree]]:enabled
                    })}
                    onFibStylePatch={patch=>{
                      const property=({
                        PRIMARY:"fibPrimaryStyle",INTERMEDIATE:"fibIntermediateStyle",
                        MINOR:"fibMinorStyle",MINUTE:"fibMinuteStyle",
                        SUBMINUTE:"fibSubminuteStyle",MICRO:"fibMicroStyle",
                        SUBMICRO:"fibSubmicroStyle",
                      })[degree];
                      const previous=({
                        PRIMARY:fibPrimaryStyle,INTERMEDIATE:fibIntermediateStyle,
                        MINOR:fibMinorStyle,MINUTE:fibMinuteStyle,
                        SUBMINUTE:fibSubminuteStyle,MICRO:fibMicroStyle,
                        SUBMICRO:fibSubmicroStyle,
                      })[degree];
                      onChange?.({[property]:{...(previous||{}),...patch}});
                    }}
                  />
                ))}
              </div>
              {WAVE_NODE_DEGREES.filter(([degree])=>waveNodeDegrees.includes(degree))
                .map(([degree,label])=>{
                  const status=waveNodeStatuses[degree];
                  if(!status)return null;
                  return <div key={degree} style={{marginTop:7,
                    color:status.sourceAvailable===false?"#fbbf24":"#94a3b8",fontSize:11}}>
                    <strong>{label}:</strong>{" "}
                    {status.sourceAvailable===false
                      ?"Engine 22 unavailable — no old nodes shown"
                      :<>{status.mapped}/{status.total} source nodes match loaded{" "}
                        {status.timeframe} candles
                        {status.mapped===0?" · Historical candles may be required":""}
                        {status.mapped>0&&
                          <div style={{marginTop:3,color:status.priceOutside>0?"#fbbf24":"#94a3b8"}}>
                            Price/candle: {status.priceWithin||0} within{" · "}
                            {status.priceOutside||0} outside{" · "}
                            {status.priceUnavailable||0} OHLC unavailable
                          </div>}
                      </>}
                  </div>;
                })}
              {Object.keys(waveNodeReaderLines||{}).length?(
                <div data-testid="engine22-node-reader" style={{marginTop:7,fontSize:11,color:"#94a3b8"}}>
                  <strong style={{color:"#e5e7eb"}}>Node Reader (current strategy cards):</strong>
                  {Object.entries(waveNodeReaderLines).map(([degree,line])=>(
                    <div key={degree} style={{marginTop:2,color:/ — /.test(line)&&/off by/.test(line)?"#fbbf24":"#94a3b8"}}>{line}</div>
                  ))}
                  <div style={{marginTop:2,fontSize:10}}>Flag only: dots stay at the owner's price.</div>
                </div>
              ):null}
              {waveNodeHistoryCursor>0?(
                <div style={{marginTop:4,color:"#94a3b8",fontSize:10}}>
                  Engine 22 history revision {waveNodeHistoryCursor}
                  {" · "}{waveNodeHistoricalRevisionCount} stored revision events
                </div>
              ):null}
              <div style={{marginTop:5,color:"#94a3b8",fontSize:10}}>
                Degree counts come from the current Engine 22 Strategies feed.
                Zero-node degrees remain empty; old spreadsheet anchors are never substituted.
              </div>

              {divider}

              <div style={{color:"#fbbf24",fontSize:12,fontWeight:800,margin:"6px 0"}}>
                Engine 18 — Liquidity Intelligence (Demo)
              </div>
              {/* Ironbeam retired (owner, Nov 26/30): the old Level 2 test item is hidden, code kept. */}
              {SHOW_IRONBEAM_LEVEL2_TEST?(<>
              <label style={{display:"flex",alignItems:"center",gap:7,fontSize:12}}>
                <input type="checkbox" checked={!!engine18LiquidityZones}
                  onChange={e=>onChange?.({engine18LiquidityZones:e.target.checked})}/>
                Liquidity Zones (Level 2 · test)
              </label>
              <div style={{fontSize:10,color:"#94a3b8",marginTop:4}}>
                Experimental ES visible depth · price levels only when feed is fresh and approved for display.
                Read-only. No hidden stops or Level 3 claims.
              </div>
              </>):null}
              <label style={{display:"flex",alignItems:"center",gap:7,fontSize:12,marginTop:8}}>
                <input type="checkbox" checked={!!engine18LiquidityMap}
                  onChange={e=>{const on=e.target.checked;
                    try{window.localStorage?.setItem("engine18LiquidityMapV1",on?"on":"off");}catch{}
                    onChange?.({engine18LiquidityMap:on});}}/>
                Liquidity Map (Rithmic · live test)
              </label>
              {engine18LiquidityMap?(
              <label style={{display:"flex",alignItems:"center",gap:7,fontSize:12,marginTop:4,marginLeft:18}}>
                <input type="checkbox" checked={!!engine18ZoneCards}
                  onChange={e=>{const on=e.target.checked;
                    try{window.localStorage?.setItem("engine18ZoneCardsV1",on?"on":"off");}catch{}
                    onChange?.({engine18ZoneCards:on});}}/>
                Zone cards (Zone Watcher)
              </label>):null}
              {engine18LiquidityMap?(
              <label style={{display:"flex",alignItems:"center",gap:7,fontSize:12,marginTop:4,marginLeft:20}}>
                Volume profile:
                <select data-testid="e18-profile-window" value={engine18ProfileWindow} onChange={e=>{const v=e.target.value;
                    try{window.localStorage?.setItem("engine18ProfileWindowV1",v);}catch{}
                    onChange?.({engine18ProfileWindow:v});}} style={{fontSize:12}}>
                  <option value="SESSION">Session (default)</option>
                  <option value="3D">3-day</option>
                </select>
              </label>):null}
              {engine18LiquidityMap?(
              <label style={{display:"flex",alignItems:"center",gap:7,fontSize:12,marginTop:4,marginLeft:20}}>
                <input type="checkbox" data-testid="e18-detailed-levels" checked={!!engine18DetailedLevels}
                  onChange={e=>{const on=e.target.checked;
                    try{window.localStorage?.setItem("engine18DetailedLevelsV1",on?"1":"0");}catch{}
                    onChange?.({engine18DetailedLevels:on});}}/>
                Show all levels (detailed)
              </label>):null}
              {engine18LiquidityMap&&engine18ZoneCards?(
              <label style={{display:"flex",alignItems:"center",gap:7,fontSize:12,marginTop:4,marginLeft:36}}>
                <select value={engine18ZoneMode} onChange={e=>{const v=e.target.value;
                    try{window.localStorage?.setItem("engine18ZoneModeV1",v);}catch{}
                    onChange?.({engine18ZoneMode:v});}} style={{fontSize:12}}>
                  <option value="NEAR">Near price only (default)</option>
                  <option value="ALL">All zones</option>
                </select>
              </label>):null}
              <label style={{display:"flex",alignItems:"center",gap:7,fontSize:12,marginTop:8}}>
                <input type="checkbox" checked={!!engine2ZoneFinder}
                  onChange={e=>{const on=e.target.checked;
                    try{window.localStorage?.setItem("engine2ZoneFinderV1",on?"on":"off");}catch{}
                    onChange?.({engine2ZoneFinder:on});}}/>
                Zone Finder (AI proposals · shadow)
              </label>
              {engine2ZoneFinder?(
              <label style={{display:"flex",alignItems:"center",gap:7,fontSize:12,marginTop:4,marginLeft:18}}>
                <select value={engine2ZoneFinderMode} onChange={e=>{const v=e.target.value;
                    try{window.localStorage?.setItem("engine2ZoneFinderModeV1",v);}catch{}
                    onChange?.({engine2ZoneFinderMode:v});}} style={{fontSize:12}}>
                  <option value="NEAR">Near price only (default)</option>
                  <option value="ALL">All proposals</option>
                </select>
              </label>):null}
              <div style={{fontSize:10,color:"#94a3b8",marginTop:4}}>
                Engine 2 Zone Finder: AI-proposed zones (amber), learned from your zones + volume profile. Not your zones, not trade signals.
              </div>
              <div style={{fontSize:10,color:"#94a3b8",marginTop:4}}>
                Fixed liquidity lines from the Engine 18 live worker (trades + best bid/ask; order book later).
                Click a line for its card. Confirmation only — never buy/sell.
              </div>
              {divider}

              <div style={{ color: "#9ca3af", fontSize: 12, margin: "6px 0 4px" }}>Engine 1 — Zone Finder (shadow)</div>
              {[["e1ZonesCurrent","E1 zones (current)","e1ZonesCurrentV1",e1ZonesCurrent],
                ["e1ZonesReplay","E1 replay month","e1ZonesReplayV1",e1ZonesReplay]].map(([key,text,ls,val])=>(
                <label key={key} style={{display:"flex",alignItems:"center",gap:7,fontSize:12,marginTop:4}}>
                  <input type="checkbox" data-testid={`toggle-${key}`} checked={!!val}
                    onChange={e=>{const on=e.target.checked;
                      try{window.localStorage?.setItem(ls,on?"on":"off");}catch{}
                      onChange?.({[key]:on});}}/>
                  {text}
                </label>))}
              {e1ZonesReplay?(
              <div style={{marginLeft:20,marginTop:4}}>
                <label style={{display:"flex",alignItems:"center",gap:7,fontSize:12}}>
                  Month:
                  <select data-testid="e1-replay-month" value={e1ReplayMonth} onChange={e=>{const v=e.target.value;
                      try{window.localStorage?.setItem("e1ReplayMonthV1",v);}catch{}
                      onChange?.({e1ReplayMonth:v});}} style={{fontSize:12}}>
                    {e1ReplayMonths().map(m=><option key={m} value={m}>{m}</option>)}
                  </select>
                </label>
                <label style={{display:"flex",alignItems:"center",gap:7,fontSize:12,marginTop:4}}>
                  <input type="checkbox" checked={!!e1ReplayShift}
                    onChange={e=>{const on=e.target.checked;
                      try{window.localStorage?.setItem("e1ReplayShiftV1",on?"on":"off");}catch{}
                      onChange?.({e1ReplayShift:on});}}/>
                  Draw in today's contract prices
                </label>
              </div>):null}
              {[["e1WatchLines","E1 round-number WATCH lines","e1WatchLinesV1",e1WatchLines],
                ["e1AirPockets","E1 air pockets","e1AirPocketsV1",e1AirPockets]].map(([key,text,ls,val])=>(
                <label key={key} style={{display:"flex",alignItems:"center",gap:7,fontSize:12,marginTop:4}}>
                  <input type="checkbox" data-testid={`toggle-${key}`} checked={!!val}
                    onChange={e=>{const on=e.target.checked;
                      try{window.localStorage?.setItem(ls,on?"on":"off");}catch{}
                      onChange?.({[key]:on});}}/>
                  {text}
                </label>))}
              <div style={{fontSize:10,color:"#94a3b8",marginTop:4}}>
                Engine 1 Surveyor zones (gold) for testing. Replay = the zones the bot drew at the start of that month from earlier bars only.
                Not your zones, not trade signals.
              </div>
              {divider}

              <div style={{ color: "#9ca3af", fontSize: 12, margin: "6px 0 4px" }}>EMA</div>

              <label>
                <input
                  type="checkbox"
                  checked={!!showEma}
                  onChange={(e) => onChange?.({ showEma: e.target.checked })}
                />{" "}
                Enable EMA
              </label>

              <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 6 }}>
                <label>
                  <input
                    type="checkbox"
                    checked={!!ema10}
                    onChange={(e) => onChange?.({ ema10: e.target.checked })}
                  />{" "}
                  EMA 10
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={!!ema20}
                    onChange={(e) => onChange?.({ ema20: e.target.checked })}
                  />{" "}
                  EMA 20
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={!!ema50}
                    onChange={(e) => onChange?.({ ema50: e.target.checked })}
                  />{" "}
                  EMA 50
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={!!ema200}
                    onChange={(e) => onChange?.({ ema200: e.target.checked })}
                 />{" "}
                 EMA 200
               </label>
              </div>

              {divider}

              <div style={{ color: "#93c5fd", fontSize: 12, fontWeight: 800, margin: "6px 0 6px" }}>
                SMI — Stochastic Momentum Index
              </div>
              <label style={{display:"flex",gap:7,alignItems:"center",fontSize:12}}>
                <input type="checkbox" checked={!!showSmi}
                  onChange={e=>onChange?.({showSmi:e.target.checked})}/>
                Show SMI (4-hour)
              </label>
              {showSmi?(
                <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap",
                  margin:"8px 0 4px",fontSize:11}}>
                  {[
                    ["K length","smiKLength",smiKLength],
                    ["D length","smiDLength",smiDLength],
                    ["EMA length","smiEmaLength",smiEmaLength]
                  ].map(([label,key,value])=>(
                    <label key={key} style={{display:"grid",gap:3}}>
                      {label}
                      <input aria-label={label} type="number" min={2} max={250} step={1}
                        value={value} style={{width:65,background:"#0b1220",color:"#e5e7eb",
                          border:"1px solid #475569",borderRadius:5,padding:4}}
                        onChange={e=>{
                          const n=Number(e.target.value);
                          if(Number.isInteger(n)&&n>=2&&n<=250)onChange?.({[key]:n});
                        }}/>
                    </label>
                  ))}
                  <button type="button" style={{background:"#1e293b",
                    color:"#fff",border:"1px solid #475569",borderRadius:5,padding:6,
                    cursor:"pointer",alignSelf:"end"}}
                    onClick={()=>onChange?.({smiKLength:48,smiDLength:3,smiEmaLength:3})}>
                    Reset 48/3/3 (TradingView)
                  </button>
                </div>
              ):null}
              <div style={{fontSize:10,color:"#94a3b8",marginTop:4}}>
                Independent 4h chart-data study; no trading permissions.
              </div>

              {divider}

              <div style={{ color: "#9ca3af", fontSize: 12, margin: "6px 0 4px" }}>Volume</div>

              <label>
                <input
                  type="checkbox"
                  checked={!!volume}
                  onChange={(e) => onChange?.({ volume: e.target.checked })}
                />{" "}
                Show Volume Histogram
              </label>

              {divider}

              <div style={{ color: "#9ca3af", fontSize: 12, margin: "6px 0 4px" }}>SMZ Overlays</div>

              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label>
                  <input
                    type="checkbox"
                    checked={!!institutionalZonesAuto}
                    onChange={(e) =>
                      onChange?.({ institutionalZonesAuto: e.target.checked })
                    }
                  />{" "}
                  Institutional Zones (auto)
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={!!smzShelvesAuto}
                    onChange={(e) => onChange?.({ smzShelvesAuto: e.target.checked })}
                  />{" "}
                  Acc/Dist Shelves (auto)
                </label>
              </div>

              {divider}

              <div style={{ color: "#9ca3af", fontSize: 12, margin: "6px 0 8px" }}>
                Engine 17 — Snapshot Truth
              </div>

              <div style={{ display: "grid", gap: 6 }}>






                <label>
                  <input
                    type="checkbox"
                    checked={!!engine17TriggerLine}
                    onChange={(e) => onChange?.({ engine17TriggerLine: e.target.checked })}
                  />{" "}
                  Trigger Line
                </label>

                <label>
                  <input
                    type="checkbox"
                    checked={!!engine17DebugPanel}
                    onChange={(e) => onChange?.({ engine17DebugPanel: e.target.checked })}
                  />{" "}
                  Debug Panel (Raw vs Composed)
                </label>
              </div>

              {divider}

              <div style={{ color: "#9ca3af", fontSize: 12, margin: "6px 0 8px" }}>
                Engine 26 — Trade Geometry
              </div>

              <div style={{ display: "grid", gap: 6 }}>
                <label>
                  <input
                    type="checkbox"
                    checked={!!engine26TradeGeometryTool}
                    onChange={(e) =>
                      onChange?.({ engine26TradeGeometryTool: e.target.checked })
                    }
                  />{" "}
                  Trade Geometry Tool
                </label>
              </div>

              {divider}

              <div style={{ color: "#9ca3af", fontSize: 12, margin: "6px 0 8px" }}>
                ES Master
              </div>

              <div style={{ display: "grid", gap: 6 }}>
                <label title="20 EMA over the candles, colored by ES Master: red below 48, yellow 48–61, green above 61. Since Jun 23 2026. Display only.">
                  <input
                    type="checkbox"
                    checked={!!esMasterLine}
                    onChange={(e) => onChange?.({ esMasterLine: e.target.checked })}
                  />{" "}
                  ES Master line (red / yellow / green)
                </label>
                <label title="Separate copy of the ES Master line drawn only in stock hours (9:30-16:00 New York, 7:30 AM-2:00 PM AZ in winter); blank after hours so you can see price on its own overnight (owner Dec 29 2026). Display only.">
                  <input
                    type="checkbox"
                    checked={!!esMasterDayLine}
                    onChange={(e) => onChange?.({ esMasterDayLine: e.target.checked })}
                  />{" "}
                  ES Master line, day only (blank after hours)
                </label>
                <label title="Research copy of the ES Master line with the volume part left out (its weight spread over the other parts). Dashed. Turn on with the normal line to compare side by side (owner Dec 29 2026). Display only.">
                  <input
                    type="checkbox"
                    checked={!!esMasterNoVolLine}
                    onChange={(e) => onChange?.({ esMasterNoVolLine: e.target.checked })}
                  />{" "}
                  ES Master line, no volume (dashed)
                </label>
                <label title="Distribution card (4h structural selling pressure, %), recorded every 10 minutes since Dec 29 2026, drawn in a band under the candles with a dashed line at 40 (owner Dec 29 2026). Display only.">
                  <input
                    type="checkbox"
                    checked={!!distributionPane}
                    onChange={(e) => onChange?.({ distributionPane: e.target.checked })}
                  />{" "}
                  Distribution (recorded, under the chart)
                </label>
                <label title="Research replay of the Strategy 1 ES Master trades (Dec 27 2026 rules, Oct 26 - Dec 24): every trade drawn on the chart with its win or loss in MES dollars. Best on the 10m chart. NOT VERIFIED; never a signal.">
                  <input
                    type="checkbox"
                    checked={!!esMasterStrategyTrades}
                    onChange={(e) => onChange?.({ esMasterStrategyTrades: e.target.checked })}
                  />{" "}
                  ES Master trades (replay, win/loss)
                </label>
                <label title="Missed Engine 3 GOs (owner Dec 30 2026): every Engine 3 GO since the 12/22 trade that Engine 6 stood down because Engine 4 had not confirmed volume. Record only; never a signal.">
                  <input
                    type="checkbox"
                    checked={!!missedGos}
                    onChange={(e) => onChange?.({ missedGos: e.target.checked })}
                  />{" "}
                  Missed GOs (Engine 4 didn't confirm)
                </label>
                <label title="Fair value gaps (owner Dec 27 2026): 3-candle gaps where candle 1 and candle 3 do not overlap and the middle candle's body is at least 1x ATR(14). Blue = up, orange = down; open gaps run right and shrink as price trades in; filled gaps are faint. Display only.">
                  <input
                    type="checkbox"
                    checked={!!fairValueGaps}
                    onChange={(e) => onChange?.({ fairValueGaps: e.target.checked })}
                  />{" "}
                  Fair value gaps
                </label>
              </div>

              {divider}

              <div style={{ color: "#9ca3af", fontSize: 12, margin: "6px 0 8px" }}>
                Engine 25 — Market Health
              </div>

                <div style={{ display: "grid", gap: 6 }}>
                  <label>
                    <input
                      type="checkbox"
                      checked={!!engine25CompositeOverlay}
                      onChange={(e) =>
                        onChange?.({ engine25CompositeOverlay: e.target.checked })
                      }
                    />{" "}
                    Composite Overlay
                  </label>

                  <label>
                    <input
                      type="checkbox"
                      checked={!!engine25Timeline}
                      onChange={(e) =>
                        onChange?.({ engine25Timeline: e.target.checked })
                      }
                    />{" "}
                    Market Health Timeline
                  </label>

                  {volumeTurnOverlayFlag ? (
                    <label title="PREVIEW. Engine 25 Volume Turn markers on the ES 10m candles: gray dot = 1H weakening start, arrow = 10M burst, gold square = sequence complete. Evidence only (shadow); Engine 4 does not use it.">
                      <input
                        type="checkbox"
                        checked={!!engine25VolumeTurn}
                        onChange={(e) => {
                          const on = e.target.checked;
                          try{window.localStorage?.setItem(VOLUME_TURN_STORAGE_KEY,on?"on":"off");}catch{}
                          onChange?.({ engine25VolumeTurn: on });
                        }}
                      />{" "}
                      Volume Turn (shadow)
                    </label>
                  ) : null}
                </div>

                {divider}

                <div style={{ color: "#9ca3af", fontSize: 12, margin: "6px 0 8px" }}>
                  Trader View
                </div>

                <div style={{ display: "grid", gap: 6 }}>
                  <label>
                    <input
                      type="checkbox"
                      checked={!!traderViewPanel}
                      onChange={(e) => onChange?.({ traderViewPanel: e.target.checked })}
                    />{" "}
                    Trader View panel (off = original engine panels)
                  </label>
                </div>

                {divider}

                <div style={{ color: "#9ca3af", fontSize: 12, margin: "6px 0 8px" }}>
                  Engine 29 — Cross-Market Stress
                </div>

                <div style={{ display: "grid", gap: 6 }}>
                  <label>
                    <input
                      type="checkbox"
                      checked={!!engine29CrossMarketPanel}
                      onChange={(e) =>
                        onChange?.({ engine29CrossMarketPanel: e.target.checked })
                      }
                    />{" "}
                    Cross-Market Stress Window
                  </label>
                  <label title="ES only, 1m–1h. Bottom strip: Active Move v3 (green up, red down, yellow negotiating / fading / failed). Traps and squeezes on the candles. Evidence only.">
                    <input
                      type="checkbox"
                      data-testid="engine29-chart-indicator-toggle"
                      checked={!!engine29ChartIndicator}
                      onChange={(e) => {
                        const on = e.target.checked;
                        try { window.localStorage?.setItem("engine29ChartIndicatorV1", on ? "on" : "off"); } catch {}
                        onChange?.({ engine29ChartIndicator: on });
                      }}
                    />{" "}
                    Engine 29 — Active Move strip, traps &amp; squeezes
                  </label>
                </div>

                {divider}

                <div style={{ color: "#9ca3af", fontSize: 12, margin: "6px 0 8px" }}>
                  Premarket Fibs
                </div>

              <div style={{ display: "grid", gap: 6 }}>
                <label>
                  <input
                    type="checkbox"
                    checked={!!showPremarketFibs}
                    onChange={(e) => onChange?.({ showPremarketFibs: e.target.checked })}
                  />{" "}
                  Premarket Fibs (raw E16)
                </label>
              </div>

              {divider}



              <button
                type="button"
                onClick={() => onReset?.()}
                style={{
                  width: "100%",
                  background: "#0b0b0b",
                  color: "#e5e7eb",
                  border: "1px solid #2b2b2b",
                  borderRadius: 8,
                  padding: "6px 10px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
                title="Reset to defaults"
              >
                Reset to Defaults
              </button>
            </>
          )}
        </details>
      </div>
    </div>
  );
}
