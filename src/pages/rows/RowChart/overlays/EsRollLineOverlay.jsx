// Engine 11 — ES contract roll line (owner Dec 16 2026).
// Candles stay at real traded prices (no back-adjustment). This draws one vertical
// line where the chart joins the old contract and the new one, so prices on the two
// sides are never compared as if they were one contract. Display only.
import { latestEsRoll } from "../esRollCalendar";

export default function EsRollLineOverlay({ chart, priceSeries, chartContainer, enabled = true, nowMs }) {
  if (!chart || !priceSeries || !chartContainer) return { seed() {}, update() {}, destroy() {} };
  let canvas = null, raf = null, disposed = false;
  const ts = chart.timeScale();

  function rollX(roll) {
    let bars = [];
    try { bars = priceSeries.data() || []; } catch { bars = []; }
    const first = bars.find((b) => Number(b.time) >= roll.switchSec);
    if (!first) return null;
    const x = ts.timeToCoordinate(first.time);
    return Number.isFinite(x) ? x : null;
  }
  function draw() {
    if (disposed) return;
    const roll = enabled ? latestEsRoll(nowMs ?? Date.now()) : null;
    const x = roll ? rollX(roll) : null;
    if (!roll || x == null) { try { canvas?.remove(); } catch {} canvas = null; return; }
    if (!canvas) {
      canvas = document.createElement("canvas");
      Object.assign(canvas.style, { position: "absolute", inset: "0", width: "100%", height: "100%", pointerEvents: "none", zIndex: "79" });
      canvas.setAttribute("data-es-roll-line", `${roll.from}-${roll.to}`);
      chartContainer.appendChild(canvas);
    }
    const rect = chartContainer.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.floor(rect.width * dpr)); canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    const ctx = canvas.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, rect.width, rect.height);
    ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, rect.height); ctx.stroke();
    const MONTH = { H: "March", M: "June", U: "September", Z: "December" };
    const fromMonth = MONTH[roll.from[2]] || roll.from, toMonth = MONTH[roll.to[2]] || roll.to;
    const text = `ROLL ${roll.from} → ${roll.to} · ${fromMonth} prices left of this line, ${toMonth} prices right` +
      (roll.gap != null ? ` · ${toMonth} ${roll.gap >= 0 ? "+" : ""}${roll.gap} at switch` : "");
    ctx.font = "700 12px system-ui"; ctx.textBaseline = "middle";
    const w = ctx.measureText(text).width + 14, lx = Math.min(Math.max(4, x + 6), rect.width - w - 4);
    ctx.fillStyle = "rgba(0,0,0,.8)"; ctx.fillRect(lx, 8, w, 22);
    ctx.fillStyle = "#f59e0b"; ctx.fillText(text, lx + 7, 19);
  }
  const schedule = () => { if (raf) cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); };
  const ro = new ResizeObserver(schedule); ro.observe(chartContainer);
  ts.subscribeVisibleTimeRangeChange(schedule);
  return {
    seed() { schedule(); }, update() { schedule(); },
    destroy() { disposed = true; if (raf) cancelAnimationFrame(raf); try { ro.disconnect(); } catch {} try { ts.unsubscribeVisibleTimeRangeChange(schedule); } catch {} try { canvas?.remove(); } catch {} canvas = null; },
  };
}
