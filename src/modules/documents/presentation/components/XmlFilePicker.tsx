import { REVIEW_MESSAGES } from "../review-messages";

interface XmlFilePickerProps {
  loading: boolean;
  onFile: (file: File) => void;
}

/** Picks the CFDI XML. The file is read in the page; nothing is uploaded to storage. */
export function XmlFilePicker({ loading, onFile }: XmlFilePickerProps) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-card border border-border bg-surface p-6">
      <label className="inline-flex h-9 cursor-pointer items-center rounded-control bg-primary px-4 font-medium text-surface has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ink">
        {REVIEW_MESSAGES.chooseXml}
        <input
          type="file"
          accept=".xml,text/xml,application/xml"
          className="sr-only"
          disabled={loading}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) onFile(file);
          }}
        />
      </label>
      <p className="text-muted">{loading ? REVIEW_MESSAGES.reading : REVIEW_MESSAGES.acceptedFile}</p>
    </div>
  );
}
