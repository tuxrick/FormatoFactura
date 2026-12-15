"use client";

import { useEffect, useRef, useState } from "react";
import { REVIEW_MESSAGES } from "../review-messages";

interface WindowFileDropProps {
  /** While false, drops are ignored, e.g. while a file is being read. */
  enabled: boolean;
  onFile: (file: File) => void;
}

function carriesFiles(event: DragEvent): boolean {
  return event.dataTransfer?.types.includes("Files") ?? false;
}

/**
 * Lets a file be dragged onto any part of the window, and shows where to drop
 * it while it is dragged. Without this the browser would open the file instead.
 */
export function WindowFileDrop({ enabled, onFile }: WindowFileDropProps) {
  const [dragging, setDragging] = useState(false);
  // dragenter and dragleave fire for every element crossed: count them to know when the window is left.
  const depth = useRef(0);
  // The listeners live as long as the page; they read the latest props from here.
  const handler = useRef({ enabled, onFile });
  useEffect(() => {
    handler.current = { enabled, onFile };
  }, [enabled, onFile]);

  useEffect(() => {
    function enter(event: DragEvent) {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      depth.current += 1;
      setDragging(true);
    }
    function over(event: DragEvent) {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = handler.current.enabled ? "copy" : "none";
    }
    function leave(event: DragEvent) {
      if (!carriesFiles(event)) return;
      depth.current = Math.max(0, depth.current - 1);
      if (depth.current === 0) setDragging(false);
    }
    function drop(event: DragEvent) {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      depth.current = 0;
      setDragging(false);
      const file = event.dataTransfer?.files[0];
      if (file && handler.current.enabled) handler.current.onFile(file);
    }

    window.addEventListener("dragenter", enter);
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
    };
  }, []);

  if (!dragging || !enabled) return null;
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-6"
    >
      <p className="rounded-card border-2 border-dashed border-surface bg-surface px-8 py-6 text-[18px] font-semibold">
        {REVIEW_MESSAGES.dropXml}
      </p>
    </div>
  );
}
