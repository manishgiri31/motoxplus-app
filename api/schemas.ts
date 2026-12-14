import { z } from 'zod';

// Runtime validation for the handful of responses where a malformed shape
// would be actively dangerous rather than just a broken screen: the auth
// responses gate every screen in the app via auth/access.ts#canAccessDealerApp,
// and the refresh response gets written straight into secure storage as the
// new bearer token. Everything else in api/services/*.ts is still
// TypeScript-annotation-only (see docs/api.md) — this is deliberately scoped
// to the highest-blast-radius endpoints, not a blanket runtime-validate-everything
// pass.
//
// Member lists must mirror the UserRole/DealerStatus unions in api/types.ts —
// z.infer of these is structurally checked against those types at every call
// site, so a drift shows up as a type error, not silently at runtime.

const KNOWN_USER_ROLES = [
  'GUEST',
  'CUSTOMER',
  'DEALER',
  'ADMIN',
  'SUPER_ADMIN',
  'VENDOR',
  'STAFF',
  'SALES',
  'SUPPORT',
  'PRODUCTION',
  'DISPATCH',
  'ACCOUNTS',
  'MARKETING',
] as const;

// Accept known roles plus any newer backend role string so auth/access.ts
// can cleanly reject non-DEALER accounts via the Access Denied screen instead
// of failing schema parsing with a raw ZodError.
const userRoleSchema = z.enum(KNOWN_USER_ROLES).or(z.string().min(1));

const dealerStatusSchema = z.enum(['PENDING', 'ACTIVE', 'SUSPENDED', 'REJECTED']).or(z.string().min(1));

const customerTypeSchema = z.enum(['B2C', 'B2B']);

const workspaceRoleSchema = z.enum(['CUSTOMER', 'DEALER']);

const customerProfileSchema = z
  .object({
    id: z.string(),
    deliveryAddress: z.string().nullish().transform((v) => v ?? null),
    deliveryCity: z.string().nullish().transform((v) => v ?? null),
    deliveryState: z.string().nullish().transform((v) => v ?? null),
    deliveryPincode: z.string().nullish().transform((v) => v ?? null),
  })
  .nullish()
  .transform((v) => v ?? null);

const authUserSchema = z.object({
  id: z.string(),
  name: z.string().nullish().transform((v) => v ?? null),
  email: z.string(),
  role: userRoleSchema,
  customerType: customerTypeSchema.optional(),
  mobileNumber: z.string().nullish().transform((v) => v ?? null).optional(),
  emailVerified: z.boolean(),
  mobileVerified: z.boolean(),
  isActive: z.boolean(),
  customer: customerProfileSchema.optional(),
  workspaces: z
    .array(z.string())
    .transform((items) => items.filter((w): w is 'CUSTOMER' | 'DEALER' => w === 'CUSTOMER' || w === 'DEALER'))
    .optional(),
});

const dealerSchema = z
  .object({
    id: z.string(),
    companyName: z.string().nullish().transform((v) => v ?? ''),
    ownerName: z.string().nullish().transform((v) => v ?? ''),
    phone: z.string().nullish().transform((v) => v ?? ''),
    state: z.string().nullish().transform((v) => v ?? ''),
    city: z.string().nullish().transform((v) => v ?? ''),
    address: z.string().nullish().transform((v) => v ?? null),
    pincode: z.string().nullish().transform((v) => v ?? null),
    gstNumber: z.string().nullish().transform((v) => v ?? null),
    status: dealerStatusSchema,
    creditLimit: z.number().nullish().transform((v) => v ?? 0),
  })
  .nullish()
  .transform((v) => v ?? null);

export const loginResponseSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
  user: authUserSchema,
  dealer: dealerSchema,
  customerType: customerTypeSchema.optional(),
  customer: customerProfileSchema.optional(),
  workspaces: z
    .array(z.string())
    .transform((items) => items.filter((w): w is 'CUSTOMER' | 'DEALER' => w === 'CUSTOMER' || w === 'DEALER'))
    .optional(),
});

export const meResponseSchema = z.object({
  user: authUserSchema,
  dealer: dealerSchema,
  customerType: customerTypeSchema.optional(),
  customer: customerProfileSchema.optional(),
  workspaces: z
    .array(z.string())
    .transform((items) => items.filter((w): w is 'CUSTOMER' | 'DEALER' => w === 'CUSTOMER' || w === 'DEALER'))
    .optional(),
});

// Hydrates profile/workspace details from GET /api/auth/me (used on sign-in
// / restore / workspace-switch when /mobile/auth/me omits customer & workspaces).
export const webMeResponseSchema = z.object({
  user: z.object({
    id: z.string(),
    name: z.string().nullish().transform((v) => v ?? null),
    email: z.string(),
    role: userRoleSchema,
    mobileNumber: z.string().nullish().transform((v) => v ?? null).optional(),
    dealer: z
      .object({
        id: z.string(),
        companyName: z.string().nullish().transform((v) => v ?? ''),
        status: dealerStatusSchema,
        gstNumber: z.string().nullish().transform((v) => v ?? null),
      })
      .nullish()
      .transform((v) => v ?? null)
      .optional(),
    customer: customerProfileSchema.optional(),
  }),
});

export const refreshResponseSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
});

export { workspaceRoleSchema };
