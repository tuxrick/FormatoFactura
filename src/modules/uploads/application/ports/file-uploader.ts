/** Browser-side port: how a chosen file travels to storage. */
export interface UploadOptions {
  /** Called with a value from 0 to 100 as the upload advances. */
  onProgress: (percentage: number) => void;
  signal: AbortSignal;
}

export interface FileUploader {
  /**
   * Resolves when the file is stored. Rejects with an UploadFailure, or with
   * an AbortError when `signal` cancels the upload.
   */
  upload(file: File, options: UploadOptions): Promise<void>;
}
