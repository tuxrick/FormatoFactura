import { INVOICE_FILE_POLICY } from "../domain/invoice-file-policy";
import type { UploadFailureReason } from "../domain/upload-failure";

const MAX_SIZE_LABEL = `${INVOICE_FILE_POLICY.maxSizeBytes / (1024 * 1024)} MB`;

/** User-facing Spanish text for the uploads screen. */
export const UPLOAD_MESSAGES = {
  acceptedFiles: `PDF, JPG o PNG. Hasta ${MAX_SIZE_LABEL} por archivo.`,
  failure: {
    "unsupported-format": "Formato no admitido",
    "empty-file": "Archivo vacío",
    "too-large": `Supera ${MAX_SIZE_LABEL}`,
    "network-error": "Error de red",
    "storage-unavailable": "Almacenamiento no disponible",
    unknown: "No se pudo subir",
  } satisfies Record<UploadFailureReason, string>,
} as const;

/** Value for the `accept` attribute of the file input. */
export const FILE_INPUT_ACCEPT = [
  ...INVOICE_FILE_POLICY.acceptedContentTypes,
  ...INVOICE_FILE_POLICY.acceptedExtensions,
].join(",");
