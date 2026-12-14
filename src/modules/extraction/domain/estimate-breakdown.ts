import type { Cents } from "@/shared/lib/money";
import type { Invoice, LocalWithholding, TransferredTax } from "./invoice";

/**
 * The advance paid when the contract started, amortized from this estimate.
 * The CFDI records it as its discount and charges taxes only on what is left.
 */
export interface AdvanceAmortization {
  amount: Cents;
  /** Taxes on the amortized amount, rate by rate. */
  taxes: TransferredTax[];
  /** Amount plus its taxes. */
  total: Cents;
}

/**
 * The amounts a public-works agency asks to see on an estimate invoice.
 *
 * Note the vocabulary: what agencies label "subtotal" or "total facturado" is
 * the estimate plus VAT (`invoicedTotal`), not the CFDI subtotal.
 */
export interface EstimateBreakdown {
  /** Value of the work estimated, before taxes (the CFDI subtotal). */
  estimateAmount: Cents;
  /** Taxes on the whole estimate, before any advance is amortized. */
  estimateTaxes: TransferredTax[];
  /** Sum of `estimateTaxes`. */
  transferredTaxes: Cents;
  /** Estimate plus its taxes. */
  estimateTotal: Cents;
  /** Null when the CFDI has no discount. */
  advanceAmortization: AdvanceAmortization | null;
  /** Estimate total minus the advance amortized: the amount the description says was received. */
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

function taxOn(base: Cents, tax: TransferredTax): TransferredTax {
  return { ...tax, base, amount: Math.round((base * tax.ratePercent) / 100) };
}

function advanceAmortization(invoice: Invoice): AdvanceAmortization | null {
  if (invoice.discount <= 0) return null;
  const taxes = invoice.transferredTaxes.map((tax) => taxOn(invoice.discount, tax));
  return { amount: invoice.discount, taxes, total: invoice.discount + sum(taxes.map((tax) => tax.amount)) };
}

export function computeEstimateBreakdown(invoice: Invoice): EstimateBreakdown {
  const amortization = advanceAmortization(invoice);
  // The CFDI taxes only what is left after the discount; the taxes on the
  // amortized advance are added back so the estimate shows them whole.
  const estimateTaxes = invoice.transferredTaxes.map((tax, index) => {
    const amortized = amortization?.taxes[index];
    return amortized ? { ...tax, base: tax.base + amortized.base, amount: tax.amount + amortized.amount } : tax;
  });
  const transferredTaxes = sum(estimateTaxes.map((tax) => tax.amount));
  const estimateTotal = invoice.subtotal + transferredTaxes;
  const invoicedTotal = estimateTotal - (amortization?.total ?? 0);
  const totalDeductions = sum(invoice.localWithholdings.map((withholding) => withholding.amount));
  const netAmount = invoicedTotal - totalDeductions;

  return {
    estimateAmount: invoice.subtotal,
    estimateTaxes,
    transferredTaxes,
    estimateTotal,
    advanceAmortization: amortization,
    invoicedTotal,
    deductions: invoice.localWithholdings,
    totalDeductions,
    netAmount,
    matchesInvoiceTotal: netAmount === invoice.total,
  };
}
