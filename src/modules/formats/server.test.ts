// @vitest-environment node
import path from "node:path";
import { describe, expect, it } from "vitest";
import { catalogDirectory, formatInvoice, previewInvoice } from "./server";
import { SAMPLE_REQUEST } from "./testing/catalog-fixtures";
import { NO_HINTS, SAMPLE_BREAKDOWN, SAMPLE_INVOICE } from "./testing/invoice-fixtures";

describe("catalogDirectory", () => {
  it("usa .catalog del proyecto si no se configura otra carpeta", () => {
    expect(catalogDirectory({})).toBe(path.resolve(".catalog"));
  });

  it("usa CATALOG_DIR cuando está definida", () => {
    expect(catalogDirectory({ CATALOG_DIR: "/datos/catalogo" })).toBe("/datos/catalogo");
  });
});

describe("formatInvoice", () => {
  it("da formato con el catálogo de la carpeta indicada", async () => {
    const result = await formatInvoice(
      { invoice: SAMPLE_INVOICE, breakdown: SAMPLE_BREAKDOWN, request: SAMPLE_REQUEST },
      path.resolve("catalog.example"),
    );

    expect(result).toMatchObject({
      ok: true,
      document: { title: "FACTURA", issuer: { name: "CONSTRUCTORA EJEMPLO" } },
    });
  });
});

describe("previewInvoice", () => {
  it("muestra la vista previa con el catálogo de la carpeta indicada", async () => {
    const result = await previewInvoice(
      { invoice: SAMPLE_INVOICE, breakdown: SAMPLE_BREAKDOWN, draft: { ...SAMPLE_REQUEST, contractId: null }, hints: NO_HINTS },
      path.resolve("catalog.example"),
    );

    expect(result).toMatchObject({ ok: true, data: { contractId: "EJ-OBRA-001-2026", blockers: [] } });
  });
});
