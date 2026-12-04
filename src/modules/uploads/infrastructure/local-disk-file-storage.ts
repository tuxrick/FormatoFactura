import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { FileStorage, FileToStore, StoredFile } from "../application/ports/file-storage";

/** Development adapter: keeps files in a folder on this machine. */
export class LocalDiskFileStorage implements FileStorage {
  constructor(private readonly directory: string) {}

  async save(file: FileToStore): Promise<StoredFile> {
    // The stored name never comes from the client: only the extension is kept.
    const id = `${randomUUID()}${path.extname(file.originalName).toLowerCase()}`;
    await mkdir(this.directory, { recursive: true });
    await writeFile(path.join(this.directory, id), file.bytes);
    return { id, originalName: file.originalName, size: file.size };
  }
}
