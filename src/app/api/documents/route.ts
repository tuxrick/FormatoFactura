import { documentHandlers } from "@/modules/documents/server";

/** Generates the formatted PDF in memory and returns it as a download. */
export function POST(request: Request) {
  return documentHandlers.generate(request);
}
