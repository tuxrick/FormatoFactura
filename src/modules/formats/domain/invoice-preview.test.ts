import { describe, expect, it } from "vitest";
import {
  SAMPLE_AGENCY,
  SAMPLE_COMPANY,
  SAMPLE_CONTRACT,
  SAMPLE_REQUEST,
} from "../testing/catalog-fixtures";
import { SAMPLE_BREAKDOWN, SAMPLE_INVOICE } from "../testing/invoice-fixtures";
import type { FormattingInput } from "./formatted-invoice";
import { composeInvoicePreview, type PreviewRowId } from "./invoice-preview";

const INPUT: FormattingInput = {
  invoice: SAMPLE_INVOICE,
  breakdown: SAMPLE_BREAKDOWN,
  request: SAMPLE_REQUEST,
  company: SAMPLE_COMPANY,
  agency: SAMPLE_AGENCY,
  contract: SAMPLE_CONTRACT,
};

function rowOf(preview: ReturnType<typeof composeInvoicePreview>, id: PreviewRowId) {
  const row = preview.rows.find((item) => item.id === id);
  if (!row) throw new Error(`Sin fila ${id}`);
  return row;
}

describe("composeInvoicePreview", () => {
  it("pone lado a lado lo que dice el CFDI y lo que imprimirá la factura", () => {
    const preview = composeInvoicePreview(INPUT);

    expect(preview.rows.map((row) => row.id)).toEqual([
      "document-type",
      "issuer",
      "issuer.address",
      "recipient",
      "recipient.address",
      "contract.number",
      "description",
      "breakdown",
      "issuer.bank",
      "issuer.clabe",
      "issuer.representative",
      "issuer.representativeTitle",
      "total",
    ]);
    expect(rowOf(preview, "document-type")).toEqual({
      id: "document-type",
      before: ["I - Ingreso"],
      after: ["FACTURA"],
      state: "ok",
      field: null,
      suggestion: null,
    });
    expect(rowOf(preview, "recipient")).toMatchObject({
      before: ["GOBIERNO DE EJEMPLO"],
      after: ["GOBIERNO DE EJEMPLO / DIRECCIÓN DE OBRAS"],
    });
    expect(rowOf(preview, "issuer.address")).toMatchObject({
      before: ["Lugar de expedición: C.P. 11000"],
      after: [SAMPLE_COMPANY.address],
      state: "ok",
      field: null,
    });
    expect(rowOf(preview, "description").before).toEqual(["PAGO DE LA ESTIMACIÓN No. 01"]);
    expect(rowOf(preview, "description").after).toContain("FRENTE FACTURADO: FRENTE 01 COLONIA CENTRO");
    expect(rowOf(preview, "breakdown").before).toContain("TOTAL: $1,125,000.00");
    expect(rowOf(preview, "breakdown").after).toContain("IMPORTE LÍQUIDO: $1,125,000.00");
    expect(rowOf(preview, "total").after[0]).toMatch(/^\$1,125,000\.00 \(UN MILLÓN/);
    expect(preview.missing).toEqual([]);
    expect(preview.warnings).toEqual([]);
  });

  it("marca lo que falta y lo capturado, y permite capturarlo", () => {
    const preview = composeInvoicePreview({
      ...INPUT,
      company: { ...SAMPLE_COMPANY, bankAccount: null },
      contract: { ...SAMPLE_CONTRACT, number: null },
      request: { ...SAMPLE_REQUEST, supplements: { "issuer.bank": "BANCO CAPTURADO" } },
    });

    expect(rowOf(preview, "issuer.bank")).toEqual({
      id: "issuer.bank",
      before: [],
      after: ["BANCO CAPTURADO"],
      state: "captured",
      field: "issuer.bank",
      suggestion: null,
    });
    expect(rowOf(preview, "contract.number")).toMatchObject({ after: [], state: "missing", field: "contract.number" });
    expect(rowOf(preview, "issuer.clabe")).toMatchObject({ state: "missing", field: "issuer.clabe" });
    expect(preview.missing).toEqual(["issuer.clabe", "contract.number"]);
  });

  it("deja editar al representante y su cargo, sugiriendo lo que dice el catálogo", () => {
    const { legalRepresentative } = SAMPLE_COMPANY;
    const preview = composeInvoicePreview(INPUT);

    expect(rowOf(preview, "issuer.representative")).toMatchObject({
      after: [legalRepresentative?.name],
      state: "ok",
      field: "issuer.representative",
      suggestion: legalRepresentative?.name,
    });
    expect(rowOf(preview, "issuer.representativeTitle")).toMatchObject({
      after: [legalRepresentative?.title],
      state: "ok",
      field: "issuer.representativeTitle",
      suggestion: legalRepresentative?.title,
    });
  });

  it("imprime el representante capturado en lugar del que sugiere el catálogo", () => {
    const preview = composeInvoicePreview({
      ...INPUT,
      request: {
        ...SAMPLE_REQUEST,
        supplements: { "issuer.representative": "C. OTRA PERSONA", "issuer.representativeTitle": "ADMINISTRADOR ÚNICO" },
      },
    });

    expect(rowOf(preview, "issuer.representative")).toMatchObject({ after: ["C. OTRA PERSONA"], state: "captured" });
    expect(rowOf(preview, "issuer.representativeTitle")).toMatchObject({ after: ["ADMINISTRADOR ÚNICO"], state: "captured" });
  });

  it("muestra la clave presupuestal cuando la dependencia la pide", () => {
    const preview = composeInvoicePreview({
      ...INPUT,
      agency: { ...SAMPLE_AGENCY, budgetKeyColumns: ["AÑO", "PTDA"] },
      request: { ...SAMPLE_REQUEST, budgetKey: [["2026"], ["2026", "6141"]] },
    });

    expect(rowOf(preview, "budget-key").after).toEqual(["AÑO: 2026 · PTDA: ", "AÑO: 2026 · PTDA: 6141"]);
  });

  it("describe una nota de crédito como egreso", () => {
    const preview = composeInvoicePreview({ ...INPUT, invoice: { ...SAMPLE_INVOICE, kind: "credit-note" } });

    expect(rowOf(preview, "document-type")).toMatchObject({ before: ["E - Egreso"], after: ["NOTA DE CRÉDITO"] });
  });
});
