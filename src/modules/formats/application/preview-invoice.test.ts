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
    expect(result.data.unlistedContract).toBeNull();
    expect(result.data.agencies).toEqual([{ id: SAMPLE_AGENCY.id, name: SAMPLE_AGENCY.recipientName }]);
    expect(result.data.agency).toEqual({
      id: SAMPLE_AGENCY.id,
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

    const incomplete = await preview({ ...DRAFT, estimate: null, budgetKey: [["2026", ""]] }, withBudgetKey);
    const short = await preview({ ...DRAFT, budgetKey: [["2026"]] }, withBudgetKey);
    const none = await preview({ ...DRAFT, budgetKey: [] }, withBudgetKey);
    const blankRow = await preview({ ...DRAFT, budgetKey: [["2026", "6141"], ["", ""]] }, withBudgetKey);
    const complete = await preview({ ...DRAFT, budgetKey: [["2026", "6141"], ["", "6152"]] }, withBudgetKey);

    expect(incomplete).toMatchObject({ ok: true, data: { blockers: ["missing-estimate", "invalid-budget-key"] } });
    expect(short).toMatchObject({ ok: true, data: { blockers: ["invalid-budget-key"] } });
    expect(none).toMatchObject({ ok: true, data: { blockers: ["invalid-budget-key"] } });
    expect(blankRow).toMatchObject({ ok: true, data: { blockers: ["invalid-budget-key"] } });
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

  it("nombra las dependencias por su etiqueta cuando el catálogo la trae", async () => {
    const labeled = { ...SAMPLE_AGENCY, label: "GOBIERNO DE EJEMPLO · OBRAS" };
    const result = await preview(
      DRAFT,
      new InMemoryCatalogRepository({ companies: [SAMPLE_COMPANY], agencies: [labeled], contracts: [SAMPLE_CONTRACT] }),
    );

    expect(result).toMatchObject({
      ok: true,
      data: {
        contracts: [{ agencyName: "GOBIERNO DE EJEMPLO · OBRAS" }],
        agencies: [{ id: SAMPLE_AGENCY.id, name: "GOBIERNO DE EJEMPLO · OBRAS" }],
        agency: { name: "GOBIERNO DE EJEMPLO · OBRAS" },
      },
    });
    if (result.ok) {
      const recipient = result.data.preview.rows.find((row) => row.id === "recipient");
      expect(recipient?.after).toEqual([SAMPLE_AGENCY.recipientName]);
    }
  });

  describe("con un contrato que no está en el catálogo", () => {
    const UNLISTED_HINTS = {
      ...NO_HINTS,
      contractNumber: "EJ-OBRA-051-2026",
      worksDescription: "PASO PEATONAL DE EJEMPLO",
      contractPeriod: { from: "2026-08-26", to: "2026-10-09" },
    };
    const FROM_HINTS = {
      number: "EJ-OBRA-051-2026",
      agencyId: null,
      worksDescription: "PASO PEATONAL DE EJEMPLO",
      period: { from: "2026-08-26", to: "2026-10-09" },
      contractedAmount: null,
    };

    function previewUnlisted(draft: EstimateDraft = DRAFT, repository = catalog()) {
      return previewInvoice(
        { invoice: SAMPLE_INVOICE, breakdown: SAMPLE_BREAKDOWN, draft, hints: UNLISTED_HINTS },
        repository,
      );
    }

    it("no cambia el contrato que menciona el CFDI por otro: lo toma del CFDI y pide la dependencia", async () => {
      const result = await previewUnlisted();

      expect(result).toMatchObject({
        ok: true,
        data: {
          contractId: null,
          unlistedContract: FROM_HINTS,
          agency: { id: null, name: SAMPLE_INVOICE.recipient.name, budgetKeyColumns: [] },
          blockers: ["missing-agency"],
        },
      });
      expect(result.ok && result.data.preview.warnings).toEqual([]);
    });

    it("usa la dependencia elegida y lo descrito, sin bloqueos cuando está completo", async () => {
      const result = await previewUnlisted({
        ...DRAFT,
        unlistedContract: { ...FROM_HINTS, agencyId: SAMPLE_AGENCY.id, contractedAmount: 125050 },
      });

      expect(result).toMatchObject({
        ok: true,
        data: { contractId: null, agency: { id: SAMPLE_AGENCY.id, name: SAMPLE_AGENCY.recipientName }, blockers: [] },
      });
      if (!result.ok) return;
      const description = result.data.preview.rows.find((row) => row.id === "description");
      expect(description?.after).toEqual(
        expect.arrayContaining([
          "PASO PEATONAL DE EJEMPLO",
          "PERIODO DEL CONTRATO: DEL 26 DE AGOSTO DE 2026 AL 09 DE OCTUBRE DE 2026",
          "IMPORTE CONTRATADO CON I.V.A.: $1,250.50",
        ]),
      );
    });

    it("pide número, obra y periodo cuando faltan, y no acepta una dependencia de otro cliente", async () => {
      const result = await previewUnlisted({
        ...DRAFT,
        unlistedContract: { ...FROM_HINTS, agencyId: OTHER_AGENCY.id, worksDescription: null, period: null },
      });

      expect(result).toMatchObject({ ok: true, data: { blockers: ["missing-agency", "incomplete-contract"] } });
    });

    it("lo toma del CFDI aunque la empresa no tenga contratos con ese cliente", async () => {
      const result = await previewUnlisted(DRAFT, catalog([CONTRACT_WITH_OTHER_AGENCY]));

      expect(result).toMatchObject({ ok: true, data: { contracts: [], contractId: null, unlistedContract: FROM_HINTS } });
    });

    it("sin contratos ni número en el CFDI, deja el contrato por describir", async () => {
      const result = await previewInvoice(
        { invoice: SAMPLE_INVOICE, breakdown: SAMPLE_BREAKDOWN, draft: DRAFT, hints: NO_HINTS },
        catalog([]),
      );

      expect(result).toMatchObject({
        ok: true,
        data: {
          unlistedContract: { number: null, agencyId: null, worksDescription: null, period: null },
          blockers: ["missing-agency", "incomplete-contract"],
        },
      });
    });

    it("permite volver a un contrato del catálogo", async () => {
      const result = await previewUnlisted({ ...DRAFT, contractId: SAMPLE_CONTRACT.id });

      expect(result).toMatchObject({ ok: true, data: { contractId: SAMPLE_CONTRACT.id, unlistedContract: null } });
    });
  });

  describe("con lo que dice la descripción del CFDI", () => {
    const HINTS = { ...NO_HINTS, contractNumber: "ej-obra-002-2026", estimateNumber: "3" };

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
