import type { Cents } from "@/shared/lib/money";
import type { Contract, DateRange } from "./catalog";
import type { Supplements } from "./missing-data";

/**
 * A contract that is not in the catalog, described for one invoice, usually
 * from what the CFDI says. The company is the CFDI's issuer; the agency must
 * be in the catalog, since its rules and signatures cannot be guessed.
 */
export interface UnlistedContract {
  number: string;
  agencyId: string;
  worksDescription: string;
  period: DateRange;
  /** Contracted amount including VAT; null to leave it out. */
  contractedAmount: Cents | null;
}

/** An unlisted contract still being described: any part may be missing. */
export type UnlistedContractDraft = {
  [Key in keyof UnlistedContract]: UnlistedContract[Key] | null;
};

/**
 * What the company states for one invoice and is neither in the CFDI nor in
 * the catalog: which contract it bills and which estimate it is.
 */
export interface EstimateRequest {
  /** Id of the contract in the catalog; null when it bills an unlisted contract. */
  contractId: string | null;
  /** The contract billed when it is not in the catalog; set exactly when `contractId` is null. */
  unlistedContract: UnlistedContract | null;
  /** Required for income invoices; credit notes may leave it out. */
  estimate: Estimate | null;
  /** Work front billed, e.g. "10-200 PUEBLO SANTA LUCÍA XANTEPEC". */
  billedFront: string | null;
  /** Late-delivery sanction deducted on top of the CFDI withholdings. */
  sanctionAmount: Cents;
  /**
   * Rows of the budget key table, each in the agency's column order. Some
   * agencies split an estimate across several budget lines, one row each.
   */
  budgetKey: string[][];
  /** Data the catalog lacks, typed in for this invoice. */
  supplements: Supplements;
}

export interface Estimate {
  /** As written down: "7", or with the agency's prefix, "ED-07". */
  number: string;
  /** Null when the agency does not print the estimate period. */
  period: DateRange | null;
}

/** A request still being filled in, e.g. on screen: the contract may not be chosen or complete yet. */
export type EstimateDraft = Omit<EstimateRequest, "unlistedContract"> & {
  unlistedContract: UnlistedContractDraft | null;
};

/**
 * The contract an unlisted description stands for, so it formats like any
 * other. Its id is its number: there is no catalog entry to point to.
 */
export function contractFromUnlisted(unlisted: UnlistedContractDraft, companyRfc: string): Contract {
  return {
    id: unlisted.number ?? "",
    number: unlisted.number,
    companyRfc,
    agencyId: unlisted.agencyId ?? "",
    worksDescription: unlisted.worksDescription ?? "",
    period: unlisted.period,
    contractedAmount: unlisted.contractedAmount,
    signatures: null,
  };
}
