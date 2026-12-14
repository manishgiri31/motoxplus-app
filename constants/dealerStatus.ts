import type { StatusTone } from '@/src/components/ui/StatusBadge';

export const dealerStatusLabel: Record<string, string> = {
  PENDING: 'Pending',
  ACTIVE: 'Active',
  SUSPENDED: 'Suspended',
  REJECTED: 'Rejected',
};

// For StatusBadge (12% tint of the status color).
export const dealerStatusBadgeTone: Record<string, StatusTone> = {
  ACTIVE: 'success',
  PENDING: 'warning',
  SUSPENDED: 'danger',
  REJECTED: 'danger',
};
