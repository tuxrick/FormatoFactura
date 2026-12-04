import { describe, expect, it } from "vitest";
import * as uploads from "./index";

describe("API pública del módulo uploads", () => {
  it("expone solo la pantalla de subida", () => {
    expect(Object.keys(uploads)).toEqual(["UploadInvoicesScreen"]);
  });
});
