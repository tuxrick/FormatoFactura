import { Font, renderToBuffer } from "@react-pdf/renderer";
import QRCode from "qrcode";
import type { FormattedInvoice } from "@/modules/formats";
import type { PdfRenderer } from "../application/ports/pdf-renderer";
import { InvoicePdf } from "./react-pdf/InvoicePdf";

// Never split words with a hyphen: names, amounts in words and seals must read exactly as written.
Font.registerHyphenationCallback((word) => [word]);

/** PNG of the SAT verification QR code, as a data URL. */
export function qrCodeDataUrl(content: string): Promise<string> {
  return QRCode.toDataURL(content, { errorCorrectionLevel: "M", margin: 0, width: 360 });
}

/** Adapter: draws the invoice with @react-pdf/renderer, in pure JavaScript. */
export class ReactPdfRenderer implements PdfRenderer {
  async render(document: FormattedInvoice): Promise<Uint8Array> {
    const qrDataUrl = await qrCodeDataUrl(document.qrContent);
    const buffer = await renderToBuffer(<InvoicePdf document={document} qrDataUrl={qrDataUrl} />);
    return new Uint8Array(buffer);
  }
}
