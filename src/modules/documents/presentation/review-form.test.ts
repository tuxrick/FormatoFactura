import { describe, expect, it } from "vitest";
import { SAMPLE_PREVIEW } from "../testing/document-fixtures";
import {
  alignWithPreview,
  EMPTY_REVIEW_FORM,
  prefillFromDetected,
  toRequestPayload,
  unlistedForm,
  unlistedFromDetected, addBudgetKeyRow, removeBudgetKeyRow, setBudgetKeyCell } from "./review-form";

describe("toRequestPayload", () => {
  it("deja sin dato lo que está en blanco", () => {
    expect(toRequestPayload(EMPTY_REVIEW_FORM)).toEqual({
      contractId: null,
      unlistedContract: null,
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
      unlisted: null,
      estimateNumber: " 2 ",
      periodFrom: "2026-11-16",
      periodTo: "2026-11-30",
      billedFront: "  FRENTE 02 ",
      sanctionAmount: "1500.50",
      budgetKey: [
        [" 2026 ", "6141"],
        ["", "  "],
      ],
      supplements: { "issuer.bank": " BANCO ", "issuer.clabe": "   ", "contract.number": undefined },
    });

    expect(payload).toEqual({
      contractId: "C-1",
      unlistedContract: null,
      estimate: { number: "2", period: { from: "2026-11-16", to: "2026-11-30" } },
      billedFront: "FRENTE 02",
      sanctionAmount: "1500.50",
      budgetKey: [["2026", "6141"]],
      supplements: { "issuer.bank": "BANCO" },
    });
  });

  it("manda el contrato que no está en el catálogo en lugar del id, con lo vacío como null", () => {
    const payload = toRequestPayload({
      ...EMPTY_REVIEW_FORM,
      contractId: "C-1",
      unlisted: {
        number: " EJ-OBRA-051 ",
        agencyId: "",
        worksDescription: "PASO PEATONAL",
        periodFrom: "2026-08-26",
        periodTo: "",
        contractedAmount: " ",
      },
    });

    expect(payload.contractId).toBeNull();
    expect(payload.unlistedContract).toEqual({
      number: "EJ-OBRA-051",
      agencyId: null,
      worksDescription: "PASO PEATONAL",
      period: null,
      contractedAmount: null,
    });
  });

  it("manda la estimación sin periodo si falta una de las fechas", () => {
    const payload = toRequestPayload({ ...EMPTY_REVIEW_FORM, estimateNumber: "1", periodFrom: "2026-11-16" });

    expect(payload.estimate).toEqual({ number: "1", period: null });
  });
});

