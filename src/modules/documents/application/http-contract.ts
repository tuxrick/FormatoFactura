/**
 * What the browser and the server agree on for the document endpoints. Both
 * the HTTP handlers and the browser adapter read it from here.
 */
export const DOCUMENT_ENDPOINTS = {
  preview: "/api/documents/preview",
  generate: "/api/documents",
} as const;

/** Header with the name the PDF should be saved as. */
export const FILE_NAME_HEADER = "X-File-Name";

/** Header with the fields the generated PDF left out, comma separated. */
export const MISSING_FIELDS_HEADER = "X-Missing-Fields";
