import { describe, expect, it } from "vitest";
import { toUploadFailureReason, UploadFailure } from "./upload-failure";

describe("toUploadFailureReason", () => {
  it.each(["unsupported-format", "empty-file", "too-large", "network-error", "storage-unavailable"])(
    "conserva el motivo conocido %s",
    (reason) => {
      expect(toUploadFailureReason(reason)).toBe(reason);
    },
  );

  it.each([["un texto desconocido", "boom"], ["un número", 42], ["null", null], ["undefined", undefined]])(
    "convierte %s en unknown",
    (_label, value) => {
      expect(toUploadFailureReason(value)).toBe("unknown");
    },
  );
});

describe("UploadFailure", () => {
  it("es un Error que conserva el motivo", () => {
    const failure = new UploadFailure("too-large");

    expect(failure).toBeInstanceOf(Error);
    expect(failure.name).toBe("UploadFailure");
    expect(failure.reason).toBe("too-large");
  });
});
