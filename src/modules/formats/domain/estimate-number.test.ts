import { describe, expect, it } from "vitest";
import { estimateNumberText, normalizeEstimateNumber } from "./estimate-number";

describe("normalizeEstimateNumber", () => {
  it("quita los ceros a la izquierda de un número sin prefijo", () => {
    expect(normalizeEstimateNumber(" 07 ")).toBe("7");
  });

  it("conserva el prefijo de la dependencia, en mayúsculas", () => {
    expect(normalizeEstimateNumber("ed-07")).toBe("ED-07");
    expect(normalizeEstimateNumber("EST3")).toBe("EST3");
  });

  it("rechaza el cero y lo que no es un número de estimación", () => {
    expect(normalizeEstimateNumber("0")).toBeNull();
    expect(normalizeEstimateNumber("ED-00")).toBeNull();
    expect(normalizeEstimateNumber("ORDINARIA")).toBeNull();
    expect(normalizeEstimateNumber("")).toBeNull();
  });
});

describe("estimateNumberText", () => {
  it("escribe un número sin prefijo con dos dígitos y en letra", () => {
    expect(estimateNumberText("7")).toBe("07 (SIETE)");
  });

  it("escribe un número con prefijo tal como se capturó", () => {
    expect(estimateNumberText("ED-07")).toBe("ED-07");
  });
});
