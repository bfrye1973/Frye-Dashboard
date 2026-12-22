// Synthetic data only.
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NewCard } from "./Engine29NewCards";

const card = { key: "liveTenMinute", title: "Live 10m Read", headline: "IMPULSE UP", tone: "good", lines: [], notes: [] };

test("the stocks line renders under the card; no line without a stocks read", () => {
  const html = renderToStaticMarkup(<NewCard card={card} stocks={{ text: "Stocks: not joining (7 of 11 sectors weak)", tone: "warn" }} />);
  expect(html).toContain('data-testid="engine29-stocks-line-liveTenMinute"');
  expect(html).toContain("Stocks: not joining (7 of 11 sectors weak)");
  expect(renderToStaticMarkup(<NewCard card={card} />)).not.toContain("engine29-stocks-line");
});
