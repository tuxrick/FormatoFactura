import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { createFile } from "@/shared/testing/create-file";
import { INVOICE_FILE_POLICY } from "../domain/invoice-file-policy";
import { UploadFailure } from "../domain/upload-failure";
import { FakeFileUploader } from "../testing/fake-file-uploader";
import { useUploadQueue } from "./use-upload-queue";

function setup() {
  const uploader = new FakeFileUploader();
  const hook = renderHook(() => useUploadQueue(uploader));
  const addFiles = (...files: File[]) => act(() => hook.result.current.addFiles(files));
  return { uploader, hook, addFiles, items: () => hook.result.current.items };
}

describe("useUploadQueue", () => {
  it("empieza sin archivos", () => {
    expect(setup().items()).toEqual([]);
  });

  it("agrega un archivo válido en estado de subida y lo envía", () => {
    const { uploader, addFiles, items } = setup();
    const file = createFile("factura.pdf", { size: 2048 });

    addFiles(file);

    expect(items()).toMatchObject([
      { name: "factura.pdf", size: 2048, status: "uploading", progress: 0, reason: null },
    ]);
    expect(uploader.uploads.map((upload) => upload.file)).toEqual([file]);
  });

  it("actualiza el avance mientras sube", () => {
    const { uploader, addFiles, items } = setup();
    addFiles(createFile("factura.pdf"));

    act(() => uploader.uploads[0].options.onProgress(42));

    expect(items()[0]).toMatchObject({ status: "uploading", progress: 42 });
  });

  it("marca el archivo como subido al terminar", async () => {
    const { uploader, addFiles, items } = setup();
    addFiles(createFile("factura.pdf"));

    await act(async () => uploader.uploads[0].succeed());

    expect(items()[0]).toMatchObject({ status: "uploaded", progress: 100, reason: null });
  });

  it("lista un archivo rechazado con su motivo sin enviarlo", () => {
    const { uploader, addFiles, items } = setup();

    addFiles(
      createFile("cotizacion.docx", { type: "application/msword" }),
      createFile("lote.pdf", { size: INVOICE_FILE_POLICY.maxSizeBytes + 1 }),
    );

    expect(items()).toMatchObject([
      { name: "cotizacion.docx", status: "rejected", reason: "unsupported-format" },
      { name: "lote.pdf", status: "rejected", reason: "too-large" },
    ]);
    expect(uploader.uploads).toHaveLength(0);
  });

  it("marca el archivo como fallido con el motivo del adaptador", async () => {
    const { uploader, addFiles, items } = setup();
    addFiles(createFile("factura.pdf"));

    await act(async () => uploader.uploads[0].fail(new UploadFailure("network-error")));

    expect(items()[0]).toMatchObject({ status: "failed", reason: "network-error" });
  });

  it("usa unknown cuando el adaptador falla con un error inesperado", async () => {
    const { uploader, addFiles, items } = setup();
    addFiles(createFile("factura.pdf"));

    await act(async () => uploader.uploads[0].fail(new Error("boom")));

    expect(items()[0]).toMatchObject({ status: "failed", reason: "unknown" });
  });

  it("reintenta un archivo fallido", async () => {
    const { uploader, hook, addFiles, items } = setup();
    const file = createFile("factura.pdf");
    addFiles(file);
    await act(async () => uploader.uploads[0].fail(new UploadFailure("network-error")));

    act(() => hook.result.current.retry(items()[0].id));

    expect(items()[0]).toMatchObject({ status: "uploading", progress: 0, reason: null });
    expect(uploader.uploads[1].file).toBe(file);

    await act(async () => uploader.uploads[1].succeed());
    expect(items()[0].status).toBe("uploaded");
  });

  it("al quitar un archivo en subida cancela la subida y lo saca de la lista", async () => {
    const { uploader, hook, addFiles, items } = setup();
    addFiles(createFile("factura.pdf"));

    await act(async () => hook.result.current.remove(items()[0].id));

    expect(uploader.uploads[0].options.signal.aborted).toBe(true);
    expect(items()).toEqual([]);
  });

  it("quita de la lista un archivo rechazado", () => {
    const { hook, addFiles, items } = setup();
    addFiles(createFile("cotizacion.docx", { type: "application/msword" }));

    act(() => hook.result.current.remove(items()[0].id));

    expect(items()).toEqual([]);
  });

  it("ignora un archivo que ya está en la lista", () => {
    const { uploader, addFiles, items } = setup();
    addFiles(createFile("factura.pdf", { size: 10, lastModified: 1 }));

    addFiles(createFile("factura.pdf", { size: 10, lastModified: 1 }));

    expect(items()).toHaveLength(1);
    expect(uploader.uploads).toHaveLength(1);
  });

  it("ignora los duplicados dentro de una misma selección", () => {
    const { addFiles, items } = setup();

    addFiles(createFile("factura.pdf"), createFile("factura.pdf"));

    expect(items()).toHaveLength(1);
  });

  it("acepta de nuevo un archivo después de quitarlo", () => {
    const { hook, addFiles, items } = setup();
    addFiles(createFile("cotizacion.docx", { type: "application/msword" }));
    act(() => hook.result.current.remove(items()[0].id));

    addFiles(createFile("cotizacion.docx", { type: "application/msword" }));

    expect(items()).toHaveLength(1);
  });

  it("pone los archivos nuevos al inicio de la lista", () => {
    const { addFiles, items } = setup();
    addFiles(createFile("primera.pdf"));

    addFiles(createFile("segunda.pdf"));

    expect(items().map((item) => item.name)).toEqual(["segunda.pdf", "primera.pdf"]);
  });

  it("cancela las subidas en curso al desmontarse", () => {
    const { uploader, hook, addFiles } = setup();
    addFiles(createFile("factura.pdf"));

    hook.unmount();

    expect(uploader.uploads[0].options.signal.aborted).toBe(true);
  });
});
