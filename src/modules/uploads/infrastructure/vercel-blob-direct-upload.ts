import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { INVOICE_FILE_POLICY } from "../domain/invoice-file-policy";

/**
 * Production adapter (server half): issues short-lived tokens so the browser
 * uploads straight to Vercel Blob, enforcing the invoice file policy.
 * Needs BLOB_READ_WRITE_TOKEN, set automatically when a Blob store is linked.
 *
 * It takes the web Request because the Vercel Blob protocol is defined at
 * that level; this is why it has no application port of its own.
 */
export async function handleBlobDirectUpload(request: Request): Promise<unknown> {
  const body = (await request.json()) as HandleUploadBody;
  return handleUpload({
    request,
    body,
    onBeforeGenerateToken: async () => ({
      allowedContentTypes: [...INVOICE_FILE_POLICY.acceptedContentTypes],
      maximumSizeInBytes: INVOICE_FILE_POLICY.maxSizeBytes,
      addRandomSuffix: true,
    }),
  });
}
