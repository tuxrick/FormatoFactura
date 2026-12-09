import { describe, expect, it } from "vitest";
import type { EstimateDraft } from "../domain/estimate-request";
import {
  InMemoryCatalogRepository,
  SAMPLE_AGENCY,
  SAMPLE_COMPANY,
  SAMPLE_CONTRACT,
  SAMPLE_REQUEST,
} from "../testing/catalog-fixtures";
import { NO_HINTS, SAMPLE_BREAKDOWN, SAMPLE_INVOICE } from "../testing/invoice-fixtures";
import { previewInvoice } from "./preview-invoice";

const DRAFT: EstimateDraft = { ...SAMPLE_REQUEST, contractId: null };
const SECOND_CONTRACT = { ...SAMPLE_CONTRACT, id: "EJ-OBRA-002-2026", number: null, worksDescription: "BACHEO." };
const OTHER_AGENCY = { ...SAMPLE_AGENCY, id: "otra", rfc: "OTR010101AAA", recipientName: "OTRA DEPENDENCIA" };
const CONTRACT_WITH_OTHER_AGENCY = { ...SAMPLE_CONTRACT, id: "OTRO", agencyId: OTHER_AGENCY.id };
const CONTRACT_OF_OTHER_COMPANY = { ...SAMPLE_CONTRACT, id: "AJENO", companyRfc: "AJE010101AAA" };

function catalog(contracts = [SAMPLE_CONTRACT, SECOND_CONTRACT, CONTRACT_WITH_OTHER_AGENCY, CONTRACT_OF_OTHER_COMPANY]) {
  return new InMemoryCatalogRepository({
    companies: [SAMPLE_COMPANY],
    agencies: [SAMPLE_AGENCY, OTHER_AGENCY],
    contracts,
  });
}

function preview(draft: EstimateDraft = DRAFT, repository = catalog()) {
  return previewInvoice({ invoice: SAMPLE_INVOICE, breakdown: SAMPLE_BREAKDOWN, draft, hints: NO_HINTS }, repository);
}

