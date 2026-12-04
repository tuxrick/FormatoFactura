"use client";

import type { FileUploader } from "../../application/ports/file-uploader";
import { UPLOAD_MESSAGES } from "../messages";
import { useUploadQueue } from "../use-upload-queue";
import { DropZone } from "./DropZone";
import { FileList } from "./FileList";

import styles from "./UploadScreen.module.css";

interface UploadScreenProps {
  uploader: FileUploader;
}

export function UploadScreen({ uploader }: UploadScreenProps) {
  const { items, addFiles, retry, remove } = useUploadQueue(uploader);
  const hasFiles = items.length > 0;

  return (
    <main className="mx-auto w-full max-w-[1148px] flex-1 px-4 pt-6 pb-16 sm:px-6 sm:pt-8">
      <h1 className="text-[24px] leading-8 font-semibold tracking-[-0.01em]">
        Subir facturas
      </h1>
      <p className="mt-1 text-muted">
        {UPLOAD_MESSAGES.acceptedFiles}
      </p>

      <div className={`${styles.layout} mt-6`} data-has-files={hasFiles}>
        <DropZone onFiles={addFiles} compact={hasFiles} />
        {hasFiles && <FileList items={items} onRetry={retry} onRemove={remove} />}
      </div>
    </main>
  );
}
