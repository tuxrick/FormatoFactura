import {
  computeEstimateBreakdown,
  type EstimateBreakdown,
} from "../domain/estimate-breakdown";
import { readDescriptionHints, type DescriptionHints } from "../domain/description-hints";
import type { Invoice } from "../domain/invoice";
import type { CfdiReader, UnreadableReason } from "./ports/cfdi-reader";

export type ReadInvoiceResult =
  | { ok: true; invoice: Invoice; breakdown: EstimateBreakdown; hints: DescriptionHints }
  | { ok: false; reason: UnreadableReason };

/**
 * Use case: read the XML of a CFDI, work out its estimate breakdown and look
 * in its description for the estimate data people usually write there.
 */
export function readInvoice(xml: string, reader: CfdiReader): ReadInvoiceResult {
  const result = reader.read(xml);
  if (!result.ok) {
    return result;
  }
  return {
    ok: true,
    invoice: result.invoice,
    breakdown: computeEstimateBreakdown(result.invoice),
    hints: readDescriptionHints(result.invoice.concepts.map((concept) => concept.description).join("\n")),
  };
}
