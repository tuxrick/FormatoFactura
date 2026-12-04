function ProductMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M4 1h8l5 5v13H4z" className="fill-primary" />
      <path d="M12 1v5h5z" className="fill-ground" />
      <path d="M7 10h6M7 13h6M7 16h3" className="stroke-surface" strokeWidth="1.5" />
    </svg>
  );
}

export function AppHeader() {
  return (
    <header className="mx-auto flex h-12 w-full max-w-[1148px] items-center gap-2 px-4 sm:px-6">
      <ProductMark />
      <span className="text-[14px] font-medium">FormatoFactura</span>
    </header>
  );
}
