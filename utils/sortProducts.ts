import type { CustomerType, Product } from '@/api/types';

import { getUnitPriceForMode } from './cartTotals';

// Aligns 1:1 with motoxplus-web `ProductSortKey`:
//   popular | brand_asc | category_asc | price_asc | price_desc
// `newest` maps to `popular` on the wire (and sorts loaded items by `createdAt` desc client-side).
export type ProductSortOption =
  | 'popular'
  | 'price_asc'
  | 'price_desc'
  | 'newest'
  | 'brand_asc'
  | 'category_asc';

export type ServerProductSortKey = 'popular' | 'brand_asc' | 'category_asc' | 'price_asc' | 'price_desc';

export const PRODUCT_SORT_OPTIONS: { value: ProductSortOption; label: string }[] = [
  { value: 'popular', label: 'Popular' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'newest', label: 'Newest' },
  { value: 'brand_asc', label: 'Brand: A–Z' },
  { value: 'category_asc', label: 'Part Category' },
];

export function toServerSortParam(sort: ProductSortOption | undefined): ServerProductSortKey {
  switch (sort) {
    case 'brand_asc':
    case 'category_asc':
    case 'price_asc':
    case 'price_desc':
      return sort;
    case 'newest':
    case 'popular':
    default:
      return 'popular';
  }
}

export function sortProducts(
  products: Product[],
  sort: ProductSortOption,
  mode: CustomerType = 'B2B'
): Product[] {
  if (sort === 'popular') return products;

  const sorted = [...products];
  const priceOf = (p: Product) => getUnitPriceForMode(p, p.variants?.[0] ?? null, mode);

  switch (sort) {
    case 'brand_asc':
      sorted.sort(
        (a, b) =>
          (a.brand || '').localeCompare(b.brand || '') ||
          (a.category?.name || '').localeCompare(b.category?.name || '') ||
          a.name.localeCompare(b.name)
      );
      break;
    case 'category_asc':
      sorted.sort(
        (a, b) =>
          (a.category?.name || '').localeCompare(b.category?.name || '') ||
          (a.brand || '').localeCompare(b.brand || '') ||
          a.name.localeCompare(b.name)
      );
      break;
    case 'price_asc':
      sorted.sort((a, b) => priceOf(a) - priceOf(b));
      break;
    case 'price_desc':
      sorted.sort((a, b) => priceOf(b) - priceOf(a));
      break;
    case 'newest':
      sorted.sort((a, b) => {
        const ta = a.createdAt ? Date.parse(a.createdAt) : 0;
        const tb = b.createdAt ? Date.parse(b.createdAt) : 0;
        return tb - ta;
      });
      break;
  }
  return sorted;
}
