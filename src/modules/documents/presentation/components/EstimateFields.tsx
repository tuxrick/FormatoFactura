import type { ReactNode } from "react";
import type { DescriptionHints } from "@/modules/extraction";
import type { ReviewForm } from "../review-form";
import { REVIEW_MESSAGES } from "../review-messages";

interface EstimateFieldsProps {
  form: ReviewForm;
  budgetKeyColumns: string[];
  sanctionLabel: string | null;
  detected: DescriptionHints;
  onChange: (patch: Partial<ReviewForm>, options?: { refresh?: boolean }) => void;
  onCommit: () => void;
}

const INPUT = "h-8 w-full rounded-control border border-control bg-surface px-2";

interface FieldProps {
  label: string;
  note?: string | null;
  /** Can be left blank: the invoice is generated without it. */
  optional?: boolean;
  children: ReactNode;
}

function Field({ label, note, optional = false, children }: FieldProps) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[12px] font-medium text-muted">
        {label}
        {optional && <span className="font-normal"> {REVIEW_MESSAGES.optional}</span>}
      </span>
      {children}
      {note && <span className="text-[12px] text-muted">{note}</span>}
    </label>
  );
}

/** Says so when the value shown is the one read from the CFDI. */
function detectedNote(value: string, detected: string | null | undefined): string | null {
  return value !== "" && value === detected ? REVIEW_MESSAGES.detected : null;
}

/** What the CFDI does not say: which estimate this is, its period, front and deductions. */
export function EstimateFields({
  form,
  budgetKeyColumns,
  sanctionLabel,
  detected,
  onChange,
  onCommit,
}: EstimateFieldsProps) {
  const fronts = detected.workFronts;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Field
        label={REVIEW_MESSAGES.estimateNumber}
        note={detectedNote(form.estimateNumber, detected.estimateNumber?.toString())}
      >
        <input
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          value={form.estimateNumber}
          onChange={(event) => onChange({ estimateNumber: event.target.value })}
          onBlur={onCommit}
          className={INPUT}
        />
      </Field>
      <Field label={REVIEW_MESSAGES.periodFrom} note={detectedNote(form.periodFrom, detected.estimatePeriod?.from)}>
        <input
          type="date"
          value={form.periodFrom}
          onChange={(event) => onChange({ periodFrom: event.target.value }, { refresh: true })}
          className={INPUT}
        />
      </Field>
      <Field label={REVIEW_MESSAGES.periodTo} note={detectedNote(form.periodTo, detected.estimatePeriod?.to)}>
        <input
          type="date"
          value={form.periodTo}
          onChange={(event) => onChange({ periodTo: event.target.value }, { refresh: true })}
          className={INPUT}
        />
      </Field>
      <Field label={sanctionLabel ?? REVIEW_MESSAGES.sanction} optional>
        <input
          type="text"
          inputMode="decimal"
          placeholder="0.00"
          value={form.sanctionAmount}
          onChange={(event) => onChange({ sanctionAmount: event.target.value })}
          onBlur={onCommit}
          className={INPUT}
        />
      </Field>
      <div className="sm:col-span-2 lg:col-span-4">
        <Field
          label={REVIEW_MESSAGES.billedFront}
          optional
          note={fronts.length > 1 ? REVIEW_MESSAGES.frontOptions(fronts.length) : detectedNote(form.billedFront, fronts[0])}
        >
          <input
            type="text"
            list={fronts.length > 0 ? "work-fronts" : undefined}
            value={form.billedFront}
            onChange={(event) => onChange({ billedFront: event.target.value })}
            onBlur={onCommit}
            className={INPUT}
          />
        </Field>
        {fronts.length > 0 && (
          <datalist id="work-fronts">
            {fronts.map((front) => (
              <option key={front} value={front} />
            ))}
          </datalist>
        )}
      </div>
      {budgetKeyColumns.map((column, index) => (
        <Field key={column} label={column}>
          <input
            type="text"
            value={form.budgetKey[index] ?? ""}
            onChange={(event) =>
              onChange({ budgetKey: form.budgetKey.map((value, at) => (at === index ? event.target.value : value)) })
            }
            onBlur={onCommit}
            className={INPUT}
          />
        </Field>
      ))}
    </div>
  );
}