describe("alignWithPreview", () => {
  it("toma el contrato que resolvió el servidor y una casilla por columna de la clave", () => {
    const data = {
      ...SAMPLE_PREVIEW,
      contractId: "ej-bacheo",
      agency: { ...SAMPLE_PREVIEW.agency, budgetKeyColumns: ["AÑO", "PTDA", "FTE"] },
    };

    const form = alignWithPreview(
      { ...EMPTY_REVIEW_FORM, budgetKey: [["2026", "6141", "11", "sobra"], ["2026"]] },
      data,
    );
    const empty = alignWithPreview(EMPTY_REVIEW_FORM, data);
    const without = alignWithPreview({ ...EMPTY_REVIEW_FORM, budgetKey: [["2026"]] }, SAMPLE_PREVIEW);

    expect(form).toMatchObject({
      contractId: "ej-bacheo",
      budgetKey: [
        ["2026", "6141", "11"],
        ["2026", "", ""],
      ],
    });
    expect(empty.budgetKey).toEqual([["", "", ""]]);
    expect(without.budgetKey).toEqual([]);
  });

  it("agrega, cambia y quita renglones de la clave presupuestal, sin quitar el primero", () => {
    const one = { ...EMPTY_REVIEW_FORM, budgetKey: [["2026", "6141"]] };

    const two = addBudgetKeyRow(one, 2);
    expect(two.budgetKey).toEqual([
      ["2026", "6141"],
      ["", ""],
    ]);
    expect(setBudgetKeyCell(two, 1, 1, "6152").budgetKey[1]).toEqual(["", "6152"]);
    expect(removeBudgetKeyRow(two, 1).budgetKey).toEqual([["2026", "6141"]]);
    expect(removeBudgetKeyRow(two, 0)).toBe(two);
  });

  it("prellena el representante que sugiere el catálogo, sin pisar lo escrito", () => {
    const suggested = {
      id: "issuer.representative" as const,
      before: [],
      after: ["C. PERSONA DE EJEMPLO"],
      state: "ok" as const,
      field: "issuer.representative" as const,
      suggestion: "C. PERSONA DE EJEMPLO",
    };
    const data = { ...SAMPLE_PREVIEW, preview: { ...SAMPLE_PREVIEW.preview, rows: [suggested] } };

    expect(alignWithPreview(EMPTY_REVIEW_FORM, data).supplements).toEqual({
      "issuer.representative": "C. PERSONA DE EJEMPLO",
    });
    const typed = { ...EMPTY_REVIEW_FORM, supplements: { "issuer.representative": "" } };
    expect(alignWithPreview(typed, data).supplements).toEqual({ "issuer.representative": "" });
  });

  it("llena el contrato fuera del catálogo que propuso el servidor, sin pisar lo escrito", () => {
    const data = {
      ...SAMPLE_PREVIEW,
      contractId: null,
      unlistedContract: {
        number: "EJ-OBRA-051",
        agencyId: null,
        worksDescription: "PASO PEATONAL",
        period: { from: "2026-08-26", to: "2026-10-09" },
        contractedAmount: 125050,
      },
    };
    const typed = unlistedForm({ ...data.unlistedContract, number: "EJ-OBRA-052" });

    expect(alignWithPreview(EMPTY_REVIEW_FORM, data).unlisted).toEqual({
      number: "EJ-OBRA-051",
      agencyId: "",
      worksDescription: "PASO PEATONAL",
      periodFrom: "2026-08-26",
      periodTo: "2026-10-09",
      contractedAmount: "1250.50",
    });
    expect(alignWithPreview({ ...EMPTY_REVIEW_FORM, unlisted: typed }, data).unlisted).toBe(typed);
  });

  it("quita el contrato fuera del catálogo cuando el servidor usa uno del catálogo", () => {
    const typed = unlistedForm({ number: "X", agencyId: null, worksDescription: null, period: null, contractedAmount: null });

    expect(alignWithPreview({ ...EMPTY_REVIEW_FORM, unlisted: typed }, SAMPLE_PREVIEW).unlisted).toBeNull();
  });
});

describe("unlistedFromDetected", () => {
  it("toma del CFDI número, obra y periodo del contrato, y deja la dependencia por elegir", () => {
    expect(
      unlistedFromDetected({
        ...SAMPLE_PREVIEW.detected,
        contractNumber: "EJ-OBRA-051",
        worksDescription: "PASO PEATONAL",
        contractPeriod: { from: "2026-08-26", to: "2026-10-09" },
      }),
    ).toEqual({
      number: "EJ-OBRA-051",
      agencyId: "",
      worksDescription: "PASO PEATONAL",
      periodFrom: "2026-08-26",
      periodTo: "2026-10-09",
      contractedAmount: "",
    });
  });
});

describe("prefillFromDetected", () => {
  const DETECTED = {
    estimateNumber: "2",
    estimatePeriod: { from: "2026-11-16", to: "2026-11-30" },
    contractPeriod: null,
    contractNumber: null,
    worksDescription: null,
    workFronts: ["10-200 PUEBLO DE EJEMPLO"],
  };

  it("llena los espacios vacíos con lo que dice el CFDI", () => {
    expect(prefillFromDetected(EMPTY_REVIEW_FORM, DETECTED)).toMatchObject({
      estimateNumber: "2",
      periodFrom: "2026-11-16",
      periodTo: "2026-11-30",
      billedFront: "10-200 PUEBLO DE EJEMPLO",
    });
  });

  it("no cambia lo que la persona ya escribió", () => {
    const typed = { ...EMPTY_REVIEW_FORM, estimateNumber: "5", periodFrom: "2026-01-01", periodTo: "2026-01-15", billedFront: "OTRO" };

    expect(prefillFromDetected(typed, DETECTED)).toEqual(typed);
  });

  it("no elige frente cuando el CFDI menciona varios lugares, ni inventa lo que no encontró", () => {
    const form = prefillFromDetected(EMPTY_REVIEW_FORM, {
      ...DETECTED,
      estimateNumber: null,
      estimatePeriod: null,
      workFronts: ["10-001 UNO", "10-002 DOS"],
    });

    expect(form).toEqual(EMPTY_REVIEW_FORM);
  });
});
