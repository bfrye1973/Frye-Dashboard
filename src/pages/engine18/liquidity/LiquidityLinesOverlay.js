// Engine 18 Liquidity Map — canvas overlay for a lightweight-charts chart (PREVIEW only).
// Draws: owner zones (read-only), air pockets (light shading), fixed liquidity lines with labels.
// Lines are drawn at the snapshot's fixed prices; nothing here moves or re-picks them.
import { COLORS } from "./liquidityIndicatorModel";

const FONT = "bold 13px system-ui, -apple-system, Segoe UI, Roboto, Arial";
const LABEL_H = 20;

// Stack labels so two that would overlap are pushed apart (keeps each near its own line).
export function layoutLabels(items, h = LABEL_H) {
  const sorted = [...items].sort((a, b) => a.y - b.y);
  let prevBottom = -Infinity;
  for (const it of sorted) {
    let top = it.y - h - 2;
    if (top < prevBottom + 2) top = prevBottom + 2;
    it.top = top;
    prevBottom = top + h;
  }
  return sorted;
}

export default function LiquidityLinesOverlay({ chart, priceSeries, container }) {
  if (!chart || !priceSeries || !container) return { setData() {}, hitTest() { return null; }, destroy() {} };
  let canvas = document.createElement("canvas");
  Object.assign(canvas.style, { position: "absolute", inset: 0, pointerEvents: "none", zIndex: 14 });
  container.appendChild(canvas);
  let data = { specs: [], airPockets: [], zones: [], markers: [], selectedId: null };
  let raf = 0;

  const y = (p) => {
    const v = priceSeries.priceToCoordinate(Number(p));
    return Number.isFinite(v) ? v : null;
  };

  function draw() {
    raf = 0;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = container.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width || 1));
    const h = Math.max(1, Math.floor(rect.height || 1));
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const ctx = canvas.getContext && canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const plotW = Math.max(1, w - 70); // leave the price scale alone

    // Owner zones (read-only context)
    for (const z of data.zones) {
      const yt = y(z.hi);
      const yb = y(z.lo);
      if (yt == null || yb == null) continue;
      ctx.fillStyle = z.kind === "NEG" ? COLORS.OWNER_NEG : COLORS.OWNER_PARENT;
      ctx.fillRect(0, Math.min(yt, yb), plotW, Math.abs(yb - yt));
      ctx.strokeStyle = z.kind === "NEG" ? COLORS.OWNER_NEG_EDGE : COLORS.OWNER_PARENT_EDGE;
      ctx.lineWidth = 1;
      ctx.setLineDash([]);
      ctx.strokeRect(0.5, Math.min(yt, yb) + 0.5, plotW - 1, Math.abs(yb - yt));
    }

    // Air pockets (fast-travel zones)
    for (const a of data.airPockets) {
      const yt = y(a.hi);
      const yb = y(a.lo);
      if (yt == null || yb == null) continue;
      ctx.fillStyle = COLORS.AIR_POCKET;
      ctx.fillRect(0, Math.min(yt, yb), plotW, Math.max(1, Math.abs(yb - yt)));
    }

    // Liquidity lines
    ctx.font = FONT;
    const labels = [];
    for (const s of data.specs) {
      if (s.hidden) continue;
      const yy = y(s.price);
      if (yy == null) continue;
      ctx.globalAlpha = s.alpha;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.width + (s.id === data.selectedId ? 1.5 : 0);
      ctx.setLineDash(s.dash);
      ctx.beginPath();
      ctx.moveTo(0, yy);
      ctx.lineTo(plotW, yy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      labels.push({ s, y: yy });
    }
    for (const it of layoutLabels(labels)) {
      const { s } = it;
      const tw = ctx.measureText(s.label).width + 14;
      const lx = Math.max(4, plotW - tw - 8);
      ctx.globalAlpha = Math.max(0.75, s.alpha);
      ctx.fillStyle = "rgba(8, 11, 18, 0.88)";
      roundRect(ctx, lx, it.top, tw, LABEL_H, 5);
      ctx.fill();
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = s.color;
      ctx.fillText(s.label, lx + 7, it.top + 14);
      ctx.globalAlpha = 1;
    }
    drawMarkers(ctx, plotW);
  }

  function roundRect(ctx, x, yy, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, yy);
    ctx.arcTo(x + w, yy, x + w, yy + h, r);
    ctx.arcTo(x + w, yy + h, x, yy + h, r);
    ctx.arcTo(x, yy + h, x, yy, r);
    ctx.arcTo(x, yy, x + w, yy, r);
    ctx.closePath();
  }

  function drawMarkers(ctx, plotW) {
    // Short dotted ticks at the right edge (e.g. a sweep extreme), with a small label.
    for (const m of data.markers || []) {
      const yy = y(m.price);
      if (yy == null) continue;
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = m.color;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.moveTo(plotW - 160, yy);
      ctx.lineTo(plotW, yy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = m.color;
      ctx.font = FONT;
      ctx.fillText(`▲ ${m.label}`, plotW - 158, yy - 5);
      ctx.globalAlpha = 1;
    }
  }

  const schedule = () => {
    if (!raf) raf = (window.requestAnimationFrame || ((f) => setTimeout(f, 16)))(draw);
  };
  const ts = chart.timeScale();
  ts.subscribeVisibleLogicalRangeChange?.(schedule);
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : null;
  ro?.observe(container);

  return {
    setData(next) {
      data = { ...data, ...next };
      schedule();
    },
    redraw: schedule,
    // Returns the line nearest to a y pixel (within tolerance), or null.
    hitTest(py, tol = 9) {
      let best = null;
      let bd = Infinity;
      for (const s of data.specs) {
        if (s.hidden) continue;
        const yy = y(s.price);
        if (yy == null) continue;
        const d = Math.abs(yy - py);
        if (d <= tol && d < bd) {
          best = s;
          bd = d;
        }
      }
      return best;
    },
    destroy() {
      ts.unsubscribeVisibleLogicalRangeChange?.(schedule);
      ro?.disconnect();
      canvas?.remove();
      canvas = null;
    },
  };
}
