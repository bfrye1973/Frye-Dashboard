// Engine 18 Liquidity Map — canvas overlay for a lightweight-charts chart (PREVIEW only).
// Draws: owner zones (read-only), air pockets (light shading), fixed liquidity lines with labels.
// Lines are drawn at the snapshot's fixed prices; nothing here moves or re-picks them.
import { COLORS, profileBinAt } from "./liquidityIndicatorModel";

export const PROFILE_WIDTH_FRAC = 0.18;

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
  let data = { specs: [], airPockets: [], zones: [], markers: [], selectedId: null, profile: null, bands: [] };
  let lastPlotW = 0;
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
    lastPlotW = plotW;
    drawProfile(ctx, plotW);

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

    // MAJOR bands (shaded, bold edges)
    for (const b of data.bands || []) {
      const yt = y(b.hi);
      const yb = y(b.lo);
      if (yt == null || yb == null) continue;
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = b.color;
      ctx.fillRect(0, Math.min(yt, yb), plotW, Math.max(2, Math.abs(yb - yt)));
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(0, yt); ctx.lineTo(plotW, yt); ctx.moveTo(0, yb); ctx.lineTo(plotW, yb); ctx.stroke();
      ctx.globalAlpha = 1;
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
      if (!s.noLabel) labels.push({ s, y: yy });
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

  // Session volume profile: horizontal bars at the right of the price area, behind the lines.
  // Bar length = volume / max volume; split buy (teal) / sell (red); value area lighter band; POC amber.
  function drawProfile(ctx, plotW) {
    const p = data.profile;
    if (!p) return;
    const histW = Math.max(60, plotW * PROFILE_WIDTH_FRAC);
    const x0 = plotW - histW;
    // value area band + air pockets inside the histogram column
    if (p.vah != null && p.val != null) {
      const yt = y(p.vah), yb = y(p.val);
      if (yt != null && yb != null) { ctx.fillStyle = "rgba(148, 163, 184, 0.07)"; ctx.fillRect(x0, Math.min(yt, yb), histW, Math.abs(yb - yt)); }
    }
    for (const a of p.airPockets) {
      const yt = y(a.hi), yb = y(a.lo);
      if (yt == null || yb == null) continue;
      ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
      ctx.fillRect(x0, Math.min(yt, yb), histW, Math.max(1, Math.abs(yb - yt)));
    }
    for (const b of p.bins) {
      if (!(b.volume > 0)) continue;
      const yt = y(b.price + p.binPts), yb = y(b.price);
      if (yt == null || yb == null) continue;
      const top = Math.min(yt, yb), hh = Math.max(1, Math.abs(yb - yt) - (Math.abs(yb - yt) > 3 ? 1 : 0));
      const len = (b.volume / p.maxVol) * histW;
      const inVA = p.vah != null && p.val != null && b.price >= p.val && b.price < p.vah;
      const a = inVA ? 0.42 : 0.24;
      const split = b.buy + b.sell;
      const buyLen = split > 0 ? len * (b.buy / split) : len;
      ctx.fillStyle = `rgba(45, 212, 191, ${a})`;
      ctx.fillRect(plotW - len, top, buyLen, hh);
      ctx.fillStyle = `rgba(248, 113, 113, ${a})`;
      ctx.fillRect(plotW - len + buyLen, top, len - buyLen, hh);
      if (p.poc != null && b.price === p.poc) {
        ctx.strokeStyle = "rgba(251, 191, 36, 0.95)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(plotW - len + 0.5, top + 0.5, Math.max(1, len - 1), Math.max(1, hh - 1));
      }
    }
    if (p.poc != null) {
      const yy = y(p.poc + p.binPts / 2);
      if (yy != null) {
        ctx.fillStyle = "rgba(251, 191, 36, 0.95)";
        ctx.font = "bold 11px system-ui, -apple-system, Segoe UI, Roboto, Arial";
        ctx.fillText(`POC ${p.poc}`, x0 + 4, yy - 4);
      }
    }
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
  // Vertical (price-scale) changes don't fire the time-scale event; redraw on crosshair moves too.
  chart.subscribeCrosshairMove?.(schedule);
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
    // Profile bin under a pixel (hover), only inside the histogram column; null otherwise.
    profileHitTest(px, py) {
      const p = data.profile;
      if (!p || !lastPlotW) return null;
      const histW = Math.max(60, lastPlotW * PROFILE_WIDTH_FRAC);
      if (px < lastPlotW - histW || px > lastPlotW) return null;
      const price = priceSeries.coordinateToPrice ? priceSeries.coordinateToPrice(py) : null;
      return profileBinAt(p, Number(price));
    },
    destroy() {
      ts.unsubscribeVisibleLogicalRangeChange?.(schedule);
      chart.unsubscribeCrosshairMove?.(schedule);
      ro?.disconnect();
      canvas?.remove();
      canvas = null;
    },
  };
}
