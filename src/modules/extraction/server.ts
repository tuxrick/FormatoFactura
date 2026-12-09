/**
 * Public API of the extraction module for server code, and its composition
 * root: the only place that picks the CfdiReader adapter.
 */
import { readInvoice, type ReadInvoiceResult } from "./application/read-invoice";
import { XmlCfdiReader } from "./infrastructure/xml-cfdi-reader";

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

const cfdiReader = new XmlCfdiReader();

/** Reads the XML of a CFDI 4.0 invoice or credit note. */
export function readInvoiceFromXml(xml: string): ReadInvoiceResult {
  return readInvoice(xml, cfdiReader);
}
