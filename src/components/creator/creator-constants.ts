import { TECHNICAL_FLATS_BY_SLUG, ProductCategory } from "@/types/marketplace";

export const CATEGORY_OPTIONS: Array<{
  id: ProductCategory;
  label: string;
  desc: string;
  defaultBlock: "BODICE" | "SKIRT" | "SLEEVE" | "TROUSER";
  defaultSlug: string;
}> = [
  {
    id: "OUTERWEAR",
    label: "مانتو، پالتو و بارانی",
    desc: "مانتو کتی، ترنچ‌کت، پالتو و پوشش‌های بیرونی",
    defaultBlock: "BODICE",
    defaultSlug: "classic-tailored-blazer-coat",
  },
  {
    id: "DRESSES",
    label: "پیراهن و سارافون",
    desc: "پیراهن مجلسی، ماکسی، سارافون و روزمره",
    defaultBlock: "BODICE",
    defaultSlug: "princess-seam-evening-dress",
  },
  {
    id: "TOPS_BLOUSES",
    label: "شومیز، بلوز و تاپ",
    desc: "شومیزهای مزونی، بلوز یقه دار و آستین‌دار",
    defaultBlock: "SLEEVE",
    defaultSlug: "bishop-sleeve-blouse",
  },
  {
    id: "SKIRTS",
    label: "دامن",
    desc: "دامن فون، ترک، کلوش و مدادی",
    defaultBlock: "SKIRT",
    defaultSlug: "a-line-four-panel-skirt",
  },
  {
    id: "TROUSERS",
    label: "شلوار",
    desc: "شلوار راسته، واید لگ، فاق بلند و کلاسیک",
    defaultBlock: "TROUSER",
    defaultSlug: "classic-straight-leg-trousers",
  },
];

export const DRAFTING_METHOD_OPTIONS = [
  {
    id: "MULLER" as const,
    name: "متد مولر آلمان",
    shortName: "مولر",
    badge: "دقت بالا و مزونی",
    desc: "مناسب مانتو، کتی، پالتو و شلوارهای ساختاریافته با تنخور دقیق.",
  },
  {
    id: "METRIC" as const,
    name: "متد متریک انگلیس",
    shortName: "متریک",
    badge: "سریع و صنعتی",
    desc: "استاندارد تولیدی و مزونی برای شومیز، پیراهن و مدل‌های مدرن.",
  },
  {
    id: "GRLAWEIN" as const,
    name: "متد گرلاوین فرانسه",
    shortName: "گرلاوین",
    badge: "قالب اندام بدون پرو",
    desc: "عالی برای لباس شب، دامن و بالاتنه‌های اندامی و بدون پنس اضافه.",
  },
];

export const FIT_TYPE_OPTIONS = [
  {
    id: "TIGHT" as const,
    label: "جذب / اندامی",
    desc: "آزادی کم (۰ تا ۲ سانتی‌متر)",
  },
  {
    id: "CLASSIC" as const,
    label: "کلاسیک / استاندارد",
    desc: "آزادی متعادل (۴ تا ۶ سانتی‌متر)",
  },
  {
    id: "LOOSE" as const,
    label: "آزاد / اورسایز",
    desc: "آزادی راحت (۸ تا ۱۲ سانتی‌متر)",
  },
];

export const DIFFICULTY_OPTIONS = [
  {
    id: "BEGINNER" as const,
    label: "مبتدی",
    desc: "مناسب هنرجویان تازه‌کار",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800",
  },
  {
    id: "INTERMEDIATE" as const,
    label: "متوسط",
    desc: "نیازمند آشنایی با دوخت پایه",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800",
  },
  {
    id: "ADVANCED" as const,
    label: "پیشرفته",
    desc: "تکنیک‌های برش و مزون‌دوزی",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800",
  },
];

export const BASE_BLOCK_OPTIONS = [
  {
    id: "BODICE" as const,
    label: "بالاتنه (Bodice)",
    desc: "پایه مانتو، کت، شومیز و پیراهن",
  },
  {
    id: "SKIRT" as const,
    label: "دامن (Skirt)",
    desc: "پایه دامن راسته، فون و ترک",
  },
  {
    id: "SLEEVE" as const,
    label: "آستین (Sleeve)",
    desc: "آستین کتی، پفی، رگلان و کیمونو",
  },
  {
    id: "TROUSER" as const,
    label: "شلوار (Trouser)",
    desc: "شلوار راسته، واید لگ و کلاسیک",
  },
];

