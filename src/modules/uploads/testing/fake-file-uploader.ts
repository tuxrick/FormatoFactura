import type { FileUploader, UploadOptions } from "../application/ports/file-uploader";

interface PendingUpload {
  file: File;
  options: UploadOptions;
  succeed: () => void;
  fail: (error: unknown) => void;
}

/** Test double for the FileUploader port: each upload waits until the test settles it. */
export class FakeFileUploader implements FileUploader {
  readonly uploads: PendingUpload[] = [];

  upload(file: File, options: UploadOptions): Promise<void> {
    return new Promise((resolve, reject) => {
      this.uploads.push({ file, options, succeed: resolve, fail: reject });
      options.signal.addEventListener("abort", () =>
        reject(new DOMException("Upload aborted", "AbortError")),
      );
    });
  }
}
