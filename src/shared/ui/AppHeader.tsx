import { BrandMark } from "./BrandMark";

export const BRAND_NAME = "GRUPO PDC";
export const PRODUCT_NAME = "Formato de facturas";

export function AppHeader() {
  return (
    <header className="bg-primary text-surface">
      <div className="mx-auto flex h-14 w-full max-w-[1148px] items-center gap-3 px-4 sm:px-6">
        <BrandMark size={28} />
        <span className="font-display text-[17px] font-semibold tracking-[0.06em]">{BRAND_NAME}</span>
        <span aria-hidden="true" className="h-5 w-px bg-surface/30" />
        <span className="text-[13px] text-surface/70">{PRODUCT_NAME}</span>
      </div>
    </header>
  );
}
