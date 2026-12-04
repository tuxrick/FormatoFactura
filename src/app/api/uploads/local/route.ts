import { isLocalStorageAvailable, storeUploadedInvoiceFile } from "@/modules/uploads/server";

/** Development-only upload: translates HTTP to the uploads module and back. */
export async function POST(request: Request) {
  if (!isLocalStorageAvailable()) {
    return Response.json({ error: "storage-unavailable" }, { status: 404 });
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "unknown" }, { status: 400 });
  }

  const result = await storeUploadedInvoiceFile(file);
  if (!result.ok) {
    return Response.json({ error: result.reason }, { status: 422 });
  }
  return Response.json(result.file);
}
