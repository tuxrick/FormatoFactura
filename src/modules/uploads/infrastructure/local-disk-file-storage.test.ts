// @vitest-environment node
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FileToStore } from "../application/ports/file-storage";
import { LocalDiskFileStorage } from "./local-disk-file-storage";

const file: FileToStore = {
  originalName: "Factura A-1042.PDF",
  contentType: "application/pdf",
  size: 4,
  bytes: new Uint8Array([37, 80, 68, 70]),
};

describe("LocalDiskFileStorage", () => {
  let root: string;

  beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), "uploads-test-"));
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it("escribe los bytes del archivo en la carpeta", async () => {
    const storage = new LocalDiskFileStorage(root);

    const stored = await storage.save(file);

    const written = await readFile(path.join(root, stored.id));
    expect([...written]).toEqual([37, 80, 68, 70]);
  });

  it("devuelve el nombre original y el tamaño", async () => {
    const stored = await new LocalDiskFileStorage(root).save(file);

    expect(stored.originalName).toBe("Factura A-1042.PDF");
    expect(stored.size).toBe(4);
  });

  it("genera un nombre propio que solo conserva la extensión en minúsculas", async () => {
    const stored = await new LocalDiskFileStorage(root).save(file);

    expect(stored.id).toMatch(/^[0-9a-f-]{36}\.pdf$/);
  });

  it("no deja que el nombre del cliente escape de la carpeta", async () => {
    const storage = new LocalDiskFileStorage(root);

    const stored = await storage.save({ ...file, originalName: "../../etc/passwd.pdf" });

    expect(stored.id).not.toContain("/");
    expect(await readdir(root)).toEqual([stored.id]);
  });

  it("crea la carpeta si no existe", async () => {
    const directory = path.join(root, "nested", "uploads");

    const stored = await new LocalDiskFileStorage(directory).save(file);

    expect(await readdir(directory)).toEqual([stored.id]);
  });

  it("guarda dos archivos con el mismo nombre sin sobrescribir", async () => {
    const storage = new LocalDiskFileStorage(root);

    const first = await storage.save(file);
    const second = await storage.save(file);

    expect(first.id).not.toBe(second.id);
    expect(await readdir(root)).toHaveLength(2);
  });
});
