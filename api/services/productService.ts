import { toServerSortParam, type ProductSortOption } from '@/utils/sortProducts';
import { toStorefrontSegmentSlug } from '@/utils/vehicleSegments';

import { apiClient } from '../client';
import type { Product, ProductListResponse, ProductSearchResponse, SpecificVehicleSegment } from '../types';

export interface ProductListParams {
  category?: string;
  search?: string;
  segment?: SpecificVehicleSegment | string;
  brand?: string;
  vehicle?: string;
  variant?: string;
  section?: string;
  sort?: ProductSortOption;
  page?: number;
  pageSize?: number;
}

function cleanParams(params: ProductListParams): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  if (params.category) out.category = params.category;
  if (params.search) out.search = params.search;
  const segmentSlug = toStorefrontSegmentSlug(params.segment);
  if (segmentSlug) out.segment = segmentSlug;
  if (params.brand) out.brand = params.brand;
  if (params.vehicle) out.vehicle = params.vehicle;
  if (params.variant) out.variant = params.variant;
  if (params.section) out.section = params.section;
  const serverSort = toServerSortParam(params.sort);
  if (serverSort !== 'popular') out.sort = serverSort;
  if (params.page !== undefined) out.page = params.page;
  if (params.pageSize !== undefined) out.pageSize = params.pageSize;
  return out;
}

export const productService = {
  list: (params: ProductListParams = {}) =>
    apiClient.get<ProductListResponse>('/products', { params: cleanParams(params) }).then((r) => r.data),

  getById: (id: string) => apiClient.get<Product>(`/products/${id}`).then((r) => r.data),

  search: (q: string) =>
    apiClient.get<ProductSearchResponse>('/products/search', { params: { q } }).then((r) => r.data),
};
