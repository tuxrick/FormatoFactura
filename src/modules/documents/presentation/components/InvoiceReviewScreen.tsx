"use client";

import type { ReactNode } from "react";
import type { DocumentService } from "../../application/ports/document-service";
import {
  BLOCKER_MESSAGES,
  missingLabels,
  REVIEW_MESSAGES,
} from "../review-messages";
import { unlistedFromDetected } from "../review-form";
import { useInvoiceReview, type InvoiceReviewState, type SaveFile } from "../use-invoice-review";
import { ContractPicker } from "./ContractPicker";
import { EstimateFields } from "./EstimateFields";
import { Feedback } from "./Feedback";
import { PreviewTable } from "./PreviewTable";
import { WindowFileDrop } from "./WindowFileDrop";
import { XmlFilePicker } from "./XmlFilePicker";

interface InvoiceReviewScreenProps {
  service: DocumentService;
  saveFile: SaveFile;
}

function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="rounded-card border border-border bg-surface">
      {title && <h2 className="border-b border-rule px-4 py-3 font-medium sm:px-6">{title}</h2>}
      <div className="p-4 sm:px-6">{children}</div>
    </section>
  );
}

type Review = Extract<InvoiceReviewState, { step: "review" }>;
type Actions = Omit<ReturnType<typeof useInvoiceReview>, "state" | "chooseFile">;

function ReviewPanel({ state, update, refresh, generate, reset }: { state: Review } & Actions) {
  const { data, form } = state;
  const { blockers, preview } = data;
  const canGenerate = blockers.length === 0 && !state.refreshing && !state.generating;

  return (
    <div className="mt-6 flex flex-col gap-4">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>
            <span className="font-medium">{state.fileName}</span>
            <span className="text-muted">
              {" "}
              · {data.invoice.seriesFolio || data.invoice.uuid}
            </span>
          </p>
          <button
            type="button"
            onClick={reset}
            className="h-8 rounded-control border border-control px-3 font-medium"
          >
            {REVIEW_MESSAGES.changeXml}
          </button>
        </div>
      </Card>

      <Card>
        <ContractPicker
          data={data}
          unlisted={form.unlisted}
          onContractChange={(contractId) =>
            update(
              contractId === null
                ? { contractId: null, unlisted: form.unlisted ?? unlistedFromDetected(data.detected) }
                : { contractId, unlisted: null },
              { refresh: true },
            )
          }
          onUnlistedChange={(patch, options) =>
            form.unlisted && update({ unlisted: { ...form.unlisted, ...patch } }, options)
          }
          onCommit={() => void refresh()}
        />
      </Card>

      {data.invoice.kind === "income" && (
        <Card title={REVIEW_MESSAGES.estimateSection}>
          <EstimateFields
            form={form}
            budgetKeyColumns={data.agency.budgetKeyColumns}
            sanctionLabel={data.agency.sanctionLabel}
            detected={data.detected}
            onChange={update}
            onCommit={() => void refresh()}
          />
        </Card>
      )}

      <section className="rounded-card border border-border bg-surface">
        <h2 className="flex items-center justify-between border-b border-rule px-4 py-3 font-medium sm:px-6">
          {REVIEW_MESSAGES.previewSection}
          {state.refreshing && (
            <span role="status" className="text-[12px] font-normal text-muted">
              {REVIEW_MESSAGES.updating}
            </span>
          )}
        </h2>
        <PreviewTable
          rows={preview.rows}
          supplements={form.supplements}
          onSupplementChange={(field, value) => update({ supplements: { ...form.supplements, [field]: value } })}
          onSupplementCommit={() => void refresh()}
        />
      </section>

      <Card>
        <div className="flex flex-col gap-3">
          {preview.warnings.map((warning) => (
            <p key={warning} className="rounded-control bg-raised px-3 py-2">
              {warning}
            </p>
          ))}
          {blockers.map((blocker) => (
            <p key={blocker} className="text-negative-ink">
              {BLOCKER_MESSAGES[blocker]}
            </p>
          ))}
          {preview.missing.length > 0 && (
            <p className="text-muted">{REVIEW_MESSAGES.missingFieldsWillBeOmitted(missingLabels(preview.missing))}</p>
          )}
          <Feedback error={state.error} problems={state.problems} />
          {state.generated && (
            <p role="status" className="rounded-control bg-positive-bg px-3 py-2 text-positive-ink">
              {REVIEW_MESSAGES.generated(state.generated.fileName)}
              {state.generated.missing.length > 0 &&
                ` ${REVIEW_MESSAGES.generatedWithout(missingLabels(state.generated.missing))}`}
            </p>
          )}
          <div>
            <button
              type="button"
              disabled={!canGenerate}
              onClick={() => void generate()}
              className="h-9 rounded-control bg-primary px-4 font-medium text-surface disabled:cursor-not-allowed disabled:opacity-40"
            >
              {state.generating ? REVIEW_MESSAGES.generating : REVIEW_MESSAGES.generate}
            </button>
          </div>
        </div>
      </Card>
    </div>
  );
}

/** Review before generating: the invoice before and after, what is missing, and the button. */
export function InvoiceReviewScreen({ service, saveFile }: InvoiceReviewScreenProps) {
  const { state, chooseFile, ...actions } = useInvoiceReview(service, saveFile);

  return (
    <main className="mx-auto w-full max-w-[1148px] flex-1 px-4 pt-6 pb-16 sm:px-6 sm:pt-8">
      {/* A file dropped anywhere starts over with it, also while reviewing another one. */}
      <WindowFileDrop enabled={state.step === "review" ? !state.generating : !state.loading} onFile={(file) => void chooseFile(file)} />
      <h1 className="text-[24px] leading-8 font-semibold tracking-[-0.01em]">{REVIEW_MESSAGES.title}</h1>
      <p className="mt-1 text-muted">{REVIEW_MESSAGES.intro}</p>

      {state.step === "choose" ? (
        <div className="mt-6 flex flex-col gap-3">
          <XmlFilePicker loading={state.loading} onFile={(file) => void chooseFile(file)} />
          <Feedback error={state.error} problems={state.problems} />
        </div>
      ) : (
        <ReviewPanel state={state} {...actions} />
      )}
    </main>
  );
}
