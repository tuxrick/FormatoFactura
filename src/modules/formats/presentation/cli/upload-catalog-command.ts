import { parseArgs } from "node:util";

const USAGE = [
  "Uso: npm run catalog:upload -- [--from <carpeta>]",
  "",
  "Sube el catálogo de empresas (catalog.json y logotipos) al almacén privado de Vercel Blob.",
  "  --from   Carpeta del catálogo (por omisión .catalog).",
  "",
  "Necesita las credenciales del almacén (VERCEL_OIDC_TOKEN con BLOB_STORE_ID,",
  "o BLOB_READ_WRITE_TOKEN); tráelas con: vercel env pull .env.local --environment=production",
].join("\n");

/** `Credentials` is whatever reaches the store; the composition root picks it. */
export interface UploadCatalogDependencies<Credentials> {
  credentials: Credentials | undefined;
  defaultFolder: string;
  /** Copies the folder's catalog to the store; returns the files uploaded. */
  upload(folder: string, credentials: Credentials): Promise<string[]>;
  log(line: string): void;
  error(line: string): void;
}

/** Command line adapter: checks the catalog and uploads it, or says why not. */
export async function runUploadCatalogCommand<Credentials>(
  args: string[],
  deps: UploadCatalogDependencies<Credentials>,
): Promise<number> {
  let folder: string;
  try {
    const { values } = parseArgs({ args, options: { from: { type: "string" }, help: { type: "boolean" } } });
    if (values.help) {
      deps.log(USAGE);
      return 0;
    }
    folder = values.from ?? deps.defaultFolder;
  } catch (error) {
    deps.error(`${(error as Error).message}\n\n${USAGE}`);
    return 1;
  }

  if (!deps.credentials) {
    deps.error(`Faltan las credenciales del almacén de Vercel Blob.\n\n${USAGE}`);
    return 1;
  }

  try {
    const files = await deps.upload(folder, deps.credentials);
    deps.log(`Catálogo subido a Vercel Blob (${files.length} archivos):`);
    for (const file of files) deps.log(`  ${file}`);
    return 0;
  } catch (error) {
    deps.error((error as Error).message);
    return 1;
  }
}
