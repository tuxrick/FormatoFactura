"use client";

import { saveFileInBrowser } from "../infrastructure/browser-file-saver";
import { HttpDocumentService } from "../infrastructure/http-document-service";
import { InvoiceReviewScreen } from "../presentation/components/InvoiceReviewScreen";

/** Browser composition root: the review screen talks to the app's document endpoints. */
const service = new HttpDocumentService();

export function InvoiceReviewPage() {
  return <InvoiceReviewScreen service={service} saveFile={saveFileInBrowser} />;
}
