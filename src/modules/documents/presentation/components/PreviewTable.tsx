import type { CompletableField, PreviewRow, PreviewRowState, Supplements } from "@/modules/formats";
import { MISSING_FIELD_LABELS } from "../missing-data-messages";
import { PREVIEW_ROW_LABELS, PREVIEW_STATE_LABELS, REVIEW_MESSAGES } from "../review-messages";

interface PreviewTableProps {
  rows: PreviewRow[];
  supplements: Supplements;
  onSupplementChange: (field: CompletableField, value: string) => void;
  onSupplementCommit: () => void;
}

const STATE_STYLES: Record<PreviewRowState, string> = {
  ok: "bg-positive-bg text-positive-ink",
  captured: "bg-raised text-ink",
  missing: "bg-negative-bg text-negative-ink",
};

function Lines({ lines }: { lines: string[] }) {
  if (lines.length === 0) return <span className="text-muted">{REVIEW_MESSAGES.empty}</span>;
  return (
    <>
      {lines.map((line, index) => (
        <p key={index} className="break-words">
          {line}
        </p>
      ))}
    </>
  );
}

/** Each piece of the invoice: as the CFDI has it, as it will print, and whether it is missing. */
export function PreviewTable({ rows, supplements, onSupplementChange, onSupplementCommit }: PreviewTableProps) {
  const { columns } = REVIEW_MESSAGES;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-left align-top">
        <thead>
          <tr className="text-[12px] text-muted">
            <th scope="col" className="w-[170px] px-4 py-2 font-medium">{columns.field}</th>
            <th scope="col" className="px-4 py-2 font-medium">{columns.before}</th>
            <th scope="col" className="px-4 py-2 font-medium">{columns.after}</th>
            <th scope="col" className="w-[96px] px-4 py-2 font-medium">{columns.state}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const label = PREVIEW_ROW_LABELS[row.id];
            return (
              <tr key={row.id} className="border-t border-rule align-top">
                <th scope="row" className="px-4 py-3 font-medium">{label}</th>
                <td className="px-4 py-3 text-muted">
                  <Lines lines={row.before} />
                </td>
                <td className="px-4 py-3">
                  {row.field ? (
                    <input
                      type="text"
                      aria-label={label}
                      placeholder={MISSING_FIELD_LABELS[row.field]}
                      value={supplements[row.field] ?? ""}
                      onChange={(event) => onSupplementChange(row.field as CompletableField, event.target.value)}
                      onBlur={onSupplementCommit}
                      className="h-8 w-full rounded-control border border-control bg-surface px-2"
                    />
                  ) : (
                    <Lines lines={row.after} />
                  )}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex h-5 items-center rounded-chip px-1.5 text-[12px] font-medium ${STATE_STYLES[row.state]}`}
                  >
                    {PREVIEW_STATE_LABELS[row.state]}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
