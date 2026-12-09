import type { DescriptionHints, EstimateBreakdown, Invoice, InvoiceKind } from "@/modules/extraction";
import { formatLongDate } from "@/shared/lib/dates";
import type { Agency, Contract, DateRange } from "../domain/catalog";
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
  /** What the CFDI's description says about the estimate, to fill in the form. */
  detected: DescriptionHints;
}

export type PreviewInvoiceResult =
  | { ok: true; data: InvoicePreviewData }
  | { ok: false; reason: Extract<FormatFailureReason, "unknown-company" | "no-contract-for-recipient"> };

export interface PreviewInvoiceInput {
  invoice: Invoice;
  breakdown: EstimateBreakdown;
  draft: EstimateDraft;
  hints: DescriptionHints;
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

/** Contract numbers as people type them: no spaces, any case. */
function sameNumber(a: string, b: string): boolean {
  const clean = (value: string) => value.replace(/\s+/g, "").toUpperCase();
  return clean(a) === clean(b);
}

function rangeText({ from, to }: DateRange): string {
  return `del ${formatLongDate(from).toLowerCase()} al ${formatLongDate(to).toLowerCase()}`;
}

/** Where the CFDI's description contradicts the catalog, so a person checks it. */
function detectionWarnings(hints: DescriptionHints, contract: Contract): string[] {
  const warnings: string[] = [];
  if (hints.contractNumber && contract.number && !sameNumber(hints.contractNumber, contract.number)) {
    warnings.push(
      `El CFDI menciona el contrato ${hints.contractNumber}, pero el elegido es ${contract.number}.`,
    );
  }
  const period = hints.contractPeriod;
  if (period && (period.from !== contract.period.from || period.to !== contract.period.to)) {
    warnings.push(
      `El CFDI dice que el periodo del contrato es ${rangeText(period)}; en el catálogo es ${rangeText(contract.period)}.`,
    );
  }
  return warnings;
}

/**
 * Use case: shows how a CFDI will look once formatted, before generating it.
 * The company comes from the CFDI and cannot change; the contract can, among
 * that company's contracts with the CFDI's recipient. Unlike `formatInvoice`,
 * an incomplete request still gets a preview, with what blocks it listed.
 */
export async function previewInvoice(
  { invoice, breakdown, draft, hints }: PreviewInvoiceInput,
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

  // The chosen contract; else the one the CFDI mentions; else the first.
  const { contract, agency } =
    options.find((option) => option.contract.id === draft.contractId) ??
    options.find(
      (option) =>
        draft.contractId === null &&
        hints.contractNumber !== null &&
        option.contract.number !== null &&
        sameNumber(option.contract.number, hints.contractNumber),
    ) ??
    options[0];
  const request = { ...draft, contractId: contract.id };
  const preview = composeInvoicePreview({ invoice, breakdown, request, company, agency, contract });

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
      preview: { ...preview, warnings: [...preview.warnings, ...detectionWarnings(hints, contract)] },
      blockers: blockersOf(invoice, draft, agency),
      detected: hints,
    },
  };
}
