/**
 * Public API of the formats module for server code, and its composition root:
 * the only place that picks the catalog adapter.
 */
import path from "node:path";
import {
  formatInvoice as formatInvoiceWith,
  type FormatInvoiceInput,
  type FormatInvoiceResult,
} from "./application/format-invoice";
import {
  previewInvoice as previewInvoiceWith,
  type PreviewInvoiceInput,
  type PreviewInvoiceResult,
} from "./application/preview-invoice";
import { JsonCatalogRepository } from "./infrastructure/json-catalog-repository";

export type { FormatFailureReason, FormatInvoiceInput, FormatInvoiceResult } from "./application/format-invoice";
export type { EstimateDraft, EstimateRequest } from "./domain/estimate-request";
export type { PreviewInvoiceInput, PreviewInvoiceResult } from "./application/preview-invoice";
export type { CompletableField, Supplements } from "./domain/missing-data";
export type { FormattedInvoice } from "./domain/formatted-invoice";
export { InvalidCatalogError } from "./infrastructure/json-catalog-repository";
export {
  parseEstimateDraft,
  parseEstimateRequest,
  type ParseEstimateDraftResult,
  type ParseEstimateRequestResult,
} from "./infrastructure/estimate-request-parser";

/** Folder of the catalog. Real company data never goes into the repository. */
export const DEFAULT_CATALOG_DIRECTORY = ".catalog";

/** The catalog folder: `CATALOG_DIR` if set, otherwise `.catalog` in the project. */
export function catalogDirectory(env: Record<string, string | undefined> = process.env): string {
  // Read at run time: the bundler must not trace (and ship) the folder.
  return path.resolve(/* turbopackIgnore: true */ env.CATALOG_DIR || DEFAULT_CATALOG_DIRECTORY);
}

/** Applies the design and rules of the catalog in `directory` (by default, `catalogDirectory()`). */
export function formatInvoice(
  input: FormatInvoiceInput,
  directory: string = catalogDirectory(),
): Promise<FormatInvoiceResult> {
  return formatInvoiceWith(input, new JsonCatalogRepository(directory));
}

/** Shows how a CFDI will look with the catalog in `directory`, before generating it. */
export function previewInvoice(
  input: PreviewInvoiceInput,
  directory: string = catalogDirectory(),
): Promise<PreviewInvoiceResult> {
  return previewInvoiceWith(input, new JsonCatalogRepository(directory));
}
