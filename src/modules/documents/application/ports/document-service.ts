import type { CompletableField, InvoicePreviewData, Supplements } from "@/modules/formats";

/** A contract outside the catalog as typed so far; blank parts are null. */
export interface UnlistedContractPayload {
  number: string | null;
  agencyId: string | null;
  worksDescription: string | null;
  period: { from: string; to: string } | null;
  /** Decimal text, e.g. "1250.50". */
  contractedAmount: string | null;
}

/** The request as the browser sends it: amounts as text, the contract maybe not chosen yet. */
export interface RequestPayload {
  /** A catalog contract; null when `unlistedContract` describes the one billed. */
  contractId: string | null;
  unlistedContract: UnlistedContractPayload | null;
  estimate: { number: string; period: { from: string; to: string } | null } | null;
  billedFront: string | null;
  /** Decimal text, e.g. "1250.50". */
  sanctionAmount: string;
  budgetKey: string[][];
  supplements: Supplements;
}

export interface ServiceFailure {
  ok: false;
  error: string;
  /** Field by field, when the data sent was invalid. */
  problems: string[];
}

export type PreviewResponse = { ok: true; data: InvoicePreviewData } | ServiceFailure;

export type GenerateResponse =
  | { ok: true; fileName: string; content: Blob; missing: CompletableField[] }
  | ServiceFailure;

/** Browser side of the module: asks the server for a preview or the PDF. */
export interface DocumentService {
  preview(xml: string, payload: RequestPayload): Promise<PreviewResponse>;
  generate(xml: string, payload: RequestPayload): Promise<GenerateResponse>;
}
