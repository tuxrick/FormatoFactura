import type { ReactNode } from "react";
import type { ReviewForm } from "../review-form";
import { REVIEW_MESSAGES } from "../review-messages";

interface EstimateFieldsProps {
  form: ReviewForm;
  budgetKeyColumns: string[];
  sanctionLabel: string | null;
  onChange: (patch: Partial<ReviewForm>, options?: { refresh?: boolean }) => void;
  onCommit: () => void;
}

const INPUT = "h-8 w-full rounded-control border border-control bg-surface px-2";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[12px] font-medium text-muted">{label}</span>
      {children}
    </label>
  );
}

/** What the CFDI does not say: which estimate this is, its period, front and deductions. */
export function EstimateFields({ form, budgetKeyColumns, sanctionLabel, onChange, onCommit }: EstimateFieldsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Field label={REVIEW_MESSAGES.estimateNumber}>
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
      <Field label={REVIEW_MESSAGES.periodFrom}>
        <input
          type="date"
          value={form.periodFrom}
          onChange={(event) => onChange({ periodFrom: event.target.value }, { refresh: true })}
          className={INPUT}
        />
      </Field>
      <Field label={REVIEW_MESSAGES.periodTo}>
        <input
          type="date"
          value={form.periodTo}
          onChange={(event) => onChange({ periodTo: event.target.value }, { refresh: true })}
          className={INPUT}
        />
      </Field>
      <Field label={sanctionLabel ?? REVIEW_MESSAGES.sanction}>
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
        <Field label={REVIEW_MESSAGES.billedFront}>
          <input
            type="text"
            value={form.billedFront}
            onChange={(event) => onChange({ billedFront: event.target.value })}
            onBlur={onCommit}
            className={INPUT}
          />
        </Field>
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
