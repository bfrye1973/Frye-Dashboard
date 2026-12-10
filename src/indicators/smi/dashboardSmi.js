// Dashboard SMI: TradingView formula (K range, double EMA D, signal EMA).
// Pure, read-only, and independent of all trading permissions.
const finite = n => typeof n === "number" && Number.isFinite(n);
function ema(values,length){
  const weight=2/(length+1);
  let previous=null;
  return values.map(v=>{
    if(!finite(v))return previous;
    previous=previous===null?v:weight*v+(1-weight)*previous;
    return previous;
  });
}
export function computeDashboardSmi(bars,{kLength=50,dLength=5,emaLength=5}={}){
  if(![kLength,dLength,emaLength].every(n=>Number.isInteger(n)&&n>=2&&n<=250))
    throw Error("INVALID_SMI_PARAMETERS");
  if(!Array.isArray(bars))return [];
  const distances=[],ranges=[];
  for(let i=0;i<bars.length;i++){
    const b=bars[i];
    if(!b||![b.high,b.low,b.close].every(finite)||b.high<b.low||
        b.close>b.high||b.close<b.low)throw Error("INVALID_OHLC_INPUT");
    if(i<kLength-1){distances.push(null);ranges.push(null);continue;}
    const window=bars.slice(i-kLength+1,i+1);
    const high=Math.max(...window.map(x=>x.high));
    const low=Math.min(...window.map(x=>x.low));
    distances.push(b.close-(high+low)/2);
    ranges.push(high-low);
  }
  const numerator=ema(ema(distances,dLength),dLength);
  const denominator=ema(ema(ranges,dLength),dLength);
  const main=numerator.map((v,i)=>finite(v)&&finite(denominator[i])?
    denominator[i]===0?0:200*v/denominator[i]:null);
  const signal=ema(main,emaLength);
  return bars.map((bar,i)=>({time:bar.time,
    main:finite(main[i])?main[i]:null,
    signal:finite(signal[i])?signal[i]:null}));
}
