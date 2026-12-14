import type { DescriptionHints, EstimateBreakdown, Invoice, InvoiceKind } from "@/modules/extraction";
import { formatLongDate } from "@/shared/lib/dates";
import type { Agency, Contract, DateRange } from "../domain/catalog";
import { contractFromUnlisted, type EstimateDraft, type UnlistedContractDraft } from "../domain/estimate-request";
import { composeInvoicePreview, type InvoicePreview } from "../domain/invoice-preview";
import type { FormatFailureReason } from "./format-invoice";
import type { CatalogRepository } from "./ports/catalog-repository";

/** A contract of the catalog the invoice can be billed to. */
export interface ContractOption {
  id: string;
  number: string | null;
  agencyName: string;
  worksDescription: string;
}

/** An agency of the catalog billed under the CFDI's recipient RFC. */
export interface AgencyOption {
  id: string;
  name: string;
}

/** Request data still needed before the document can be generated. */
export type PreviewBlocker =
  | Extract<FormatFailureReason, "missing-estimate" | "invalid-budget-key">
  /** An unlisted contract needs its agency chosen from the catalog. */
  | "missing-agency"
  /** An unlisted contract needs its number, works and period. */
  | "incomplete-contract";

export interface InvoicePreviewData {
  invoice: { kind: InvoiceKind; seriesFolio: string; uuid: string };
  /** The issuing company, fixed by the CFDI's RFC. */
  company: { rfc: string; name: string };
  /** The company's catalog contracts with the CFDI's recipient. */
  contracts: ContractOption[];
  /** The catalog contract the preview uses; null when it uses `unlistedContract`. */
  contractId: string | null;
  /** The contract outside the catalog the preview uses, as described so far. */
  unlistedContract: UnlistedContractDraft | null;
  /** Agencies an unlisted contract can belong to. */
  agencies: AgencyOption[];
  /** The agency the preview uses; `id` is null while none is chosen. */
  agency: { id: string | null; name: string; budgetKeyColumns: string[]; sanctionLabel: string | null };
  preview: InvoicePreview;
  blockers: PreviewBlocker[];
  /** What the CFDI's description says about the estimate, to fill in the form. */
  detected: DescriptionHints;
}

export type PreviewInvoiceResult =
  | { ok: true; data: InvoicePreviewData }
  | { ok: false; reason: Extract<FormatFailureReason, "unknown-company"> };

export interface PreviewInvoiceInput {
  invoice: Invoice;
  breakdown: EstimateBreakdown;
  draft: EstimateDraft;
  hints: DescriptionHints;
}

/** Contract numbers as people type them: no spaces, any case. */
function sameNumber(a: string, b: string): boolean {
  const clean = (value: string) => value.replace(/\s+/g, "").toUpperCase();
  return clean(a) === clean(b);
}

function rangeText({ from, to }: DateRange): string {
  return `del ${formatLongDate(from).toLowerCase()} al ${formatLongDate(to).toLowerCase()}`;
}

/** Where the CFDI's description contradicts a catalog contract, so a person checks it. */
function detectionWarnings(hints: DescriptionHints, contract: Contract): string[] {
  const warnings: string[] = [];
  if (hints.contractNumber && contract.number && !sameNumber(hints.contractNumber, contract.number)) {
    warnings.push(
      `El CFDI menciona el contrato ${hints.contractNumber}, pero el elegido es ${contract.number}.`,
    );
  }
  const period = hints.contractPeriod;
  if (period && contract.period && (period.from !== contract.period.from || period.to !== contract.period.to)) {
    warnings.push(
      `El CFDI dice que el periodo del contrato es ${rangeText(period)}; en el catálogo es ${rangeText(contract.period)}.`,
    );
  }
  return warnings;
}

/** An unlisted contract as the CFDI describes it; the agency is never guessed. */
export function unlistedFromHints(hints: DescriptionHints): UnlistedContractDraft {
  return {
    number: hints.contractNumber,
    agencyId: null,
    worksDescription: hints.worksDescription,
    period: hints.contractPeriod,
    contractedAmount: null,
  };
}

interface CatalogOption {
  contract: Contract;
  agency: Agency;
}

type ContractChoice = { kind: "catalog"; option: CatalogOption } | { kind: "unlisted"; draft: UnlistedContractDraft };

