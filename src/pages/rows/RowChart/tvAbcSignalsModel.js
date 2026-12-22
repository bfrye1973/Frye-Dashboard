// Engine 22 — TradingView ABC Model signals on the ES chart (owner 12/16 14:41 AZ: "lets get this up on chart so i can see it works
// overlayed on candles"). PREVIEW behind ?abcOverlay=1 until the owner approves (no LIVE chart change before a preview). Evidence only.

export const TV_ABC_OVERLAY_LIVE = false; // owner 12/17 16:02 AZ: "remove old abc from tradinview" (was live since 12/16 14:53). ?abcOverlay=1 still shows it.

export function tvAbcOverlayEnabled({
  search = typeof window !== "undefined" ? window.location?.search || "" : "",
  live = TV_ABC_OVERLAY_LIVE,
} = {}) {
  if (live === true) return true;
  try { return new URLSearchParams(search).get("abcOverlay") === "1"; } catch { return false; }
}

const sec = (t) => { const n = Number(t); return Number.isFinite(n) ? (n > 1e12 ? Math.floor(n / 1000) : n) : null; };

/** Direction from the indicator's message text: BULL / BEAR / null. */
export function abcDirection(message) {
  const m = String(message || "").toLowerCase();
  if (/\bbull(ish)?\b|\blong\b/.test(m)) return "BULL";
  if (/\bbear(ish)?\b|\bshort\b/.test(m)) return "BEAR";
  return null;
}

/**
 * Each signal goes on the candle that was open when it arrived (largest bar start <= receive time, within one bar length).
 * Returns LWC markers sorted by time; signals outside the loaded candles are skipped.
 */
export function abcChartMarkers(events = [], bars = []) {
  const times = (Array.isArray(bars) ? bars : []).map((b) => sec(b?.time)).filter((t) => t !== null).sort((a, b) => a - b);
  if (!times.length) return [];
  const step = times.length > 1 ? Math.max(60, times[1] - times[0]) : 600;
  const out = [];
  for (const e of Array.isArray(events) ? events : []) {
    const t = sec(Date.parse(e?.receivedAtUtc ?? ""));
    if (t === null) continue;
    let lo = 0, hi = times.length - 1, hit = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (times[mid] <= t) { hit = mid; lo = mid + 1; } else hi = mid - 1; }
    if (hit < 0 || t - times[hit] >= step * 2) continue;
    const dir = abcDirection(e.message);
    out.push({
      time: times[hit],
      position: dir === "BEAR" ? "aboveBar" : "belowBar",
      color: dir === "BEAR" ? "#f87171" : dir === "BULL" ? "#2dd4bf" : "#fbbf24",
      shape: dir === "BEAR" ? "arrowDown" : dir === "BULL" ? "arrowUp" : "circle",
      text: "ABC",
      _receivedAtUtc: e.receivedAtUtc,
      _message: String(e.message || ""),
    });
  }
  return out.sort((a, b) => a.time - b.time);
}

/** Arizona time text for the hover box. */
export function azTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-US", { timeZone: "America/Phoenix", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }) + " AZ";
}
