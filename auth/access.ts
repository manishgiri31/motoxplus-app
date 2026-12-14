import type { AuthUser, CustomerType, Dealer, WorkspaceRole } from '@/api/types';

// Real dealer-application page on the marketing site — motoxplus-web:
// src/app/(public)/become-dealer/page.tsx. Offered from the Access Denied
// screen for accounts that aren't allowed in the app.
export const DEALER_APPLICATION_URL = 'https://motoxplus.com/become-dealer';

export const APP_ACCESS_DENIED_MESSAGE =
  'Your account cannot access the MotoXPlus shopping app. Please sign in with a customer or approved dealer account.';

export const DEALER_ACCESS_DENIED_MESSAGE = APP_ACCESS_DENIED_MESSAGE;

/**
 * Thrown by AuthProvider.login() when credentials are valid but the account
 * fails canAccessApp(). The login screen catches this type specifically to
 * route to the Access Denied screen instead of showing an inline form error.
 */
export class AppAccessDeniedError extends Error {
  constructor(message = APP_ACCESS_DENIED_MESSAGE) {
    super(message);
    this.name = 'AppAccessDeniedError';
  }
}

export class DealerAccessDeniedError extends AppAccessDeniedError {
  constructor() {
    super(APP_ACCESS_DENIED_MESSAGE);
    this.name = 'DealerAccessDeniedError';
  }
}

/**
 * True only when the active session is an approved B2B dealer (`role === 'DEALER'`
 * and `dealer.status === 'ACTIVE'`). Controls B2B wholesale pricing, MOQ rules,
 * GST Benefit schemes, and B2B shipping/payment options.
 */
export function canAccessDealerApp(user: AuthUser | null, dealer: Dealer | null): boolean {
  return !!user && user.isActive && user.role === 'DEALER' && !!dealer && dealer.status === 'ACTIVE';
}

export function isCustomerAccount(user: AuthUser | null): boolean {
  return !!user && user.isActive && user.role === 'CUSTOMER';
}

/**
 * Single authorization gate for the whole app. Allows:
 * - Active B2C customers (`role === 'CUSTOMER'`), including accounts that also
 *   have a pending or approved dealer profile.
 * - Active approved B2B dealers (`role === 'DEALER'` + `dealer.status === 'ACTIVE'`).
 *
 * Rejects disabled accounts, pending/suspended/rejected dealer-only logins,
 * staff/admin roles, vendors, and unknown roles.
 */
export function canAccessApp(user: AuthUser | null, dealer: Dealer | null): boolean {
  return isCustomerAccount(user) || canAccessDealerApp(user, dealer);
}

export function getWorkspaceMode(user: AuthUser | null, dealer: Dealer | null): CustomerType {
  if (canAccessDealerApp(user, dealer)) return 'B2B';
  if (user?.role === 'DEALER') return 'B2B';
  return user?.customerType ?? 'B2C';
}

export function getAvailableWorkspaces(user: AuthUser | null, dealer: Dealer | null): WorkspaceRole[] {
  if (!user || !user.isActive) return [];
  const set = new Set<WorkspaceRole>();
  if (Array.isArray(user.workspaces)) {
    for (const w of user.workspaces) {
      if (w === 'CUSTOMER' || w === 'DEALER') set.add(w);
    }
  }
  if (user.role === 'CUSTOMER' || user.customer) {
    set.add('CUSTOMER');
  }
  if (user.role === 'DEALER' || (dealer && dealer.status === 'ACTIVE')) {
    set.add('DEALER');
  }
  return Array.from(set);
}
