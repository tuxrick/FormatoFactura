import type { EstimateDraft, EstimateRequest } from "@/modules/formats";
import type {
  CreateInvoiceDocumentResult,
  PreviewInvoiceDocumentResult,
} from "../../application/create-invoice-document";
import { FILE_NAME_HEADER, MISSING_FIELDS_HEADER } from "../../application/http-contract";
import { describeDocumentFailure } from "../failure-messages";

type Parsed<T, K extends string> = ({ ok: true } & Record<K, T>) | { ok: false; problems: string[] };

export interface DocumentHandlerDependencies {
  parseDraft(value: unknown): Parsed<EstimateDraft, "draft">;
  parseRequest(value: unknown): Parsed<EstimateRequest, "request">;
  preview(xml: string, draft: EstimateDraft): Promise<PreviewInvoiceDocumentResult>;
  create(xml: string, request: EstimateRequest): Promise<CreateInvoiceDocumentResult>;
  /** What to tell the user about a setup failure (such as a missing catalog), or null if it is not one. */
  describeSetupError(error: unknown): string | null;
  /** Keeps the details of an unexpected failure in the server log. */
  reportError(error: unknown): void;
}

/** Body of both endpoints: the CFDI XML as text and the request as JSON. */
async function readBody(request: Request): Promise<{ xml: string; request: unknown } | null> {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || !("xml" in body) || typeof body.xml !== "string") {
    return null;
  }
  return { xml: body.xml, request: "request" in body ? body.request : undefined };
}

function failure(error: string, status: number, problems: string[] = []): Response {
  return Response.json({ error, problems }, { status });
}

const INVALID_BODY = "La solicitud debe traer el XML del CFDI y los datos de la factura.";
const INVALID_DATA = "Hay datos de la factura que no son válidos.";
const UNEXPECTED = "El servidor no pudo procesar la factura.";

/**
 * HTTP adapters of the module. Nothing is stored: the XML arrives in the
 * body, is processed in memory and the answer is the preview or the PDF.
 */
export function createDocumentHandlers(deps: DocumentHandlerDependencies) {
  /** Runs a step; a failure is logged and answered with a message, never with its details. */
  async function guarded<T>(step: () => Promise<T>): Promise<T | Response> {
    try {
      return await step();
    } catch (error) {
      deps.reportError(error);
      const setup = deps.describeSetupError(error);
      return setup ? failure(setup, 503) : failure(UNEXPECTED, 500);
    }
  }

  return {
    async preview(request: Request): Promise<Response> {
      const body = await readBody(request);
      if (!body) return failure(INVALID_BODY, 400);

      const parsed = deps.parseDraft(body.request ?? {});
      if (!parsed.ok) return failure(INVALID_DATA, 422, parsed.problems);

      const result = await guarded(() => deps.preview(body.xml, parsed.draft));
      if (result instanceof Response) return result;
      if (!result.ok) return failure(describeDocumentFailure(result.failure), 422);
      return Response.json(result.data);
    },

    async generate(request: Request): Promise<Response> {
      const body = await readBody(request);
      if (!body) return failure(INVALID_BODY, 400);

      const parsed = deps.parseRequest(body.request);
      if (!parsed.ok) return failure(INVALID_DATA, 422, parsed.problems);

      const result = await guarded(() => deps.create(body.xml, parsed.request));
      if (result instanceof Response) return result;
      if (!result.ok) return failure(describeDocumentFailure(result.failure), 422);

      return new Response(new Blob([result.content as BlobPart], { type: "application/pdf" }), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${result.fileName}"`,
          "Cache-Control": "no-store",
          [FILE_NAME_HEADER]: result.fileName,
          [MISSING_FIELDS_HEADER]: result.missing.join(","),
        },
      });
    },
  };
}
