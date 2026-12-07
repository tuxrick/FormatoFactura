// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readInvoiceFromXml } from "./server";
import { buildCfdiXml, DEFAULT_INVOICE } from "./testing/cfdi-fixtures";

describe("readInvoiceFromXml", () => {
  it("lee un CFDI real de principio a fin, con su desglose", () => {
    const result = readInvoiceFromXml(buildCfdiXml());

    expect(result).toMatchObject({
      ok: true,
      invoice: DEFAULT_INVOICE,
      breakdown: { invoicedTotal: 116000000, netAmount: 112500000, matchesInvoiceTotal: true },
    });
  });

  it("informa el motivo cuando el documento no es un CFDI", () => {
    expect(readInvoiceFromXml("<nomina />")).toEqual({ ok: false, reason: "not-cfdi" });
  });
});
