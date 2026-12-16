// ES contract roll calendar for the chart (Engine 11, Dec 13 2026).
// Same rule as the backend history builder (services/core/logic/engine11/historyV2/contracts.js):
// a contract stops being the selected one at Sunday 17:00 America/Chicago before the Monday
// that is 4 days before its third Friday. Display only: no trading authority.

const MONTHS = { H: 3, M: 6, U: 9, Z: 12 };
const LETTERS = ["H", "M", "U", "Z"];
const DAY = 86400000;

function thirdFridayUtc(year, month) {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  return Date.UTC(year, month - 1, 1 + ((5 - first + 7) % 7) + 14);
}

// Sunday 17:00 America/Chicago before the roll Monday, as UTC ms.
function switchUtcMs(year, month) {
  const monday = thirdFridayUtc(year, month) - 4 * DAY;
  const target = monday - DAY + 17 * 3600000; // Sunday 17:00 written as if UTC
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(target)).filter((x) => x.type !== "literal").map((x) => [x.type, x.value]));
  const shown = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return target + (target - shown);
}

// "ESZ2026" -> { full, code: "ESZ6", next: "ESH2027", nextCode: "ESH7", switchOutMs }
export function esRollInfo(full) {
  const m = /^ES([HMUZ])(\d{4})$/.exec(String(full || ""));
  if (!m) return null;
  const letter = m[1], year = Number(m[2]);
  const i = LETTERS.indexOf(letter);
  const next = i === 3 ? `ESH${year + 1}` : `ES${LETTERS[i + 1]}${year}`;
  const code = (f) => `ES${f[2]}${f.slice(-1)}`;
  return {
    full,
    code: code(full),
    next,
    nextCode: code(next),
    switchOutMs: switchUtcMs(year, MONTHS[letter]),
  };
}

// Contract the LIVE feed should be on now, given the history's last contract.
// Before the switch: the history contract. At/after it: the next contract,
// and only bars at or after the switch may follow the history.
export function expectedLiveContract(historyFull, nowMs = Date.now()) {
  const info = esRollInfo(historyFull);
  if (!info) return { code: "", rolled: false, switchSec: null };
  if (nowMs >= info.switchOutMs) {
    return { code: info.nextCode, rolled: true, from: info.code, switchSec: Math.floor(info.switchOutMs / 1000) };
  }
  return { code: info.code, rolled: false, switchSec: null };
}

// Roll gaps (next contract − this contract), measured on the last shared 5m bar
// before the switch, owner-approved. Display only.
//   ESZ2026 → ESH2027: +63.75 (Fri Dec 11 2026 21:55Z, ESZ6 7082.75 / ESH7 7146.50; owner Dec 13 2026)
// Owner Dec 15 2026 (rule 15): owner zones are fixed TradingView numbers and are never
// shifted on a roll, so the chart shows every candle at its real traded price
// (no display shift). Table left empty on purpose; the measured gap stays on record:
// ESZ2026 -> ESH2027 = +63.75 (Fri Dec 11 2026 close).
export const ES_ROLL_GAP_POINTS = Object.freeze({});

// Option A (owner Dec 13 2026): after a roll, show the just-expired contract's history
// candles on the new contract's prices (+gap), so they line up with the zones and the
// bars feed (which serves the new contract for the whole window). Older contracts are
// unchanged. Saved data is never changed; only the copy drawn on the chart.
export function adjustHistoryPageForRoll(result, rowToBar, nowMs = Date.now()) {
  const rows = result?.page?.rows;
  if (!Array.isArray(rows) || !Array.isArray(result?.bars) || typeof rowToBar !== "function") return result;
  const gapByTime = new Map();
  for (const row of rows) {
    const contract = row?.sourceContract;
    const gap = ES_ROLL_GAP_POINTS[contract];
    const info = esRollInfo(contract);
    if (!info || !Number.isFinite(gap) || nowMs < info.switchOutMs) continue;
    gapByTime.set(rowToBar(row).time, gap);
  }
  if (!gapByTime.size) return result;
  const bars = result.bars.map((b) => {
    const g = gapByTime.get(b.time);
    return g === undefined ? b : { ...b, open: b.open + g, high: b.high + g, low: b.low + g, close: b.close + g };
  });
  return { ...result, bars, rollDisplayAdjustedBars: gapByTime.size };
}

// Roll gap record for LABELS only (owner Dec 15 2026: candles and zones are never shifted).
export const ES_ROLL_GAP_RECORD = Object.freeze({ ESZ2026: 63.75 });

// The most recent roll at or before nowMs: { from, to, switchSec, gap }.
export function latestEsRoll(nowMs = Date.now()) {
  let latest = null;
  for (let year = 2020; year <= new Date(nowMs).getUTCFullYear() + 1; year += 1) {
    for (const letter of ["H", "M", "U", "Z"]) {
      const info = esRollInfo(`ES${letter}${year}`);
      if (info && info.switchOutMs <= nowMs) {
        latest = { from: info.code, to: info.nextCode, fromFull: info.full,
          switchSec: Math.floor(info.switchOutMs / 1000), gap: ES_ROLL_GAP_RECORD[info.full] ?? null };
      }
    }
  }
  return latest;
}
