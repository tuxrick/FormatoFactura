// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { isLocalStorageAvailable, storeUploadedInvoiceFile } from "@/modules/uploads/server";
import { POST } from "./route";

vi.mock("@/modules/uploads/server", () => ({
  isLocalStorageAvailable: vi.fn(),
  storeUploadedInvoiceFile: vi.fn(),
}));

const isAvailable = vi.mocked(isLocalStorageAvailable);
const storeFile = vi.mocked(storeUploadedInvoiceFile);

function createRequest(file?: File): Request {
  const body = new FormData();
  if (file) body.append("file", file);
  return new Request("http://localhost/api/uploads/local", { method: "POST", body });
}

const invoice = new File([new Uint8Array([1, 2, 3])], "factura.pdf", {
  type: "application/pdf",
});

describe("POST /api/uploads/local", () => {
  beforeEach(() => {
    isAvailable.mockReset().mockReturnValue(true);
    storeFile.mockReset();
  });

  it("responde 200 con el archivo guardado", async () => {
    storeFile.mockResolvedValue({
      ok: true,
      file: { id: "id.pdf", originalName: "factura.pdf", size: 3 },
    });

    const response = await POST(createRequest(invoice));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ id: "id.pdf", originalName: "factura.pdf", size: 3 });
    expect(storeFile.mock.calls[0][0].name).toBe("factura.pdf");
  });

  it("responde 422 con el motivo cuando el archivo se rechaza", async () => {
    storeFile.mockResolvedValue({ ok: false, reason: "too-large" });

    const response = await POST(createRequest(invoice));

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "too-large" });
  });

  it("responde 400 cuando la petición no trae archivo", async () => {
    const response = await POST(createRequest());

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "unknown" });
    expect(storeFile).not.toHaveBeenCalled();
  });

  it("responde 400 cuando el cuerpo no es un formulario", async () => {
    const request = new Request("http://localhost/api/uploads/local", {
      method: "POST",
      body: "texto",
    });

    const response = await POST(request);

    expect(response.status).toBe(400);
  });

  it("responde 404 sin guardar nada cuando no hay almacenamiento local", async () => {
    isAvailable.mockReturnValue(false);

    const response = await POST(createRequest(invoice));

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "storage-unavailable" });
    expect(storeFile).not.toHaveBeenCalled();
  });
});
