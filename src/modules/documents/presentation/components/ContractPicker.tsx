import type { InvoicePreviewData } from "@/modules/formats";
import { REVIEW_MESSAGES } from "../review-messages";

interface ContractPickerProps {
  data: InvoicePreviewData;
  onContractChange: (contractId: string) => void;
}

/** The issuing company, fixed by the CFDI, and the contract it bills, which can change. */
export function ContractPicker({ data, onContractChange }: ContractPickerProps) {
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
          value={data.contractId}
          onChange={(event) => onContractChange(event.target.value)}
          className="h-8 w-full max-w-[560px] rounded-control border border-control bg-surface px-2"
        >
          {data.contracts.map((option) => (
            <option key={option.id} value={option.id}>
              {option.number ?? REVIEW_MESSAGES.noNumber} — {option.agencyName}
            </option>
          ))}
        </select>
        {contract && <p className="mt-1 text-muted">{contract.worksDescription}</p>}
      </dd>

      <dt className="font-medium">{REVIEW_MESSAGES.agency}</dt>
      <dd>{data.agency.name}</dd>
    </dl>
  );
}
