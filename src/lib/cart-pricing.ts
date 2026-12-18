import { toLatinDigits } from "./format";

export const SHIPPING_COST_TOMAN = 55000;
export const DEFAULT_PRINT_ADDON_TOMAN = 140000;

export type DeliveryFormat = "DIGITAL" | "PRINTED";
export type PaperFormat = "A0_PLOTTER" | "A4_BOOKLET";

export interface CartItem {
  patternId: string;
  slug: string;
  title: string;
  coverImage: string;
  category: string;
  creatorName?: string | null;
  price: number;
  printEnabled: boolean;
  printAddonPrice: number;
  supportedSizes: string[];
  deliveryFormat: DeliveryFormat;
  selectedSizes: string[];
  paperFormat: PaperFormat;
}

export interface CartItemBreakdown {
  patternId: string;
  alreadyOwnedDigital: boolean;
  digitalCost: number;
  printCost: number;
  lineSubtotal: number;
}

export interface CartPricingSummary {
  digitalTotal: number;
  printTotal: number;
  shippingCost: number;
  grandTotal: number;
  hasPrintedItems: boolean;
  printedCount: number;
  itemBreakdowns: Record<string, CartItemBreakdown>;
}

export function normalizeSupportedSizes(sizes?: string[] | null): string[] {
  if (Array.isArray(sizes) && sizes.length > 0) {
    return sizes;
  }
  return ["36", "38", "40", "42", "44", "46"];
}

export function getDefaultSelectedSizes(sizes?: string[] | null): string[] {
  const normalized = normalizeSupportedSizes(sizes);
  if (normalized.includes("38") && normalized.includes("40")) {
    return ["38", "40"];
  }
  if (normalized.includes("38")) {
    return ["38"];
  }
  return [normalized[0]];
}

/**
 * Computes cart totals across digital and printed items.
 * Postal shipping (55,000 Toman) is charged once per order when one or more printed items are present.
 */
export function calculateCartTotals(
  items: CartItem[],
  ownedPatternIds: string[] = []
): CartPricingSummary {
  const ownedSet = new Set(ownedPatternIds);
  let digitalTotal = 0;
  let printTotal = 0;
  let printedCount = 0;
  const itemBreakdowns: Record<string, CartItemBreakdown> = {};

  for (const item of items) {
    const alreadyOwnedDigital = ownedSet.has(item.patternId);
    const digitalCost = alreadyOwnedDigital || item.price <= 0 ? 0 : Math.round(item.price);
    const isPrinted = item.deliveryFormat === "PRINTED" && item.printEnabled !== false;
    const printCost = isPrinted
      ? Math.max(0, Math.round(item.printAddonPrice ?? DEFAULT_PRINT_ADDON_TOMAN))
      : 0;

    if (isPrinted) {
      printedCount += 1;
    }

    digitalTotal += digitalCost;
    printTotal += printCost;
    itemBreakdowns[item.patternId] = {
      patternId: item.patternId,
      alreadyOwnedDigital,
      digitalCost,
      printCost,
      lineSubtotal: digitalCost + printCost,
    };
  }

  const hasPrintedItems = printedCount > 0;
  const shippingCost = hasPrintedItems ? SHIPPING_COST_TOMAN : 0;
  const grandTotal = digitalTotal + printTotal + shippingCost;

  return {
    digitalTotal,
    printTotal,
    shippingCost,
    grandTotal,
    hasPrintedItems,
    printedCount,
    itemBreakdowns,
  };
}

export interface ShippingInput {
  recipientName: string;
  recipientPhone: string;
  province: string;
  city: string;
  address: string;
  postalCode: string;
}

export function validateShippingInput(
  input: ShippingInput
): { valid: true; normalizedPhone: string; normalizedPostal: string } | { valid: false; error: string } {
  if (!input.recipientName || input.recipientName.trim().length < 2) {
    return { valid: false, error: "نام و نام خانوادگی گیرنده را وارد کنید." };
  }
  const cleanPhone = toLatinDigits(input.recipientPhone || "").replace(/\s+/g, "");
  if (cleanPhone.length < 8) {
    return { valid: false, error: "شماره موبایل معتبر گیرنده را وارد کنید." };
  }
  if (!input.province?.trim() || !input.city?.trim()) {
    return { valid: false, error: "استان و شهر مقصد را مشخص کنید." };
  }
  if (!input.address || input.address.trim().length < 5) {
    return { valid: false, error: "آدرس دقیق پستی را وارد کنید." };
  }
  const cleanPostal = toLatinDigits(input.postalCode || "").replace(/\D/g, "");
  if (cleanPostal.length !== 10) {
    return { valid: false, error: "کد پستی باید ۱۰ رقم معتبر باشد." };
  }
  return {
    valid: true,
    normalizedPhone: cleanPhone,
    normalizedPostal: cleanPostal,
  };
}
