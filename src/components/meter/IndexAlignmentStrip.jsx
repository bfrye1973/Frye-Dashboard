// src/components/meter/IndexAlignmentStrip.jsx
// Engine 21 v1 index alignment (10m and 30m), shown to the right of ES MASTER. Display only:
// every direction, "aligned" flag, price and change comes from the backend; nothing is calculated here.
import React from "react";

const URL = "https://frye-market-backend-1.onrender.com/api/v1/engine21-alignment/v1";
// A frame is old once the next candle should have closed and had 5 minutes to arrive.
const FRAMES = [
  { tf: "10m", oldAfterMs: 15 * 60_000 },
  { tf: "30m", oldAfterMs: 35 * 60_000 },
];
const PRICE_OLD_MS = 3 * 60_000;

const SIDE = {
  BULL: { bg: "#22c55e", glow: "rgba(34,197,94,.45)" },
  BEAR: { bg: "#ef4444", glow: "rgba(239,68,68,.45)" },
  NEUTRAL: { bg: "#fbbf24", glow: "rgba(251,191,36,.45)" },
  NO_DATA: { bg: "#334155", glow: "rgba(51,65,85,.35)" },
};
const ARROW = { UP: "▲", DOWN: "▼", FLAT: "–" };
const cell = { textAlign: "center", width: 90, flex: "0 0 90px" };
const rowHead = { width: 104, flex: "0 0 104px", alignSelf: "center" };
const line = { display: "flex", alignItems: "flex-start" };

export function useIndexAlignment(enabled) {
  const [data, setData] = React.useState(null);
  React.useEffect(() => {
    if (!enabled) {
      setData(null);
      return undefined;
    }
    let stop = false;
    const pull = async () => {
      try {
        const r = await fetch(URL, { cache: "no-store" });
        const j = r.ok ? await r.json() : null;
        if (!stop && j?.schema === "engine21.alignment.v1") setData(j);
      } catch {
        // keep the last reading; it is marked old once it ages out
      }
    };
    pull();
    const id = setInterval(pull, 30_000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [enabled]);
  return data;
}

const fmt = (v) => v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signed = (v) => `${v > 0 ? "+" : ""}${fmt(v)}`;
const clock = (iso) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

// Signs are the symbol's own move. Color is what the move means for the market, so VIX is flipped.
function PriceCell({ row, old }) {
  const live = !old && row.priceFresh && Number.isFinite(row.price);
  const has = live && Number.isFinite(row.change);
  const good = has && row.change !== 0 ? row.change > 0 !== Boolean(row.inverse) : null;
  const color = good === null ? "#94a3b8" : good ? "#22c55e" : "#ef4444";
  return (
    <div style={{ ...cell, whiteSpace: "nowrap" }}>
      <div style={{ fontSize: 13, fontWeight: 900, color: "#e5e7eb" }}>
        {row.symbol}
        {row.inverse ? " (inverse)" : ""}
      </div>
      <div style={{ fontSize: 16, fontWeight: 900, color: live ? "#f8fafc" : "#64748b" }}>
        {live ? fmt(row.price) : "no live price"}
      </div>
      <div style={{ fontSize: 12.5, fontWeight: 800, color }}>{has ? signed(row.change) : live ? "not open yet" : ""}</div>
      <div style={{ fontSize: 12.5, fontWeight: 800, color }}>{has ? `${signed(row.changePct)}%` : ""}</div>
    </div>
  );
}

function Light({ row, old }) {
  const color = SIDE[old ? "NO_DATA" : row.marketSide] || SIDE.NO_DATA;
  const aligned = old ? null : row.aligned;
  const tag =
    aligned === true ? "✓ ALIGNED" : aligned === false ? "✗ NOT" : old || row.marketSide === "NO_DATA" ? "NO DATA" : "SPLIT";
  const tagColor = aligned === true ? "#e5e7eb" : aligned === false ? "#fbbf24" : "#64748b";
  return (
    <div style={cell}>
      <div
        style={{
          width: 44,
          height: 44,
          boxSizing: "border-box",
          borderRadius: "50%",
          background: color.bg,
          boxShadow: `0 0 12px ${color.glow}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          border: "3px solid #0c1320",
          outline: aligned === false ? "3px dashed #fbbf24" : "none",
          margin: "3px auto 0",
          fontWeight: 900,
          fontSize: 18,
          color: "#0b1220",
        }}
      >
        {old ? "—" : ARROW[row.ownTrend] || "—"}
      </div>
      <div style={{ fontSize: 11, fontWeight: 900, color: tagColor, marginTop: 5 }}>{tag}</div>
    </div>
  );
}

function FrameRow({ tf, frame, old }) {
  const headline = old ? "OLD READING" : frame.side ? `${frame.count} OF ${frame.total} ${frame.side}` : "SPLIT";
  const color = old ? "#64748b" : frame.side ? SIDE[frame.side].bg : "#fbbf24";
  return (
    <div style={{ ...line, marginTop: 10 }}>
      <div style={rowHead}>
        <div style={{ fontSize: 16, fontWeight: 1000, color: "#f8fafc" }}>{tf}</div>
        <div style={{ fontSize: 13, fontWeight: 1000, color }}>{headline}</div>
        <div style={{ fontSize: 11, color: "#64748b" }}>closed {clock(frame.candleClose)}</div>
      </div>
      {frame.symbols.map((row) => (
        <Light key={row.symbol} row={row} old={old} />
      ))}
    </div>
  );
}

export default function IndexAlignmentStrip({ data, nowMs = Date.now() }) {
  if (!data) return null;
  const isOld = (iso, limit) => !(nowMs - Date.parse(iso) < limit);
  return (
    <div style={{ borderLeft: "1px solid rgba(148,163,184,.25)", paddingLeft: 20, minWidth: 0, overflowX: "auto" }}>
      <div style={{ color: "#f8fafc", fontSize: 13, fontWeight: 1000, marginBottom: 10, letterSpacing: ".04em" }}>
        INDEX ALIGNMENT
      </div>
      <div style={line}>
        <div style={rowHead}>
          <div style={{ fontSize: 13, fontWeight: 900, color: "#e5e7eb" }}>PRICE</div>
          <div style={{ fontSize: 11, color: "#64748b" }}>as of {clock(data.updatedAt)}</div>
          <div style={{ fontSize: 11, color: "#64748b" }}>change since open</div>
        </div>
        {data.prices.map((row) => (
          <PriceCell key={row.symbol} row={row} old={isOld(data.updatedAt, PRICE_OLD_MS)} />
        ))}
      </div>
      {FRAMES.map(({ tf, oldAfterMs }) =>
        data.frames[tf] ? (
          <FrameRow key={tf} tf={tf} frame={data.frames[tf]} old={isOld(data.frames[tf].candleClose, oldAfterMs)} />
        ) : null
      )}
    </div>
  );
}
