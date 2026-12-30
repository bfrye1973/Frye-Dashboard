// The chat with the live Engine 22 wave bot, next to the wave cards. Brian, 12/30: "a chatbot on the dashboard".
// It only talks: the backend has no way to change a card from here (waveReaderV2/chat.js in frye-market-backend).
import React from "react";

const API_BASE = String(
  (typeof process !== "undefined" && process.env && process.env.REACT_APP_API_BASE) ||
  (typeof window !== "undefined" && window.__API_BASE__) ||
  "https://frye-market-backend-1.onrender.com"
).replace(/\/+$/, "");
export const CHAT_URL = `${API_BASE}/api/v1/engine22/wave-reader-v2/chat`;
const MOST = 1500, NAMES = {BRIAN: "Brian", MANAGER: "Engine 22 Manager", BOT: "Wave bot"};
const COLORS = {BRIAN: "#1d4ed8", MANAGER: "#4c1d95", BOT: "#111827"};
const azTime = ms => new Date(ms).toLocaleString("en-US", {timeZone: "America/Phoenix", month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit"});

export default function Engine22BotChat({fetchImpl}) {
  const get = fetchImpl || ((...a) => fetch(...a));
  const [chat, setChat] = React.useState({messages: [], thinking: false}), [text, setText] = React.useState(""), [note, setNote] = React.useState(""), [sending, setSending] = React.useState(false);
  const list = React.useRef(null), alive = React.useRef(true), lastId = chat.messages.length ? chat.messages[chat.messages.length - 1].id : null;

  const load = React.useCallback(async () => {
    try {
      const r = await get(CHAT_URL, {cache: "no-store"}), d = await r.json();
      if (!alive.current) return;
      if (d && d.enabled === false) setNote("The wave bot is switched off.");
      else if (d && Array.isArray(d.messages)) { setChat(d); setNote(n => (n === "The chat cannot be reached right now." || n === "The wave bot is switched off." ? "" : n)); }
      else setNote("The chat cannot be reached right now.");
    } catch { if (alive.current) setNote("The chat cannot be reached right now."); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => { alive.current = true; load(); return () => { alive.current = false; }; }, [load]);
  React.useEffect(() => { const t = setInterval(load, chat.thinking ? 3000 : 30000); return () => clearInterval(t); }, [load, chat.thinking]);
  React.useEffect(() => { if (list.current) list.current.scrollTop = list.current.scrollHeight; }, [lastId, chat.thinking]);

  const send = async () => {
    const words = text.trim();
    if (!words || sending) return;
    setSending(true); setNote("");
    try {
      const r = await get(CHAT_URL, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({from: "BRIAN", text: words})}), d = await r.json();
      if (d && d.ok) { setText(t => (t.trim() === words ? "" : t)); setChat(c => ({...c, thinking: true})); await load(); }
      else setNote(`Not sent: ${(d && d.why) || "please try again"}.`);
    } catch { setNote("Not sent: the server cannot be reached. Your message is still here."); }
    if (alive.current) setSending(false);
  };
  const onKey = e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } };

  return (
    <div data-testid="engine22-bot-chat" style={{marginTop: 10, border: "1px solid #1f2937", borderRadius: 14, padding: 10, background: "#080d14", display: "flex", flexDirection: "column", gap: 8}}>
      <div style={{display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, flexWrap: "wrap"}}>
        <div style={{fontWeight: 1000, fontSize: 14, color: "#e5e7eb"}}>Talk to the wave bot</div>
        <div style={{fontSize: 12, color: "#9ca3af"}}>He can answer you here. He cannot change a card from this chat.</div>
      </div>
      <div ref={list} role="log" aria-live="polite" style={{height: 300, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8, border: "1px solid #1f2937", borderRadius: 10, padding: 10, background: "#05080d"}}>
        {!chat.messages.length && !chat.thinking ? <div style={{color: "#9ca3af", fontSize: 14}}>Ask him anything about the waves. For example: Why do you think 7359 was the end of C?</div> : null}
        {chat.messages.map(m => (
          <div key={m.id} style={{alignSelf: m.from === "BRIAN" ? "flex-end" : "flex-start", maxWidth: "min(760px, 88%)"}}>
            <div style={{fontSize: 11, color: "#9ca3af", marginBottom: 2, textAlign: m.from === "BRIAN" ? "right" : "left"}}>{NAMES[m.from] || m.from}, {azTime(m.atMs)}</div>
            <div style={{background: COLORS[m.from] || "#111827", border: "1px solid #374151", borderRadius: 10, padding: "8px 11px", color: "#f3f4f6", fontSize: 15, lineHeight: 1.45, whiteSpace: "pre-wrap", overflowWrap: "anywhere"}}>{m.text}</div>
          </div>
        ))}
        {chat.thinking ? <div style={{color: "#fcd34d", fontSize: 14}}>He is looking at the chart. This can take a minute.</div> : null}
      </div>
      {note ? <div role="alert" style={{color: "#fca5a5", fontSize: 13}}>{note}</div> : null}
      <div style={{display: "flex", gap: 8, alignItems: "stretch"}}>
        <textarea aria-label="Your message to the wave bot" value={text} maxLength={MOST} rows={2} placeholder="Type your question and press Enter" onChange={e => setText(e.target.value)} onKeyDown={onKey}
          style={{flex: 1, minWidth: 0, resize: "vertical", background: "#0b1220", color: "#f3f4f6", border: "1px solid #374151", borderRadius: 10, padding: "8px 10px", fontSize: 15, fontFamily: "inherit"}} />
        <button type="button" onClick={send} disabled={sending || !text.trim()} style={{minWidth: 84, borderRadius: 10, border: "1px solid #2563eb", background: sending || !text.trim() ? "#1e293b" : "#2563eb", color: "#fff", fontWeight: 700, fontSize: 15, cursor: sending || !text.trim() ? "default" : "pointer"}}>{sending ? "Sending" : "Send"}</button>
      </div>
    </div>
  );
}
