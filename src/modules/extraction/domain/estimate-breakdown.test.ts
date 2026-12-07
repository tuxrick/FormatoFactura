import { describe, expect, it } from "vitest";
import { DEFAULT_INVOICE } from "../testing/cfdi-fixtures";
import { computeEstimateBreakdown } from "./estimate-breakdown";
import type { Invoice } from "./invoice";

function invoiceWith(overrides: Partial<Invoice>): Invoice {
  return { ...DEFAULT_INVOICE, ...overrides };
}

describe("computeEstimateBreakdown", () => {
  it("desglosa una estimación con IVA y dos retenciones", () => {
    expect(computeEstimateBreakdown(DEFAULT_INVOICE)).toEqual({
      estimateAmount: 100000000,
      transferredTaxes: 16000000,
      invoicedTotal: 116000000,
      deductions: DEFAULT_INVOICE.localWithholdings,
      totalDeductions: 3500000,
      netAmount: 112500000,
      matchesInvoiceTotal: true,
    });
  });

  it("reproduce los importes de una estimación real de obra", () => {
    const breakdown = computeEstimateBreakdown(
      invoiceWith({
        subtotal: 41535913,
        transferredTaxes: [{ tax: "002", ratePercent: 16, base: 41535913, amount: 6645746 }],
        localWithholdings: [
          { name: "1.5% SRCOP-DF", ratePercent: 1.5, amount: 623039 },
          { name: "2.0% SICV COP", ratePercent: 2, amount: 830718 },
        ],
        total: 46727902,
      }),
    );

    expect(breakdown).toMatchObject({
      invoicedTotal: 48181659,
      totalDeductions: 1453757,
      netAmount: 46727902,
      matchesInvoiceTotal: true,
    });
  });

  it("no descuenta nada cuando la factura no tiene retenciones", () => {
    const breakdown = computeEstimateBreakdown(
      invoiceWith({ localWithholdings: [], total: 116000000 }),
    );

    expect(breakdown).toMatchObject({
      deductions: [],
      totalDeductions: 0,
      netAmount: 116000000,
      matchesInvoiceTotal: true,
    });
  });

  it("no suma impuestos cuando la factura no los traslada", () => {
    const breakdown = computeEstimateBreakdown(
      invoiceWith({ transferredTaxes: [], localWithholdings: [], total: 100000000 }),
    );

    expect(breakdown).toMatchObject({
      transferredTaxes: 0,
      invoicedTotal: 100000000,
      matchesInvoiceTotal: true,
    });
  });

  it("suma varios impuestos trasladados", () => {
    const breakdown = computeEstimateBreakdown(
      invoiceWith({
        transferredTaxes: [
          { tax: "002", ratePercent: 16, base: 100000000, amount: 16000000 },
          { tax: "003", ratePercent: 8, base: 100000000, amount: 8000000 },
        ],
      }),
    );

    expect(breakdown.transferredTaxes).toBe(24000000);
  });

  it("avisa cuando el líquido no coincide con el total de la factura", () => {
    const breakdown = computeEstimateBreakdown(invoiceWith({ total: 112500001 }));

    expect(breakdown.netAmount).toBe(112500000);
    expect(breakdown.matchesInvoiceTotal).toBe(false);
  });
});
