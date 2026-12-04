import type { FileUploader, UploadOptions } from "../application/ports/file-uploader";
import { toUploadFailureReason, UploadFailure } from "../domain/upload-failure";
import { UPLOAD_ENDPOINTS } from "./endpoints";

function readFailure(responseText: string): UploadFailure {
  try {
    const parsed: unknown = JSON.parse(responseText);
    if (parsed && typeof parsed === "object" && "error" in parsed) {
      return new UploadFailure(toUploadFailureReason(parsed.error));
    }
  } catch {
    // The response was not JSON; fall through to the generic failure.
  }
  return new UploadFailure("unknown");
}

/** Development adapter (browser half): posts the file to the local route. */
export class LocalRouteFileUploader implements FileUploader {
  upload(file: File, options: UploadOptions): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = new XMLHttpRequest();
      const body = new FormData();
      body.append("file", file);

      request.upload.addEventListener("progress", (event) => {
        if (event.lengthComputable) {
          options.onProgress((event.loaded / event.total) * 100);
        }
      });
      request.addEventListener("load", () => {
        if (request.status >= 200 && request.status < 300) {
          resolve();
        } else {
          reject(readFailure(request.responseText));
        }
      });
      request.addEventListener("error", () => reject(new UploadFailure("network-error")));
      request.addEventListener("abort", () =>
        reject(new DOMException("Upload aborted", "AbortError")),
      );
      options.signal.addEventListener("abort", () => request.abort());

      request.open("POST", UPLOAD_ENDPOINTS.local);
      request.send(body);
    });
  }
}
