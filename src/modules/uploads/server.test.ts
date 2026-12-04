// @vitest-environment node
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { save, constructedWith } = vi.hoisted(() => ({
  save: vi.fn(),
  constructedWith: [] as string[],
}));

vi.mock("./infrastructure/local-disk-file-storage", () => ({
  LocalDiskFileStorage: class {
    constructor(directory: string) {
      constructedWith.push(directory);
    }
    save = save;
  },
}));

import { isLocalStorageAvailable, storeUploadedInvoiceFile } from "./server";

describe("isLocalStorageAvailable", () => {
  it("está disponible fuera de Vercel", () => {
    vi.stubEnv("VERCEL", "");

    expect(isLocalStorageAvailable()).toBe(true);
  });

  it("no está disponible en Vercel", () => {
    vi.stubEnv("VERCEL", "1");

    expect(isLocalStorageAvailable()).toBe(false);
  });
});

describe("storeUploadedInvoiceFile", () => {
  beforeEach(() => {
    save.mockReset();
  });

  it("usa la carpeta .uploads del proyecto como almacenamiento", () => {
    expect(constructedWith).toEqual([path.join(process.cwd(), ".uploads")]);
  });

  it("entrega al almacenamiento el nombre, tipo, tamaño y bytes del archivo", async () => {
    save.mockResolvedValue({ id: "id.pdf", originalName: "factura.pdf", size: 3 });
    const file = new File([new Uint8Array([1, 2, 3])], "factura.pdf", {
      type: "application/pdf",
    });

    const result = await storeUploadedInvoiceFile(file);

    expect(save).toHaveBeenCalledExactlyOnceWith({
      originalName: "factura.pdf",
      contentType: "application/pdf",
      size: 3,
      bytes: new Uint8Array([1, 2, 3]),
    });
    expect(result).toEqual({
      ok: true,
      file: { id: "id.pdf", originalName: "factura.pdf", size: 3 },
    });
  });

  it("rechaza un archivo no admitido sin guardarlo", async () => {
    const file = new File(["x"], "cotizacion.docx", { type: "application/msword" });

    const result = await storeUploadedInvoiceFile(file);

    expect(result).toEqual({ ok: false, reason: "unsupported-format" });
    expect(save).not.toHaveBeenCalled();
  });
});
