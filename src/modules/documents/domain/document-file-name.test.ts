import { describe, expect, it } from "vitest";
import type { Invoice } from "@/modules/extraction";
import { documentFileName } from "./document-file-name";

function invoice(series: string | null, folio: string | null): Invoice {
  return {
    uuid: "11111111-2222-3333-4444-555555555555",
    series,
    folio,
    issuer: { rfc: "CEJ010101AAA", name: "X", taxRegime: "601" },
  } as Invoice;
}

describe("documentFileName", () => {
  it("usa el RFC del emisor con la serie y el folio", () => {
    expect(documentFileName(invoice("FA", "18"))).toBe("CEJ010101AAA_FA-18.pdf");
  });

  it("usa el folio fiscal cuando no hay serie ni folio", () => {
    expect(documentFileName(invoice(null, null))).toBe(
      "CEJ010101AAA_11111111-2222-3333-4444-555555555555.pdf",
    );
  });

  it("usa solo el folio cuando no hay serie", () => {
    expect(documentFileName(invoice(null, "279"))).toBe("CEJ010101AAA_279.pdf");
  });

  it("reemplaza caracteres que no son seguros en un nombre de archivo", () => {
    expect(documentFileName(invoice("A/B", "1 2"))).toBe("CEJ010101AAA_A-B-1-2.pdf");
  });
});
