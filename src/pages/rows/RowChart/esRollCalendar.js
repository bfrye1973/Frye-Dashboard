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

// Roll gaps (next contract − this contract), measured by Engine 11 on the last shared
// 5m bar before each switch (same ledger as backend logic/engine11/esRollLedger.js).
// Owner Dec 16 2026: the chart shows history BACK-ADJUSTED to the live contract,
// like TradingView "B-ADJ". Owner zones are never moved (rule 15).
export const ES_ROLL_GAP_POINTS = Object.freeze({ ESH2020: -12.0, ESM2020: -11.25, ESU2020: -10.25, ESZ2020: -7.5, ESH2021: -8.75, ESM2021: -9, ESU2021: -9, ESZ2021: -7.5, ESH2022: -9.0, ESM2022: 1.25, ESU2022: 17.75, ESZ2022: 32.75, ESH2023: 34.5, ESM2023: 43.75, ESU2023: 49.25, ESZ2023: 52.75, ESH2024: 64, ESM2024: 64.5, ESU2024: 60.75, ESZ2024: 70.25, ESH2025: 52.25, ESM2025: 51.75, ESU2025: 56.75, ESZ2025: 59.75, ESH2026: 49.75, ESM2026: 62.25, ESU2026: 67.75, ESZ2026: 63.75 });

// Points to add to a bar of `contract` (e.g. "ESZ2026") to put it on the contract that is
// live at nowMs. null if a gap in the chain is missing (then the bar is not adjusted).
export function cumulativeRollAdjustment(contract, nowMs = Date.now()) {
  let sum = 0, c = contract, guard = 0;
  for (;;) {
    const info = esRollInfo(c);
    if (!info) return null;
    if (nowMs < info.switchOutMs) return Math.round(sum * 100) / 100;
    const gap = ES_ROLL_GAP_POINTS[c];
    if (!Number.isFinite(gap)) return null;
    sum += gap; c = info.next;
    if (++guard > 400) return null;
  }
}

export function adjustHistoryPageForRoll(result, rowToBar, nowMs = Date.now()) {
  const rows = result?.page?.rows;
  if (!Array.isArray(rows) || !Array.isArray(result?.bars) || typeof rowToBar !== "function") return result;
  const adjByContract = new Map();
  const adjByTime = new Map();
  for (const row of rows) {
    const c = row?.sourceContract;
    if (!adjByContract.has(c)) adjByContract.set(c, cumulativeRollAdjustment(c, nowMs));
    const a = adjByContract.get(c);
    if (a) adjByTime.set(rowToBar(row).time, a);
  }
  if (!adjByTime.size) return result;
  const bars = result.bars.map((b) => {
    const g = adjByTime.get(b.time);
    return g === undefined ? b : { ...b, open: b.open + g, high: b.high + g, low: b.low + g, close: b.close + g };
  });
  return { ...result, bars, rollDisplayAdjustedBars: adjByTime.size };
}

// Roll gap record for LABELS only (owner Dec 15 2026: candles and zones are never shifted).
export const ES_ROLL_GAP_RECORD = ES_ROLL_GAP_POINTS;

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

// Contract the roll calendar selects at a moment (e.g. "ESZ2026").
export function esContractAt(timeSec) {
  const ms = Number(timeSec) * 1000;
  if (!Number.isFinite(ms)) return null;
  const year = new Date(ms).getUTCFullYear();
  for (let y = year - 1; y <= year + 1; y += 1) {
    for (const letter of ["H", "M", "U", "Z"]) {
      const info = esRollInfo(`ES${letter}${y}`);
      if (!info) continue;
      const prev = esRollInfo(previousOf(info.full));
      const inMs = prev ? prev.switchOutMs : -Infinity;
      if (ms >= inMs && ms < info.switchOutMs) return info.full;
    }
  }
  return null;
}
function previousOf(full) {
  const m = /^ES([HMUZ])(\d{4})$/.exec(full);
  const order = ["H", "M", "U", "Z"], i = order.indexOf(m[1]);
  return i === 0 ? `ESZ${Number(m[2]) - 1}` : `ES${order[i - 1]}${m[2]}`;
}

// Owner Dec 16 2026: wave nodes are drawn on the back-adjusted candles, so each node
// moves on screen by the same amount as the candle at its time. The saved node
// price never changes (display only). Nodes on the live contract do not move.
export function nodeDisplayPrice(price, timeSec, nowMs = Date.now()) {
  const p = Number(price);
  if (!Number.isFinite(p)) return price;
  const c = esContractAt(timeSec);
  const a = c ? cumulativeRollAdjustment(c, nowMs) : null;
  return Number.isFinite(a) ? p + a : p;
}
