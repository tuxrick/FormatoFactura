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
  "recipient.address",
  "contract.number",
] as const;

export type CompletableField = (typeof COMPLETABLE_FIELDS)[number];

/** Values typed in for one invoice, by field. */
export type Supplements = Partial<Record<CompletableField, string>>;

/** Where a completable value came from; null when nobody provided it. */
export type DataSource = "catalog" | "supplement";

/** The completable data of one invoice: from the catalog, else from the supplements. */
export interface CompletedData {
  values: Record<CompletableField, string | null>;
  sources: Record<CompletableField, DataSource | null>;
  /** Fields that neither the catalog nor the supplements provide. */
  missing: CompletableField[];
}

function catalogValues(company: Company, agency: Agency, contract: Contract) {
  return {
    "issuer.address": company.address,
    "issuer.bank": company.bankAccount?.bank ?? null,
    "issuer.clabe": company.bankAccount?.clabe ?? null,
    "issuer.representative": company.legalRepresentative?.name ?? null,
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
    const value = fromCatalog[field] ?? supplied;
    values[field] = value;
    sources[field] = fromCatalog[field] !== null ? "catalog" : supplied !== null ? "supplement" : null;
    if (value === null) missing.push(field);
  }
  return { values, sources, missing };
}
