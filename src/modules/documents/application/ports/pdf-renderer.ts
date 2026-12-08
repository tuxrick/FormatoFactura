import type { FormattedInvoice } from "@/modules/formats";

/** Lays a formatted invoice out on paper and returns the PDF bytes. */
export interface PdfRenderer {
  render(document: FormattedInvoice): Promise<Uint8Array>;
}
