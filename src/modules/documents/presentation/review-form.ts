import type { DescriptionHints } from "@/modules/extraction";
import type { InvoicePreviewData, Supplements, UnlistedContractDraft } from "@/modules/formats";
import type { RequestPayload, UnlistedContractPayload } from "../application/ports/document-service";

/** A contract outside the catalog, as typed. */
export interface UnlistedContractForm {
  number: string;
  agencyId: string;
  worksDescription: string;
  periodFrom: string;
  periodTo: string;
  contractedAmount: string;
}

/** What the person types on the review screen, as typed. */
export interface ReviewForm {
  contractId: string | null;
  /** Set while the invoice bills a contract that is not in the catalog. */
  unlisted: UnlistedContractForm | null;
  estimateNumber: string;
  periodFrom: string;
  periodTo: string;
  billedFront: string;
  sanctionAmount: string;
  /** Rows of the budget key, each one cell per column of the agency. */
  budgetKey: string[][];
  supplements: Supplements;
}

export const EMPTY_REVIEW_FORM: ReviewForm = {
  contractId: null,
  unlisted: null,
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

function rangeOf(from: string, to: string): { from: string; to: string } | null {
  return from && to ? { from, to } : null;
}

function unlistedPayload(form: UnlistedContractForm): UnlistedContractPayload {
  const blankAsNull = (value: string) => value.trim() || null;
  return {
    number: blankAsNull(form.number),
    agencyId: blankAsNull(form.agencyId),
    worksDescription: blankAsNull(form.worksDescription),
    period: rangeOf(form.periodFrom, form.periodTo),
    contractedAmount: blankAsNull(form.contractedAmount),
  };
}

/** Turns the typed form into the request the server checks. Blank means "not given". */
export function toRequestPayload(form: ReviewForm): RequestPayload {
  const estimateNumber = form.estimateNumber.trim();
  const period = rangeOf(form.periodFrom, form.periodTo);
  return {
    contractId: form.unlisted ? null : form.contractId,
    unlistedContract: form.unlisted ? unlistedPayload(form.unlisted) : null,
    estimate: estimateNumber === "" ? null : { number: estimateNumber, period },
    billedFront: form.billedFront.trim() || null,
    sanctionAmount: form.sanctionAmount.trim() || "0",
    // A row left blank is a row added and never filled: it is not sent.
    budgetKey: form.budgetKey
      .map((row) => row.map((value) => value.trim()))
      .filter((row) => row.some((value) => value !== "")),
    supplements: supplementsOf(form),
  };
}

/** An unlisted contract as the form shows it; the amount as decimal text. */
export function unlistedForm(draft: UnlistedContractDraft): UnlistedContractForm {
  return {
    number: draft.number ?? "",
    agencyId: draft.agencyId ?? "",
    worksDescription: draft.worksDescription ?? "",
    periodFrom: draft.period?.from ?? "",
    periodTo: draft.period?.to ?? "",
    contractedAmount: draft.contractedAmount === null ? "" : (draft.contractedAmount / 100).toFixed(2),
  };
}

/** A contract outside the catalog as the CFDI's description has it; the agency is left to choose. */
export function unlistedFromDetected(detected: DescriptionHints): UnlistedContractForm {
  return unlistedForm({
    number: detected.contractNumber,
    agencyId: null,
    worksDescription: detected.worksDescription,
    period: detected.contractPeriod,
    contractedAmount: null,
  });
}

/**
 * Keeps the form in step with what the server resolved: the contract, a
 * contract outside the catalog (what was typed wins) and the budget key columns.
 */
/** A row with exactly one cell per column. */
function fitRow(row: string[], columns: number): string[] {
  return Array.from({ length: columns }, (_, index) => row[index] ?? "");
}

/** The form with one more blank row in the budget key. */
export function addBudgetKeyRow(form: ReviewForm, columns: number): ReviewForm {
  return { ...form, budgetKey: [...form.budgetKey, fitRow([], columns)] };
}

/** The form without the given row of the budget key; the first row always stays. */
export function removeBudgetKeyRow(form: ReviewForm, index: number): ReviewForm {
  if (index === 0) return form;
  return { ...form, budgetKey: form.budgetKey.filter((_, at) => at !== index) };
}

/** The form with one cell of the budget key changed. */
export function setBudgetKeyCell(form: ReviewForm, row: number, column: number, value: string): ReviewForm {
  return {
    ...form,
    budgetKey: form.budgetKey.map((cells, at) =>
      at === row ? cells.map((cell, index) => (index === column ? value : cell)) : cells,
    ),
  };
}

export function alignWithPreview(form: ReviewForm, data: InvoicePreviewData): ReviewForm {
  const columns = data.agency.budgetKeyColumns.length;
  // What the catalog suggests starts in the field, so it can be edited; what was typed wins.
  const suggested = Object.fromEntries(
    data.preview.rows
      .filter((row) => row.field !== null && row.suggestion !== null && form.supplements[row.field] === undefined)
      .map((row) => [row.field, row.suggestion]),
  );
  return {
    ...form,
    supplements: { ...suggested, ...form.supplements },
    contractId: data.contractId,
    unlisted: data.unlistedContract === null ? null : (form.unlisted ?? unlistedForm(data.unlistedContract)),
    budgetKey: columns === 0 ? [] : (form.budgetKey.length > 0 ? form.budgetKey : [[]]).map((row) => fitRow(row, columns)),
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
    estimateNumber: form.estimateNumber || (detected.estimateNumber ?? ""),
    periodFrom: form.periodFrom || (period?.from ?? ""),
    periodTo: form.periodTo || (period?.to ?? ""),
    billedFront: form.billedFront || (detected.workFronts.length === 1 ? detected.workFronts[0] : ""),
  };
}
