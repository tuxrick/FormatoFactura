/**
 * Public API of the documents module for server code, and its composition
 * root: it wires the extraction and formats modules and the PDF adapter.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { readInvoiceFromXml } from "@/modules/extraction/server";
import {
  catalogFolder,
  catalogSource,
  formatInvoice,
  InvalidCatalogError,
  parseEstimateDraft,
  parseEstimateRequest,
  previewInvoice,
  type CatalogSource,
  type EstimateDraft,
  type EstimateRequest,
} from "@/modules/formats/server";
import {
  createInvoiceDocument as createWith,
  inspectInvoiceDocument as inspectWith,
  previewInvoiceDocument as previewWith,
  type CreateInvoiceDocumentResult,
  type InspectInvoiceDocumentResult,
  type PreviewInvoiceDocumentResult,
} from "./application/create-invoice-document";
import { ReactPdfRenderer } from "./infrastructure/react-pdf-renderer";
import { runRenderInvoiceCommand } from "./presentation/cli/render-invoice-command";
import { CATALOG_UNAVAILABLE } from "./presentation/failure-messages";
import { createDocumentHandlers } from "./presentation/http/document-handlers";

export type {
  CreateInvoiceDocumentResult,
  DocumentFailure,
  InspectInvoiceDocumentResult,
  PreviewInvoiceDocumentResult,
} from "./application/create-invoice-document";
export { describeDocumentFailure } from "./presentation/failure-messages";
export { describeMissingData, MISSING_FIELD_LABELS } from "./presentation/missing-data-messages";

const renderer = new ReactPdfRenderer();

/**
 * Generates the formatted PDF of a CFDI. `catalog` says where the company
 * catalog lives; by default `CATALOG_DIR`, the Blob store or `.catalog`.
 */
export function createInvoiceDocument(
  xml: string,
  request: EstimateRequest,
  catalog: CatalogSource = catalogSource(),
): Promise<CreateInvoiceDocumentResult> {
  return createWith(xml, request, { ...formattingWith(catalog), renderer });
}

/**
 * Checks a CFDI and its request without drawing the PDF: tells which data is
 * missing, so it can be asked for before generating.
 */
export function inspectInvoiceDocument(
  xml: string,
  request: EstimateRequest,
  catalog: CatalogSource = catalogSource(),
): Promise<InspectInvoiceDocumentResult> {
  return inspectWith(xml, request, formattingWith(catalog));
}

/**
 * Shows, field by field, the CFDI as it is and as it will be printed, with
 * what is missing and the contracts to choose from.
 */
export function previewInvoiceDocument(
  xml: string,
  draft: EstimateDraft,
  catalog: CatalogSource = catalogSource(),
): Promise<PreviewInvoiceDocumentResult> {
  return previewWith(xml, draft, formattingWith(catalog));
}

function formattingWith(catalog: CatalogSource) {
  return {
    reader: { read: readInvoiceFromXml },
    formatter: {
      format: (input: Parameters<typeof formatInvoice>[0]) => formatInvoice(input, catalog),
      preview: (input: Parameters<typeof previewInvoice>[0]) => previewInvoice(input, catalog),
    },
  };
}

/** HTTP endpoints for the app routes: preview and PDF download, nothing stored. */
export const documentHandlers = createDocumentHandlers({
  parseDraft: parseEstimateDraft,
  parseRequest: parseEstimateRequest,
  preview: (xml, draft) => previewInvoiceDocument(xml, draft),
  create: (xml, request) => createInvoiceDocument(xml, request),
  describeSetupError: (error) => (error instanceof InvalidCatalogError ? CATALOG_UNAVAILABLE : null),
  reportError: (error) => console.error(error),
});

/** Runs the `document:render` command line with the real file system. */
export function renderInvoiceFromCommandLine(args: string[]): Promise<number> {
  return runRenderInvoiceCommand(args, {
    readText: (file) => readFile(file, "utf8"),
    writeFile: async (file, content) => {
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, content);
    },
    parseRequest: parseEstimateRequest,
    createDocument: (xml, request, folder) =>
      createInvoiceDocument(xml, request, folder ? catalogFolder(folder) : undefined),
    inspectDocument: (xml, request, folder) =>
      inspectInvoiceDocument(xml, request, folder ? catalogFolder(folder) : undefined),
    log: (line) => console.log(line),
    error: (line) => console.error(line),
  });
}
