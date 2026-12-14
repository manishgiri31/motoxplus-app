import type { CartItem, CustomerType, Product, ProductVariant } from '@/api/types';

import { roundToPaise } from './format';

// Shared by cart.tsx, checkout.tsx, and the home banner's free-delivery
// promo slide — was previously duplicated as a local constant in the first
// two and a bare literal in the third.
export const FREE_DELIVERY_THRESHOLD = 25000;

const SHIPPING_RATE = 0.05;

export interface CartTotals {
  subtotal: number;
  gstAmount: number;
  shipping: number;
  grandTotal: number;
}

export function getUnitPriceForMode(
  product: Pick<Product, 'price' | 'mrp'>,
  variant: Pick<ProductVariant, 'price' | 'mrp'> | null | undefined,
  mode: CustomerType = 'B2B'
): number {
  if (mode === 'B2C') {
    return variant?.mrp ?? product.mrp ?? 0;
  }
  return variant?.price ?? product.price;
}

/**
 * Splits a cart into the lines the buyer pays for and the free GST Benefit
 * scheme lines (B2B only). Scheme items are priced and taxed separately
 * server-side, so they must never reach the totals below.
 */
export function splitCartItems(items: CartItem[]): { regularItems: CartItem[]; schemeItems: CartItem[] } {
  return {
    regularItems: items.filter((item) => !item.isSchemeItem),
    schemeItems: items.filter((item) => item.isSchemeItem),
  };
}

/**
 * Same subtotal/GST/shipping math the cart and checkout screens both need.
 * Mirrors the server (motoxplus-web lib/pricing/compute.ts):
 * - B2B: unit price is ex-GST (`price`); each line adds `gstRate`% rounded to paise.
 * - B2C: unit price is GST-inclusive retail (`mrp`); GST is reverse-computed per line.
 */
export function calculateCartTotals(allItems: CartItem[], mode: CustomerType = 'B2B'): CartTotals {
  const { regularItems: items } = splitCartItems(allItems);
  let rawSubtotal = 0;
  let rawGst = 0;
  for (const item of items) {
    const unitPrice = getUnitPriceForMode(item.product, item.variant, mode);
    const lineGrossOrNet = roundToPaise(unitPrice * item.quantity);
    if (mode === 'B2C') {
      const rate = item.product.gstRate;
      const lineTaxable = rate > 0 ? roundToPaise(lineGrossOrNet / (1 + rate / 100)) : lineGrossOrNet;
      rawSubtotal += lineTaxable;
      rawGst += roundToPaise(lineGrossOrNet - lineTaxable);
    } else {
      rawSubtotal += lineGrossOrNet;
      rawGst += roundToPaise((lineGrossOrNet * item.product.gstRate) / 100);
    }
  }
  const subtotal = roundToPaise(rawSubtotal);
  const gstAmount = roundToPaise(rawGst);
  const taxedTotal = roundToPaise(subtotal + gstAmount);
  const shipping =
    items.length === 0 ? 0 : taxedTotal >= FREE_DELIVERY_THRESHOLD ? 0 : roundToPaise(taxedTotal * SHIPPING_RATE);
  return { subtotal, gstAmount, shipping, grandTotal: roundToPaise(taxedTotal + shipping) };
}