export const SUPPORTED_SIZE_OPTIONS = ["36", "38", "40", "42", "44", "46", "48", "50", "52"] as const;

export const COVER_SAMPLE_PRESETS = [
  {
    slug: "classic-tailored-blazer-coat",
    label: "مانتو کتی کلاسیک",
    image: "/images/patterns/classic-tailored-blazer-coat.svg",
    category: "OUTERWEAR" as ProductCategory,
  },
  {
    slug: "casual-trench-coat-raglan",
    label: "بارانی ترنچ رگلان",
    image: "/images/patterns/casual-trench-coat-raglan.svg",
    category: "OUTERWEAR" as ProductCategory,
  },
  {
    slug: "princess-seam-evening-dress",
    label: "پیراهن شب پرنسسی",
    image: "/images/patterns/princess-seam-evening-dress.svg",
    category: "DRESSES" as ProductCategory,
  },
  {
    slug: "tiered-summer-maxi-dress",
    label: "پیراهن ماکسی تابستانه",
    image: "/images/patterns/tiered-summer-maxi-dress.svg",
    category: "DRESSES" as ProductCategory,
  },
  {
    slug: "bishop-sleeve-blouse",
    label: "شومیز آستین پفی",
    image: "/images/patterns/bishop-sleeve-blouse.svg",
    category: "TOPS_BLOUSES" as ProductCategory,
  },
  {
    slug: "a-line-four-panel-skirt",
    label: "دامن فون چهار تکه",
    image: "/images/patterns/a-line-four-panel-skirt.svg",
    category: "SKIRTS" as ProductCategory,
  },
  {
    slug: "classic-straight-leg-trousers",
    label: "شلوار راسته کلاسیک",
    image: "/images/patterns/classic-straight-leg-trousers.svg",
    category: "TROUSERS" as ProductCategory,
  },
  {
    slug: "high-waisted-wide-leg-pants",
    label: "شلوار واید لگ فاق بلند",
    image: "/images/patterns/high-waisted-wide-leg-pants.svg",
    category: "TROUSERS" as ProductCategory,
  },
];

export const TECHNICAL_FLAT_PRESETS = COVER_SAMPLE_PRESETS.map((item) => ({
  ...item,
  front: TECHNICAL_FLATS_BY_SLUG[item.slug]?.front || "",
  back: TECHNICAL_FLATS_BY_SLUG[item.slug]?.back || "",
})).filter((item) => item.front && item.back);

export const RECOMMENDED_FABRIC_SUGGESTIONS = [
  "کرپ باربی",
  "لینن طبیعی",
  "گاباردین",
  "فوتر پشمی",
  "پوپلین نخی",
  "ساتن آمریکایی",
  "ژاکارد",
  "شانتون",
];

export const METHOD_LABEL_FA: Record<string, string> = {
  MULLER: "مولر",
  METRIC: "متریک",
  GRLAWEIN: "گرلاوین",
};

export const FIT_LABEL_FA: Record<string, string> = {
  TIGHT: "جذب",
  CLASSIC: "کلاسیک",
  LOOSE: "آزاد",
};

export const BLOCK_LABEL_FA: Record<string, string> = {
  BODICE: "بالاتنه",
  SKIRT: "دامن",
  SLEEVE: "آستین",
  TROUSER: "شلوار",
};

export const PREFERRED_FORMAT_FA: Record<string, string> = {
  DIGITAL: "فایل دیجیتال",
  PRINT: "نسخه پرینت‌شده",
  DIGITAL_AND_PRINT: "دیجیتال و پرینت‌شده",
};

export function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Wraps an uploaded technical flat image URL in a clean SVG envelope so
 * TechnicalFlat in the marketplace renders it seamlessly with zero raw XML editing.
 */
export function wrapUploadedFlatImageAsSvg(imageUrl: string, label = "اسکچ فنی"): string {
  const safeUrl = escapeXmlAttr(imageUrl.trim());
  const safeLabel = escapeXmlAttr(label);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" width="100%" height="100%" role="img" aria-label="${safeLabel}"><rect width="400" height="500" fill="#F8FAFC"/><image href="${safeUrl}" x="16" y="16" width="368" height="468" preserveAspectRatio="xMidYMid meet"/></svg>`;
}
