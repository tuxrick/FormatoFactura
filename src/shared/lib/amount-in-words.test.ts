import { describe, expect, it } from "vitest";
import { amountInWords, cardinalInWords } from "./amount-in-words";

describe("amountInWords", () => {
  it.each([
    [0, "CERO PESOS 00/100 M.N."],
    [5, "CERO PESOS 05/100 M.N."],
    [100, "UN PESO 00/100 M.N."],
    [200, "DOS PESOS 00/100 M.N."],
    [1000, "DIEZ PESOS 00/100 M.N."],
    [1500, "QUINCE PESOS 00/100 M.N."],
    [1600, "DIECISÉIS PESOS 00/100 M.N."],
    [2000, "VEINTE PESOS 00/100 M.N."],
    [2100, "VEINTIÚN PESOS 00/100 M.N."],
    [2200, "VEINTIDÓS PESOS 00/100 M.N."],
    [3000, "TREINTA PESOS 00/100 M.N."],
    [3100, "TREINTA Y UN PESOS 00/100 M.N."],
    [9900, "NOVENTA Y NUEVE PESOS 00/100 M.N."],
  ])("escribe %d centavos (menos de cien pesos)", (cents, expected) => {
    expect(amountInWords(cents)).toBe(expected);
  });

  it.each([
    [10000, "CIEN PESOS 00/100 M.N."],
    [10100, "CIENTO UN PESOS 00/100 M.N."],
    [50000, "QUINIENTOS PESOS 00/100 M.N."],
    [70000, "SETECIENTOS PESOS 00/100 M.N."],
    [90000, "NOVECIENTOS PESOS 00/100 M.N."],
    [99999, "NOVECIENTOS NOVENTA Y NUEVE PESOS 99/100 M.N."],
  ])("escribe %d centavos (centenas)", (cents, expected) => {
    expect(amountInWords(cents)).toBe(expected);
  });

  it.each([
    [100000, "MIL PESOS 00/100 M.N."],
    [100100, "MIL UN PESOS 00/100 M.N."],
    [200000, "DOS MIL PESOS 00/100 M.N."],
    [2100000, "VEINTIÚN MIL PESOS 00/100 M.N."],
    [10000000, "CIEN MIL PESOS 00/100 M.N."],
    [10100000, "CIENTO UN MIL PESOS 00/100 M.N."],
  ])("escribe %d centavos (miles)", (cents, expected) => {
    expect(amountInWords(cents)).toBe(expected);
  });

  it.each([
    [100000000, "UN MILLÓN DE PESOS 00/100 M.N."],
    [200000000, "DOS MILLONES DE PESOS 00/100 M.N."],
    [100000100, "UN MILLÓN UN PESOS 00/100 M.N."],
    [1000000000, "DIEZ MILLONES DE PESOS 00/100 M.N."],
    [100000000000, "MIL MILLONES DE PESOS 00/100 M.N."],
    [210000000000, "DOS MIL CIEN MILLONES DE PESOS 00/100 M.N."],
  ])("escribe %d centavos (millones)", (cents, expected) => {
    expect(amountInWords(cents)).toBe(expected);
  });

  it.each([
    [48181659, "CUATROCIENTOS OCHENTA Y UN MIL OCHOCIENTOS DIECISÉIS PESOS 59/100 M.N."],
    [
      165369932,
      "UN MILLÓN SEISCIENTOS CINCUENTA Y TRES MIL SEISCIENTOS NOVENTA Y NUEVE PESOS 32/100 M.N.",
    ],
    [
      957686271,
      "NUEVE MILLONES QUINIENTOS SETENTA Y SEIS MIL OCHOCIENTOS SESENTA Y DOS PESOS 71/100 M.N.",
    ],
    [81154405, "OCHOCIENTOS ONCE MIL QUINIENTOS CUARENTA Y CUATRO PESOS 05/100 M.N."],
    [43933502, "CUATROCIENTOS TREINTA Y NUEVE MIL TRESCIENTOS TREINTA Y CINCO PESOS 02/100 M.N."],
    [
      223930699,
      "DOS MILLONES DOSCIENTOS TREINTA Y NUEVE MIL TRESCIENTOS SEIS PESOS 99/100 M.N.",
    ],
  ])("escribe %d centavos como en una factura de obra", (cents, expected) => {
    expect(amountInWords(cents)).toBe(expected);
  });

  it.each([-1, 1.5, Number.NaN, 100_000_000_000_000])("rechaza el importe inválido %d", (cents) => {
    expect(() => amountInWords(cents)).toThrow(RangeError);
  });
});

describe("cardinalInWords", () => {
  it.each([
    [0, "CERO"],
    [1, "UNO"],
    [2, "DOS"],
    [16, "DIECISÉIS"],
    [21, "VEINTIUNO"],
    [31, "TREINTA Y UNO"],
    [100, "CIEN"],
    [101, "CIENTO UNO"],
    [1000, "MIL"],
    [1001, "MIL UNO"],
  ])("escribe %i como %s", (value, words) => {
    expect(cardinalInWords(value)).toBe(words);
  });

  it.each([-1, 1.5, Number.NaN])("rechaza %s", (value) => {
    expect(() => cardinalInWords(value)).toThrow(RangeError);
  });
});
