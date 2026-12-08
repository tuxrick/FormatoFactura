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
      "total",
    ]);
    expect(rowOf(preview, "document-type")).toEqual({
      id: "document-type",
      before: ["I - Ingreso"],
      after: ["FACTURA"],
      state: "ok",
      field: null,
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
    });
    expect(rowOf(preview, "contract.number")).toMatchObject({ after: [], state: "missing", field: "contract.number" });
    expect(rowOf(preview, "issuer.clabe")).toMatchObject({ state: "missing", field: "issuer.clabe" });
    expect(preview.missing).toEqual(["issuer.clabe", "contract.number"]);
  });

  it("muestra la clave presupuestal cuando la dependencia la pide", () => {
    const preview = composeInvoicePreview({
      ...INPUT,
      agency: { ...SAMPLE_AGENCY, budgetKeyColumns: ["AÑO", "PTDA"] },
      request: { ...SAMPLE_REQUEST, budgetKey: ["2026"] },
    });

    expect(rowOf(preview, "budget-key").after).toEqual(["AÑO: 2026", "PTDA: "]);
  });

  it("describe una nota de crédito como egreso", () => {
    const preview = composeInvoicePreview({ ...INPUT, invoice: { ...SAMPLE_INVOICE, kind: "credit-note" } });

    expect(rowOf(preview, "document-type")).toMatchObject({ before: ["E - Egreso"], after: ["NOTA DE CRÉDITO"] });
  });
});
