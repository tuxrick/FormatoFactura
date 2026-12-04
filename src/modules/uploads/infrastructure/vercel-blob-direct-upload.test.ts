// @vitest-environment node
import { handleUpload } from "@vercel/blob/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { INVOICE_FILE_POLICY } from "../domain/invoice-file-policy";
import { handleBlobDirectUpload } from "./vercel-blob-direct-upload";

vi.mock("@vercel/blob/client", () => ({ handleUpload: vi.fn() }));

const handleUploadMock = vi.mocked(handleUpload);

function createRequest(body: unknown): Request {
  return new Request("http://localhost/api/uploads/blob", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

describe("handleBlobDirectUpload", () => {
  beforeEach(() => {
    handleUploadMock.mockReset();
  });

  it("delega en Vercel Blob con la petición y su cuerpo, y devuelve su resultado", async () => {
    const body = { type: "blob.generate-client-token", payload: { pathname: "invoices/a.pdf" } };
    const request = createRequest(body);
    const blobResult = { type: "blob.generate-client-token", clientToken: "token" };
    handleUploadMock.mockResolvedValue(blobResult as Awaited<ReturnType<typeof handleUpload>>);

    const result = await handleBlobDirectUpload(request);

    expect(result).toBe(blobResult);
    expect(handleUploadMock).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ request, body }),
    );
  });

  it("limita el permiso de subida a la política de facturas", async () => {
    handleUploadMock.mockResolvedValue({} as Awaited<ReturnType<typeof handleUpload>>);
    await handleBlobDirectUpload(createRequest({}));

    const { onBeforeGenerateToken } = handleUploadMock.mock.calls[0][0];
    const tokenOptions = await onBeforeGenerateToken("invoices/a.pdf", null, false);

    expect(tokenOptions).toEqual({
      allowedContentTypes: [...INVOICE_FILE_POLICY.acceptedContentTypes],
      maximumSizeInBytes: INVOICE_FILE_POLICY.maxSizeBytes,
      addRandomSuffix: true,
    });
  });

  it("propaga el error si Vercel Blob rechaza la petición", async () => {
    handleUploadMock.mockRejectedValue(new Error("sin token"));

    await expect(handleBlobDirectUpload(createRequest({}))).rejects.toThrow("sin token");
  });
});
