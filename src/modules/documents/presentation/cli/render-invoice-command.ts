import path from "node:path";
import { parseArgs } from "node:util";
import type { CompletableField, EstimateRequest } from "@/modules/formats";
import type {
  CreateInvoiceDocumentResult,
  InspectInvoiceDocumentResult,
} from "../../application/create-invoice-document";
import { describeDocumentFailure } from "../failure-messages";
import { describeMissingData } from "../missing-data-messages";

export const USAGE = [
  "Uso: npm run document:render -- --xml <factura.xml> --request <solicitud.json> [--catalog <carpeta>] [--out <carpeta>] [--check]",
  "",
  "  --xml       XML del CFDI timbrado.",
  "  --request   Solicitud de la estimación (contrato, número, periodo...).",
  "  --catalog   Carpeta del catálogo de empresas y dependencias (por omisión CATALOG_DIR, Vercel Blob o .catalog).",
  "  --out       Carpeta donde se guarda el PDF (por omisión .output).",
  "  --check     Solo revisa la factura y dice qué datos faltan, sin generar el PDF.",
].join("\n");

export const DEFAULT_OUTPUT_DIRECTORY = ".output";

export interface RenderInvoiceCommandDependencies {
  readText(file: string): Promise<string>;
  writeFile(file: string, content: Uint8Array): Promise<void>;
  parseRequest(value: unknown): { ok: true; request: EstimateRequest } | { ok: false; problems: string[] };
  createDocument(xml: string, request: EstimateRequest, catalog?: string): Promise<CreateInvoiceDocumentResult>;
  inspectDocument(xml: string, request: EstimateRequest, catalog?: string): Promise<InspectInvoiceDocumentResult>;
  log(line: string): void;
  error(line: string): void;
}

function readOptions(args: string[]) {
  try {
    const { values } = parseArgs({
      args,
      options: {
        xml: { type: "string" },
        request: { type: "string" },
        catalog: { type: "string" },
        out: { type: "string" },
        check: { type: "boolean" },
      },
    });
    return values.xml && values.request ? { ...values, xml: values.xml, request: values.request } : null;
  } catch {
    return null;
  }
}

async function readFileOrReport(
  file: string,
  what: string,
  deps: RenderInvoiceCommandDependencies,
): Promise<string | null> {
  try {
    return await deps.readText(file);
  } catch {
    deps.error(`No se pudo leer ${what}: ${file}`);
    return null;
  }
}

/**
 * Command line: generates the formatted PDF of one CFDI. Returns the exit
 * code: 0 when the PDF was written, 1 otherwise.
 */
export async function runRenderInvoiceCommand(
  args: string[],
  deps: RenderInvoiceCommandDependencies,
): Promise<number> {
  const options = readOptions(args);
  if (!options) {
    deps.error(USAGE);
    return 1;
  }

  const xml = await readFileOrReport(options.xml, "el XML", deps);
  const requestText = await readFileOrReport(options.request, "la solicitud", deps);
  if (xml === null || requestText === null) return 1;

  let requestJson: unknown;
  try {
    requestJson = JSON.parse(requestText);
  } catch {
    deps.error(`La solicitud no es un JSON válido: ${options.request}`);
    return 1;
  }

  const parsed = deps.parseRequest(requestJson);
  if (!parsed.ok) {
    deps.error(`La solicitud tiene errores:\n- ${parsed.problems.join("\n- ")}`);
    return 1;
  }

  if (options.check) return check(xml, parsed.request, options.catalog, deps);

  const result = await deps.createDocument(xml, parsed.request, options.catalog);
  if (!result.ok) {
    deps.error(`No se generó el PDF: ${describeDocumentFailure(result.failure)}`);
    return 1;
  }

  const output = path.join(/* turbopackIgnore: true */ options.out ?? DEFAULT_OUTPUT_DIRECTORY, result.fileName);
  await deps.writeFile(output, result.content);
  deps.log(`PDF generado: ${output}`);
  logFindings(result, deps);
  return 0;
}

/** `--check`: tells what would be missing without writing anything. */
async function check(
  xml: string,
  request: EstimateRequest,
  catalog: string | undefined,
  deps: RenderInvoiceCommandDependencies,
): Promise<number> {
  const result = await deps.inspectDocument(xml, request, catalog);
  if (!result.ok) {
    deps.error(`La factura no se puede generar: ${describeDocumentFailure(result.failure)}`);
    return 1;
  }
  if (result.missing.length === 0) deps.log("La factura tiene todos los datos; ya se puede generar el PDF.");
  logFindings(result, deps);
  return 0;
}

function logFindings(
  { warnings, missing }: { warnings: string[]; missing: CompletableField[] },
  deps: RenderInvoiceCommandDependencies,
) {
  for (const warning of warnings) deps.log(`Aviso: ${warning}`);
  for (const line of describeMissingData(missing)) deps.log(line);
}
