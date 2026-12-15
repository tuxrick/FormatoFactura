// @vitest-environment node
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createInvoiceDocument,
  documentHandlers,
  inspectInvoiceDocument,
  previewInvoiceDocument,
  renderInvoiceFromCommandLine,
} from "./server";
import { catalogFolder } from "@/modules/formats/server";

const EXAMPLE_FOLDER = path.resolve("catalog.example");
const EXAMPLE = catalogFolder(EXAMPLE_FOLDER);
const XML = path.join(EXAMPLE_FOLDER, "invoices", "sample-invoice.xml");
const REQUEST = path.join(EXAMPLE_FOLDER, "requests", "sample-estimate.json");

let output: string;

beforeEach(async () => {
  output = await mkdtemp(path.join(tmpdir(), "documents-"));
});

afterEach(async () => {
  await rm(output, { recursive: true, force: true });
});

const SAMPLE_REQUEST = {
  contractId: "EJ-OBRA-001-2026",
  unlistedContract: null,
  estimate: { number: "1", period: { from: "2026-11-01", to: "2026-11-15" } },
  billedFront: null,
  sanctionAmount: 0,
  budgetKey: [],
  supplements: {},
};

describe("createInvoiceDocument", () => {
  it("genera el PDF del CFDI de ejemplo con el catálogo de ejemplo", async () => {
    const xml = await readFile(XML, "utf8");
    const request = SAMPLE_REQUEST;

    const result = await createInvoiceDocument(xml, request, EXAMPLE);

    expect(result).toMatchObject({ ok: true, fileName: "CEJ010101AAA_FAC-101.pdf", warnings: [], missing: [] });
  });
});

describe("inspectInvoiceDocument", () => {
  it("revisa el CFDI de ejemplo sin generar el PDF", async () => {
    const xml = await readFile(XML, "utf8");

    const result = await inspectInvoiceDocument(xml, SAMPLE_REQUEST, EXAMPLE);

    expect(result).toEqual({ ok: true, missing: [], warnings: [] });
  });
});

describe("renderInvoiceFromCommandLine", () => {
  it("escribe el PDF en la carpeta de salida", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const target = path.join(output, "pdfs");

    const code = await renderInvoiceFromCommandLine([
      "--xml", XML, "--request", REQUEST, "--catalog", EXAMPLE_FOLDER, "--out", target,
    ]);

    expect(code).toBe(0);
    expect(await readdir(target)).toEqual(["CEJ010101AAA_FAC-101.pdf"]);
    expect(console.log).toHaveBeenCalledWith(`PDF generado: ${path.join(target, "CEJ010101AAA_FAC-101.pdf")}`);
  });

  it("informa los errores por la salida de error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    const code = await renderInvoiceFromCommandLine([]);

    expect(code).toBe(1);
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining("Uso: npm run document:render"));
  });
});

describe("previewInvoiceDocument", () => {
  it("muestra la vista previa del CFDI de ejemplo", async () => {
    const xml = await readFile(XML, "utf8");

    const result = await previewInvoiceDocument(xml, { ...SAMPLE_REQUEST, contractId: null }, EXAMPLE);

    expect(result).toMatchObject({ ok: true, data: { contractId: "EJ-OBRA-001-2026", blockers: [] } });
  });
});

describe("documentHandlers", () => {
  it("usa el catálogo configurado para la vista previa y el PDF", async () => {
    vi.stubEnv("CATALOG_DIR", EXAMPLE_FOLDER);
    const xml = await readFile(XML, "utf8");
    const body = JSON.stringify({ xml, request: { ...SAMPLE_REQUEST, sanctionAmount: "0" } });

    const preview = await documentHandlers.preview(new Request("http://localhost", { method: "POST", body }));
    const pdf = await documentHandlers.generate(new Request("http://localhost", { method: "POST", body }));

    expect(preview.status).toBe(200);
    expect(pdf.status).toBe(200);
  });

  it("explica que falta el catálogo en vez de fallar sin mensaje", async () => {
    vi.stubEnv("CATALOG_DIR", path.join(tmpdir(), "no-existe-el-catalogo"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const xml = await readFile(XML, "utf8");
    const body = JSON.stringify({ xml, request: { ...SAMPLE_REQUEST, sanctionAmount: "0" } });

    const response = await documentHandlers.preview(new Request("http://localhost", { method: "POST", body }));

    expect(response.status).toBe(503);
    expect((await response.json()).error).toMatch(/catálogo de empresas no está disponible/);
    expect(console.error).toHaveBeenCalled();
  });
});
