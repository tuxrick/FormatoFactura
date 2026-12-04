import { upload as uploadToBlob } from "@vercel/blob/client";

export interface UploadOptions {
  onProgress: (percentage: number) => void;
  signal: AbortSignal;
}

export class UploadError extends Error {}

/**
 * "blob" sends the file straight from the browser to Vercel Blob (required in
 * production: Vercel functions reject request bodies over 4.5 MB).
 * Anything else posts it to the local development route, which writes to disk.
 */
const usesBlobStorage = process.env.NEXT_PUBLIC_UPLOAD_DRIVER === "blob";

const LOCAL_UPLOAD_URL = "/api/uploads/local";
const BLOB_UPLOAD_URL = "/api/uploads/blob";

async function uploadToBlobStorage(file: File, options: UploadOptions): Promise<void> {
  await uploadToBlob(`invoices/${file.name}`, file, {
    access: "private",
    handleUploadUrl: BLOB_UPLOAD_URL,
    abortSignal: options.signal,
    onUploadProgress: ({ percentage }) => options.onProgress(percentage),
  });
}

function uploadToLocalRoute(file: File, options: UploadOptions): Promise<void> {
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
        return;
      }
      reject(new UploadError(readErrorMessage(request.responseText)));
    });
    request.addEventListener("error", () => reject(new UploadError("Error de red")));
    request.addEventListener("abort", () =>
      reject(new DOMException("Upload aborted", "AbortError")),
    );
    options.signal.addEventListener("abort", () => request.abort());

    request.open("POST", LOCAL_UPLOAD_URL);
    request.send(body);
  });
}

function readErrorMessage(responseText: string): string {
  try {
    const parsed: unknown = JSON.parse(responseText);
    if (parsed && typeof parsed === "object" && "error" in parsed) {
      return String(parsed.error);
    }
  } catch {
    // The response was not JSON; fall through to the generic message.
  }
  return "No se pudo subir";
}

export function uploadFile(file: File, options: UploadOptions): Promise<void> {
  return usesBlobStorage
    ? uploadToBlobStorage(file, options)
    : uploadToLocalRoute(file, options);
}

export function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}
