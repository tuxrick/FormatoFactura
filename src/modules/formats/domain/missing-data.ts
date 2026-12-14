import type { Agency, Company, Contract } from "./catalog";

/**
 * Data the catalog may not have yet. When it is missing, the person who
 * generates the invoice can type it in (a supplement) instead of the
 * document printing a placeholder.
 */
export const COMPLETABLE_FIELDS = [
  "issuer.address",
  "issuer.bank",
  "issuer.clabe",
  "issuer.representative",
  "issuer.representativeTitle",
  "recipient.address",
  "contract.number",
] as const;

export type CompletableField = (typeof COMPLETABLE_FIELDS)[number];

/**
 * Fields whose catalog value is only a suggestion: who signs for the company
 * can change from one invoice to the next, so what is typed wins.
 */
export const SUGGESTED_FIELDS: readonly CompletableField[] = ["issuer.representative", "issuer.representativeTitle"];

export function isSuggested(field: CompletableField): boolean {
  return SUGGESTED_FIELDS.includes(field);
}

/** Printed under the signature when neither the catalog nor the person says otherwise. */
const DEFAULT_REPRESENTATIVE_TITLE = "REPRESENTANTE LEGAL";

/** Values typed in for one invoice, by field. */
export type Supplements = Partial<Record<CompletableField, string>>;

/** Where a completable value came from; null when nobody provided it. */
export type DataSource = "catalog" | "supplement";

/**
 * The completable data of one invoice: from the catalog, else from the
 * supplements; for a suggested field, the supplement first.
 */
export interface CompletedData {
  values: Record<CompletableField, string | null>;
  sources: Record<CompletableField, DataSource | null>;
  /** What the catalog says, to offer it pre-filled. */
  catalog: Record<CompletableField, string | null>;
  /** Fields that neither the catalog nor the supplements provide. */
  missing: CompletableField[];
}

function catalogValues(company: Company, agency: Agency, contract: Contract) {
  return {
    "issuer.address": company.address,
    "issuer.bank": company.bankAccount?.bank ?? null,
    "issuer.clabe": company.bankAccount?.clabe ?? null,
    "issuer.representative": company.legalRepresentative?.name ?? null,
    "issuer.representativeTitle": company.legalRepresentative?.title ?? DEFAULT_REPRESENTATIVE_TITLE,
    "recipient.address": agency.address,
    "contract.number": contract.number,
  } satisfies Record<CompletableField, string | null>;
}

/** Fills what the catalog lacks with the supplements, and lists what is still missing. */
export function completeData(
  company: Company,
  agency: Agency,
  contract: Contract,
  supplements: Supplements,
): CompletedData {
  const fromCatalog = catalogValues(company, agency, contract);
  const values = {} as CompletedData["values"];
  const sources = {} as CompletedData["sources"];
  const missing: CompletableField[] = [];

  for (const field of COMPLETABLE_FIELDS) {
    const supplied = supplements[field]?.trim() || null;
    const catalogued = fromCatalog[field];
    // A suggested field takes what was typed, unless it only repeats the catalog.
    const overrides = isSuggested(field) && supplied !== null && supplied !== catalogued;
    const value = overrides ? supplied : (catalogued ?? supplied);
    values[field] = value;
    sources[field] = overrides || (catalogued === null && supplied !== null) ? "supplement" : catalogued !== null ? "catalog" : null;
    if (value === null) missing.push(field);
  }
  return { values, sources, catalog: fromCatalog, missing };
}
