import type { EstimateBreakdown, Invoice, InvoiceKind } from "@/modules/extraction";
import type { Agency, Contract } from "../domain/catalog";
import type { EstimateDraft } from "../domain/estimate-request";
import { composeInvoicePreview, type InvoicePreview } from "../domain/invoice-preview";
import type { FormatFailureReason } from "./format-invoice";
import type { CatalogRepository } from "./ports/catalog-repository";

/** A contract the invoice can be billed to. */
export interface ContractOption {
  id: string;
  number: string | null;
  agencyName: string;
  worksDescription: string;
}

/** Request data still needed before the document can be generated. */
export type PreviewBlocker = Extract<FormatFailureReason, "missing-estimate" | "invalid-budget-key">;

export interface InvoicePreviewData {
  invoice: { kind: InvoiceKind; seriesFolio: string; uuid: string };
  /** The issuing company, fixed by the CFDI's RFC. */
  company: { rfc: string; name: string };
  contracts: ContractOption[];
  /** The contract the preview uses: the requested one or, if none, the first. */
  contractId: string;
  agency: { name: string; budgetKeyColumns: string[]; sanctionLabel: string | null };
  preview: InvoicePreview;
  blockers: PreviewBlocker[];
}

export type PreviewInvoiceResult =
  | { ok: true; data: InvoicePreviewData }
  | { ok: false; reason: Extract<FormatFailureReason, "unknown-company" | "no-contract-for-recipient"> };

export interface PreviewInvoiceInput {
  invoice: Invoice;
  breakdown: EstimateBreakdown;
  draft: EstimateDraft;
}

function blockersOf(invoice: Invoice, draft: EstimateDraft, agency: Agency): PreviewBlocker[] {
  const blockers: PreviewBlocker[] = [];
  if (invoice.kind === "income" && draft.estimate === null) blockers.push("missing-estimate");
  const columns = agency.budgetKeyColumns.length;
  if (columns > 0 && (draft.budgetKey.length !== columns || draft.budgetKey.some((value) => value === ""))) {
    blockers.push("invalid-budget-key");
  }
  return blockers;
}

/**
 * Use case: shows how a CFDI will look once formatted, before generating it.
 * The company comes from the CFDI and cannot change; the contract can, among
 * that company's contracts with the CFDI's recipient. Unlike `formatInvoice`,
 * an incomplete request still gets a preview, with what blocks it listed.
 */
export async function previewInvoice(
  { invoice, breakdown, draft }: PreviewInvoiceInput,
  catalog: CatalogRepository,
): Promise<PreviewInvoiceResult> {
  const company = await catalog.findCompany(invoice.issuer.rfc);
  if (!company) return { ok: false, reason: "unknown-company" };

  const options: { contract: Contract; agency: Agency }[] = [];
  for (const contract of await catalog.listContracts(company.rfc)) {
    const agency = await catalog.findAgency(contract.agencyId);
    if (agency?.rfc === invoice.recipient.rfc) options.push({ contract, agency });
  }
  if (options.length === 0) return { ok: false, reason: "no-contract-for-recipient" };

  const { contract, agency } = options.find((option) => option.contract.id === draft.contractId) ?? options[0];
  const request = { ...draft, contractId: contract.id };

  return {
    ok: true,
    data: {
      invoice: {
        kind: invoice.kind,
        seriesFolio: [invoice.series, invoice.folio].filter(Boolean).join(" "),
        uuid: invoice.uuid.toUpperCase(),
      },
      company: { rfc: company.rfc, name: company.name },
      contracts: options.map((option) => ({
        id: option.contract.id,
        number: option.contract.number,
        agencyName: option.agency.recipientName,
        worksDescription: option.contract.worksDescription,
      })),
      contractId: contract.id,
      agency: {
        name: agency.recipientName,
        budgetKeyColumns: agency.budgetKeyColumns,
        sanctionLabel: agency.sanctionLabel,
      },
      preview: composeInvoicePreview({ invoice, breakdown, request, company, agency, contract }),
      blockers: blockersOf(invoice, draft, agency),
    },
  };
}
