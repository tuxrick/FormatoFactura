/** Server-side port: where accepted invoice files are kept. */
export interface FileToStore {
  originalName: string;
  contentType: string;
  size: number;
  bytes: Uint8Array;
}

export interface StoredFile {
  id: string;
  originalName: string;
  size: number;
}

export interface FileStorage {
  save(file: FileToStore): Promise<StoredFile>;
}
