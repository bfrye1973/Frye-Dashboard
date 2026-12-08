// src/pages/learning/MiniMarkdown.jsx
// Small, safe markdown renderer for learning-log entries (headings, lists, tables, code, bold, italic,
// inline code, links). Builds React elements only — no raw HTML is ever injected.
import React from "react";

const C = { text: "#e5e7eb", muted: "#94a3b8", line: "rgba(148,163,184,.18)", code: "rgba(2,6,23,.65)", link: "#38bdf8" };

function inline(text, keyBase = "i") {
  const out = [];
  const re = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*\s][^*]*\*)|(\[[^\]]+\]\((https?:\/\/[^)\s]+)\))/g;
  let last = 0;
  let m;
  let k = 0;
  const s = String(text ?? "");
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    const key = `${keyBase}-${k++}`;
    if (m[1]) out.push(<code key={key} style={{ background: C.code, padding: "1px 4px", borderRadius: 4, fontSize: "0.92em" }}>{m[1].slice(1, -1)}</code>);
    else if (m[2]) out.push(<strong key={key} style={{ color: "#f8fafc" }}>{m[2].slice(2, -2)}</strong>);
    else if (m[3]) out.push(<em key={key}>{m[3].slice(1, -1)}</em>);
    else if (m[4]) {
      const label = m[4].slice(1, m[4].indexOf("]("));
      out.push(<a key={key} href={m[5]} target="_blank" rel="noreferrer" style={{ color: C.link }}>{label}</a>);
    }
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}

const splitRow = (line) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());

export function parseBlocks(md) {
  const lines = String(md ?? "").replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (/^```/.test(line)) {
      const body = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) body.push(lines[i++]);
      i++;
      blocks.push({ type: "code", text: body.join("\n") });
      continue;
    }
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) { blocks.push({ type: "heading", level: h[1].length, text: h[2] }); i++; continue; }
    if (/^\s*(---|\*\*\*)\s*$/.test(line)) { blocks.push({ type: "hr" }); i++; continue; }
    if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      const head = splitRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(splitRow(lines[i++]));
      blocks.push({ type: "table", head, rows });
      continue;
    }
    if (/^\s*\|/.test(line)) {
      // Table rows without a header separator (e.g. one row of the backtest index): a table with no head.
      const rows = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(splitRow(lines[i++]));
      blocks.push({ type: "table", head: null, rows });
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items = [];
      while (i < lines.length && lines[i].trim()) {
        const m = lines[i].match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
        if (m) items.push({ indent: m[1].length > 1 ? 1 : 0, text: m[3] });
        else if (items.length) items[items.length - 1].text += " " + lines[i].trim();
        i++;
      }
      blocks.push({ type: "list", ordered, items });
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|\s*\||\s*([-*]|\d+\.)\s+)/.test(lines[i])) para.push(lines[i++].trim());
    // A line no block took (e.g. a lone table row without a header separator) is shown as text,
    // so the parser always moves on (it used to loop forever on such a line).
    if (!para.length) para.push(lines[i++].trim());
    blocks.push({ type: "p", text: para.join(" ") });
  }
  return blocks;
}

export default function MiniMarkdown({ text }) {
  const blocks = parseBlocks(text);
  return (
    <div data-md="1" style={{ color: C.text, fontSize: 13, lineHeight: 1.5, overflowWrap: "anywhere" }}>
      {blocks.map((b, n) => {
        const key = `b${n}`;
        if (b.type === "heading") {
          const size = [0, 18, 16, 14, 13, 13, 13][b.level];
          return <div key={key} style={{ fontSize: size, fontWeight: 900, color: "#f8fafc", margin: "10px 0 6px" }}>{inline(b.text, key)}</div>;
        }
        if (b.type === "code") return <pre key={key} style={{ background: C.code, padding: 8, borderRadius: 8, overflowX: "auto", fontSize: 12 }}>{b.text}</pre>;
        if (b.type === "hr") return <hr key={key} style={{ border: 0, borderTop: `1px solid ${C.line}` }} />;
        if (b.type === "table") {
          return (
            <div key={key} style={{ overflowX: "auto", margin: "6px 0" }}>
              <table style={{ borderCollapse: "collapse", fontSize: 12 }}>
                {b.head ? <thead><tr>{b.head.map((c, j) => <th key={j} style={{ textAlign: "left", padding: "4px 8px", borderBottom: `1px solid ${C.line}`, color: C.muted }}>{inline(c, `${key}h${j}`)}</th>)}</tr></thead> : null}
                <tbody>{b.rows.map((r, ri) => <tr key={ri}>{r.map((c, j) => <td key={j} style={{ padding: "4px 8px", borderBottom: `1px solid ${C.line}` }}>{inline(c, `${key}r${ri}${j}`)}</td>)}</tr>)}</tbody>
              </table>
            </div>
          );
        }
        if (b.type === "list") {
          const Tag = b.ordered ? "ol" : "ul";
          return <Tag key={key} style={{ margin: "4px 0", paddingLeft: 20 }}>{b.items.map((it, j) => <li key={j} style={{ marginLeft: it.indent * 16 }}>{inline(it.text, `${key}l${j}`)}</li>)}</Tag>;
        }
        return <p key={key} style={{ margin: "6px 0" }}>{inline(b.text, key)}</p>;
      })}
    </div>
  );
}
