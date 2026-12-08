import { COMPLETABLE_FIELDS, type CompletableField } from "@/modules/formats";
import type {
  DocumentService,
  GenerateResponse,
  PreviewResponse,
  RequestPayload,
  ServiceFailure,
} from "../application/ports/document-service";
import { DOCUMENT_ENDPOINTS, FILE_NAME_HEADER, MISSING_FIELDS_HEADER } from "../application/http-contract";

const NETWORK_ERROR = "No se pudo conectar con el servidor. Intenta de nuevo.";
const UNEXPECTED_ERROR = "El servidor no pudo procesar la factura.";
const DEFAULT_FILE_NAME = "factura.pdf";

async function readFailure(response: Response): Promise<ServiceFailure> {
  const body: unknown = await response.json().catch(() => null);
  if (body && typeof body === "object" && "error" in body && typeof body.error === "string") {
    const problems = "problems" in body && Array.isArray(body.problems) ? body.problems.map(String) : [];
    return { ok: false, error: body.error, problems };
  }
  return { ok: false, error: UNEXPECTED_ERROR, problems: [] };
}

function missingFields(header: string | null): CompletableField[] {
  const known: readonly string[] = COMPLETABLE_FIELDS;
  return (header ?? "").split(",").filter((field): field is CompletableField => known.includes(field));
}

/** Adapter: talks to the app's document endpoints. Nothing is kept anywhere. */
export class HttpDocumentService implements DocumentService {
  constructor(private readonly fetcher: typeof fetch = (...args) => fetch(...args)) {}

  private async post(url: string, xml: string, payload: RequestPayload): Promise<Response | null> {
    try {
      return await this.fetcher(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ xml, request: payload }),
      });
    } catch {
      return null;
    }
  }

  async preview(xml: string, payload: RequestPayload): Promise<PreviewResponse> {
    const response = await this.post(DOCUMENT_ENDPOINTS.preview, xml, payload);
    if (!response) return { ok: false, error: NETWORK_ERROR, problems: [] };
    if (!response.ok) return readFailure(response);
    return { ok: true, data: await response.json() };
  }

  async generate(xml: string, payload: RequestPayload): Promise<GenerateResponse> {
    const response = await this.post(DOCUMENT_ENDPOINTS.generate, xml, payload);
    if (!response) return { ok: false, error: NETWORK_ERROR, problems: [] };
    if (!response.ok) return readFailure(response);
    return {
      ok: true,
      fileName: response.headers.get(FILE_NAME_HEADER) || DEFAULT_FILE_NAME,
      content: await response.blob(),
      missing: missingFields(response.headers.get(MISSING_FIELDS_HEADER)),
    };
  }
}
