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
import { BlobCatalogFiles, type BlobCredentials } from "./infrastructure/blob-catalog-files";
import { DirectoryCatalogFiles, type CatalogFiles } from "./infrastructure/catalog-files";
import { copyCatalog, JsonCatalogRepository } from "./infrastructure/json-catalog-repository";
import { runUploadCatalogCommand } from "./presentation/cli/upload-catalog-command";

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

/** Folder of the catalog while developing. Real company data never goes into the repository. */
export const DEFAULT_CATALOG_DIRECTORY = ".catalog";

type Env = Record<string, string | undefined>;

/** Where the catalog lives: a folder, or the private Blob store in production. */
export type CatalogSource = { kind: "directory"; path: string } | { kind: "blob"; credentials: BlobCredentials };

/**
 * Credentials for the private Blob store: a Vercel OIDC token with
 * `BLOB_STORE_ID` (after `vercel env pull`), else `BLOB_READ_WRITE_TOKEN`
 * (the deployment). The same order the Blob SDK uses.
 */
export function blobCredentials(env: Env = process.env): BlobCredentials | undefined {
  if (env.VERCEL_OIDC_TOKEN && env.BLOB_STORE_ID) return { oidcToken: env.VERCEL_OIDC_TOKEN, storeId: env.BLOB_STORE_ID };
  if (env.BLOB_READ_WRITE_TOKEN) return { token: env.BLOB_READ_WRITE_TOKEN };
  return undefined;
}

/** A catalog folder; relative paths start at the working directory. */
export function catalogFolder(directory: string): CatalogSource {
  // Resolved at run time: the bundler must not trace (and ship) the folder.
  return { kind: "directory", path: path.resolve(/* turbopackIgnore: true */ directory) };
}

/**
 * The catalog to use: the `CATALOG_DIR` folder if set; else the private Blob
 * store when there are `blobCredentials` (production on Vercel); else
 * `.catalog` in the project.
 */
export function catalogSource(env: Env = process.env): CatalogSource {
  if (env.CATALOG_DIR) return catalogFolder(env.CATALOG_DIR);
  const credentials = blobCredentials(env);
  if (credentials) return { kind: "blob", credentials };
  return catalogFolder(DEFAULT_CATALOG_DIRECTORY);
}

function catalogFiles(source: CatalogSource): CatalogFiles {
  return source.kind === "blob" ? new BlobCatalogFiles(source.credentials) : new DirectoryCatalogFiles(source.path);
}

/** Applies the design and rules of the catalog (by default, `catalogSource()`). */
export function formatInvoice(
  input: FormatInvoiceInput,
  source: CatalogSource = catalogSource(),
): Promise<FormatInvoiceResult> {
  return formatInvoiceWith(input, new JsonCatalogRepository(catalogFiles(source)));
}

/** Shows how a CFDI will look with the catalog, before generating it. */
export function previewInvoice(
  input: PreviewInvoiceInput,
  source: CatalogSource = catalogSource(),
): Promise<PreviewInvoiceResult> {
  return previewInvoiceWith(input, new JsonCatalogRepository(catalogFiles(source)));
}

/** Runs the `catalog:upload` command line: copies a catalog folder to the private Blob store. */
export function uploadCatalogFromCommandLine(args: string[], env: Env = process.env): Promise<number> {
  return runUploadCatalogCommand(args, {
    credentials: blobCredentials(env),
    defaultFolder: DEFAULT_CATALOG_DIRECTORY,
    upload: (folder, credentials) =>
      copyCatalog(new DirectoryCatalogFiles(path.resolve(/* turbopackIgnore: true */ folder)), new BlobCatalogFiles(credentials)),
    log: (line) => console.log(line),
    error: (line) => console.error(line),
  });
}
