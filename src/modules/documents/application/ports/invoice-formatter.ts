import type {
  FormatInvoiceInput,
  FormatInvoiceResult,
  PreviewInvoiceInput,
  PreviewInvoiceResult,
} from "@/modules/formats";

/** Applies the issuing company's design and the agency's rules. */
export interface InvoiceFormatter {
  format(input: FormatInvoiceInput): Promise<FormatInvoiceResult>;
  /** How the invoice will look, even when the request is still incomplete. */
  preview(input: PreviewInvoiceInput): Promise<PreviewInvoiceResult>;
}
