import type { DescriptionHints } from "@/modules/extraction";
import type { InvoicePreviewData, Supplements } from "@/modules/formats";
import type { RequestPayload } from "../application/ports/document-service";

/** What the person types on the review screen, as typed. */
export interface ReviewForm {
  contractId: string | null;
  estimateNumber: string;
  periodFrom: string;
  periodTo: string;
  billedFront: string;
  sanctionAmount: string;
  budgetKey: string[];
  supplements: Supplements;
}

export const EMPTY_REVIEW_FORM: ReviewForm = {
  contractId: null,
  estimateNumber: "",
  periodFrom: "",
  periodTo: "",
  billedFront: "",
  sanctionAmount: "",
  budgetKey: [],
  supplements: {},
};

function supplementsOf(form: ReviewForm): Supplements {
  const entries = Object.entries(form.supplements)
    .map(([field, value]) => [field, value?.trim() ?? ""])
    .filter(([, value]) => value !== "");
  return Object.fromEntries(entries);
}

/** Turns the typed form into the request the server checks. Blank means "not given". */
export function toRequestPayload(form: ReviewForm): RequestPayload {
  const estimateNumber = form.estimateNumber.trim();
  const period = form.periodFrom && form.periodTo ? { from: form.periodFrom, to: form.periodTo } : null;
  return {
    contractId: form.contractId,
    estimate: estimateNumber === "" ? null : { number: Number(estimateNumber), period },
    billedFront: form.billedFront.trim() || null,
    sanctionAmount: form.sanctionAmount.trim() || "0",
    budgetKey: form.budgetKey.map((value) => value.trim()),
    supplements: supplementsOf(form),
  };
}

/** Keeps the form in step with what the server resolved: contract and budget key columns. */
export function alignWithPreview(form: ReviewForm, data: InvoicePreviewData): ReviewForm {
  const columns = data.agency.budgetKeyColumns.length;
  return {
    ...form,
    contractId: data.contractId,
    budgetKey: Array.from({ length: columns }, (_, index) => form.budgetKey[index] ?? ""),
  };
}

/**
 * Fills the blanks with what the CFDI's description says. Only blanks: what a
 * person typed always wins. A billed front is filled in only when the
 * description names a single place.
 */
export function prefillFromDetected(form: ReviewForm, detected: DescriptionHints): ReviewForm {
  const period = detected.estimatePeriod;
  return {
    ...form,
    estimateNumber: form.estimateNumber || (detected.estimateNumber?.toString() ?? ""),
    periodFrom: form.periodFrom || (period?.from ?? ""),
    periodTo: form.periodTo || (period?.to ?? ""),
    billedFront: form.billedFront || (detected.workFronts.length === 1 ? detected.workFronts[0] : ""),
  };
}
