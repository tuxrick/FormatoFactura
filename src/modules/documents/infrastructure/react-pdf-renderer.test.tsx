// @vitest-environment node
import { describe, expect, it } from "vitest";
import { LAYOUT_NAMES, type FormattedInvoice } from "@/modules/formats";
import { SAMPLE_DOCUMENT } from "../testing/document-fixtures";
import { qrCodeDataUrl, ReactPdfRenderer } from "./react-pdf-renderer";
import { budgetKeyColumnWidths } from "./react-pdf/InvoicePdf";

// A 1x1 transparent PNG, enough to check that logos are drawn.
const PIXEL_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

const renderer = new ReactPdfRenderer();
const logo = { format: "png" as const, data: new Uint8Array(PIXEL_PNG) };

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
      design: { ...SAMPLE_DOCUMENT.design, layout: "classic", logo },
    });

    expect(pageCount(bytes)).toBe(1);
    expect(pdfText(bytes)).toContain("/Subtype /Image");
  });

  it.each(LAYOUT_NAMES)(
    "genera el diseño %s en una página, con y sin logotipo",
    async (layout) => {
      const withLogo = await render({
        design: { ...SAMPLE_DOCUMENT.design, layout, logo },
      });
      const withoutLogo = await render({
        design: {
          ...SAMPLE_DOCUMENT.design,
          layout,
          accentColors: [],
          logo: null,
        },
      });

      expect(pageCount(withLogo)).toBe(1);
      expect(pdfText(withLogo)).toContain("/Subtype /Image");
      expect(pageCount(withoutLogo)).toBe(1);
    },
  );

  it("cada diseño se distingue por algo más que el encabezado", async () => {
    const { LAYOUT_TOKENS } = await import("./react-pdf/theme");
    const bodies = LAYOUT_NAMES.filter((name) => name !== "classic").map(
      (name) => {
        const {
          font,
          sectionTitle,
          descriptionBox,
          amountsBox,
          totalRow,
          labelColor,
        } = LAYOUT_TOKENS[name];
        return JSON.stringify([
          font,
          sectionTitle,
          descriptionBox,
          amountsBox,
          totalRow,
          labelColor,
        ]);
      },
    );

    expect(new Set(bodies).size).toBe(bodies.length);
  });

  it("dibuja el logotipo en el diseño de banda y la franja con el color principal si no hay otros", async () => {
    const bytes = await render({
      design: { ...SAMPLE_DOCUMENT.design, accentColors: [], logo },
    });

    expect(pdfText(bytes)).toContain("/Subtype /Image");
  });

  it("incluye la tabla de clave presupuestal de varios renglones y funciona sin serie ni folio", async () => {
    const bytes = await render({
      seriesFolio: "",
      budgetKey: {
        columns: ["AÑO", "PTDA"],
        rows: [
          ["6", "6151"],
          ["", "6152"],
        ],
      },
    });

    expect(pageCount(bytes)).toBe(1);
  });

  it("da más ancho a las columnas de la clave presupuestal con textos largos, con un tope", () => {
    expect(
      budgetKeyColumnWidths(
        ["AÑO", "NOMBRE DEL PROYECTO"],
        [
          ["2026", "X".repeat(30)],
          ["", "X".repeat(200)],
        ],
      ),
    ).toEqual([1, 4]);
    expect(budgetKeyColumnWidths(["NOMBRE DEL PROYECTO"], [["OBRA"]])).toEqual([
      "NOMBRE DEL PROYECTO".length / 12,
    ]);
    expect(
      budgetKeyColumnWidths(["SUFICIENCIA"], [["EJ-OBRAS-089-2026"]]),
    ).toEqual(["EJ-OBRAS-089-2026".length / 8]);
  });

  it("guarda el título, el autor y la aplicación en los metadatos", async () => {
    const text = pdfText(await render());

    expect(text).toContain("FACTURA FAC 101 CONSTRUCTORA EJEMPLO");
    expect(text).toContain("FormatoFactura");
  });
});

describe("qrCodeDataUrl", () => {
  it("genera el QR como imagen PNG", async () => {
    expect(await qrCodeDataUrl("https://example.com")).toMatch(
      /^data:image\/png;base64,/,
    );
  });
});
