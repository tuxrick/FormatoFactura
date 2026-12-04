import { findRejectionReason, type RejectionReason } from "../domain/invoice-file-policy";
import type { FileStorage, FileToStore, StoredFile } from "./ports/file-storage";

export type StoreInvoiceFileResult =
  | { ok: true; file: StoredFile }
  | { ok: false; reason: RejectionReason };

/** Use case: accept an invoice file if it meets the policy, then store it. */
export async function storeInvoiceFile(
  file: FileToStore,
  storage: FileStorage,
): Promise<StoreInvoiceFileResult> {
  const reason = findRejectionReason({
    name: file.originalName,
    contentType: file.contentType,
    size: file.size,
  });
  if (reason) {
    return { ok: false, reason };
  }
  return { ok: true, file: await storage.save(file) };
}
