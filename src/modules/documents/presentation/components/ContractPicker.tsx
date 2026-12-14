import type { DescriptionHints } from "@/modules/extraction";
import type { InvoicePreviewData } from "@/modules/formats";
import type { UnlistedContractForm } from "../review-form";
import { REVIEW_MESSAGES } from "../review-messages";
import { detectedNote, Field, INPUT } from "./Field";

/** Value of the option for a contract that is not in the catalog. */
export const UNLISTED_OPTION = "__unlisted__";

interface ContractPickerProps {
  data: InvoicePreviewData;
  unlisted: UnlistedContractForm | null;
  /** A catalog contract id, or null for one outside the catalog. */
  onContractChange: (contractId: string | null) => void;
  onUnlistedChange: (patch: Partial<UnlistedContractForm>, options?: { refresh?: boolean }) => void;
  onCommit: () => void;
}

interface UnlistedFieldsProps {
  form: UnlistedContractForm;
  detected: DescriptionHints;
  onChange: ContractPickerProps["onUnlistedChange"];
  onCommit: () => void;
}

/** A contract outside the catalog: what the CFDI says, to check and correct. */
function UnlistedFields({ form, detected, onChange, onCommit }: UnlistedFieldsProps) {
  return (
    <div className="mt-3 grid gap-4 sm:grid-cols-2">
      <Field label={REVIEW_MESSAGES.contractNumber} note={detectedNote(form.number, detected.contractNumber)}>
        <input
          type="text"
          value={form.number}
          onChange={(event) => onChange({ number: event.target.value })}
          onBlur={onCommit}
          className={INPUT}
        />
      </Field>
      <Field label={REVIEW_MESSAGES.contractedAmount} optional>
        <input
          type="text"
          inputMode="decimal"
          placeholder="0.00"
          value={form.contractedAmount}
          onChange={(event) => onChange({ contractedAmount: event.target.value })}
          onBlur={onCommit}
          className={INPUT}
        />
      </Field>
      <Field label={REVIEW_MESSAGES.contractFrom} note={detectedNote(form.periodFrom, detected.contractPeriod?.from)}>
        <input
          type="date"
          value={form.periodFrom}
          onChange={(event) => onChange({ periodFrom: event.target.value }, { refresh: true })}
          className={INPUT}
        />
      </Field>
      <Field label={REVIEW_MESSAGES.contractTo} note={detectedNote(form.periodTo, detected.contractPeriod?.to)}>
        <input
          type="date"
          value={form.periodTo}
          onChange={(event) => onChange({ periodTo: event.target.value }, { refresh: true })}
          className={INPUT}
        />
      </Field>
      <div className="sm:col-span-2">
        <Field
          label={REVIEW_MESSAGES.worksDescription}
          note={detectedNote(form.worksDescription, detected.worksDescription)}
        >
          <textarea
            rows={3}
            value={form.worksDescription}
            onChange={(event) => onChange({ worksDescription: event.target.value })}
            onBlur={onCommit}
            className="w-full rounded-control border border-control bg-surface px-2 py-1"
          />
        </Field>
      </div>
    </div>
  );
}

/**
 * The issuing company, fixed by the CFDI, and the contract it bills, which can
 * change: one of the catalog or, if it is not there, one described here with
 * its agency chosen from the catalog.
 */
export function ContractPicker({ data, unlisted, onContractChange, onUnlistedChange, onCommit }: ContractPickerProps) {
  const contract = data.contracts.find((option) => option.id === data.contractId);
  return (
    <dl className="grid gap-4 sm:grid-cols-[170px_minmax(0,1fr)]">
      <dt className="font-medium">{REVIEW_MESSAGES.company}</dt>
      <dd>
        <p className="font-medium">
          {data.company.name} · {data.company.rfc}
        </p>
        <p className="text-muted">{REVIEW_MESSAGES.companyNote}</p>
      </dd>

      <dt className="font-medium">
        <label htmlFor="contract">{REVIEW_MESSAGES.contract}</label>
      </dt>
      <dd>
        <select
          id="contract"
          value={unlisted ? UNLISTED_OPTION : (data.contractId ?? UNLISTED_OPTION)}
          onChange={(event) => onContractChange(event.target.value === UNLISTED_OPTION ? null : event.target.value)}
          className="h-8 w-full max-w-[560px] rounded-control border border-control bg-surface px-2"
        >
          {data.contracts.map((option) => (
            <option key={option.id} value={option.id}>
              {option.number ?? REVIEW_MESSAGES.noNumber} — {option.agencyName}
            </option>
          ))}
          <option value={UNLISTED_OPTION}>{REVIEW_MESSAGES.unlistedOption}</option>
        </select>
        {contract && !unlisted && <p className="mt-1 text-muted">{contract.worksDescription}</p>}
        {unlisted && (
          <>
            <p className="mt-2 rounded-control bg-raised px-3 py-2">{REVIEW_MESSAGES.unlistedNote}</p>
            <UnlistedFields form={unlisted} detected={data.detected} onChange={onUnlistedChange} onCommit={onCommit} />
          </>
        )}
      </dd>

      <dt className="font-medium">
        {unlisted ? <label htmlFor="agency">{REVIEW_MESSAGES.agency}</label> : REVIEW_MESSAGES.agency}
      </dt>
      <dd>
        {!unlisted && data.agency.name}
        {unlisted && data.agencies.length > 0 && (
          <select
            id="agency"
            value={unlisted.agencyId}
            onChange={(event) => onUnlistedChange({ agencyId: event.target.value }, { refresh: true })}
            className="h-8 w-full max-w-[560px] rounded-control border border-control bg-surface px-2"
          >
            <option value="">{REVIEW_MESSAGES.chooseAgency}</option>
            {data.agencies.map((agency) => (
              <option key={agency.id} value={agency.id}>
                {agency.name}
              </option>
            ))}
          </select>
        )}
        {unlisted && data.agencies.length === 0 && <p className="text-negative-ink">{REVIEW_MESSAGES.noAgencies}</p>}
      </dd>
    </dl>
  );
}
