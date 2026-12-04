/**
 * Rules an invoice file must meet to be accepted. Pure TypeScript: this file
 * is used by the browser and the server and must not import anything.
 */
export const INVOICE_FILE_POLICY = {
  maxSizeBytes: 20 * 1024 * 1024,
  acceptedContentTypes: ["application/pdf", "image/jpeg", "image/png"],
  acceptedExtensions: [".pdf", ".jpg", ".jpeg", ".png"],
} as const;

export type RejectionReason = "unsupported-format" | "empty-file" | "too-large";

export interface InvoiceFileDescriptor {
  name: string;
  contentType: string;
  size: number;
}

function hasAcceptedExtension(name: string): boolean {
  const lowerName = name.toLowerCase();
  return INVOICE_FILE_POLICY.acceptedExtensions.some((extension) =>
    lowerName.endsWith(extension),
  );
}

function hasAcceptedContentType(contentType: string): boolean {
  return (INVOICE_FILE_POLICY.acceptedContentTypes as readonly string[]).includes(
    contentType,
  );
}

/** Returns why the file cannot be accepted, or null when it can. */
export function findRejectionReason(file: InvoiceFileDescriptor): RejectionReason | null {
  // Browsers leave the content type empty for some files; the extension decides then.
  const contentTypeIsAccepted = file.contentType
    ? hasAcceptedContentType(file.contentType)
    : true;

  if (!contentTypeIsAccepted || !hasAcceptedExtension(file.name)) {
    return "unsupported-format";
  }
  if (file.size === 0) {
    return "empty-file";
  }
  if (file.size > INVOICE_FILE_POLICY.maxSizeBytes) {
    return "too-large";
  }
  return null;
}
