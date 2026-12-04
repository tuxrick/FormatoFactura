export const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024;

export const ACCEPTED_CONTENT_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
] as const;

export const ACCEPTED_EXTENSIONS = [".pdf", ".jpg", ".jpeg", ".png"] as const;

/** Value for the `accept` attribute of the file input. */
export const FILE_INPUT_ACCEPT = [
  ...ACCEPTED_CONTENT_TYPES,
  ...ACCEPTED_EXTENSIONS,
].join(",");

export const ACCEPTED_FORMATS_LABEL = "PDF, JPG o PNG";
export const MAX_FILE_SIZE_LABEL = "20 MB";
