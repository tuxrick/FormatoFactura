import type { DescriptionHints } from "@/modules/extraction";
import { addBudgetKeyRow, removeBudgetKeyRow, setBudgetKeyCell, type ReviewForm } from "../review-form";
import { REVIEW_MESSAGES } from "../review-messages";
import { detectedNote, Field, INPUT } from "./Field";

interface EstimateFieldsProps {
  form: ReviewForm;
  budgetKeyColumns: string[];
  sanctionLabel: string | null;
  detected: DescriptionHints;
  onChange: (patch: Partial<ReviewForm>, options?: { refresh?: boolean }) => void;
  onCommit: () => void;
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
        note={detectedNote(form.estimateNumber, detected.estimateNumber ?? undefined)}
      >
        <input
          type="text"
          placeholder="7 o ED-07"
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
      {budgetKeyColumns.length > 0 && (
        <BudgetKeyRows form={form} columns={budgetKeyColumns} onChange={onChange} onCommit={onCommit} />
      )}
    </div>
  );
}

interface BudgetKeyRowsProps {
  form: ReviewForm;
  columns: string[];
  onChange: EstimateFieldsProps["onChange"];
  onCommit: () => void;
}

/** The budget key table: one row per budget line, which the person can add or remove. */
function BudgetKeyRows({ form, columns, onChange, onCommit }: BudgetKeyRowsProps) {
  const many = form.budgetKey.length > 1;
  return (
    <fieldset className="col-span-full grid gap-3">
      <legend className="font-medium">{REVIEW_MESSAGES.budgetKeySection}</legend>
      <p className="text-[12px] text-muted">{REVIEW_MESSAGES.budgetKeyNote}</p>
      {form.budgetKey.map((cells, row) => (
        <div key={row} className="grid gap-2 rounded-control border border-rule p-3">
          {many && (
            <div className="flex items-center justify-between text-[12px] text-muted">
              <span>{REVIEW_MESSAGES.budgetKeyRow(row + 1)}</span>
              {row > 0 && (
                <button
                  type="button"
                  onClick={() => onChange({ budgetKey: removeBudgetKeyRow(form, row).budgetKey }, { refresh: true })}
                  className="underline"
                >
                  {REVIEW_MESSAGES.removeBudgetKeyRow(row + 1)}
                </button>
              )}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {columns.map((column, index) => (
              <Field key={column} label={many ? `${column} (${REVIEW_MESSAGES.budgetKeyRow(row + 1)})` : column}>
                <input
                  type="text"
                  value={cells[index] ?? ""}
                  onChange={(event) =>
                    onChange({ budgetKey: setBudgetKeyCell(form, row, index, event.target.value).budgetKey })
                  }
                  onBlur={onCommit}
                  className={INPUT}
                />
              </Field>
            ))}
          </div>
        </div>
      ))}
      <div>
        <button
          type="button"
          onClick={() => onChange({ budgetKey: addBudgetKeyRow(form, columns.length).budgetKey })}
          className="h-8 rounded-control border border-control bg-surface px-3"
        >
          {REVIEW_MESSAGES.addBudgetKeyRow}
        </button>
      </div>
    </fieldset>
  );
}
