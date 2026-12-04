import { formatFileSize, pluralize } from "@/shared/lib/format";
import { UPLOAD_MESSAGES } from "../messages";
import type { UploadItem } from "../use-upload-queue";
import styles from "./FileList.module.css";

interface FileListProps {
  items: UploadItem[];
  onRetry: (id: string) => void;
  onRemove: (id: string) => void;
}

function summarize(items: UploadItem[]): string {
  const uploaded = items.filter((item) => item.status === "uploaded");
  const totalSize = uploaded.reduce((sum, item) => sum + item.size, 0);
  const count = `${uploaded.length} de ${pluralize(items.length, "subido", "subidos")}`;
  return uploaded.length > 0 ? `${count} · ${formatFileSize(totalSize)}` : count;
}

function StatusCell({ item }: { item: UploadItem }) {
  if (item.status === "uploading") {
    const percentage = Math.round(item.progress);
    return (
      <div className="flex items-center gap-2">
        <div
          role="progressbar"
          aria-label={`Subiendo ${item.name}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percentage}
          className="h-1 flex-1 overflow-hidden rounded-full bg-raised"
        >
          <div
            className="h-full rounded-full bg-signal transition-[width] duration-150"
            style={{ width: `${percentage}%` }}
          />
        </div>
        <span className="w-9 text-right text-[12px] text-muted tabular-nums">
          {percentage}%
        </span>
      </div>
    );
  }

  const isUploaded = item.status === "uploaded";
  return (
    <span
      className={`inline-flex h-5 flex-none items-center rounded-chip px-1.5 text-[12px] font-medium whitespace-nowrap ${
        isUploaded
          ? "bg-positive-bg text-positive-ink"
          : "bg-negative-bg text-negative-ink"
      }`}
    >
      {isUploaded ? "Subido" : UPLOAD_MESSAGES.failure[item.reason ?? "unknown"]}
    </span>
  );
}

function RowAction({ item, onRetry, onRemove }: { item: UploadItem } & Omit<FileListProps, "items">) {
  if (item.status === "uploaded") return null;

  const isRetry = item.status === "failed";
  const label = isRetry ? "Reintentar" : item.status === "uploading" ? "Cancelar" : "Quitar";
  return (
    <button
      type="button"
      onClick={() => (isRetry ? onRetry(item.id) : onRemove(item.id))}
      aria-label={`${label} ${item.name}`}
      className="-mx-2 h-8 rounded-control px-2 font-medium hover:bg-raised"
    >
      {label}
    </button>
  );
}

export function FileList({ items, onRetry, onRemove }: FileListProps) {
  return (
    <section
      aria-labelledby="file-list-title"
      className="rounded-card border border-border bg-surface"
    >
      <header className="flex items-baseline justify-between gap-4 px-4 pt-4 pb-2 sm:px-5">
        <h2 id="file-list-title" className="text-[16px] leading-6 font-medium">
          Archivos
        </h2>
        <p className="text-[12px] text-muted tabular-nums" aria-live="polite">
          {summarize(items)}
        </p>
      </header>

      <div className={`${styles.row} ${styles.header} text-[12px] text-muted`} aria-hidden="true">
        <span className={`${styles.name}`}>Nombre</span>
        <span className={`${styles.size}`}>Tamaño</span>
        <span className={`${styles.status}`}>Estado</span>
      </div>

      <ul className="border-t border-rule pb-1">
        {items.map((item) => (
          <li key={item.id} className={styles.row}>
            <span className={`${styles.name} truncate`} title={item.name}>
              {item.name}
            </span>
            <span className={`${styles.size} text-muted tabular-nums`}>
              {formatFileSize(item.size)}
            </span>
            <span className={`${styles.status} min-w-0`}>
              <StatusCell item={item} />
            </span>
            <span className={`${styles.action}`}>
              <RowAction item={item} onRetry={onRetry} onRemove={onRemove} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
