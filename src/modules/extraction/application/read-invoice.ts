import {
  computeEstimateBreakdown,
  type EstimateBreakdown,
} from "../domain/estimate-breakdown";
import type { Invoice } from "../domain/invoice";
import type { CfdiReader, UnreadableReason } from "./ports/cfdi-reader";

export type ReadInvoiceResult =
  | { ok: true; invoice: Invoice; breakdown: EstimateBreakdown }
  | { ok: false; reason: UnreadableReason };

/** Use case: read the XML of a CFDI and work out its estimate breakdown. */
export function readInvoice(xml: string, reader: CfdiReader): ReadInvoiceResult {
  const result = reader.read(xml);
  if (!result.ok) {
    return result;
  }
  return {
    ok: true,
    invoice: result.invoice,
    breakdown: computeEstimateBreakdown(result.invoice),
  };
}
