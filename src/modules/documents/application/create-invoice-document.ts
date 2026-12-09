import type { UnreadableReason } from "@/modules/extraction";
import type {
  CompletableField,
  EstimateDraft,
  EstimateRequest,
  FormatFailureReason,
  InvoicePreviewData,
} from "@/modules/formats";
import { documentFileName } from "../domain/document-file-name";
import type { InvoiceFormatter } from "./ports/invoice-formatter";
import type { InvoiceReader } from "./ports/invoice-reader";
import type { PdfRenderer } from "./ports/pdf-renderer";

/** Where generating the document stopped, and why. */
export type DocumentFailure =
  | { step: "read"; reason: UnreadableReason }
  | { step: "format"; reason: FormatFailureReason };

export type CreateInvoiceDocumentResult =
  | {
      ok: true;
      fileName: string;
      content: Uint8Array;
      warnings: string[];
      /** Data left out of the PDF because nobody provided it. */
      missing: CompletableField[];
    }
  | { ok: false; failure: DocumentFailure };

export type InspectInvoiceDocumentResult =
  | { ok: true; missing: CompletableField[]; warnings: string[] }
  | { ok: false; failure: DocumentFailure };

export type PreviewInvoiceDocumentResult =
  | { ok: true; data: InvoicePreviewData }
  | { ok: false; failure: DocumentFailure };

export interface DocumentDependencies {
  reader: InvoiceReader;
  formatter: InvoiceFormatter;
  renderer: PdfRenderer;
}

/**
 * Use case: from the CFDI XML and the estimate request to the PDF in the
 * format the agency asks for, with the issuing company's design.
 */
export async function createInvoiceDocument(
  xml: string,
  request: EstimateRequest,
  { reader, formatter, renderer }: DocumentDependencies,
): Promise<CreateInvoiceDocumentResult> {
  const prepared = await prepare(xml, request, { reader, formatter });
  if (!prepared.ok) return prepared;

  const { invoice, document } = prepared;
  return {
    ok: true,
    fileName: documentFileName(invoice),
    content: await renderer.render(document),
    warnings: document.warnings,
    missing: document.missing,
  };
}

/**
 * Use case: checks a CFDI and its request without drawing the PDF, to tell
 * beforehand which data is missing so it can be asked for.
 */
export async function inspectInvoiceDocument(
  xml: string,
  request: EstimateRequest,
  dependencies: Omit<DocumentDependencies, "renderer">,
): Promise<InspectInvoiceDocumentResult> {
  const prepared = await prepare(xml, request, dependencies);
  if (!prepared.ok) return prepared;
  return { ok: true, missing: prepared.document.missing, warnings: prepared.document.warnings };
}

/**
 * Use case: shows, field by field, how the CFDI looks now and how it will
 * look once formatted, with what is missing, before generating anything.
 */
export async function previewInvoiceDocument(
  xml: string,
  draft: EstimateDraft,
  { reader, formatter }: Omit<DocumentDependencies, "renderer">,
): Promise<PreviewInvoiceDocumentResult> {
  const read = reader.read(xml);
  if (!read.ok) return { ok: false, failure: { step: "read", reason: read.reason } };

  const preview = await formatter.preview({
    invoice: read.invoice,
    breakdown: read.breakdown,
    draft,
    hints: read.hints,
  });
  if (!preview.ok) return { ok: false, failure: { step: "format", reason: preview.reason } };
  return { ok: true, data: preview.data };
}

async function prepare(
  xml: string,
  request: EstimateRequest,
  { reader, formatter }: Omit<DocumentDependencies, "renderer">,
) {
  const read = reader.read(xml);
  if (!read.ok) return { ok: false as const, failure: { step: "read" as const, reason: read.reason } };

  const formatted = await formatter.format({ invoice: read.invoice, breakdown: read.breakdown, request });
  if (!formatted.ok) {
    return { ok: false as const, failure: { step: "format" as const, reason: formatted.reason } };
  }
  return { ok: true as const, invoice: read.invoice, document: formatted.document };
}
