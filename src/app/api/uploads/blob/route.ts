import { handleDirectUploadRequest } from "@/modules/uploads/server";

/**
 * Token endpoint for direct uploads to Vercel Blob.
 *
 * TODO: require an authenticated session before delegating. Until then anyone
 * who can reach this route can upload files to the store.
 */
export async function POST(request: Request) {
  try {
    return Response.json(await handleDirectUploadRequest(request));
  } catch (error) {
    console.error("No se pudo autorizar la subida directa", error);
    return Response.json({ error: "unknown" }, { status: 400 });
  }
}
