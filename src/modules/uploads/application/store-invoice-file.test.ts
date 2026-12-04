import { describe, expect, it, vi } from "vitest";
import { INVOICE_FILE_POLICY } from "../domain/invoice-file-policy";
import type { FileStorage, FileToStore } from "./ports/file-storage";
import { storeInvoiceFile } from "./store-invoice-file";

function createStorage(): FileStorage & { save: ReturnType<typeof vi.fn> } {
  return {
    save: vi.fn(async (file: FileToStore) => ({
      id: "stored-id.pdf",
      originalName: file.originalName,
      size: file.size,
    })),
  };
}

const validFile: FileToStore = {
  originalName: "factura.pdf",
  contentType: "application/pdf",
  size: 3,
  bytes: new Uint8Array([1, 2, 3]),
};

describe("storeInvoiceFile", () => {
  it("guarda un archivo válido y devuelve el archivo guardado", async () => {
    const storage = createStorage();

    const result = await storeInvoiceFile(validFile, storage);

    expect(storage.save).toHaveBeenCalledExactlyOnceWith(validFile);
    expect(result).toEqual({
      ok: true,
      file: { id: "stored-id.pdf", originalName: "factura.pdf", size: 3 },
    });
  });

  it.each([
    ["un formato no admitido", { originalName: "cotizacion.docx" }, "unsupported-format"],
    ["un archivo vacío", { size: 0 }, "empty-file"],
    ["un archivo demasiado grande", { size: INVOICE_FILE_POLICY.maxSizeBytes + 1 }, "too-large"],
  ])("rechaza %s sin guardarlo", async (_label, overrides, reason) => {
    const storage = createStorage();

    const result = await storeInvoiceFile({ ...validFile, ...overrides }, storage);

    expect(result).toEqual({ ok: false, reason });
    expect(storage.save).not.toHaveBeenCalled();
  });

  it("propaga el error si el almacenamiento falla", async () => {
    const storage = createStorage();
    storage.save.mockRejectedValue(new Error("disco lleno"));

    await expect(storeInvoiceFile(validFile, storage)).rejects.toThrow("disco lleno");
  });
});
