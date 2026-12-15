import { formatCents } from "@/shared/lib/money";
import { composeFormattedInvoice, type AmountLine, type FormattingInput } from "./formatted-invoice";
import { completeData, isSuggested, type CompletableField } from "./missing-data";

/** Rows of the preview; a completable row is named after its field. */
export type PreviewRowId =
  | "document-type"
  | "issuer"
  | "recipient"
  | "description"
  | "breakdown"
  | "budget-key"
  | "total"
  | CompletableField;

/**
 * - `ok`: comes from the CFDI or the catalog, nothing to do.
 * - `captured`: typed in for this invoice.
 * - `missing`: nobody provided it; the document leaves it out.
 */
export type PreviewRowState = "ok" | "captured" | "missing";

/** One piece of the invoice: as the CFDI has it, and as the formatted document prints it. */
export interface PreviewRow {
  id: PreviewRowId;
  before: string[];
  after: string[];
  state: PreviewRowState;
  /** Set when the data can be typed in: the catalog lacks it, or only suggests it. */
  field: CompletableField | null;
  /** What the catalog suggests for an editable row, to start from it. */
  suggestion: string | null;
}

export interface InvoicePreview {
  rows: PreviewRow[];
  missing: CompletableField[];
  warnings: string[];
}

function amountLines(lines: AmountLine[]): string[] {
  return lines.map((line) => `${line.label}: ${line.amount}`);
}

/** One line per row of the budget key, each cell with its column. */
function budgetKeyLines({ columns, rows }: { columns: string[]; rows: string[][] }): string[] {
  return rows.map((row) => columns.map((column, index) => `${column}: ${row[index] ?? ""}`).join(" · "));
}

/** Puts the certified invoice side by side with the document it will become. */
export function composeInvoicePreview(input: FormattingInput): InvoicePreview {
  const { invoice, request, company, agency, contract } = input;
  const document = composeFormattedInvoice(input);
  const { values, sources, catalog } = completeData(company, agency, contract, request.supplements);

  const row = (id: PreviewRowId, before: string[], after: string[]): PreviewRow => ({
    id,
    before,
    after,
    state: "ok",
    field: null,
    suggestion: null,
  });

  const completable = (field: CompletableField, before: string[]): PreviewRow => {
    const value = values[field];
    const source = sources[field];
    return {
      id: field,
      before,
      after: value === null ? [] : [value],
      state: source === "catalog" ? "ok" : source === "supplement" ? "captured" : "missing",
      field: source === "catalog" && !isSuggested(field) ? null : field,
      suggestion: isSuggested(field) ? catalog[field] : null,
    };
  };

  const rows: PreviewRow[] = [
    row("document-type", [invoice.kind === "income" ? "I - Ingreso" : "E - Egreso"], [document.title]),
    row("issuer", [invoice.issuer.name], [document.issuer.name]),
    completable("issuer.address", [`Lugar de expedición: C.P. ${invoice.expeditionPostalCode}`]),
    row("recipient", [invoice.recipient.name], [document.recipient.name]),
    completable("recipient.address", [`C.P. ${invoice.recipient.postalCode}`]),
    completable("contract.number", []),
    row(
      "description",
      invoice.concepts.map((concept) => concept.description),
      [
        ...document.description.paragraphs,
        ...document.description.details.map((detail) => `${detail.label}: ${detail.value}`),
      ],
    ),
    row("breakdown", amountLines(document.cfdiSummary), amountLines(document.estimate.flat())),
    completable("issuer.bank", []),
    completable("issuer.clabe", []),
    ...(document.budgetKey
      ? [
          row(
            "budget-key",
            [],
            budgetKeyLines(document.budgetKey),
          ),
        ]
      : []),
    completable("issuer.representative", []),
    completable("issuer.representativeTitle", []),
    row("total", [formatCents(invoice.total)], [`${formatCents(invoice.total)} (${document.amountInWords})`]),
  ];

  return { rows, missing: document.missing, warnings: document.warnings };
}
