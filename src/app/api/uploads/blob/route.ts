import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import {
  ACCEPTED_CONTENT_TYPES,
  MAX_FILE_SIZE_BYTES,
} from "@/features/uploads/constants";

/**
 * Issues short-lived tokens so the browser can upload straight to Vercel Blob.
 * Needs BLOB_READ_WRITE_TOKEN (set automatically when a Blob store is linked).
 *
 * TODO: require an authenticated session before issuing a token. Until then
 * anyone who can reach this route can upload files to the store.
 */
export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadBody;

  try {
    const result = await handleUpload({
      request,
      body,
      onBeforeGenerateToken: async () => ({
        allowedContentTypes: [...ACCEPTED_CONTENT_TYPES],
        maximumSizeInBytes: MAX_FILE_SIZE_BYTES,
        addRandomSuffix: true,
      }),
    });
    return Response.json(result);
  } catch (error) {
    console.error("No se pudo generar el token de subida", error);
    return Response.json({ error: "No se pudo subir" }, { status: 400 });
  }
}
