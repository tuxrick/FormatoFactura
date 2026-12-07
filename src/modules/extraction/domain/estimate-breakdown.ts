import type { Cents } from "@/shared/lib/money";
import type { Invoice, LocalWithholding } from "./invoice";

/**
 * The amounts a public-works agency asks to see on an estimate invoice.
 *
 * Note the vocabulary: what agencies label "subtotal" or "total facturado" is
 * the estimate plus VAT (`invoicedTotal`), not the CFDI subtotal.
 */
export interface EstimateBreakdown {
  /** Value of the work estimated, before taxes (the CFDI subtotal). */
  estimateAmount: Cents;
  /** Taxes charged on top, in practice the 16 % VAT. */
  transferredTaxes: Cents;
  /** Estimate plus taxes: the amount the description says was received. */
  invoicedTotal: Cents;
  deductions: LocalWithholding[];
  totalDeductions: Cents;
  /** What the agency actually pays: invoiced total minus deductions. */
  netAmount: Cents;
  /** False when the net amount differs from the total the invoice certifies. */
  matchesInvoiceTotal: boolean;
}

function sum(amounts: Cents[]): Cents {
  return amounts.reduce((total, amount) => total + amount, 0);
}

export function computeEstimateBreakdown(invoice: Invoice): EstimateBreakdown {
  const transferredTaxes = sum(invoice.transferredTaxes.map((tax) => tax.amount));
  const invoicedTotal = invoice.subtotal + transferredTaxes;
  const totalDeductions = sum(invoice.localWithholdings.map((withholding) => withholding.amount));
  const netAmount = invoicedTotal - totalDeductions;

  return {
    estimateAmount: invoice.subtotal,
    transferredTaxes,
    invoicedTotal,
    deductions: invoice.localWithholdings,
    totalDeductions,
    netAmount,
    matchesInvoiceTotal: netAmount === invoice.total,
  };
}
