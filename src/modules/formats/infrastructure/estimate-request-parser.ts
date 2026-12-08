import type { EstimateDraft, EstimateRequest } from "../domain/estimate-request";
import { describeIssues, estimateDraftSchema, estimateRequestSchema } from "./json-schemas";

export type ParseEstimateRequestResult =
  | { ok: true; request: EstimateRequest }
  | { ok: false; problems: string[] };

/** Checks an estimate request that arrives as JSON (a file, a form, an HTTP body). */
export function parseEstimateRequest(value: unknown): ParseEstimateRequestResult {
  const result = estimateRequestSchema.safeParse(value);
  return result.success
    ? { ok: true, request: result.data }
    : { ok: false, problems: describeIssues(result.error) };
}

export type ParseEstimateDraftResult = { ok: true; draft: EstimateDraft } | { ok: false; problems: string[] };

/** Checks a request still being filled in, whose contract may not be chosen yet. */
export function parseEstimateDraft(value: unknown): ParseEstimateDraftResult {
  const result = estimateDraftSchema.safeParse(value);
  return result.success
    ? { ok: true, draft: result.data }
    : { ok: false, problems: describeIssues(result.error) };
}
