// Presentation settings ONLY. Elliott Wave identity, price, timestamp,
// validation and revisions remain owned by Engine22 and the existing overlay.
// Owner degree colours (plan 12/03, Start Here row 9; owner 12/06 17:25 AZ). Black cannot show on the dark chart, so:
// Primary black (large circled) -> WHITE, larger / bold; Micro black (small circled) -> SILVER, smaller. Subminute is not in
// the owner ladder: it keeps its earlier sky blue (flagged for the owner).
export const WAVE_NODE_DEGREES=Object.freeze([
  ["PRIMARY","Primary","#ffffff"],
  ["INTERMEDIATE","Intermediate","#3b82f6"],
  ["MINOR","Minor","#22d3ee"],
  ["MINUTE","Minute","#ef4444"],
  ["SUBMINUTE","Subminute","#38bdf8"],
  ["MICRO","Micro","#cbd5e1"],
  ["SUBMICRO","Submicro","#84cc16"],
]);
// Size / weight per degree: Primary large and bold, Micro small (owner: large vs small circled).
const DEGREE_TYPE=Object.freeze({PRIMARY:{markerRadius:7,labelFontPx:19,fontWeight:800},MICRO:{markerRadius:4,labelFontPx:13,fontWeight:600}});
export const WAVE_DEGREE_COLOR=Object.freeze(Object.fromEntries(WAVE_NODE_DEGREES.map(([d,,c])=>[d.toLowerCase(),c])));

export const createDefaultWaveNodeStyles=()=>Object.fromEntries(
  WAVE_NODE_DEGREES.map(([degree,,color])=>[degree,{
    color,lineColor:color,showDots:true,showLabels:true,
    showLines:false,markerRadius:5,labelFontPx:16,lineWidth:2,fontWeight:600,
    ...(DEGREE_TYPE[degree]||{}),
  }])
);
// Short chart label (owner 12/06 17:25 AZ): degree + wave only, in the degree's own notation, e.g. "Micro ③", "Minute (iv)",
// "Minute (iv) C", "Submicro (3)". No High / Low, no price, no status (the canvas has no hover; price / time stay in the cards).
// Notation: Primary ①, Intermediate (1), Minor 1, Minute (i), Micro ① (small), Submicro (1); wave 0 = the count's start.
const CIRCLED=["⓪","①","②","③","④","⑤"];
const ROMAN=["(0)","(i)","(ii)","(iii)","(iv)","(v)"];
const NOTATION=Object.freeze({
  primary:n=>CIRCLED[n],micro:n=>CIRCLED[n],
  intermediate:n=>`(${n})`,submicro:n=>`(${n})`,
  minor:n=>String(n),minute:n=>ROMAN[n],
  subminute:n=>`W${n}`,
});
const ROMAN_INDEX=Object.freeze({"0":0,i:1,ii:2,iii:3,iv:4,v:5});
function waveNumberOf(text){
  const t=String(text||"");
  const c=CIRCLED.findIndex(ch=>t.includes(ch));
  if(c>=0)return {n:c,at:t.indexOf(CIRCLED[c]),len:1};
  const r=/\((0|i{1,3}|iv|v)\)/i.exec(t);
  if(r)return {n:ROMAN_INDEX[r[1].toLowerCase()],at:r.index,len:r[0].length};
  const p=/\(([0-5])\)/.exec(t);
  if(p)return {n:Number(p[1]),at:p.index,len:p[0].length};
  const w=/\bW([1-5])\b/i.exec(t);
  if(w)return {n:Number(w[1]),at:w.index,len:w[0].length};
  const d=/^\s*([1-5])\b/.exec(t);
  if(d)return {n:Number(d[1]),at:d.index,len:d[0].length};
  return null;
}
export function shortWaveLabel(degree,raw){
  const d=String(degree||"").toLowerCase();
  const name=d?d.charAt(0).toUpperCase()+d.slice(1):"";
  const text=String(raw||"").split("=")[0].trim(); // "(iv) C = (iv) end (CANDIDATE)" -> "(iv) C"
  const fmt=NOTATION[d]||(n=>`W${n}`);
  const leg=/^([A-E])\b/.exec(text);              // "A starting high", "C ending low / W1 start", "B"
  if(leg)return `${name} ${leg[1]}`;
  const w=waveNumberOf(text);
  if(!w)return name;
  const start=/\bstart\b/i.test(text.slice(w.at+w.len))&&!/\bW1 start\b/i.test(text);
  const after=text.slice(w.at+w.len);
  const sub=/^\s+([A-E])\b/.exec(after);           // "(iv) A"
  return `${name} ${fmt(start?0:w.n)}${sub?` ${sub[1]}`:""}`;
}
export function shortWaveLabels(degree,labels){
  return [...new Set((Array.isArray(labels)?labels:[labels]).map(l=>shortWaveLabel(degree,l)))].join(" / ");
}

const clamp=(n,min,max,fallback)=>
  Number.isFinite(n)?Math.min(max,Math.max(min,n)):fallback;
const hex=v=>typeof v==="string"&&/^#[a-fA-F0-9]{6}$/.test(v);
export function waveNodeDisplayStyle(styles,degree){
  const defaults=createDefaultWaveNodeStyles()[degree]||
    {color:"#fbbf24",lineColor:"#fbbf24",showDots:true,
      showLabels:true,showLines:false,markerRadius:5,labelFontPx:16,lineWidth:2};
  const actual=styles?.[degree]||{};
  return {
    color:hex(actual.color)?actual.color:defaults.color,
    lineColor:hex(actual.lineColor)?actual.lineColor:defaults.lineColor,
    showDots:actual.showDots!==false,
    showLabels:actual.showLabels!==false,
    showLines:actual.showLines===true,
    markerRadius:clamp(actual.markerRadius,2,12,defaults.markerRadius),
    labelFontPx:clamp(actual.labelFontPx,12,28,defaults.labelFontPx),
    fontWeight:[400,500,600,700,800,900].includes(actual.fontWeight)?actual.fontWeight:(defaults.fontWeight||600),
    lineWidth:clamp(actual.lineWidth,1,8,defaults.lineWidth),
  };
}
