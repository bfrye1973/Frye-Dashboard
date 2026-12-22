import { applyEngine22RollDisplay } from "./engine22RollDisplay";

const roll = { status: "TRANSLATED", coefficient: 63.75, toContract: "ESH7", label: "translated from ESZ6 by +63.75",
  displayScalars: { structuralReference: 7053.75 } };
const card = {
  headline: "SUBMICRO — red (A) up 6990.00 -> 7126.50 (candidate)",
  structuralReference: 6990,
  levels: [{ ratio: 0.5, price: 7058.25, displayPrice: 7122, label: "0.5 7058.25", note: "358.00 PTS 10:27" }],
  contractRoll: roll,
};
const cw = { currentPrice: 7180, ownerNov29LowerDegree: { schema: "s", submicro: card, minute: { headline: "MINUTE 6982.50", contractRoll: { status: "NOT_TRANSLATED" } } } };

test("translated cards show ESH7 prices; others unchanged; input not mutated", () => {
  const out = applyEngine22RollDisplay(cw);
  const s = out.ownerNov29LowerDegree.submicro;
  expect(s.levels[0].price).toBe(7122);
  expect(s.levels[0].sourcePrice).toBe(7058.25);
  expect(s.levels[0].label).toBe("0.5 7122.00");
  expect(s.levels[0].note).toBe("358.00 PTS 10:27");
  expect(s.structuralReference).toBe(7053.75);
  expect(s.headline).toBe("SUBMICRO — red (A) up 7053.75 -> 7190.25 (candidate) · ESH7 prices (translated from ESZ6 by +63.75)");
  expect(out.ownerNov29LowerDegree.minute).toBe(cw.ownerNov29LowerDegree.minute);
  expect(card.levels[0].price).toBe(7058.25);
  expect(out.currentPrice).toBe(7180);
});

test("no translated card -> same object", () => {
  const x = { ownerNov29LowerDegree: { micro: { headline: "a", contractRoll: { status: "WAITING_FOR_FEED_ROLL" } } } };
  expect(applyEngine22RollDisplay(x)).toBe(x);
  expect(applyEngine22RollDisplay(null)).toBe(null);
});

test("two-lane cards: lanes are already in chart prices and are never shifted again (owner 12/22)", () => {
  const cw = { ownerNov29LowerDegree: { submicro: { headline: "A 7370.75", contractRoll: { status: "TRANSLATED", coefficient: 63.75 },
    lanes: { bot: { leading: { text: "A DOWN from 7434.50, low so far 7345.75" }, wrongIf: { displayRule: "10m close above 7434.50" } } } } } };
  const out = applyEngine22RollDisplay(cw).ownerNov29LowerDegree.submicro;
  expect(out.lanes.bot.leading.text).toBe("A DOWN from 7434.50, low so far 7345.75");
  expect(out.lanes.bot.wrongIf.displayRule).toBe("10m close above 7434.50");
  expect(out.headline.startsWith("A 7434.50")).toBe(true);
});
