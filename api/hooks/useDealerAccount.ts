import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/auth/useAuth';
import { queryKeys } from '../queryKeys';
import { dealerService } from '../services/dealerService';

export function useDealerAccount(enabled = true) {
  const { isAuthenticated, activeMode } = useAuth();

  return useQuery({
    queryKey: queryKeys.dealer.account(),
    queryFn: dealerService.getAccount,
    // Only B2B dealer accounts have a /dealer/account record; skip in B2C mode.
    enabled: enabled && isAuthenticated && activeMode === 'B2B',
    // Dealer profile rarely changes and there's no edit endpoint yet anyway.
    staleTime: 5 * 60_000,
  });
}
