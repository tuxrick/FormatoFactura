const KILOBYTE = 1024;
const MEGABYTE = KILOBYTE * 1024;

const oneDecimal = new Intl.NumberFormat("es-MX", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const noDecimals = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 0 });

export function formatFileSize(bytes: number): string {
  if (bytes >= MEGABYTE) {
    return `${oneDecimal.format(bytes / MEGABYTE)} MB`;
  }
  return `${noDecimals.format(Math.max(1, Math.round(bytes / KILOBYTE)))} KB`;
}

export function pluralize(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
