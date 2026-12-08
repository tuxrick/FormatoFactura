/**
 * Generates the formatted PDF of a CFDI from the command line:
 *   npm run document:render -- --xml factura.xml --request solicitud.json
 */
import { renderInvoiceFromCommandLine } from "@/modules/documents/server";

process.exitCode = await renderInvoiceFromCommandLine(process.argv.slice(2));
