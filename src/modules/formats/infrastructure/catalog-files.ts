import { readFile } from "node:fs/promises";
import path from "node:path";

/**
 * Where the catalog's files live: `catalog.json` and the logos it names. Each
 * adapter only moves bytes; reading and checking the catalog is done once, by
 * the repository.
 */
export interface CatalogFiles {
  /** Where the files are, for setup error messages. */
  readonly location: string;
  /** The file's bytes, or null when it does not exist. */
  read(name: string): Promise<Uint8Array | null>;
}

/** A catalog that can also be written, to upload it somewhere. */
export interface WritableCatalogFiles extends CatalogFiles {
  write(name: string, data: Uint8Array): Promise<void>;
}

function isMissingFile(error: unknown): boolean {
  return (error as NodeJS.ErrnoException).code === "ENOENT";
}

/** Adapter: a folder on disk, such as `.catalog` while developing. */
export class DirectoryCatalogFiles implements CatalogFiles {
  constructor(private readonly directory: string) {}

  get location(): string {
    return this.directory;
  }

  async read(name: string): Promise<Uint8Array | null> {
    try {
      return new Uint8Array(await readFile(path.join(/* turbopackIgnore: true */ this.directory, name)));
    } catch (error) {
      if (isMissingFile(error)) return null;
      throw error;
    }
  }
}
