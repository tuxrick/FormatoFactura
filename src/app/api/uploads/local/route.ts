import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { getRejectionReason } from "@/features/uploads/validation";

/**
 * Development-only storage: writes uploads to `.uploads/` in the project.
 * Vercel has no persistent disk and caps request bodies at 4.5 MB, so
 * deployments must use the Blob route instead (NEXT_PUBLIC_UPLOAD_DRIVER=blob).
 */
const UPLOAD_DIRECTORY = path.join(process.cwd(), ".uploads");

export async function POST(request: Request) {
  if (process.env.VERCEL) {
    return Response.json(
      { error: "Almacenamiento local no disponible" },
      { status: 404 },
    );
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "No se recibió ningún archivo" }, { status: 400 });
  }

  const rejectionReason = getRejectionReason(file);
  if (rejectionReason) {
    return Response.json({ error: rejectionReason }, { status: 422 });
  }

  // The stored name never comes from the client: only the extension is kept.
  const storedName = `${randomUUID()}${path.extname(file.name).toLowerCase()}`;
  await mkdir(UPLOAD_DIRECTORY, { recursive: true });
  await writeFile(
    path.join(UPLOAD_DIRECTORY, storedName),
    Buffer.from(await file.arrayBuffer()),
  );

  return Response.json({ id: storedName, name: file.name, size: file.size });
}
