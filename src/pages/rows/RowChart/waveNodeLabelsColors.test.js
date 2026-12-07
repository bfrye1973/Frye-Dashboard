// Owner 12/06 17:25 AZ: default Elliott degree colours (plan 12/03) and short chart labels (degree + wave only).
import {createDefaultWaveNodeStyles, waveNodeDisplayStyle, shortWaveLabel, shortWaveLabels, WAVE_DEGREE_COLOR} from "./waveNodePresentation";

test("default colours: Primary white (black stand-in, large / bold), Intermediate blue, Minor cyan, Minute red, Micro silver (small), Submicro lime; Subminute unchanged", () => {
  const s = createDefaultWaveNodeStyles();
  expect(Object.fromEntries(Object.entries(s).map(([d, v]) => [d, v.color]))).toEqual({
    PRIMARY: "#ffffff", INTERMEDIATE: "#3b82f6", MINOR: "#22d3ee", MINUTE: "#ef4444", SUBMINUTE: "#38bdf8", MICRO: "#cbd5e1", SUBMICRO: "#84cc16"});
  expect([s.PRIMARY.labelFontPx, s.PRIMARY.fontWeight, s.PRIMARY.markerRadius]).toEqual([19, 800, 7]);
  expect([s.MICRO.labelFontPx, s.MICRO.markerRadius]).toEqual([13, 4]);
  expect(waveNodeDisplayStyle({}, "PRIMARY").fontWeight).toBe(800);
  expect(waveNodeDisplayStyle({MICRO: {color: "#123456"}}, "MICRO").color).toBe("#123456"); // a user's chosen colour still wins
  expect(WAVE_DEGREE_COLOR.minute).toBe("#ef4444");
});

test("short labels: degree + wave in the degree's notation; no High / Low, price or status", () => {
  const cases = [
    ["micro", "③ High", "Micro ③"], ["micro", "① start", "Micro ⓪"], ["micro", "⑤ High", "Micro ⑤"],
    ["minute", "(iv) C = (iv) end (CANDIDATE)", "Minute (iv) C"], ["minute", "(iv) A", "Minute (iv) A"], ["minute", "(0)", "Minute (0)"],
    ["minute", "(iii)", "Minute (iii)"], ["minute", "W1 ending high", "Minute (i)"],
    ["submicro", "(3) High", "Submicro (3)"], ["submicro", "(2) A Low", "Submicro (2) A"],
    ["minor", "W1 LOW", "Minor 1"], ["minor", "W2", "Minor 2"], ["minor", "C", "Minor C"],
    ["intermediate", "W3", "Intermediate (3)"], ["primary", "W4", "Primary ④"],
    ["subminute", "A starting high", "Subminute A"], ["subminute", "C ending low / W1 start", "Subminute C"],
  ];
  for (const [d, raw, want] of cases) expect([d, raw, shortWaveLabel(d, raw)]).toEqual([d, raw, want]);
  expect(shortWaveLabels("micro", ["① High", "① High"])).toBe("Micro ①");
  for (const [d, raw] of cases) expect(shortWaveLabel(d, raw)).not.toMatch(/High|Low|RESEARCH|·|\d{4}\.\d{2}/);
});
