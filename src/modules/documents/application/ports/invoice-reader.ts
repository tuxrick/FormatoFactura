import type { ReadInvoiceResult } from "@/modules/extraction";

/** Reads a CFDI XML into an invoice and its estimate breakdown. */
export interface InvoiceReader {
  read(xml: string): ReadInvoiceResult;
}
