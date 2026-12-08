import { describe, expect, it } from "vitest";
import {
  InMemoryCatalogRepository,
  SAMPLE_AGENCY,
  SAMPLE_COMPANY,
  SAMPLE_CONTRACT,
  SAMPLE_REQUEST,
} from "../testing/catalog-fixtures";
import { SAMPLE_BREAKDOWN, SAMPLE_INVOICE } from "../testing/invoice-fixtures";
import { composeFormattedInvoice } from "../domain/formatted-invoice";
import { formatInvoice, type FormatInvoiceInput } from "./format-invoice";

const INPUT: FormatInvoiceInput = {
  invoice: SAMPLE_INVOICE,
  breakdown: SAMPLE_BREAKDOWN,
  request: SAMPLE_REQUEST,
};

function catalogWith(overrides: {
  companies?: (typeof SAMPLE_COMPANY)[];
  agencies?: (typeof SAMPLE_AGENCY)[];
  contracts?: (typeof SAMPLE_CONTRACT)[];
}) {
  return new InMemoryCatalogRepository({
    companies: [SAMPLE_COMPANY],
    agencies: [SAMPLE_AGENCY],
    contracts: [SAMPLE_CONTRACT],
    ...overrides,
  });
}

describe("formatInvoice", () => {
  it("aplica el diseño de la empresa y las reglas de la dependencia del contrato", async () => {
    const result = await formatInvoice(INPUT, new InMemoryCatalogRepository());

    expect(result).toEqual({
      ok: true,
      document: composeFormattedInvoice({
        ...INPUT,
        company: SAMPLE_COMPANY,
        agency: SAMPLE_AGENCY,
        contract: SAMPLE_CONTRACT,
      }),
    });
  });

  it("rechaza un contrato que no está en el catálogo", async () => {
    const result = await formatInvoice(
      { ...INPUT, request: { ...SAMPLE_REQUEST, contractId: "NO-EXISTE" } },
      new InMemoryCatalogRepository(),
    );
    expect(result).toEqual({ ok: false, reason: "unknown-contract" });
  });

  it("rechaza una factura de una empresa que no está en el catálogo", async () => {
    const result = await formatInvoice(INPUT, catalogWith({ companies: [] }));
    expect(result).toEqual({ ok: false, reason: "unknown-company" });
  });

  it("rechaza un contrato de otra empresa", async () => {
    const contract = { ...SAMPLE_CONTRACT, companyRfc: "OTR010101AAA" };
    const result = await formatInvoice(INPUT, catalogWith({ contracts: [contract] }));
    expect(result).toEqual({ ok: false, reason: "contract-of-another-company" });
  });

  it("rechaza un contrato cuya dependencia no está en el catálogo", async () => {
    const result = await formatInvoice(INPUT, catalogWith({ agencies: [] }));
    expect(result).toEqual({ ok: false, reason: "unknown-agency" });
  });

  it("rechaza un contrato con una dependencia distinta del receptor del CFDI", async () => {
    const agency = { ...SAMPLE_AGENCY, rfc: "OTR020202BBB" };
    const result = await formatInvoice(INPUT, catalogWith({ agencies: [agency] }));
    expect(result).toEqual({ ok: false, reason: "contract-of-another-recipient" });
  });

  it("exige los datos de la estimación en una factura de ingreso", async () => {
    const result = await formatInvoice(
      { ...INPUT, request: { ...SAMPLE_REQUEST, estimate: null } },
      new InMemoryCatalogRepository(),
    );
    expect(result).toEqual({ ok: false, reason: "missing-estimate" });
  });

  it("no exige estimación en una nota de crédito", async () => {
    const result = await formatInvoice(
      {
        ...INPUT,
        invoice: { ...SAMPLE_INVOICE, kind: "credit-note" },
        request: { ...SAMPLE_REQUEST, estimate: null },
      },
      new InMemoryCatalogRepository(),
    );
    expect(result.ok).toBe(true);
  });

  it("exige un valor por cada columna de la clave presupuestal", async () => {
    const agency = { ...SAMPLE_AGENCY, budgetKeyColumns: ["AÑO", "PTDA"] };
    const result = await formatInvoice(
      { ...INPUT, request: { ...SAMPLE_REQUEST, budgetKey: ["6"] } },
      catalogWith({ agencies: [agency] }),
    );
    expect(result).toEqual({ ok: false, reason: "invalid-budget-key" });
  });

  it("ignora valores de clave presupuestal si la dependencia no la pide", async () => {
    const result = await formatInvoice(
      { ...INPUT, request: { ...SAMPLE_REQUEST, budgetKey: ["6"] } },
      new InMemoryCatalogRepository(),
    );
    expect(result.ok).toBe(true);
  });
});
