import type { EstimateBreakdown, Invoice } from "@/modules/extraction";
import type { EstimateRequest } from "../domain/estimate-request";
import { composeFormattedInvoice, type FormattedInvoice } from "../domain/formatted-invoice";
import type { CatalogRepository } from "./ports/catalog-repository";

/** Why an invoice cannot be formatted yet. */
export type FormatFailureReason =
  | "unknown-contract"
  | "unknown-company"
  | "contract-of-another-company"
  | "unknown-agency"
  | "contract-of-another-recipient"
  | "missing-estimate"
  | "invalid-budget-key"
  /** Only when previewing: the company has no contract with the CFDI's recipient. */
  | "no-contract-for-recipient";

export type FormatInvoiceResult =
  | { ok: true; document: FormattedInvoice }
  | { ok: false; reason: FormatFailureReason };

export interface FormatInvoiceInput {
  invoice: Invoice;
  breakdown: EstimateBreakdown;
  request: EstimateRequest;
}

/**
 * Use case: finds the company, contract and agency of an invoice and applies
 * their design and rules. Checks that the contract really belongs to the
 * issuer and recipient of the CFDI, so no invoice goes out with another
 * company's design or another agency's signatures.
 */
export async function formatInvoice(
  { invoice, breakdown, request }: FormatInvoiceInput,
  catalog: CatalogRepository,
): Promise<FormatInvoiceResult> {
  const contract = await catalog.findContract(request.contractId);
  if (!contract) return { ok: false, reason: "unknown-contract" };

  const company = await catalog.findCompany(invoice.issuer.rfc);
  if (!company) return { ok: false, reason: "unknown-company" };
  if (contract.companyRfc !== company.rfc) {
    return { ok: false, reason: "contract-of-another-company" };
  }

  const agency = await catalog.findAgency(contract.agencyId);
  if (!agency) return { ok: false, reason: "unknown-agency" };
  if (agency.rfc !== invoice.recipient.rfc) {
    return { ok: false, reason: "contract-of-another-recipient" };
  }

  if (invoice.kind === "income" && request.estimate === null) {
    return { ok: false, reason: "missing-estimate" };
  }
  if (agency.budgetKeyColumns.length !== request.budgetKey.length && agency.budgetKeyColumns.length > 0) {
    return { ok: false, reason: "invalid-budget-key" };
  }

  return {
    ok: true,
    document: composeFormattedInvoice({ invoice, breakdown, request, company, agency, contract }),
  };
}
