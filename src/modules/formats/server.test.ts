// @vitest-environment node
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { blobCredentials, catalogFolder, catalogSource, formatInvoice, previewInvoice, uploadCatalogFromCommandLine } from "./server";
import { SAMPLE_REQUEST } from "./testing/catalog-fixtures";
import { NO_HINTS, SAMPLE_BREAKDOWN, SAMPLE_INVOICE } from "./testing/invoice-fixtures";

const EXAMPLE = catalogFolder("catalog.example");

describe("catalogSource", () => {
  it("usa .catalog del proyecto si no se configura nada", () => {
    expect(catalogSource({})).toEqual({ kind: "directory", path: path.resolve(".catalog") });
  });

  it("usa el almacén privado de Blob cuando hay token", () => {
    expect(catalogSource({ BLOB_READ_WRITE_TOKEN: "token" })).toEqual({ kind: "blob", credentials: { token: "token" } });
  });

  it("prefiere CATALOG_DIR aunque haya token", () => {
    expect(catalogSource({ CATALOG_DIR: "/datos/catalogo", BLOB_READ_WRITE_TOKEN: "token" })).toEqual({
      kind: "directory",
      path: "/datos/catalogo",
    });
  });
});

describe("blobCredentials", () => {
  it("prefiere el token OIDC con el id del almacén, como lo trae vercel env pull", () => {
    expect(
      blobCredentials({ VERCEL_OIDC_TOKEN: "oidc", BLOB_STORE_ID: "store_1", BLOB_READ_WRITE_TOKEN: "[SENSITIVE]" }),
    ).toEqual({ oidcToken: "oidc", storeId: "store_1" });
  });

  it("usa el token de lectura y escritura si falta el OIDC o el id del almacén", () => {
    expect(blobCredentials({ VERCEL_OIDC_TOKEN: "oidc", BLOB_READ_WRITE_TOKEN: "token" })).toEqual({ token: "token" });
    expect(blobCredentials({ BLOB_STORE_ID: "store_1", BLOB_READ_WRITE_TOKEN: "token" })).toEqual({ token: "token" });
  });

  it("no da credenciales si no hay ninguna", () => {
    expect(blobCredentials({})).toBeUndefined();
  });
});

describe("formatInvoice", () => {
  it("da formato con el catálogo de la carpeta indicada", async () => {
    const result = await formatInvoice(
      { invoice: SAMPLE_INVOICE, breakdown: SAMPLE_BREAKDOWN, request: SAMPLE_REQUEST },
      EXAMPLE,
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
      EXAMPLE,
    );

    expect(result).toMatchObject({ ok: true, data: { contractId: "EJ-OBRA-001-2026", blockers: [] } });
  });

  it("lee del almacén de Blob cuando la fuente es Blob", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("sin red"));

    await expect(
      previewInvoice(
        { invoice: SAMPLE_INVOICE, breakdown: SAMPLE_BREAKDOWN, draft: { ...SAMPLE_REQUEST, contractId: null }, hints: NO_HINTS },
        { kind: "blob", credentials: { token: "vercel_blob_rw_store_secret" } },
      ),
    ).rejects.toThrow(/Vercel Blob/);
    fetchSpy.mockRestore();
  });
});

describe("uploadCatalogFromCommandLine", () => {
  it("pide las credenciales antes de intentar subir", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(await uploadCatalogFromCommandLine(["--from", "catalog.example"], {})).toBe(1);
    expect(error.mock.calls[0][0]).toContain("Faltan las credenciales");
    error.mockRestore();
  });
});
