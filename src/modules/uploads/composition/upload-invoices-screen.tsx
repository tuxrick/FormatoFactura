"use client";

import type { FileUploader } from "../application/ports/file-uploader";
import { LocalRouteFileUploader } from "../infrastructure/local-route-file-uploader";
import { VercelBlobFileUploader } from "../infrastructure/vercel-blob-file-uploader";
import { UploadScreen } from "../presentation/components/UploadScreen";

/**
 * Browser composition root of the module: the only place that decides which
 * FileUploader adapter the screen receives.
 *
 * "blob" is required on Vercel, whose functions reject bodies over 4.5 MB.
 */
const fileUploader: FileUploader =
  process.env.NEXT_PUBLIC_UPLOAD_DRIVER === "blob"
    ? new VercelBlobFileUploader()
    : new LocalRouteFileUploader();

export function UploadInvoicesScreen() {
  return <UploadScreen uploader={fileUploader} />;
}
