import { describe, expect, it } from "vitest";
import { COMPLETABLE_FIELDS } from "@/modules/formats";
import { describeMissingData, MISSING_FIELD_LABELS } from "./missing-data-messages";

describe("describeMissingData", () => {
  it("no dice nada cuando no falta ningún dato", () => {
    expect(describeMissingData([])).toEqual([]);
  });

  it("nombra cada dato y la clave con la que se agrega en la solicitud", () => {
    expect(describeMissingData(["recipient.address"])).toEqual([
      "Faltan datos que la factura no incluye:",
      '- Domicilio del cliente o dependencia → "supplements": { "recipient.address": "..." }',
      'Agrégalos en la solicitud, dentro de "supplements", y vuelve a generar el PDF.',
    ]);
  });

  it("tiene un nombre legible para cada dato que se puede completar", () => {
    for (const field of COMPLETABLE_FIELDS) {
      expect(MISSING_FIELD_LABELS[field]).toMatch(/\S/);
    }
  });
});
