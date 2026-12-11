/**
 * Uploads the company catalog to the private Vercel Blob store:
 *   npm run catalog:upload -- --from .catalog
 */
import { uploadCatalogFromCommandLine } from "@/modules/formats/server";

process.exitCode = await uploadCatalogFromCommandLine(process.argv.slice(2));
