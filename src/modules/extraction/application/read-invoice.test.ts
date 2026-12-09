import { describe, expect, it, vi } from "vitest";
import { readDescriptionHints } from "../domain/description-hints";
import { computeEstimateBreakdown } from "../domain/estimate-breakdown";
import { DEFAULT_INVOICE } from "../testing/cfdi-fixtures";
import type { CfdiReader, ReadCfdiResult } from "./ports/cfdi-reader";
import { readInvoice } from "./read-invoice";

function readerReturning(result: ReadCfdiResult): CfdiReader & { read: ReturnType<typeof vi.fn> } {
  return { read: vi.fn(() => result) };
}

describe("readInvoice", () => {
  it("entrega el XML al lector", () => {
    const reader = readerReturning({ ok: true, invoice: DEFAULT_INVOICE });

    readInvoice("<xml />", reader);

    expect(reader.read).toHaveBeenCalledExactlyOnceWith("<xml />");
  });

  it("devuelve la factura con su desglose y lo que dice su descripción", () => {
    const reader = readerReturning({ ok: true, invoice: DEFAULT_INVOICE });

    expect(readInvoice("<xml />", reader)).toEqual({
      ok: true,
      invoice: DEFAULT_INVOICE,
      breakdown: computeEstimateBreakdown(DEFAULT_INVOICE),
      hints: readDescriptionHints(DEFAULT_INVOICE.concepts.map((concept) => concept.description).join("\n")),
    });
  });

  it.each(["malformed-xml", "not-cfdi", "unsupported-version", "not-stamped"] as const)(
    "devuelve el motivo %s cuando el documento no se puede leer",
    (reason) => {
      const reader = readerReturning({ ok: false, reason });

      expect(readInvoice("<xml />", reader)).toEqual({ ok: false, reason });
    },
  );
});
