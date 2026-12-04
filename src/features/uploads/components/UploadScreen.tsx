"use client";

import {
  ACCEPTED_FORMATS_LABEL,
  MAX_FILE_SIZE_LABEL,
} from "../constants";
import { useUploadQueue } from "../use-upload-queue";
import { DropZone } from "./DropZone";
import { FileList } from "./FileList";

export function UploadScreen() {
  const { items, addFiles, retry, remove } = useUploadQueue();
  const hasFiles = items.length > 0;

  return (
    <main className="mx-auto w-full max-w-[1148px] flex-1 px-4 pt-6 pb-16 sm:px-6 sm:pt-8">
      <h1 className="text-[24px] leading-8 font-semibold tracking-[-0.01em]">
        Subir facturas
      </h1>
      <p className="mt-1 text-muted">
        {ACCEPTED_FORMATS_LABEL}. Hasta {MAX_FILE_SIZE_LABEL} por archivo.
      </p>

      <div className="upload-layout mt-6" data-has-files={hasFiles}>
        <DropZone onFiles={addFiles} compact={hasFiles} />
        {hasFiles && <FileList items={items} onRetry={retry} onRemove={remove} />}
      </div>
    </main>
  );
}
