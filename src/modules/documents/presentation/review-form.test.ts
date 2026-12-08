import { describe, expect, it } from "vitest";
import { SAMPLE_PREVIEW } from "../testing/document-fixtures";
import { alignWithPreview, EMPTY_REVIEW_FORM, toRequestPayload } from "./review-form";

describe("toRequestPayload", () => {
  it("deja sin dato lo que está en blanco", () => {
    expect(toRequestPayload(EMPTY_REVIEW_FORM)).toEqual({
      contractId: null,
      estimate: null,
      billedFront: null,
      sanctionAmount: "0",
      budgetKey: [],
      supplements: {},
    });
  });

  it("convierte lo capturado en la solicitud que revisa el servidor", () => {
    const payload = toRequestPayload({
      contractId: "C-1",
      estimateNumber: " 2 ",
      periodFrom: "2026-11-16",
      periodTo: "2026-11-30",
      billedFront: "  FRENTE 02 ",
      sanctionAmount: "1500.50",
      budgetKey: [" 2026 ", "6141"],
      supplements: { "issuer.bank": " BANCO ", "issuer.clabe": "   ", "contract.number": undefined },
    });

    expect(payload).toEqual({
      contractId: "C-1",
      estimate: { number: 2, period: { from: "2026-11-16", to: "2026-11-30" } },
      billedFront: "FRENTE 02",
      sanctionAmount: "1500.50",
      budgetKey: ["2026", "6141"],
      supplements: { "issuer.bank": "BANCO" },
    });
  });

  it("manda la estimación sin periodo si falta una de las fechas", () => {
    const payload = toRequestPayload({ ...EMPTY_REVIEW_FORM, estimateNumber: "1", periodFrom: "2026-11-16" });

    expect(payload.estimate).toEqual({ number: 1, period: null });
  });
});

describe("alignWithPreview", () => {
  it("toma el contrato que resolvió el servidor y una casilla por columna de la clave", () => {
    const data = {
      ...SAMPLE_PREVIEW,
      contractId: "ej-bacheo",
      agency: { ...SAMPLE_PREVIEW.agency, budgetKeyColumns: ["AÑO", "PTDA", "FTE"] },
    };

    const form = alignWithPreview({ ...EMPTY_REVIEW_FORM, budgetKey: ["2026", "6141", "11", "sobra"] }, data);
    const empty = alignWithPreview(EMPTY_REVIEW_FORM, data);

    expect(form).toMatchObject({ contractId: "ej-bacheo", budgetKey: ["2026", "6141", "11"] });
    expect(empty.budgetKey).toEqual(["", "", ""]);
  });
});
