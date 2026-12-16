/**
 * Public API of the formats module for any code: the shape of a request and
 * of a formatted invoice. Applying a format is server-only, see `./server`.
 */
export type {
  FormatFailureReason,
  FormatInvoiceInput,
  FormatInvoiceResult,
} from "./application/format-invoice";
export type { CompanyDesign, CompanyLogo, LayoutName, SignatureBlock } from "./domain/catalog";
export { LAYOUT_NAMES } from "./domain/catalog";
export type {
  Estimate,
  EstimateDraft,
  EstimateRequest,
  UnlistedContract,
  UnlistedContractDraft,
} from "./domain/estimate-request";
export type {
  AgencyOption,
  ContractOption,
  InvoicePreviewData,
  PreviewBlocker,
  PreviewInvoiceInput,
  PreviewInvoiceResult,
} from "./application/preview-invoice";
export type { InvoicePreview, PreviewRow, PreviewRowId, PreviewRowState } from "./domain/invoice-preview";
export { COMPLETABLE_FIELDS, type CompletableField, type Supplements } from "./domain/missing-data";
export type { AmountLine, FormattedInvoice, LabeledValue, Party } from "./domain/formatted-invoice";
