// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { runUploadCatalogCommand, type UploadCatalogDependencies } from "./upload-catalog-command";

type Credentials = { token: string };

function setup(overrides: Partial<Pick<UploadCatalogDependencies<Credentials>, "credentials" | "upload">> = {}) {
  return {
    credentials: { token: "token" } as Credentials | undefined,
    defaultFolder: ".catalog",
    upload: vi.fn(async () => ["logos/a.png", "catalog.json"]),
    log: vi.fn<(line: string) => void>(),
    error: vi.fn<(line: string) => void>(),
    ...overrides,
  };
}

describe("runUploadCatalogCommand", () => {
  it("sube la carpeta por omisión y lista lo que subió", async () => {
    const deps = setup();

    expect(await runUploadCatalogCommand([], deps)).toBe(0);
    expect(deps.upload).toHaveBeenCalledWith(".catalog", { token: "token" });
    expect(deps.log.mock.calls.map(([line]) => line)).toEqual([
      "Catálogo subido a Vercel Blob (2 archivos):",
      "  logos/a.png",
      "  catalog.json",
    ]);
  });

  it("sube la carpeta indicada con --from", async () => {
    const deps = setup();

    await runUploadCatalogCommand(["--from", "otra"], deps);

    expect(deps.upload).toHaveBeenCalledWith("otra", { token: "token" });
  });

  it("muestra la ayuda", async () => {
    const deps = setup();

    expect(await runUploadCatalogCommand(["--help"], deps)).toBe(0);
    expect(deps.log.mock.calls[0][0]).toContain("npm run catalog:upload");
    expect(deps.upload).not.toHaveBeenCalled();
  });

  it("rechaza opciones desconocidas y la falta de credenciales", async () => {
    const unknown = setup();
    expect(await runUploadCatalogCommand(["--otra"], unknown)).toBe(1);
    expect(unknown.error.mock.calls[0][0]).toContain("Uso:");

    const noToken = setup({ credentials: undefined });
    expect(await runUploadCatalogCommand([], noToken)).toBe(1);
    expect(noToken.upload).not.toHaveBeenCalled();
    expect(noToken.error.mock.calls[0][0]).toContain("Faltan las credenciales");
  });

  it("explica por qué no se pudo subir", async () => {
    const deps = setup({ upload: vi.fn(async () => Promise.reject(new Error("El catálogo no es válido"))) });

    expect(await runUploadCatalogCommand([], deps)).toBe(1);
    expect(deps.error).toHaveBeenCalledWith("El catálogo no es válido");
  });
});
