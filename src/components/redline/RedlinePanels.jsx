// src/components/redline/RedlinePanels.jsx
// Shared Redline panel pieces with the same look as the Market X-Ray page
// (Engine25MarketXrayPreview: page header, bordered Card, StatusPill). The X-Ray page keeps its own
// copies for now so this change does not touch a live page.
import React from "react";

export const REDLINE_COLORS = {
  bg: "#030405",
  panel: "#0a0d11",
  border: "#303842",
  text: "#f8fafc",
  muted: "#94a3b8",
  green: "#22c55e",
  yellow: "#fbbf24",
  orange: "#f97316",
  red: "#ef4444",
  blue: "#38bdf8",
};

export function RedlinePageHeader({ title, subtitle, right = null }) {
  return (
    <header
      style={{
        display: "flex",
        justifyContent: "space-between",
        gap: 18,
        alignItems: "center",
        border: "1px solid rgba(239,68,68,.24)",
        borderLeft: "4px solid #ef4444",
        borderRadius: 12,
        padding: "12px 14px",
        background: "linear-gradient(90deg, rgba(127,29,29,.16), rgba(10,13,17,.96) 32%)",
        boxShadow: "0 10px 34px rgba(0,0,0,.34)",
      }}
    >
      <div>
        <div style={{ fontWeight: 1000, fontSize: 28, letterSpacing: ".02em", color: REDLINE_COLORS.text }}>
          <span style={{ color: REDLINE_COLORS.red }}>REDLINE</span> TRADING
          <span style={{ color: "#475569", padding: "0 9px" }}>{"//"}</span>
          {title}
        </div>
        {subtitle ? <div style={{ color: REDLINE_COLORS.muted, marginTop: 4 }}>{subtitle}</div> : null}
      </div>
      {right ? <div style={{ textAlign: "right" }}>{right}</div> : null}
    </header>
  );
}

export function Card({ title, children, style = {}, accent = REDLINE_COLORS.border, ...rest }) {
  return (
    <section
      {...rest}
      style={{
        background: "linear-gradient(180deg, rgba(18,23,30,.96) 0%, rgba(7,10,14,.98) 100%)",
        border: `1px solid ${accent}`,
        borderRadius: 14,
        padding: 14,
        minWidth: 0,
        boxShadow: "inset 0 1px 0 rgba(255,255,255,.035), 0 10px 28px rgba(0,0,0,.28)",
        color: REDLINE_COLORS.text,
        ...style,
      }}
    >
      {title ? (
        <div style={{ fontSize: 14, fontWeight: 900, color: REDLINE_COLORS.text, letterSpacing: ".04em", textTransform: "uppercase", marginBottom: 12 }}>
          {title}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function StatusPill({ children, color = REDLINE_COLORS.blue, textColor = null }) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        border: `1px solid ${color}`,
        color: textColor || color,
        borderRadius: 999,
        padding: "5px 9px",
        fontSize: 11,
        lineHeight: 1,
        fontWeight: 900,
        letterSpacing: ".03em",
        textTransform: "uppercase",
        background: "rgba(2,6,23,.55)",
      }}
    >
      {children}
    </span>
  );
}
