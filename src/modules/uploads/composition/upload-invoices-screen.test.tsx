import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FileUploader } from "../application/ports/file-uploader";
import { LocalRouteFileUploader } from "../infrastructure/local-route-file-uploader";
import { VercelBlobFileUploader } from "../infrastructure/vercel-blob-file-uploader";

const received = vi.hoisted(() => ({ uploader: null as FileUploader | null }));

vi.mock("../presentation/components/UploadScreen", () => ({
  UploadScreen: ({ uploader }: { uploader: FileUploader }) => {
    received.uploader = uploader;
    return null;
  },
}));

/** The adapter is chosen when the module loads, so each test loads it fresh. */
async function renderWithDriver(driver: string) {
  vi.stubEnv("NEXT_PUBLIC_UPLOAD_DRIVER", driver);
  vi.resetModules();
  const { UploadInvoicesScreen } = await import("./upload-invoices-screen");
  render(<UploadInvoicesScreen />);
  return received.uploader;
}

describe("UploadInvoicesScreen", () => {
  beforeEach(() => {
    received.uploader = null;
  });

  it("usa la ruta local cuando no se configura un driver", async () => {
    const uploader = await renderWithDriver("");

    expect(uploader?.constructor.name).toBe(LocalRouteFileUploader.name);
  });

  it("usa Vercel Blob cuando el driver es blob", async () => {
    const uploader = await renderWithDriver("blob");

    expect(uploader?.constructor.name).toBe(VercelBlobFileUploader.name);
  });
});
