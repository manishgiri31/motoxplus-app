import type { ProductListParams } from './services/productService';

function normalizeProductParams(params: ProductListParams) {
  return {
    category: params.category ?? null,
    search: params.search ?? null,
    segment: params.segment ?? null,
    brand: params.brand ?? null,
    vehicle: params.vehicle ?? null,
    variant: params.variant ?? null,
    section: params.section ?? null,
    sort: params.sort ?? 'popular',
    page: params.page ?? null,
    pageSize: params.pageSize ?? null,
  } as const;
}

export const queryKeys = {
  products: {
    list: (params: ProductListParams) => ['products', 'list', normalizeProductParams(params)] as const,
    detail: (id: string) => ['products', 'detail', id] as const,
    search: (q: string) => ['products', 'search', q] as const,
  },
  categories: {
    list: () => ['categories', 'list'] as const,
    partGroups: () => ['categories', 'part-groups'] as const,
  },
  cart: {
    detail: () => ['cart'] as const,
  },
  orders: {
    list: (page: number) => ['orders', 'list', page] as const,
    // Under 'list' so invalidating ['orders', 'list'] (after placing an order) refreshes it too.
    infinite: () => ['orders', 'list', 'infinite'] as const,
    detail: (id: string) => ['orders', 'detail', id] as const,
    tracking: (id: string) => ['orders', 'tracking', id] as const,
    all: () => ['orders', 'all'] as const,
    cancellationPreview: (id: string) => ['orders', id, 'cancellation-preview'] as const,
  },
  dealer: {
    account: () => ['dealer', 'account'] as const,
    documents: () => ['dealer', 'documents'] as const,
  },
  schemes: {
    eligible: (orderValue: number) => ['schemes', 'eligible', orderValue] as const,
  },
  shipping: {
    serviceability: (pincode: string) => ['shipping', 'serviceability', pincode] as const,
    quote: (mode: 'B2C' | 'B2B', pincode: string, paymentKey: string) =>
      ['shipping', 'quote', mode, pincode, paymentKey] as const,
  },
  vehicles: {
    taxonomy: () => ['vehicles', 'taxonomy'] as const,
  },
};
