import { watchPriceScale } from "./priceScaleWatch";

test("redraws only when the price scale or size changes", () => {
  const frames = [];
  global.requestAnimationFrame = (cb) => { frames.push(cb); return frames.length; };
  global.cancelAnimationFrame = () => {};
  let scale = 1;
  const priceSeries = { priceToCoordinate: (p) => p * scale };
  const container = { clientWidth: 800, clientHeight: 400 };
  let draws = 0;
  const stop = watchPriceScale({ priceSeries, container, onChange: () => { draws += 1; } });
  const run = () => frames.shift()();
  run(); expect(draws).toBe(1);      // first frame draws
  run(); expect(draws).toBe(1);      // nothing moved → no redraw
  scale = 2; run(); expect(draws).toBe(2); // autoscale / zoom changed the y-axis → redraw
  container.clientHeight = 500; run(); expect(draws).toBe(3); // resize → redraw
  stop(); run(); expect(draws).toBe(3); // stopped
});
