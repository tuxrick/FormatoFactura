// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { BlobCatalogFiles, CATALOG_BLOB_PREFIX, type BlobApi, type BlobCredentials } from "./blob-catalog-files";

function blobApi(found: Partial<Record<string, string>> = {}) {
  const api = {
    get: vi.fn(async (pathname: string) => {
      const content = found[pathname];
      if (content === undefined) return null;
      return { statusCode: 200, stream: new Response(content).body };
    }),
    put: vi.fn(async () => ({})),
  };
  return api;
}

function filesWith(api: ReturnType<typeof blobApi>, credentials: BlobCredentials = { token: "vercel_blob_rw_token" }) {
  return new BlobCatalogFiles(credentials, api as unknown as BlobApi);
}

describe("BlobCatalogFiles", () => {
  it("lee un archivo privado del almacén, sin caché y con el token", async () => {
    const api = blobApi({ [`${CATALOG_BLOB_PREFIX}catalog.json`]: "{}" });

    const data = await filesWith(api).read("catalog.json");

    expect(new TextDecoder().decode(data ?? undefined)).toBe("{}");
    expect(api.get).toHaveBeenCalledWith("catalog/catalog.json", {
      access: "private",
      useCache: false,
      token: "vercel_blob_rw_token",
    });
  });

  it("usa el token OIDC con el id del almacén cuando no hay token de lectura y escritura", async () => {
    const api = blobApi();

    await filesWith(api, { oidcToken: "oidc", storeId: "store_1" }).read("catalog.json");

    expect(api.get).toHaveBeenCalledWith("catalog/catalog.json", {
      access: "private",
      useCache: false,
      oidcToken: "oidc",
      storeId: "store_1",
    });
  });

  it("devuelve null si el archivo no está en el almacén", async () => {
    expect(await filesWith(blobApi()).read("logos/x.png")).toBeNull();
  });

  it("dice dónde está el catálogo sin mostrar el token", () => {
    expect(filesWith(blobApi()).location).toBe("Vercel Blob (catalog/)");
  });

  it.each([
    ["catalog.json", "application/json"],
    ["logos/a.PNG", "image/png"],
    ["logos/a.jpg", "image/jpeg"],
    ["logos/a.jpeg", "image/jpeg"],
    ["notas", "application/octet-stream"],
  ])("sube %s como privado, sin sufijo y reemplazando el anterior", async (name, contentType) => {
    const api = blobApi();

    await filesWith(api).write(name, new Uint8Array([1, 2]));

    expect(api.put).toHaveBeenCalledWith(`catalog/${name}`, Buffer.from([1, 2]), {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType,
      token: "vercel_blob_rw_token",
    });
  });
});
