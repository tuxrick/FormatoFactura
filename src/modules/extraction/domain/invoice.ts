import type { Cents } from "@/shared/lib/money";

/**
 * An invoice as the tax authority certified it (CFDI). Every amount is in
 * cents. Codes (payment form, tax regime, CFDI use) are kept as issued; their
 * descriptions belong to whoever prints them.
 */
export type InvoiceKind = "income" | "credit-note";

export interface InvoiceIssuer {
  rfc: string;
  name: string;
  taxRegime: string;
}

export interface InvoiceRecipient {
  rfc: string;
  name: string;
  postalCode: string;
  taxRegime: string;
  cfdiUse: string;
}

export interface InvoiceConcept {
  productCode: string;
  unitCode: string;
  quantity: string;
  description: string;
  unitPrice: Cents;
  amount: Cents;
}

/** A federal tax charged on top of the subtotal, such as VAT. */
export interface TransferredTax {
  /** SAT tax code: "002" is VAT. */
  tax: string;
  ratePercent: number;
  base: Cents;
  amount: Cents;
}

/** A local deduction withheld by the paying agency, such as "2.0% SICV COP". */
export interface LocalWithholding {
  name: string;
  ratePercent: number;
  amount: Cents;
}

/** Proof that the invoice was certified. */
export interface InvoiceStamp {
  issuerCertificateNumber: string;
  satCertificateNumber: string;
  certificationProviderRfc: string;
  cfdiSeal: string;
  satSeal: string;
  /** Original chain of the stamp complement, as printed on the invoice. */
  originalChain: string;
}

export interface Invoice {
  /** Fiscal folio, always lowercase. */
  uuid: string;
  series: string | null;
  folio: string | null;
  kind: InvoiceKind;
  /** Local date and time as issued, e.g. "2026-12-02T13:43:07". */
  issuedAt: string;
  stampedAt: string;
  currency: string;
  paymentForm: string | null;
  paymentMethod: string | null;
  expeditionPostalCode: string;
  issuer: InvoiceIssuer;
  recipient: InvoiceRecipient;
  concepts: InvoiceConcept[];
  subtotal: Cents;
  /** The CFDI discount; on an estimate, the advance amortized. Zero when there is none. */
  discount: Cents;
  transferredTaxes: TransferredTax[];
  localWithholdings: LocalWithholding[];
  total: Cents;
  /** Fiscal folios of the invoices this one refers to (credit notes). */
  relatedUuids: string[];
  stamp: InvoiceStamp;
}
