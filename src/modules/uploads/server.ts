/**
 * Public API of the uploads module for server code, and its server
 * composition root: the only place that picks the FileStorage adapter.
 */
import path from "node:path";
import { storeInvoiceFile, type StoreInvoiceFileResult } from "./application/store-invoice-file";
import { LocalDiskFileStorage } from "./infrastructure/local-disk-file-storage";
import { handleBlobDirectUpload } from "./infrastructure/vercel-blob-direct-upload";

export type { StoreInvoiceFileResult };

const localStorage = new LocalDiskFileStorage(path.join(process.cwd(), ".uploads"));

/** Vercel has no persistent disk, so local storage only exists off Vercel. */
export function isLocalStorageAvailable(): boolean {
  return !process.env.VERCEL;
}

export async function storeUploadedInvoiceFile(file: File): Promise<StoreInvoiceFileResult> {
  return storeInvoiceFile(
    {
      originalName: file.name,
      contentType: file.type,
      size: file.size,
      bytes: new Uint8Array(await file.arrayBuffer()),
    },
    localStorage,
  );
}

export const handleDirectUploadRequest = handleBlobDirectUpload;
