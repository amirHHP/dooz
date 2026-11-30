/**
 * Helper to safely resolve pattern cover images.
 * Maps external Unsplash URLs (blocked in Iran), legacy .jpg references, and missing images
 * to local, beautifully drafted vector SVG patterns in public/images/patterns/.
 */
export const SLUG_TO_PATTERN_IMAGE: Record<string, string> = {
  "high-waisted-wide-leg-pants": "/images/patterns/high-waisted-wide-leg-pants.svg",
  "casual-trench-coat-raglan": "/images/patterns/casual-trench-coat-raglan.svg",
  "casual-raglan-trench-coat": "/images/patterns/casual-trench-coat-raglan.svg",
  "tiered-summer-maxi-dress": "/images/patterns/tiered-summer-maxi-dress.svg",
  "a-line-four-panel-skirt": "/images/patterns/a-line-four-panel-skirt.svg",
  "a-line-4-panel-skirt": "/images/patterns/a-line-four-panel-skirt.svg",
  "classic-straight-leg-trousers": "/images/patterns/classic-straight-leg-trousers.svg",
  "tailored-straight-trousers": "/images/patterns/classic-straight-leg-trousers.svg",
  "bishop-sleeve-blouse": "/images/patterns/bishop-sleeve-blouse.svg",
  "classic-shirt-blouse": "/images/patterns/bishop-sleeve-blouse.svg",
  "princess-seam-evening-dress": "/images/patterns/princess-seam-evening-dress.svg",
  "classic-tailored-blazer-coat": "/images/patterns/classic-tailored-blazer-coat.svg",
};

export const DEFAULT_PATTERN_IMAGE = "/images/patterns/default-pattern.svg";

export function resolvePatternImage(coverImage?: string | null, slug?: string): string {
  const isExternalUnsplash = Boolean(coverImage && coverImage.includes("images.unsplash.com"));
  const isLegacyPatternBitmap = Boolean(
    coverImage &&
      coverImage.startsWith("/images/patterns/") &&
      !coverImage.toLowerCase().endsWith(".svg")
  );

  if (!coverImage || isExternalUnsplash || isLegacyPatternBitmap) {
    if (slug && SLUG_TO_PATTERN_IMAGE[slug]) {
      return SLUG_TO_PATTERN_IMAGE[slug];
    }
    if (coverImage && isLegacyPatternBitmap) {
      const basename = coverImage.split("/").pop()?.replace(/\.[^.]+$/, "") || "";
      if (basename && SLUG_TO_PATTERN_IMAGE[basename]) {
        return SLUG_TO_PATTERN_IMAGE[basename];
      }
    }
    return DEFAULT_PATTERN_IMAGE;
  }

  return coverImage;
}
