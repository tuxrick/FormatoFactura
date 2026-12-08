import { describe, expect, it } from "vitest";
import { splitIntoLines } from "./seal-lines";

describe("splitIntoLines", () => {
  it("corta el texto en líneas de la longitud indicada sin perder caracteres", () => {
    expect(splitIntoLines("ABCDEFGHIJ", 4)).toEqual(["ABCD", "EFGH", "IJ"]);
  });

  it("deja en una línea un texto corto", () => {
    expect(splitIntoLines("ABC", 10)).toEqual(["ABC"]);
  });

  it("devuelve una lista vacía para un texto vacío", () => {
    expect(splitIntoLines("", 10)).toEqual([]);
  });

  it.each([0, -1, 2.5])("rechaza la longitud %s", (length) => {
    expect(() => splitIntoLines("ABC", length)).toThrow(RangeError);
  });
});
