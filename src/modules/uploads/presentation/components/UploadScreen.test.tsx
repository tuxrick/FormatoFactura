import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { createFile } from "@/shared/testing/create-file";
import { FakeFileUploader } from "../../testing/fake-file-uploader";
import { UploadScreen } from "./UploadScreen";

function setup() {
  const uploader = new FakeFileUploader();
  const view = render(<UploadScreen uploader={uploader} />);
  const input = view.container.querySelector<HTMLInputElement>('input[type="file"]')!;
  return { uploader, input };
}

describe("UploadScreen", () => {
  it("muestra el título, los formatos admitidos y la zona de arrastre", () => {
    setup();

    expect(screen.getByRole("heading", { level: 1, name: "Subir facturas" })).toBeDefined();
    expect(screen.getByText("PDF, JPG o PNG. Hasta 20 MB por archivo.")).toBeDefined();
    expect(screen.getByRole("region", { name: "Zona para subir facturas" })).toBeDefined();
  });

  it("no muestra la lista mientras no hay archivos", () => {
    setup();

    expect(screen.queryByRole("heading", { name: "Archivos" })).toBeNull();
  });

  it("lista el archivo elegido y lo marca como subido al terminar", async () => {
    const { uploader, input } = setup();

    await userEvent.upload(input, createFile("factura.pdf"));

    expect(screen.getByRole("heading", { name: "Archivos" })).toBeDefined();
    expect(screen.getByText("factura.pdf")).toBeDefined();
    expect(screen.getByRole("progressbar")).toBeDefined();

    await act(async () => uploader.uploads[0].succeed());

    expect(screen.getByText("Subido")).toBeDefined();
    expect(screen.getByText("1 de 1 subido · 1 KB")).toBeDefined();
  });

  it("vuelve a ocultar la lista al quitar el último archivo", async () => {
    const { input } = setup();
    await userEvent.upload(input, createFile("factura.pdf"));

    await userEvent.click(screen.getByRole("button", { name: "Cancelar factura.pdf" }));

    expect(screen.queryByRole("heading", { name: "Archivos" })).toBeNull();
  });
});
