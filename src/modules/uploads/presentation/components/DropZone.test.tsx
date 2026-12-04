import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { createFile } from "@/shared/testing/create-file";
import { FILE_INPUT_ACCEPT } from "../messages";
import { DropZone } from "./DropZone";

function setup(compact = false) {
  const onFiles = vi.fn();
  const view = render(<DropZone onFiles={onFiles} compact={compact} />);
  const zone = screen.getByRole("region", { name: "Zona para subir facturas" });
  const input = view.container.querySelector<HTMLInputElement>('input[type="file"]')!;
  return { onFiles, zone, input };
}

function dragData(files: File[], types = ["Files"]) {
  return { dataTransfer: { files, types } };
}

describe("DropZone", () => {
  it("invita a arrastrar o elegir archivos", () => {
    setup();

    expect(screen.getByText("Arrastra tus facturas aquí")).toBeDefined();
    expect(screen.getByRole("button", { name: "Seleccionar archivos" })).toBeDefined();
  });

  it("limita el selector a los formatos admitidos y permite varios archivos", () => {
    const { input } = setup();

    expect(input.accept).toBe(FILE_INPUT_ACCEPT);
    expect(input.multiple).toBe(true);
  });

  it("abre el selector de archivos al pulsar el botón", async () => {
    const { input } = setup();
    const openPicker = vi.spyOn(input, "click");

    await userEvent.click(screen.getByRole("button", { name: "Seleccionar archivos" }));

    expect(openPicker).toHaveBeenCalledOnce();
  });

  it("entrega los archivos elegidos con el selector", async () => {
    const { onFiles, input } = setup();
    const files = [createFile("a.pdf"), createFile("b.pdf")];

    await userEvent.upload(input, files);

    expect(onFiles).toHaveBeenCalledExactlyOnceWith(files);
  });

  it("vacía el selector para poder elegir el mismo archivo otra vez", async () => {
    const { input } = setup();

    await userEvent.upload(input, createFile("a.pdf"));

    expect(input.value).toBe("");
  });

  it("entrega los archivos soltados sobre la zona", () => {
    const { onFiles, zone } = setup();
    const files = [createFile("a.pdf")];

    fireEvent.drop(zone, dragData(files));

    expect(onFiles).toHaveBeenCalledExactlyOnceWith(files);
  });

  it("avisa que se puede soltar mientras se arrastra un archivo encima", () => {
    const { zone } = setup();

    fireEvent.dragEnter(zone, dragData([]));

    expect(screen.getByText("Suelta para subir")).toBeDefined();
    expect(zone.dataset.dragging).toBe("true");
  });

  it("no reacciona al arrastrar algo que no es un archivo", () => {
    const { zone } = setup();

    fireEvent.dragEnter(zone, dragData([], ["text/plain"]));

    expect(zone.dataset.dragging).toBe("false");
  });

  it("vuelve al estado normal cuando el archivo sale de la zona", () => {
    const { zone } = setup();
    fireEvent.dragEnter(zone, dragData([]));

    fireEvent.dragLeave(zone);

    expect(screen.getByText("Arrastra tus facturas aquí")).toBeDefined();
  });

  it("sigue resaltada mientras el arrastre pasa por sus elementos internos", () => {
    const { zone } = setup();
    fireEvent.dragEnter(zone, dragData([]));
    fireEvent.dragEnter(screen.getByRole("button"), dragData([]));

    fireEvent.dragLeave(screen.getByRole("button"));

    expect(zone.dataset.dragging).toBe("true");
  });

  it("deja de estar resaltada después de soltar", () => {
    const { zone } = setup();
    fireEvent.dragEnter(zone, dragData([]));

    fireEvent.drop(zone, dragData([createFile("a.pdf")]));

    expect(zone.dataset.dragging).toBe("false");
  });

  it("permite soltar sobre la zona", () => {
    const { zone } = setup();

    // fireEvent returns false when the handler called preventDefault.
    expect(fireEvent.dragOver(zone, dragData([]))).toBe(false);
  });

  it("evita que un archivo soltado fuera de la zona reemplace la página", () => {
    setup();

    expect(fireEvent.dragOver(window, dragData([]))).toBe(false);
    expect(fireEvent.drop(window, dragData([]))).toBe(false);
  });

  it("no interfiere con arrastres de la página que no son archivos", () => {
    setup();

    expect(fireEvent.dragOver(window, dragData([], ["text/plain"]))).toBe(true);
  });

  it("deja de vigilar la página al desmontarse", () => {
    const { unmount } = render(<DropZone onFiles={vi.fn()} compact />);

    unmount();

    expect(fireEvent.drop(window, dragData([]))).toBe(true);
  });
});
