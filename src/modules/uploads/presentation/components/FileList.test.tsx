import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { UploadItem } from "../use-upload-queue";
import { FileList } from "./FileList";

function item(overrides: Partial<UploadItem> & Pick<UploadItem, "id" | "name">): UploadItem {
  return { size: 1024 * 1024, status: "uploaded", progress: 100, reason: null, ...overrides };
}

function setup(items: UploadItem[]) {
  const onRetry = vi.fn();
  const onRemove = vi.fn();
  render(<FileList items={items} onRetry={onRetry} onRemove={onRemove} />);
  const row = (name: string) => screen.getByText(name).closest("li")!;
  return { onRetry, onRemove, row };
}

describe("FileList", () => {
  it("muestra una fila por archivo con su nombre y tamaño", () => {
    const { row } = setup([
      item({ id: "1", name: "factura.pdf", size: 3_400_000 }),
      item({ id: "2", name: "ticket.jpg", size: 180_000 }),
    ]);

    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(within(row("factura.pdf")).getByText("3.2 MB")).toBeDefined();
    expect(within(row("ticket.jpg")).getByText("176 KB")).toBeDefined();
  });

  it("resume cuántos archivos se subieron y cuánto pesan", () => {
    setup([
      item({ id: "1", name: "a.pdf", size: 1024 * 1024 }),
      item({ id: "2", name: "b.pdf", size: 2 * 1024 * 1024 }),
      item({ id: "3", name: "c.docx", status: "rejected", reason: "unsupported-format" }),
    ]);

    expect(screen.getByText("2 de 3 subidos · 3.0 MB")).toBeDefined();
  });

  it("no muestra peso en el resumen cuando nada se ha subido", () => {
    setup([item({ id: "1", name: "a.pdf", status: "uploading", progress: 10 })]);

    expect(screen.getByText("0 de 1 subido")).toBeDefined();
  });

  it("marca como subido un archivo terminado y no le ofrece acciones", () => {
    const { row } = setup([item({ id: "1", name: "factura.pdf" })]);

    expect(within(row("factura.pdf")).getByText("Subido")).toBeDefined();
    expect(within(row("factura.pdf")).queryByRole("button")).toBeNull();
  });

  it("muestra el avance de un archivo en subida", () => {
    const { row } = setup([
      item({ id: "1", name: "factura.pdf", status: "uploading", progress: 41.6 }),
    ]);

    const progress = within(row("factura.pdf")).getByRole("progressbar");
    expect(progress.getAttribute("aria-valuenow")).toBe("42");
    expect(within(row("factura.pdf")).getByText("42%")).toBeDefined();
  });

  it("permite cancelar un archivo en subida", async () => {
    const { onRemove } = setup([
      item({ id: "1", name: "factura.pdf", status: "uploading", progress: 10 }),
    ]);

    await userEvent.click(screen.getByRole("button", { name: "Cancelar factura.pdf" }));

    expect(onRemove).toHaveBeenCalledExactlyOnceWith("1");
  });

  it("muestra el motivo de un archivo fallido y permite reintentarlo", async () => {
    const { onRetry, onRemove, row } = setup([
      item({ id: "1", name: "factura.pdf", status: "failed", reason: "network-error" }),
    ]);

    expect(within(row("factura.pdf")).getByText("Error de red")).toBeDefined();
    await userEvent.click(screen.getByRole("button", { name: "Reintentar factura.pdf" }));

    expect(onRetry).toHaveBeenCalledExactlyOnceWith("1");
    expect(onRemove).not.toHaveBeenCalled();
  });

  it("muestra el motivo de un archivo rechazado y permite quitarlo", async () => {
    const { onRemove, row } = setup([
      item({ id: "1", name: "lote.pdf", status: "rejected", reason: "too-large" }),
    ]);

    expect(within(row("lote.pdf")).getByText("Supera 20 MB")).toBeDefined();
    await userEvent.click(screen.getByRole("button", { name: "Quitar lote.pdf" }));

    expect(onRemove).toHaveBeenCalledExactlyOnceWith("1");
  });

  it("usa un texto genérico cuando un fallo no trae motivo", () => {
    const { row } = setup([item({ id: "1", name: "factura.pdf", status: "failed" })]);

    expect(within(row("factura.pdf")).getByText("No se pudo subir")).toBeDefined();
  });
});
