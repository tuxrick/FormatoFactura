// @vitest-environment node
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FormattedInvoice } from "@/modules/formats";
import { SAMPLE_DOCUMENT } from "../testing/document-fixtures";
import { qrCodeDataUrl, ReactPdfRenderer } from "./react-pdf-renderer";

// A 1x1 transparent PNG, enough to check that logos are drawn.
const PIXEL_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

const renderer = new ReactPdfRenderer();
let directory: string;
let logoPath: string;

beforeAll(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "logo-"));
  logoPath = path.join(directory, "logo.png");
  await writeFile(logoPath, PIXEL_PNG);
});

afterAll(async () => {
  await rm(directory, { recursive: true, force: true });
});

function pdfText(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("latin1");
}

function pageCount(bytes: Uint8Array): number {
  return pdfText(bytes).match(/\/Type \/Page\b/g)?.length ?? 0;
}

async function render(overrides: Partial<FormattedInvoice> = {}) {
  return renderer.render({ ...SAMPLE_DOCUMENT, ...overrides });
}

describe("ReactPdfRenderer", () => {
  it("genera un PDF de una página con el diseño de banda", async () => {
    const bytes = await render();

    expect(pdfText(bytes.slice(0, 5))).toBe("%PDF-");
    expect(pageCount(bytes)).toBe(1);
  });

  it("genera el PDF aunque no haya datos bancarios", async () => {
    const bytes = await render({ bankLines: [] });

    expect(pageCount(bytes)).toBe(1);
  });

  it("genera el diseño clásico con logotipo", async () => {
    const bytes = await render({
      design: { ...SAMPLE_DOCUMENT.design, layout: "classic", logoPath },
    });

    expect(pageCount(bytes)).toBe(1);
    expect(pdfText(bytes)).toContain("/Subtype /Image");
  });

  it("dibuja el logotipo en el diseño de banda y la franja con el color principal si no hay otros", async () => {
    const bytes = await render({
      design: { ...SAMPLE_DOCUMENT.design, accentColors: [], logoPath },
    });

    expect(pdfText(bytes)).toContain("/Subtype /Image");
  });

  it("incluye la tabla de clave presupuestal y funciona sin serie ni folio", async () => {
    const bytes = await render({
      seriesFolio: "",
      budgetKey: { columns: ["AÑO", "PTDA"], values: ["6", "6151"] },
    });

    expect(pageCount(bytes)).toBe(1);
  });

  it("guarda el título, el autor y la aplicación en los metadatos", async () => {
    const text = pdfText(await render());

    expect(text).toContain("FACTURA FAC 101 CONSTRUCTORA EJEMPLO");
    expect(text).toContain("FormatoFactura");
  });
});

describe("qrCodeDataUrl", () => {
  it("genera el QR como imagen PNG", async () => {
    expect(await qrCodeDataUrl("https://example.com")).toMatch(/^data:image\/png;base64,/);
  });
});
