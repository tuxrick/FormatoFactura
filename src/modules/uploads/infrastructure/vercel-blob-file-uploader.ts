import { upload } from "@vercel/blob/client";
import type { FileUploader, UploadOptions } from "../application/ports/file-uploader";
import { UploadFailure } from "../domain/upload-failure";
import { UPLOAD_ENDPOINTS } from "./endpoints";

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

/** Production adapter (browser half): uploads straight to Vercel Blob. */
export class VercelBlobFileUploader implements FileUploader {
  async upload(file: File, options: UploadOptions): Promise<void> {
    try {
      await upload(`invoices/${file.name}`, file, {
        access: "private",
        handleUploadUrl: UPLOAD_ENDPOINTS.blob,
        abortSignal: options.signal,
        onUploadProgress: ({ percentage }) => options.onProgress(percentage),
      });
    } catch (error) {
      if (isAbortError(error)) throw error;
      throw new UploadFailure("unknown");
    }
  }
}
