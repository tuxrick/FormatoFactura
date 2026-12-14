import type { ReactNode } from "react";
import { REVIEW_MESSAGES } from "../review-messages";

export const INPUT = "h-8 w-full rounded-control border border-control bg-surface px-2";

interface FieldProps {
  label: string;
  note?: string | null;
  /** Can be left blank: the invoice is generated without it. */
  optional?: boolean;
  children: ReactNode;
}

/** A labeled form control, with an optional note under it. */
export function Field({ label, note, optional = false, children }: FieldProps) {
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
export function detectedNote(value: string, detected: string | null | undefined): string | null {
  return value !== "" && value === detected ? REVIEW_MESSAGES.detected : null;
}
