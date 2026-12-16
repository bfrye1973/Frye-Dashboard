import { stocksLine } from "./engine29StocksLine";

// Synthetic shape of backend vnext.cards.* stocks fields (#919). No market data.
const vnext = {
  cards: {
    activeMove: { stocksJoin: "JOINING", stocksText: "stocks joining (7 of 11 sectors weak)", stocksFlags: ["STOCKS_TURNING"] },
    liveTenMinute: { stocksJoin: "NOT_JOINING", stocksText: "stocks not joining (7 of 11 sectors weak)" },
    squeeze: { stocksJoin: "UNAVAILABLE", stocksText: "stocks n/a (stock market closed)" },
    levelsTraps: { stocksJoin: "JOINING", stocksText: "stocks joining (1 of 11 sectors strong)" },
  },
};

test("Active Move, Live 10m and Squeeze lines with tone", () => {
  expect(stocksLine(vnext, "activeMove")).toEqual({ text: "Stocks: joining (7 of 11 sectors weak) · sectors turning", tone: "info" });
  expect(stocksLine(vnext, "liveTenMinute")).toEqual({ text: "Stocks: not joining (7 of 11 sectors weak)", tone: "warn" });
  expect(stocksLine(vnext, "squeeze")).toEqual({ text: "Stocks: n/a (stock market closed)", tone: "muted" });
});

test("no line for other cards, older backends or an idle squeeze", () => {
  expect(stocksLine(vnext, "levelsTraps")).toBeNull();
  expect(stocksLine({ cards: { activeMove: {} } }, "activeMove")).toBeNull();
  expect(stocksLine({ cards: { squeeze: { stocksJoin: null, stocksText: null } } }, "squeeze")).toBeNull();
  expect(stocksLine(null, "activeMove")).toBeNull();
});

test("no trade words", () => {
  for (const k of ["activeMove", "liveTenMinute", "squeeze"]) expect(stocksLine(vnext, k).text).not.toMatch(/\b(buy|sell|long|short|GO)\b/i);
});
