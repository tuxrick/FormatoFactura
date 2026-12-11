// @vitest-environment node
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DirectoryCatalogFiles } from "./catalog-files";

let directory: string;

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "catalog-files-"));
});

afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
});

describe("DirectoryCatalogFiles", () => {
  it("lee los bytes de un archivo de la carpeta", async () => {
    await writeFile(path.join(directory, "catalog.json"), "{}");
    const files = new DirectoryCatalogFiles(directory);

    expect(files.location).toBe(directory);
    expect(new TextDecoder().decode((await files.read("catalog.json")) ?? undefined)).toBe("{}");
  });

  it("devuelve null si el archivo no existe", async () => {
    expect(await new DirectoryCatalogFiles(directory).read("no-existe.png")).toBeNull();
  });

  it("deja pasar los demás errores de lectura", async () => {
    await expect(new DirectoryCatalogFiles(directory).read(".")).rejects.toThrow();
  });
});