describe("previewInvoice", () => {
  it("fija la empresa por el RFC del CFDI y ofrece sus contratos con ese cliente", async () => {
    const result = await preview();

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.company).toEqual({ rfc: "CEJ010101AAA", name: "CONSTRUCTORA EJEMPLO" });
    expect(result.data.invoice).toEqual({
      kind: "income",
      seriesFolio: "FAC 101",
      uuid: "11111111-2222-3333-4444-555555555555",
    });
    expect(result.data.contracts).toEqual([
      {
        id: "EJ-OBRA-001-2026",
        number: "EJ-OBRA-001-2026",
        agencyName: "GOBIERNO DE EJEMPLO / DIRECCIÓN DE OBRAS",
        worksDescription: SAMPLE_CONTRACT.worksDescription,
      },
      {
        id: "EJ-OBRA-002-2026",
        number: null,
        agencyName: "GOBIERNO DE EJEMPLO / DIRECCIÓN DE OBRAS",
        worksDescription: "BACHEO.",
      },
    ]);
    expect(result.data.contractId).toBe("EJ-OBRA-001-2026");
    expect(result.data.agency).toEqual({
      name: SAMPLE_AGENCY.recipientName,
      budgetKeyColumns: [],
      sanctionLabel: null,
    });
    expect(result.data.blockers).toEqual([]);
  });

  it("usa el contrato elegido y su vista previa", async () => {
    const result = await preview({ ...DRAFT, contractId: SECOND_CONTRACT.id });

    expect(result).toMatchObject({ ok: true, data: { contractId: SECOND_CONTRACT.id } });
    if (result.ok) expect(result.data.preview.missing).toEqual(["contract.number"]);
  });

  it("toma el primer contrato si el elegido no es de esta factura", async () => {
    const result = await preview({ ...DRAFT, contractId: CONTRACT_OF_OTHER_COMPANY.id });

    expect(result).toMatchObject({ ok: true, data: { contractId: SAMPLE_CONTRACT.id } });
  });

  it("dice qué falta en la solicitud para poder generar", async () => {
    const withBudgetKey = new InMemoryCatalogRepository({
      companies: [SAMPLE_COMPANY],
      agencies: [{ ...SAMPLE_AGENCY, budgetKeyColumns: ["AÑO", "PTDA"] }],
      contracts: [SAMPLE_CONTRACT],
    });

    const incomplete = await preview({ ...DRAFT, estimate: null, budgetKey: ["2026", ""] }, withBudgetKey);
    const short = await preview({ ...DRAFT, budgetKey: ["2026"] }, withBudgetKey);
    const complete = await preview({ ...DRAFT, budgetKey: ["2026", "6141"] }, withBudgetKey);

    expect(incomplete).toMatchObject({ ok: true, data: { blockers: ["missing-estimate", "invalid-budget-key"] } });
    expect(short).toMatchObject({ ok: true, data: { blockers: ["invalid-budget-key"] } });
    expect(complete).toMatchObject({ ok: true, data: { blockers: [] } });
  });

  it("no pide estimación en una nota de crédito", async () => {
    const result = await previewInvoice(
      {
        invoice: { ...SAMPLE_INVOICE, kind: "credit-note", series: null },
        breakdown: SAMPLE_BREAKDOWN,
        draft: { ...DRAFT, estimate: null },
        hints: NO_HINTS,
      },
      catalog(),
    );

    expect(result).toMatchObject({ ok: true, data: { blockers: [], invoice: { seriesFolio: "101" } } });
  });

  it("rechaza una empresa que no está en el catálogo", async () => {
    const result = await previewInvoice(
      { invoice: { ...SAMPLE_INVOICE, issuer: { ...SAMPLE_INVOICE.issuer, rfc: "XXX" } }, breakdown: SAMPLE_BREAKDOWN, draft: DRAFT, hints: NO_HINTS },
      catalog(),
    );

    expect(result).toEqual({ ok: false, reason: "unknown-company" });
  });

  it("rechaza cuando la empresa no tiene contrato con el cliente del CFDI", async () => {
    const result = await preview(DRAFT, catalog([CONTRACT_WITH_OTHER_AGENCY, { ...SAMPLE_CONTRACT, id: "X", agencyId: "no-existe" }]));

    expect(result).toEqual({ ok: false, reason: "no-contract-for-recipient" });
  });

  describe("con lo que dice la descripción del CFDI", () => {
    const HINTS = { ...NO_HINTS, contractNumber: "ej-obra-002-2026", estimateNumber: 3 };

    function previewWithHints(hints: typeof NO_HINTS, draft: EstimateDraft = DRAFT) {
      const numbered = { ...SECOND_CONTRACT, number: "EJ-OBRA-002-2026" };
      return previewInvoice(
        { invoice: SAMPLE_INVOICE, breakdown: SAMPLE_BREAKDOWN, draft, hints },
        catalog([SAMPLE_CONTRACT, numbered]),
      );
    }

    it("elige el contrato que menciona y entrega lo detectado", async () => {
      const result = await previewWithHints(HINTS);

      expect(result).toMatchObject({ ok: true, data: { contractId: SECOND_CONTRACT.id, detected: HINTS } });
    });

    it("respeta el contrato que eligió la persona y avisa que no es el mencionado", async () => {
      const result = await previewWithHints(HINTS, { ...DRAFT, contractId: SAMPLE_CONTRACT.id });

      expect(result.ok && result.data.preview.warnings).toEqual([
        "El CFDI menciona el contrato ej-obra-002-2026, pero el elegido es EJ-OBRA-001-2026.",
      ]);
    });

    it("avisa cuando el periodo del contrato no coincide con el catálogo", async () => {
      const result = await previewWithHints({
        ...NO_HINTS,
        contractPeriod: { from: "2026-11-01", to: "2026-12-15" },
      });

      expect(result.ok && result.data.preview.warnings).toEqual([
        "El CFDI dice que el periodo del contrato es del 01 de noviembre de 2026 al 15 de diciembre de 2026; " +
          "en el catálogo es del 01 de noviembre de 2026 al 31 de diciembre de 2026.",
      ]);
    });

    it("no avisa cuando coinciden", async () => {
      const result = await previewWithHints({
        ...NO_HINTS,
        contractNumber: "EJ-OBRA-001-2026",
        contractPeriod: SAMPLE_CONTRACT.period,
      });

      expect(result.ok && result.data.preview.warnings).toEqual([]);
    });
  });
});
