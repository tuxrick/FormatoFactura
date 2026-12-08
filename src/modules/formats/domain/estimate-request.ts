import type { Cents } from "@/shared/lib/money";
import type { DateRange } from "./catalog";
import type { Supplements } from "./missing-data";

/**
 * What the company states for one invoice and is neither in the CFDI nor in
 * the catalog: which contract it bills and which estimate it is.
 */
export interface EstimateRequest {
  /** Id of the contract in the catalog. */
  contractId: string;
  /** Required for income invoices; credit notes may leave it out. */
  estimate: Estimate | null;
  /** Work front billed, e.g. "10-200 PUEBLO SANTA LUCÍA XANTEPEC". */
  billedFront: string | null;
  /** Late-delivery sanction deducted on top of the CFDI withholdings. */
  sanctionAmount: Cents;
  /** Values of the budget key table, in the agency's column order. */
  budgetKey: string[];
  /** Data the catalog lacks, typed in for this invoice. */
  supplements: Supplements;
}

export interface Estimate {
  number: number;
  /** Null when the agency does not print the estimate period. */
  period: DateRange | null;
}

/** A request still being filled in, e.g. on screen: the contract may not be chosen yet. */
export type EstimateDraft = Omit<EstimateRequest, "contractId"> & { contractId: string | null };
