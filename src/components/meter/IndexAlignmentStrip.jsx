// src/components/meter/IndexAlignmentStrip.jsx
// Engine 21 v1 index alignment, shown to the right of ES MASTER. Display only:
// every direction and "aligned" flag comes from the backend; nothing is calculated here.
import React from "react";

const URL = "https://frye-market-backend-1.onrender.com/api/v1/engine21-alignment/v1";
const STALE_MS = 25 * 60_000; // 10m candle + its update window

const SIDE = {
  BULL: { bg: "#22c55e", glow: "rgba(34,197,94,.45)" },
  BEAR: { bg: "#ef4444", glow: "rgba(239,68,68,.45)" },
  NEUTRAL: { bg: "#fbbf24", glow: "rgba(251,191,36,.45)" },
  NO_DATA: { bg: "#334155", glow: "rgba(51,65,85,.35)" },
};
const ARROW = { UP: "▲", DOWN: "▼", FLAT: "–" };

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
        // keep the last reading; it is marked OLD once it ages out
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

function IndexLight({ row, old }) {
  const color = SIDE[old ? "NO_DATA" : row.marketSide] || SIDE.NO_DATA;
  const aligned = old ? null : row.aligned;
  const tag =
    aligned === true ? "✓ ALIGNED" : aligned === false ? "✗ NOT" : old || row.marketSide === "NO_DATA" ? "NO DATA" : "SPLIT";
  const tagColor = aligned === true ? "#e5e7eb" : aligned === false ? "#fbbf24" : "#64748b";
  return (
    <div style={{ textAlign: "center", minWidth: 88 }}>
      <div
        style={{
          width: 64,
          height: 64,
          boxSizing: "content-box",
          borderRadius: "50%",
          background: color.bg,
          boxShadow: `0 0 12px ${color.glow}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          border: "4px solid #0c1320",
          outline: aligned === false ? "3px dashed #fbbf24" : "none",
          margin: "0 auto",
          fontWeight: 900,
          fontSize: 24,
          color: "#0b1220",
        }}
      >
        {old ? "—" : ARROW[row.ownTrend] || "—"}
      </div>
      <div style={{ fontSize: 12.5, fontWeight: 700, color: "#e5e7eb", marginTop: 4 }}>
        {row.symbol}
        {row.inverse ? " (inverse)" : ""}
      </div>
      <div style={{ fontSize: 11, fontWeight: 900, color: tagColor, marginTop: 2 }}>{tag}</div>
    </div>
  );
}

export default function IndexAlignmentStrip({ data, nowMs = Date.now() }) {
  if (!data) return null;
  const old = !(nowMs - Date.parse(data.candleClose) < STALE_MS);
  const headline = old
    ? "OLD READING"
    : data.side
    ? `${data.count} OF ${data.total} ${data.side}`
    : "SPLIT";
  const headColor = old ? "#64748b" : data.side ? SIDE[data.side].bg : "#fbbf24";
  const closed = new Date(data.candleClose).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

  return (
    <div style={{ borderLeft: "1px solid rgba(148,163,184,.25)", paddingLeft: 20 }}>
      <div style={{ color: "#f8fafc", fontSize: 13, fontWeight: 1000, marginBottom: 10, letterSpacing: ".04em" }}>
        INDEX ALIGNMENT 10m <span style={{ color: headColor, marginLeft: 8 }}>{headline}</span>
        <span style={{ color: "#64748b", marginLeft: 8, fontWeight: 700 }}>candle closed {closed}</span>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-start" }}>
        {data.symbols.map((row) => (
          <IndexLight key={row.symbol} row={row} old={old} />
        ))}
      </div>
    </div>
  );
}
