import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '../queryKeys';
import { categoryService } from '../services/categoryService';

export function useCategories() {
  return useQuery({
    queryKey: queryKeys.categories.list(),
    queryFn: categoryService.list,
    staleTime: 5 * 60_000,
  });
}

export function usePartCategories() {
  return useQuery({
    queryKey: queryKeys.categories.partGroups(),
    queryFn: categoryService.partCategories,
    staleTime: 10 * 60_000,
  });
}
