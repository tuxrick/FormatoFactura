import { documentHandlers } from "@/modules/documents/server";

/** How the CFDI will look once formatted, before generating it. Nothing is stored. */
export function POST(request: Request) {
  return documentHandlers.preview(request);
}
