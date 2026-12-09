"use client";

import { useRef, useState } from "react";
import type { CompletableField, InvoicePreviewData } from "@/modules/formats";
import type { DocumentService } from "../application/ports/document-service";
import {
  alignWithPreview,
  EMPTY_REVIEW_FORM,
  prefillFromDetected,
  toRequestPayload,
  type ReviewForm,
} from "./review-form";
import { REVIEW_MESSAGES } from "./review-messages";

export type SaveFile = (content: Blob, fileName: string) => void;

interface Feedback {
  error: string | null;
  problems: string[];
}

export type InvoiceReviewState =
  | ({ step: "choose"; loading: boolean } & Feedback)
  | ({
      step: "review";
      fileName: string;
      xml: string;
      form: ReviewForm;
      data: InvoicePreviewData;
      refreshing: boolean;
      generating: boolean;
      generated: { fileName: string; missing: CompletableField[] } | null;
    } & Feedback);

const INITIAL_STATE: Extract<InvoiceReviewState, { step: "choose" }> = { step: "choose", loading: false, error: null, problems: [] };

function isXmlFile(file: File): boolean {
  return file.name.toLowerCase().endsWith(".xml");
}

/**
 * The review flow: choose the XML, see the preview, adjust contract and data
 * (each change asks for a fresh preview) and generate the PDF. The XML stays
 * in the page's memory only.
 */
export function useInvoiceReview(service: DocumentService, saveFile: SaveFile) {
  const [state, setState] = useState<InvoiceReviewState>(INITIAL_STATE);
  const current = useRef(state);
  // Only the latest preview request may update the screen.
  const latestPreview = useRef(0);

  const commit = (next: InvoiceReviewState) => {
    current.current = next;
    setState(next);
  };

  async function chooseFile(file: File) {
    if (!isXmlFile(file)) {
      commit({ ...INITIAL_STATE, error: REVIEW_MESSAGES.notXml });
      return;
    }
    commit({ ...INITIAL_STATE, loading: true });
    const xml = await file.text();
    const request = ++latestPreview.current;
    const response = await service.preview(xml, toRequestPayload(EMPTY_REVIEW_FORM));
    if (request !== latestPreview.current) return;

    if (!response.ok) {
      commit({ ...INITIAL_STATE, error: response.error, problems: response.problems });
      return;
    }
    const aligned = alignWithPreview(EMPTY_REVIEW_FORM, response.data);
    const form =
      response.data.invoice.kind === "income" ? prefillFromDetected(aligned, response.data.detected) : aligned;
    commit({
      step: "review",
      fileName: file.name,
      xml,
      form,
      data: response.data,
      refreshing: false,
      generating: false,
      generated: null,
      error: null,
      problems: [],
    });
    // What was detected changes the preview: show it as it will be printed.
    if (JSON.stringify(form) !== JSON.stringify(aligned)) await refresh();
  }

  async function refresh() {
    const before = current.current;
    if (before.step !== "review") return;
    commit({ ...before, refreshing: true });

    const request = ++latestPreview.current;
    const response = await service.preview(before.xml, toRequestPayload(before.form));
    const after = current.current;
    if (request !== latestPreview.current || after.step !== "review") return;

    commit(
      response.ok
        ? {
            ...after,
            data: response.data,
            form: alignWithPreview(after.form, response.data),
            refreshing: false,
            error: null,
            problems: [],
          }
        : { ...after, refreshing: false, error: response.error, problems: response.problems },
    );
  }

  /** Changes the form; with `refresh` the preview is asked for right away. */
  function update(patch: Partial<ReviewForm>, { refresh: now = false } = {}) {
    const before = current.current;
    if (before.step !== "review") return;
    commit({ ...before, form: { ...before.form, ...patch }, generated: null });
    if (now) void refresh();
  }

  async function generate() {
    const before = current.current;
    if (before.step !== "review") return;
    commit({ ...before, generating: true, generated: null, error: null, problems: [] });

    const payload = toRequestPayload({ ...before.form, contractId: before.data.contractId });
    const response = await service.generate(before.xml, payload);
    const after = current.current;
    if (after.step !== "review") return;

    if (!response.ok) {
      commit({ ...after, generating: false, error: response.error, problems: response.problems });
      return;
    }
    saveFile(response.content, response.fileName);
    commit({ ...after, generating: false, generated: { fileName: response.fileName, missing: response.missing } });
  }

  function reset() {
    latestPreview.current += 1;
    commit(INITIAL_STATE);
  }

  return { state, chooseFile, update, refresh, generate, reset };
}
