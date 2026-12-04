import type { RejectionReason } from "./invoice-file-policy";

export type UploadFailureReason =
  | RejectionReason
  | "network-error"
  | "storage-unavailable"
  | "unknown";

const UPLOAD_FAILURE_REASONS: readonly UploadFailureReason[] = [
  "unsupported-format",
  "empty-file",
  "too-large",
  "network-error",
  "storage-unavailable",
  "unknown",
];

export function toUploadFailureReason(value: unknown): UploadFailureReason {
  return UPLOAD_FAILURE_REASONS.includes(value as UploadFailureReason)
    ? (value as UploadFailureReason)
    : "unknown";
}

/** Thrown by a FileUploader when a file could not be uploaded. */
export class UploadFailure extends Error {
  constructor(readonly reason: UploadFailureReason) {
    super(`Upload failed: ${reason}`);
    this.name = "UploadFailure";
  }
}