/**
 * The contract the preview uses: the described unlisted one; else the chosen
 * catalog contract; else the one the CFDI mentions, from the catalog or, if
 * it is not there, as the CFDI describes it; else the first. A contract the
 * CFDI names is never swapped for another one.
 */
function chooseContract(draft: EstimateDraft, hints: DescriptionHints, options: CatalogOption[]): ContractChoice {
  if (draft.unlistedContract) return { kind: "unlisted", draft: draft.unlistedContract };
  const chosen = options.find((option) => option.contract.id === draft.contractId);
  if (chosen) return { kind: "catalog", option: chosen };

  const mentioned = hints.contractNumber;
  if (mentioned !== null) {
    const match = options.find(
      (option) => option.contract.number !== null && sameNumber(option.contract.number, mentioned),
    );
    return match ? { kind: "catalog", option: match } : { kind: "unlisted", draft: unlistedFromHints(hints) };
  }
  return options[0] ? { kind: "catalog", option: options[0] } : { kind: "unlisted", draft: unlistedFromHints(hints) };
}

/** The name people choose an agency by. */
function agencyName(agency: Agency): string {
  return agency.label ?? agency.recipientName;
}

/** Stands in for the agency until one is chosen: the CFDI's recipient, with no rules of its own. */
function recipientAsAgency(invoice: Invoice): Agency {
  return {
    id: "",
    label: null,
    rfc: invoice.recipient.rfc,
    recipientName: invoice.recipient.name,
    payerName: invoice.recipient.name,
    address: null,
    contractorHeading: null,
    signatures: [],
    sanctionLabel: null,
    budgetKeyColumns: [],
  };
}

function blockersOf(invoice: Invoice, draft: EstimateDraft, agency: Agency, choice: ContractChoice): PreviewBlocker[] {
  const blockers: PreviewBlocker[] = [];
  if (choice.kind === "unlisted") {
    const { number, worksDescription, period } = choice.draft;
    if (agency.id === "") blockers.push("missing-agency");
    if (!number || !worksDescription || !period) blockers.push("incomplete-contract");
  }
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
 * that company's catalog contracts with the CFDI's recipient or, for one
 * outside the catalog, as described with one of the recipient's agencies.
 * Unlike `formatInvoice`, an incomplete request still gets a preview, with
 * what blocks it listed.
 */
export async function previewInvoice(
  { invoice, breakdown, draft, hints }: PreviewInvoiceInput,
  catalog: CatalogRepository,
): Promise<PreviewInvoiceResult> {
  const company = await catalog.findCompany(invoice.issuer.rfc);
  if (!company) return { ok: false, reason: "unknown-company" };

  const options: CatalogOption[] = [];
  for (const contract of await catalog.listContracts(company.rfc)) {
    const agency = await catalog.findAgency(contract.agencyId);
    if (agency?.rfc === invoice.recipient.rfc) options.push({ contract, agency });
  }
  const agencies = await catalog.listAgencies(invoice.recipient.rfc);

  const choice = chooseContract(draft, hints, options);
  const { contract, agency } =
    choice.kind === "catalog"
      ? choice.option
      : {
          contract: contractFromUnlisted(choice.draft, company.rfc),
          agency: agencies.find((item) => item.id === choice.draft.agencyId) ?? recipientAsAgency(invoice),
        };
  const request = { ...draft, contractId: contract.id, unlistedContract: null };
  const preview = composeInvoicePreview({ invoice, breakdown, request, company, agency, contract });
  const warnings = choice.kind === "catalog" ? detectionWarnings(hints, contract) : [];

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
        agencyName: agencyName(option.agency),
        worksDescription: option.contract.worksDescription,
      })),
      contractId: choice.kind === "catalog" ? contract.id : null,
      unlistedContract: choice.kind === "unlisted" ? choice.draft : null,
      agencies: agencies.map((item) => ({ id: item.id, name: agencyName(item) })),
      agency: {
        id: agency.id === "" ? null : agency.id,
        name: agencyName(agency),
        budgetKeyColumns: agency.budgetKeyColumns,
        sanctionLabel: agency.sanctionLabel,
      },
      preview: { ...preview, warnings: [...preview.warnings, ...warnings] },
      blockers: blockersOf(invoice, draft, agency, choice),
      detected: hints,
    },
  };
}
