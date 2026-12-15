import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { WindowFileDrop } from "./WindowFileDrop";

const XML_FILE = new File(["<cfdi/>"], "factura.xml", { type: "text/xml" });

function withFiles(files: File[] = []) {
  return { dataTransfer: { types: ["Files"], files, dropEffect: "none" } };
}

function drag(type: "dragEnter" | "dragOver" | "dragLeave" | "drop", init: object) {
  act(() => {
    fireEvent[type](window, init);
  });
}

describe("WindowFileDrop", () => {
  it("avisa dónde soltar mientras se arrastra un archivo y lo entrega al soltarlo", () => {
    const onFile = vi.fn();
    render(<WindowFileDrop enabled onFile={onFile} />);

    drag("dragEnter", withFiles());
    expect(screen.getByRole("status").textContent).toBe("Suelta el XML para leer la factura");

    drag("drop", withFiles([XML_FILE]));
    expect(onFile).toHaveBeenCalledWith(XML_FILE);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("deja de avisar solo cuando el archivo sale de la ventana", () => {
    render(<WindowFileDrop enabled onFile={vi.fn()} />);

    drag("dragEnter", withFiles());
    drag("dragEnter", withFiles());
    drag("dragLeave", withFiles());
    expect(screen.getByRole("status")).toBeDefined();

    drag("dragLeave", withFiles());
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("permite soltar el archivo en lugar de que el navegador lo abra", () => {
    render(<WindowFileDrop enabled onFile={vi.fn()} />);
    const event = new Event("dragover", { cancelable: true });
    Object.assign(event, withFiles());

    act(() => {
      window.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);
  });

  it("ignora lo que se arrastra sin archivos, como texto", () => {
    const onFile = vi.fn();
    render(<WindowFileDrop enabled onFile={onFile} />);

    drag("dragEnter", { dataTransfer: { types: ["text/plain"], files: [] } });
    drag("drop", { dataTransfer: { types: ["text/plain"], files: [] } });

    expect(screen.queryByRole("status")).toBeNull();
    expect(onFile).not.toHaveBeenCalled();
  });

  it("no recibe archivos mientras está desactivado", () => {
    const onFile = vi.fn();
    render(<WindowFileDrop enabled={false} onFile={onFile} />);

    drag("dragEnter", withFiles());
    drag("dragOver", withFiles());
    expect(screen.queryByRole("status")).toBeNull();

    drag("drop", withFiles([XML_FILE]));
    expect(onFile).not.toHaveBeenCalled();
  });
});
