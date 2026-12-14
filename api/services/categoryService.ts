import { apiClient } from '../client';
import type { Category, PartCategoriesResponse } from '../types';

export const categoryService = {
  list: () => apiClient.get<Category[]>('/categories').then((r) => r.data),

  partCategories: () =>
    apiClient.get<PartCategoriesResponse>('/part-categories').then((r) => r.data),
};
