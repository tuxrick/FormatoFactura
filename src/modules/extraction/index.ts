/**
 * Public API of the extraction module for any code: the shape of a read
 * invoice. Reading an XML is server-only, see `./server`.
 */
export type { UnreadableReason } from "./application/ports/cfdi-reader";
export type { ReadInvoiceResult } from "./application/read-invoice";
export type { DateRangeHint, DescriptionHints } from "./domain/description-hints";
export type { EstimateBreakdown } from "./domain/estimate-breakdown";
export type {
  Invoice,
  InvoiceConcept,
  InvoiceIssuer,
  InvoiceKind,
  InvoiceRecipient,
  InvoiceStamp,
  LocalWithholding,
  TransferredTax,
} from "./domain/invoice";
