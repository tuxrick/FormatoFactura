import { get, put } from "@vercel/blob";
import type { WritableCatalogFiles } from "./catalog-files";

/** Folder of the Blob store that holds the catalog. */
export const CATALOG_BLOB_PREFIX = "catalog/";

/**
 * How to reach the private store: its read-write token (what Vercel gives the
 * deployment), or a Vercel OIDC token with the store id (what
 * `vercel env pull` brings to a computer, since the token is a secret).
 */
export type BlobCredentials = { token: string } | { oidcToken: string; storeId: string };

/** The part of the Vercel Blob SDK this adapter uses; replaced in tests. */
export interface BlobApi {
  get: typeof get;
  put: typeof put;
}

const CONTENT_TYPES: Record<string, string> = {
  json: "application/json",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
};

function contentType(name: string): string {
  return CONTENT_TYPES[name.split(".").pop()?.toLowerCase() ?? ""] ?? "application/octet-stream";
}

/**
 * Adapter: a private Vercel Blob store. The files are never public: only the
 * server reads them, with the store's credentials. Reads skip the CDN cache, so an
 * uploaded catalog is used right away, without deploying again.
 */
export class BlobCatalogFiles implements WritableCatalogFiles {
  constructor(
    private readonly credentials: BlobCredentials,
    private readonly blob: BlobApi = { get, put },
  ) {}

  get location(): string {
    return `Vercel Blob (${CATALOG_BLOB_PREFIX})`;
  }

  async read(name: string): Promise<Uint8Array | null> {
    const result = await this.blob.get(CATALOG_BLOB_PREFIX + name, {
      access: "private",
      useCache: false,
      ...this.credentials,
    });
    if (result === null || result.statusCode !== 200) return null;
    return new Uint8Array(await new Response(result.stream).arrayBuffer());
  }

  async write(name: string, data: Uint8Array): Promise<void> {
    await this.blob.put(CATALOG_BLOB_PREFIX + name, Buffer.from(data), {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: contentType(name),
      ...this.credentials,
    });
  }
}
