import { useQuery } from '@tanstack/react-query';

import { queryKeys } from '../queryKeys';
import { vehicleService } from '../services/vehicleService';

// Server sends Cache-Control: s-maxage=86400 and ETag. With v2 cache + 30m
// staleTime + If-None-Match 304 revalidation, newly added brands/models sync
// promptly without re-downloading unchanged payloads.
export function useVehicleTaxonomy() {
  return useQuery({
    queryKey: queryKeys.vehicles.taxonomy(),
    queryFn: vehicleService.list,
    staleTime: 30 * 60_000,
  });
}
