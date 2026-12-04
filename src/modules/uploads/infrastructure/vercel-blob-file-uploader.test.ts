import { upload } from "@vercel/blob/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFile } from "@/shared/testing/create-file";
import { UploadFailure } from "../domain/upload-failure";
import { UPLOAD_ENDPOINTS } from "./endpoints";
import { VercelBlobFileUploader } from "./vercel-blob-file-uploader";

vi.mock("@vercel/blob/client", () => ({ upload: vi.fn() }));

const uploadMock = vi.mocked(upload);

function createOptions() {
  return { onProgress: vi.fn(), signal: new AbortController().signal };
}

describe("VercelBlobFileUploader", () => {
  beforeEach(() => {
    uploadMock.mockReset();
  });

  it("sube el archivo como privado a la carpeta de facturas", async () => {
    const file = createFile("factura.pdf");
    const options = createOptions();

    await new VercelBlobFileUploader().upload(file, options);

    expect(uploadMock).toHaveBeenCalledExactlyOnceWith(
      "invoices/factura.pdf",
      file,
      expect.objectContaining({
        access: "private",
        handleUploadUrl: UPLOAD_ENDPOINTS.blob,
        abortSignal: options.signal,
      }),
    );
  });

  it("informa el avance que reporta Vercel Blob", async () => {
    const options = createOptions();
    uploadMock.mockImplementation(async (_pathname, _body, blobOptions) => {
      blobOptions.onUploadProgress?.({ loaded: 40, total: 100, percentage: 40 });
      return {} as Awaited<ReturnType<typeof upload>>;
    });

    await new VercelBlobFileUploader().upload(createFile("factura.pdf"), options);

    expect(options.onProgress).toHaveBeenCalledExactlyOnceWith(40);
  });

  it("convierte cualquier error en un UploadFailure unknown", async () => {
    uploadMock.mockRejectedValue(new Error("token inválido"));

    const promise = new VercelBlobFileUploader().upload(createFile("a.pdf"), createOptions());

    await expect(promise).rejects.toBeInstanceOf(UploadFailure);
    await expect(promise).rejects.toHaveProperty("reason", "unknown");
  });

  it("deja pasar el AbortError de una subida cancelada", async () => {
    uploadMock.mockRejectedValue(new DOMException("Upload aborted", "AbortError"));

    const promise = new VercelBlobFileUploader().upload(createFile("a.pdf"), createOptions());

    await expect(promise).rejects.toHaveProperty("name", "AbortError");
    await expect(promise).rejects.not.toBeInstanceOf(UploadFailure);
  });
});
