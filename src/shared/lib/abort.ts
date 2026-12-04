/**
 * True for the error a cancelled operation rejects with. Checks the name
 * rather than `instanceof Error`: a DOMException is not always an Error.
 */
export function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    error.name === "AbortError"
  );
}
