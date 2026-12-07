import { describe, expect, it } from "vitest";
import { formatCents, parseAmountToCents } from "./money";

describe("parseAmountToCents", () => {
  it.each([
    ["1425602.86", 142560286],
    ["0.00", 0],
    ["15", 1500],
    ["15.5", 1550],
    ["  378737.09 ", 37873709],
    ["9287905.65", 928790565],
  ])("convierte %s en %d centavos", (value, cents) => {
    expect(parseAmountToCents(value)).toBe(cents);
  });

  it.each([
    ["1643579.818966", 164357982],
    ["228096.457600", 22809646],
    ["60597.934400", 6059793],
    ["0.005", 1],
    ["0.004999", 0],
    ["99.995", 10000],
  ])("redondea %s al centavo más cercano", (value, cents) => {
    expect(parseAmountToCents(value)).toBe(cents);
  });

  it.each(["", "abc", "1,425.86", "-5.00", "12.", ".5", "1e5", "$100"])(
    "rechaza %j por no ser un importe",
    (value) => {
      expect(parseAmountToCents(value)).toBeNull();
    },
  );
});

describe("formatCents", () => {
  it.each([
    [142560286, "$1,425,602.86"],
    [0, "$0.00"],
    [5, "$0.05"],
    [100, "$1.00"],
    [928790565, "$9,287,905.65"],
    [-4989610, "-$49,896.10"],
  ])("da formato a %d centavos como %s", (cents, expected) => {
    expect(formatCents(cents)).toBe(expected);
  });
});
