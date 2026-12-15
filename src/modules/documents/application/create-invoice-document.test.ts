import { describe, expect, it, vi } from "vitest";
import type { DescriptionHints, EstimateBreakdown, Invoice, ReadInvoiceResult } from "@/modules/extraction";
import type { EstimateRequest, FormatInvoiceResult, PreviewInvoiceResult } from "@/modules/formats";
import { FakePdfRenderer, SAMPLE_DOCUMENT, SAMPLE_PREVIEW } from "../testing/document-fixtures";
import {
  createInvoiceDocument,
  inspectInvoiceDocument,
  previewInvoiceDocument,
} from "./create-invoice-document";

const INVOICE = {
  uuid: "u",
  series: "FA",
  folio: "18",
  issuer: { rfc: "CEJ010101AAA", name: "X", taxRegime: "601" },
} as Invoice;
const BREAKDOWN = { netAmount: 1 } as EstimateBreakdown;
const HINTS: DescriptionHints = {
  estimateNumber: "2",
  estimatePeriod: null,
  contractPeriod: null,
  contractNumber: null,
  worksDescription: null,
  workFronts: [],
};
const REQUEST: EstimateRequest = {
  contractId: "C-1",
  unlistedContract: null,
  estimate: null,
  billedFront: null,
  sanctionAmount: 0,
  budgetKey: [],
  supplements: {},
};

function setup(
  read: ReadInvoiceResult,
  formatted: FormatInvoiceResult,
  previewed: PreviewInvoiceResult = { ok: true, data: SAMPLE_PREVIEW },
) {
  const reader = { read: vi.fn(() => read) };
  const formatter = { format: vi.fn(async () => formatted), preview: vi.fn(async () => previewed) };
  const renderer = new FakePdfRenderer();
  return { reader, formatter, renderer };
}

describe("createInvoiceDocument", () => {
  it("lee el XML, aplica el formato y genera el PDF", async () => {
    const deps = setup(
      { ok: true, invoice: INVOICE, breakdown: BREAKDOWN, hints: HINTS },
      { ok: true, document: { ...SAMPLE_DOCUMENT, warnings: ["revisar"], missing: ["issuer.clabe"] } },
    );

    const result = await createInvoiceDocument("<xml/>", REQUEST, deps);

    expect(deps.reader.read).toHaveBeenCalledWith("<xml/>");
    expect(deps.formatter.format).toHaveBeenCalledWith({
      invoice: INVOICE,
      breakdown: BREAKDOWN,
      request: REQUEST,
    });
    expect(deps.renderer.rendered).toHaveLength(1);
    expect(result).toEqual({
      ok: true,
      fileName: "CEJ010101AAA_FA-18.pdf",
      content: new TextEncoder().encode("%PDF-fake"),
      warnings: ["revisar"],
      missing: ["issuer.clabe"],
    });
  });

  it("se detiene si el XML no se puede leer", async () => {
    const deps = setup({ ok: false, reason: "not-cfdi" }, { ok: true, document: SAMPLE_DOCUMENT });

    const result = await createInvoiceDocument("<xml/>", REQUEST, deps);

    expect(result).toEqual({ ok: false, failure: { step: "read", reason: "not-cfdi" } });
    expect(deps.formatter.format).not.toHaveBeenCalled();
  });

  it("se detiene si no se puede aplicar el formato", async () => {
    const deps = setup(
      { ok: true, invoice: INVOICE, breakdown: BREAKDOWN, hints: HINTS },
      { ok: false, reason: "unknown-contract" },
    );

    const result = await createInvoiceDocument("<xml/>", REQUEST, deps);

    expect(result).toEqual({ ok: false, failure: { step: "format", reason: "unknown-contract" } });
    expect(deps.renderer.rendered).toHaveLength(0);
  });
});

describe("inspectInvoiceDocument", () => {
  it("dice qué datos faltan y los avisos sin generar el PDF", async () => {
    const deps = setup(
      { ok: true, invoice: INVOICE, breakdown: BREAKDOWN, hints: HINTS },
      { ok: true, document: { ...SAMPLE_DOCUMENT, warnings: ["revisar"], missing: ["contract.number"] } },
    );

    const result = await inspectInvoiceDocument("<xml/>", REQUEST, deps);

    expect(result).toEqual({ ok: true, missing: ["contract.number"], warnings: ["revisar"] });
    expect(deps.renderer.rendered).toHaveLength(0);
  });

  it("informa por qué la factura no se puede generar", async () => {
    const deps = setup({ ok: false, reason: "not-cfdi" }, { ok: true, document: SAMPLE_DOCUMENT });

    const result = await inspectInvoiceDocument("<xml/>", REQUEST, deps);

    expect(result).toEqual({ ok: false, failure: { step: "read", reason: "not-cfdi" } });
  });
});

describe("previewInvoiceDocument", () => {
  const DRAFT = { ...REQUEST, contractId: null };

  it("lee el XML y devuelve la vista previa", async () => {
    const deps = setup({ ok: true, invoice: INVOICE, breakdown: BREAKDOWN, hints: HINTS }, { ok: true, document: SAMPLE_DOCUMENT });

    const result = await previewInvoiceDocument("<xml/>", DRAFT, deps);

    expect(deps.formatter.preview).toHaveBeenCalledWith({ invoice: INVOICE, breakdown: BREAKDOWN, draft: DRAFT, hints: HINTS });
    expect(result).toEqual({ ok: true, data: SAMPLE_PREVIEW });
  });

  it("se detiene si el XML no se puede leer", async () => {
    const deps = setup({ ok: false, reason: "malformed-xml" }, { ok: true, document: SAMPLE_DOCUMENT });

    expect(await previewInvoiceDocument("x", DRAFT, deps)).toEqual({
      ok: false,
      failure: { step: "read", reason: "malformed-xml" },
    });
  });

  it("informa por qué no hay vista previa", async () => {
    const deps = setup(
      { ok: true, invoice: INVOICE, breakdown: BREAKDOWN, hints: HINTS },
      { ok: true, document: SAMPLE_DOCUMENT },
      { ok: false, reason: "unknown-company" },
    );

    expect(await previewInvoiceDocument("<xml/>", DRAFT, deps)).toEqual({
      ok: false,
      failure: { step: "format", reason: "unknown-company" },
    });
  });
});
