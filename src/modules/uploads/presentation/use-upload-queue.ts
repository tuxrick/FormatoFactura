"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FileUploader } from "../application/ports/file-uploader";
import { findRejectionReason } from "../domain/invoice-file-policy";
import { UploadFailure, type UploadFailureReason } from "../domain/upload-failure";

export type UploadStatus = "uploading" | "uploaded" | "failed" | "rejected";

export interface UploadItem {
  id: string;
  name: string;
  size: number;
  status: UploadStatus;
  /** 0 to 100, meaningful while `status` is "uploading". */
  progress: number;
  /** Why the upload failed or was rejected; null otherwise. */
  reason: UploadFailureReason | null;
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

function fingerprint(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

export function useUploadQueue(uploader: FileUploader) {
  const [items, setItems] = useState<UploadItem[]>([]);
  // Files and abort controllers live outside React state: they are not rendered.
  const files = useRef(new Map<string, File>());
  const controllers = useRef(new Map<string, AbortController>());

  const patchItem = useCallback((id: string, patch: Partial<UploadItem>) => {
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  }, []);

  const startUpload = useCallback(
    async (id: string) => {
      const file = files.current.get(id);
      if (!file) return;

      const controller = new AbortController();
      controllers.current.set(id, controller);
      patchItem(id, { status: "uploading", progress: 0, reason: null });

      try {
        await uploader.upload(file, {
          signal: controller.signal,
          onProgress: (percentage) => patchItem(id, { progress: percentage }),
        });
        patchItem(id, { status: "uploaded", progress: 100 });
      } catch (error) {
        if (isAbortError(error)) return;
        const reason = error instanceof UploadFailure ? error.reason : "unknown";
        patchItem(id, { status: "failed", reason });
      } finally {
        controllers.current.delete(id);
      }
    },
    [patchItem, uploader],
  );

  const addFiles = useCallback(
    (incoming: File[]) => {
      const known = new Set([...files.current.values()].map(fingerprint));
      const accepted: string[] = [];
      const added: UploadItem[] = [];

      for (const file of incoming) {
        if (known.has(fingerprint(file))) continue;
        known.add(fingerprint(file));

        const id = crypto.randomUUID();
        const reason = findRejectionReason({
          name: file.name,
          contentType: file.type,
          size: file.size,
        });
        files.current.set(id, file);
        added.push({
          id,
          name: file.name,
          size: file.size,
          status: reason ? "rejected" : "uploading",
          progress: 0,
          reason,
        });
        if (!reason) accepted.push(id);
      }

      if (added.length === 0) return;
      setItems((current) => [...added, ...current]);
      accepted.forEach((id) => void startUpload(id));
    },
    [startUpload],
  );

  const retry = useCallback((id: string) => void startUpload(id), [startUpload]);

  /** Cancels the upload if it is running and takes the row off the list. */
  const remove = useCallback((id: string) => {
    controllers.current.get(id)?.abort();
    files.current.delete(id);
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    const running = controllers.current;
    return () => running.forEach((controller) => controller.abort());
  }, []);

  return { items, addFiles, retry, remove };
}
