"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import { FILE_INPUT_ACCEPT } from "../constants";

interface DropZoneProps {
  onFiles: (files: File[]) => void;
  /** True once the list is on screen: the zone gives up its first-run height. */
  compact: boolean;
}

function carriesFiles(event: { dataTransfer: DataTransfer | null }): boolean {
  return event.dataTransfer?.types.includes("Files") ?? false;
}

function UploadIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10 13V3M6 7l4-4 4 4M3 13v3a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3" />
    </svg>
  );
}

export function DropZone({ onFiles, compact }: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  // dragenter/dragleave also fire for child elements, so depth is counted.
  const dragDepth = useRef(0);
  const [isDragging, setIsDragging] = useState(false);

  // A file dropped outside the zone would otherwise replace the page.
  useEffect(() => {
    const preventNavigation = (event: globalThis.DragEvent) => {
      if (carriesFiles(event)) event.preventDefault();
    };
    window.addEventListener("dragover", preventNavigation);
    window.addEventListener("drop", preventNavigation);
    return () => {
      window.removeEventListener("dragover", preventNavigation);
      window.removeEventListener("drop", preventNavigation);
    };
  }, []);

  const handleDragEnter = (event: DragEvent) => {
    if (!carriesFiles(event)) return;
    dragDepth.current += 1;
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setIsDragging(false);
  };

  const handleDrop = (event: DragEvent) => {
    event.preventDefault();
    dragDepth.current = 0;
    setIsDragging(false);
    onFiles(Array.from(event.dataTransfer.files));
  };

  return (
    <section
      aria-label="Zona para subir facturas"
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={(event) => event.preventDefault()}
      onDrop={handleDrop}
      data-dragging={isDragging}
      className={`flex flex-col items-center justify-center rounded-card border border-dashed border-control bg-surface px-6 text-center transition-colors duration-150 data-[dragging=true]:border-solid data-[dragging=true]:border-signal ${
        compact ? "min-h-[200px] py-8 lg:min-h-[320px]" : "min-h-[320px] py-10 sm:min-h-[440px]"
      }`}
    >
      <span className={isDragging ? "text-signal" : "text-muted"}>
        <UploadIcon />
      </span>
      <p className="mt-3 text-[16px] leading-6 font-medium">
        {isDragging ? "Suelta para subir" : "Arrastra tus facturas aquí"}
      </p>
      <p className="mt-1 text-muted">o elígelas desde tu equipo</p>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="mt-5 h-9 rounded-control bg-primary px-4 font-medium text-surface transition-transform duration-100 hover:bg-ink active:scale-[0.98]"
      >
        Seleccionar archivos
      </button>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={FILE_INPUT_ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          onFiles(Array.from(event.target.files ?? []));
          // Reset so choosing the same file again fires `change`.
          event.target.value = "";
        }}
      />
    </section>
  );
}
