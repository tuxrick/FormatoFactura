/**
 * The Grupo PDC mark: an open hexagon in the shape of a C around a solid one.
 * Drawn in the current text colour, so it works on light and dark grounds.
 */
export const BRAND_MARK_PATHS = [
  "M293 80 144 0 0 82v166l144 82 149-85-40-23-109 63-104-60V105l104-59 109 62z",
  "M144 105l56 32v60l-56 32-56-32v-60z",
];

export const BRAND_MARK_VIEW_BOX = "-8 -8 309 346";

export function BrandMark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox={BRAND_MARK_VIEW_BOX} aria-hidden="true" className="fill-current">
      {BRAND_MARK_PATHS.map((path) => (
        <path key={path} d={path} />
      ))}
    </svg>
  );
}
