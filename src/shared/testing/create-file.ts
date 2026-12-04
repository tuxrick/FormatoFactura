interface FileOptions {
  type?: string;
  /** Reported size in bytes, without allocating that much memory. */
  size?: number;
  lastModified?: number;
}

/** Builds a File for tests. Defaults to a small PDF. */
export function createFile(name: string, options: FileOptions = {}): File {
  const file = new File(["contenido"], name, {
    type: options.type ?? "application/pdf",
    lastModified: options.lastModified ?? 0,
  });
  if (options.size !== undefined) {
    Object.defineProperty(file, "size", { value: options.size });
  }
  return file;
}
