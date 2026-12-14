// Types mirror the real backend responses documented in docs/api.md.
// The response envelope is NOT uniform across endpoints — see docs/api.md §1.

// Mirrors prisma/schema.prisma `UserRole` in motoxplus-web (the source of
// truth) member-for-member. Both approved DEALER (`B2B`) and CUSTOMER (`B2C`)
// accounts can enter the app; staff/admin/vendor/guest accounts authenticate
// against the shared backend but are rejected by auth/access.ts#canAccessApp.
export type UserRole =
  | 'GUEST'
  | 'CUSTOMER'
  | 'DEALER'
  | 'ADMIN'
  | 'SUPER_ADMIN'
  | 'VENDOR'
  | 'STAFF'
  | 'SALES'
  | 'SUPPORT'
  | 'PRODUCTION'
  | 'DISPATCH'
  | 'ACCOUNTS'
  | 'MARKETING'
  | (string & {});

export type CustomerType = 'B2C' | 'B2B';
export type WorkspaceMode = CustomerType;
export type WorkspaceRole = 'CUSTOMER' | 'DEALER';

// Mirrors prisma/schema.prisma `DealerStatus` exactly. Only 'ACTIVE' passes
// auth/access.ts#canAccessDealerApp.
export type DealerStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'REJECTED' | (string & {});

export interface CustomerProfile {
  id: string;
  deliveryAddress: string | null;
  deliveryCity: string | null;
  deliveryState: string | null;
  deliveryPincode: string | null;
}

export interface AuthUser {
  id: string;
  name: string | null;
  email: string;
  role: UserRole;
  customerType?: CustomerType;
  mobileNumber?: string | null;
  emailVerified: boolean;
  mobileVerified: boolean;
  isActive: boolean;
  customer?: CustomerProfile | null;
  workspaces?: WorkspaceRole[];
}

export interface Dealer {
  id: string;
  companyName: string;
  ownerName: string;
  phone: string;
  state: string;
  city: string;
  address: string | null;
  pincode: string | null;
  gstNumber: string | null;
  status: DealerStatus;
  creditLimit: number;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
  dealer: Dealer | null;
  customerType?: CustomerType;
  customer?: CustomerProfile | null;
  workspaces?: WorkspaceRole[];
}

export interface MeResponse {
  user: AuthUser;
  dealer: Dealer | null;
  customerType?: CustomerType;
  customer?: CustomerProfile | null;
  workspaces?: WorkspaceRole[];
}

export interface SwitchWorkspaceResponse {
  workspace: WorkspaceRole;
  redirectTo?: string;
  accessToken?: string;
  refreshToken?: string;
}

export interface CustomerRegisterStartPayload {
  name: string;
  email: string;
  phone: string;
  password: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
}

export interface CustomerRegisterStartResponse {
  phone: string;
  maskedEmail: string;
  emailDelivered?: boolean;
}

export interface CustomerRegisterVerifyPayload {
  action: 'verify';
  phone: string;
  phoneOtp: string;
  emailOtp: string;
}

export interface CustomerRegisterVerifyResponse {
  user: { id: string; name: string | null; role: UserRole };
}

export interface CustomerRegisterResendPayload {
  action: 'resend';
  phone: string;
  channel: 'phone' | 'email';
}

export interface DealerAttachPayload {
  attach: true;
  companyName: string;
  ownerName: string;
  phone: string;
  address: string;
  state: string;
  city: string;
  pincode: string;
  gstNumber?: string;
  panNumber?: string;
  aadhaarNumber?: string;
}

export interface RefreshResponse {
  accessToken: string;
  refreshToken: string;
}

// Mirrors POST /api/auth/register, the endpoint the website's dealer signup
// posts to. The website form always sends every field except GST / PAN /
// Aadhaar, and so must the app: /auth/register only creates the linked Dealer
// record when company name, owner, phone, state and city are all present.
// Optional fields are left out entirely (not sent as empty strings).
export interface RegisterPayload {
  name: string;
  email: string;
  phone: string;
  password: string;
  companyName: string;
  ownerName: string;
  address: string;
  state: string;
  city: string;
  pincode: string;
  gstNumber?: string;
  panNumber?: string;
  aadhaarNumber?: string;
}

// Creates a role: DEALER user with a linked Dealer record, and emails a
// 6-digit verification code. No accessToken/refreshToken here, unlike login:
// registration does not start a session, so the email is verified by userId
// (POST /auth/verify-email) before the first sign-in.
export interface RegisterResponse {
  message: string;
  userId: string;
  email: string;
}

// Step 1 of a code sign-in is POST /auth/login-otp; it answers with the same
// generic "if this account is registered" message whether or not it exists.
export interface SendLoginOtpPayload {
  method: 'mobile' | 'email';
  mobile?: string;
  email?: string;
}

export interface LoginOtpPayload extends SendLoginOtpPayload {
  otp: string;
}

export interface ForgotPasswordPayload {
  email?: string;
  mobile?: string;
  method: 'email' | 'mobile';
}

export interface ForgotPasswordResponse {
  message: string;
  userId: string | null;
  method: 'email' | 'mobile';
  expires: number;
}

export interface VerifyForgotPasswordOtpPayload {
  userId: string;
  otp: string;
}

export interface VerifyForgotPasswordOtpResponse {
  resetToken: string;
  userId: string;
  expires: number;
}

export interface ResetPasswordPayload {
  userId: string;
  resetToken: string;
  newPassword: string;
}

export interface SendMobileOtpPayload {
  mobile: string;
}

export interface VerifyMobilePayload {
  otp: string;
}

export interface MessageResponse {
  message: string;
}

export interface SuccessResponse {
  success: true;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  sortOrder: number;
  isActive: boolean;
  _count: { products: number };
}

export interface ProductImage {
  id: string;
  imageUrl: string;
  key: string;
  isPrimary: boolean;
  sortOrder: number;
}

// Mirrors prisma ProductStockStatus in motoxplus-web. Set by an admin; this is
// the source of truth for availability (see utils/stock.ts).
export type ProductStockStatus = 'IN_STOCK' | 'FEW_LEFT' | 'OUT_OF_STOCK';

export type VehicleSegment = 'ALL' | 'TWO_WHEELER' | 'FOUR_WHEELER' | 'COMMERCIAL' | 'E_VEHICLE';
export type SpecificVehicleSegment = Exclude<VehicleSegment, 'ALL'>;
export type StorefrontSegmentSlug = 'two-wheeler' | 'four-wheeler' | 'commercial' | 'e-vehicle';

export interface PartCategoryChild {
  id: string;
  name: string;
  slug: string;
}

export interface PartCategoryGroup {
  id: string;
  name: string;
  slug: string;
  children: PartCategoryChild[];
}

export interface PartCategoriesResponse {
  groups: PartCategoryGroup[];
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  partNumber: string;
  description: string | null;
  categoryId: string;
  category: Category;
  segment?: SpecificVehicleSegment | string | null;
  price: number;
  mrp: number | null;
  gstRate: number;
  hsnCode: string;
  moq: number;
  /** @deprecated No longer maintained by the backend; use stockStatus (utils/stock.ts). */
  stock: number;
  stockStatus?: ProductStockStatus;
  brand: string;
  oemNumber: string | null;
  warranty: string;
  countryOfOrigin: string;
  compatibility: string[];
  isActive: boolean;
  createdAt?: string;
  productImages: ProductImage[];
  variants?: ProductVariant[];
}

export interface ProductListResponse {
  products: Product[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ProductSuggestion {
  id: string;
  name: string;
  partNumber: string;
  brand: string;
  categoryName: string;
  imageUrl?: string;
  matchType: 'name' | 'partNumber' | 'compatibility' | 'brand';
}

export interface ProductSearchResponse {
  suggestions: ProductSuggestion[];
}

export interface ProductVariant {
  id: string;
  productId: string;
  label: string;
  sku: string | null;
  price: number;
  mrp?: number | null;
  isActive: boolean;
}

export interface CartItem {
  id: string;
  cartId: string;
  productId: string;
  variantId: string | null;
  quantity: number;
  product: Product;
  variant: ProductVariant | null;
  // GST Benefit scheme: free items the dealer picked once a scheme applied.
  // Priced at 0 for the dealer and excluded from cart totals (the server
  // taxes them separately) — see utils/cartTotals.ts.
  isSchemeItem?: boolean;
}

export interface Cart {
  id?: string;
  dealerId?: string;
  items: CartItem[];
  /** Applied GST Benefit scheme, if any. */
  schemeId?: string | null;
  /** Set on the read that silently removed a scheme that stopped being valid. */
  schemeCleared?: boolean;
  schemeClearedReason?: string;
}

// --- GST Benefit schemes ---
// GET /api/schemes/eligible?orderValue= and POST /api/cart/scheme in
// motoxplus-web (src/app/api/schemes, src/app/api/cart/scheme).
export interface EligibleScheme {
  id: string;
  name: string;
  code: string;
  benefitPercent: number;
  minOrderValue: number;
  maxBenefitValue: number | null;
  /** Rupee value of free items this order can claim. */
  benefit: number;
  /** Empty = every category is eligible. */
  eligibleCategoryIds: string[];
}

export interface EligibleSchemesResponse {
  schemes: EligibleScheme[];
}

export interface SchemeItemInput {
  productId: string;
  variantId?: string | null;
  quantity: number;
}

export interface ApplySchemePayload {
  /** null clears the applied scheme. */
  schemeId: string | null;
  items?: SchemeItemInput[];
}

// --- Dealer KYC documents ---
// Mirrors prisma DealerDocumentType in motoxplus-web.
export type DealerDocumentType = 'GST_CERTIFICATE' | 'PAN_CARD' | 'BUSINESS_REGISTRATION' | 'SHOP_IMAGE' | 'OTHER';

export interface DealerDocument {
  id: string;
  documentType: DealerDocumentType;
  fileName: string;
  fileSize: number;
  uploadedAt: string;
}

export interface DealerDocumentsResponse {
  documents: DealerDocument[];
}

export interface SignedUrlResponse {
  signedUrl: string;
  expiresIn: number;
}

// --- Contact form ---
export type ContactSubject = 'dealer' | 'product' | 'partnership' | 'other';

export interface ContactPayload {
  name: string;
  email: string;
  phone?: string;
  subject: ContactSubject;
  message: string;
}

export type PaymentType = 'ADVANCE_20' | 'FULL_100' | 'COD';
// Mirrors prisma OrderStatus exactly. PROCESSING sits between CONFIRMED and
// SHIPPED (still cancellable, pre-shipment); RETURNED is a terminal
// post-delivery state distinct from CANCELLED.
export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED' | 'RETURNED';
export type PaymentStatus = 'PENDING' | 'PARTIAL' | 'PAID' | 'REFUNDED' | 'FAILED';

export interface OrderItem {
  id: string;
  productId: string;
  product: Product;
  variantId: string | null;
  variantLabel: string | null;
  variantSku: string | null;
  quantity: number;
  unitPrice: number;
  gstRate: number;
  gstAmount: number;
  total: number;
  // GST Benefit free item: `total` is the full-rate value and
  // `schemeDiscountAmount` is the 100% discount offsetting it.
  isSchemeItem?: boolean;
  schemeDiscountAmount?: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  orderId: string;
  dealerId?: string | null;
  customerId?: string | null;
  subtotal: number;
  gstAmount: number;
  grandTotal: number;
  issuedAt?: string;
  // Tax-head breakup: intra-state invoices carry CGST+SGST, inter-state IGST.
  cgstAmount?: number;
  sgstAmount?: number;
  igstAmount?: number;
  placeOfSupply?: string | null;
}

export interface ShipmentEvent {
  status: string;
  location: string;
  activity: string;
  timestamp: string;
}

export interface Shipment {
  id: string;
  waybill: string;
  status: string;
  trackingUrl: string;
  expectedDelivery: string | null;
  updatedAt: string;
  events: ShipmentEvent[];
}

export interface Payment {
  id: string;
  orderId: string;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  amount: number;
  paymentType: PaymentType;
  status: PaymentStatus;
}

export interface Order {
  id: string;
  orderNumber: string;
  dealerId?: string | null;
  customerId?: string | null;
  channel?: CustomerType;
  subtotal: number;
  gstAmount: number;
  shippingCost: number;
  /** Rupee value of free GST Benefit items on this order (0 if none). */
  schemeBenefitValue?: number;
  grandTotal: number;
  paymentType: PaymentType;
  amountDue: number;
  amountPaid: number;
  notes: string | null;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  shippingAddress: string | null;
  deliveryName: string | null;
  deliveryPhone: string | null;
  deliveryCity: string | null;
  deliveryState: string | null;
  deliveryPincode: string;
  items: OrderItem[];
  invoice: Invoice | null;
  shipment: Shipment | null;
  payments?: Payment[];
  createdAt: string;
  // Present on GET /api/orders and /api/orders/[id] — true once stock has
  // been decremented for this order (COD immediately; prepaid on payment
  // confirmation). Cancellation restocks and flips this back to false.
  stockReserved: boolean;
}

// --- Order cancellation ---
// Mirrors src/app/api/orders/[id]/cancel + cancellation-preview in
// motoxplus-web exactly. The server is the sole source of truth for these
// numbers — the client never (re)computes a fee, it only displays what the
// preview/cancel endpoints return.
export type CancellationStage = 'PRE_SHIP' | 'POST_SHIP';
export type RefundStatus = 'NOT_APPLICABLE' | 'INITIATED' | 'PROCESSED' | 'FAILED';
export type CancelReasonCode =
  | 'CHANGED_MIND'
  | 'ORDERED_BY_MISTAKE'
  | 'FOUND_BETTER_PRICE'
  | 'DELIVERY_TOO_SLOW'
  | 'OTHER';

// GET .../cancellation-preview always returns 200 — ineligibility is signalled
// in the body via `allowed: false`, not an error status.
export type CancellationPreview =
  | {
      allowed: true;
      stage: CancellationStage;
      chargePercent: number;
      chargeAmount: number;
      grandTotal: number;
      amountPaid: number;
      refundAmount: number;
      waived: boolean;
    }
  | {
      allowed: false;
      grandTotal: number;
      amountPaid: number;
      reason: string;
    };

export interface CancelOrderPayload {
  reason?: string;
  reasonCode?: CancelReasonCode;
  // Stage shown in the confirmation UI (from the preview call). Sent back so
  // the server can reject with 409 if the order moved stage in between,
  // rather than silently charging a fee the dealer never saw.
  expectedStage?: CancellationStage;
}

export interface CancelOrderResponse {
  success: true;
  stage: CancellationStage;
  chargePercent: number;
  chargeAmount: number;
  refundAmount: number;
  refundStatus?: RefundStatus;
  waived: boolean;
}

// 409 body when the order's status changed between preview and confirm.
export interface CancellationStaleResponse {
  error: string;
  preview: CancellationPreview | null;
}

// 422 body when the order simply isn't cancellable (already cancelled,
// delivered, returned, or a shipped COD order).
export interface CancellationBlockedResponse {
  allowed: false;
  reason: string;
}

export interface OrderListResponse {
  orders: Order[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CreateOrderPayload {
  paymentType: PaymentType;
  notes?: string;
  deliveryName?: string;
  deliveryPhone?: string;
  deliveryAddress: string;
  deliveryCity?: string;
  deliveryState?: string;
  deliveryPincode: string;
}

export interface CreateOrderResponse {
  order: Order;
  isCOD: boolean;
}

export interface OrderTrackingResponse {
  orderId: string;
  orderNumber: string;
  waybill: string;
  status: string;
  currentLocation: string;
  lastUpdate: string;
  estimatedDelivery: string | null;
  trackingUrl: string;
  events: ShipmentEvent[];
}

// payments/create-order uses the { data } / { error, code } envelope — the only endpoint that does.
export interface Envelope<T> {
  data: T;
}

export interface EnvelopeError {
  error: string;
  code?: string;
}

export interface CreateRazorpayOrderResponse {
  razorpayOrderId: string;
  amount: number;
  currency: 'INR';
  keyId: string;
  orderNumber: string;
}

export interface VerifyPaymentPayload {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  orderId: string;
}

export interface VerifyPaymentResponse {
  success: true;
  invoiceNumber: string;
}

export interface DealerAccount {
  ownerName: string;
  phone: string;
  address: string | null;
  city: string;
  state: string;
  pincode: string | null;
}

// DELETE /api/dealer/account re-authenticates with the current password
// rather than trusting a long-lived session alone (see backend comment on
// that route) — a bare Bearer token is not enough to destroy the account.
export interface DeleteAccountPayload {
  password: string;
}

// Pass-through of motoxplus-web's lib/delhivery/serviceability.ts
// `ServiceabilityResult` — GET /api/shipping/serviceability always returns 200,
// with ineligibility signalled in the body (`serviceable: false` + `error`),
// never an error status. `estimatedDeliveryDays` is a fixed backend placeholder
// (3) — Delhivery's real response carries no delivery-days field; `state` is
// always null (only a state_code comes back, which the backend won't guess a
// full name from).
export interface ShippingServiceabilityResponse {
  serviceable: boolean;
  estimatedDeliveryDays: number | null;
  availableServices: string[];
  city: string | null;
  state: string | null;
  error?: string;
}

export interface ShippingEstimatePayload {
  destinationPincode: string;
  weightKg: number;
  paymentMode?: 'Prepaid' | 'COD';
  codAmount?: number;
}

export interface B2CShippingQuotePayload {
  deliveryPincode: string;
  paymentMode: 'Prepaid' | 'COD';
}

export interface DealerShippingQuotePayload {
  deliveryPincode: string;
  paymentType: 'ADVANCE_20' | 'FULL_100';
}

export interface ShippingQuoteResponse {
  orderTotal: number;
  shippingCost: number;
  grandTotal: number;
  freeDelivery: boolean;
  source?: string;
}

export interface ApiErrorBody {
  error: string;
  code?: string;
  details?: unknown;
}

// --- Active sessions ("sign out of all devices" already exists — this adds
// per-session visibility/revocation) ---
export interface UserSessionInfo {
  id: string;
  deviceInfo: string;
  ipAddress: string | null;
  userAgent: string | null;
  lastUsedAt: string;
  createdAt: string;
  expiresAt: string;
}

export interface SessionsResponse {
  sessions: UserSessionInfo[];
  currentSessionId: string;
}

// --- Email verification / change ---
// Backend now hard-requires emailVerified (alongside mobileVerified and
// dealer.status === ACTIVE) before POST /cart, POST /orders, or any payment
// endpoint will succeed — see getVerifiedDealer in motoxplus-web. This isn't
// optional account hygiene; an unverified dealer cannot order at all.
export interface SendEmailVerificationPayload {
  userId?: string;
  email?: string;
}

export interface VerifyEmailPayload {
  userId: string;
  otp: string;
}

export interface ChangeEmailPayload {
  newEmail: string;
}

export interface ChangeEmailResponse {
  message: string;
  userId: string;
}

// GET /api/vehicles — the real vehicle-fitment taxonomy (manufacturer -> model
// -> variant) backing the mobile app's vehicle picker. Reads the same
// VehicleManufacturer/Vehicle/VehicleVariant tables that GET /api/products'
// `vehicle`/`variant` filters match against — `vehicle` expects the model's
// slug, `variant` expects the variant's slug (scoped to that model), not ids.
export interface VehicleTaxonomyVariant {
  id: string;
  slug: string;
  name: string;
  generationName: string | null;
  yearFrom: number | null;
  yearTo: number | null;
  engineCc: number | null;
}

export interface VehicleTaxonomyModel {
  id: string;
  name: string;
  slug: string;
  category: string;
  segment?: StorefrontSegmentSlug | SpecificVehicleSegment | string | null;
  powertrain?: string | null;
  heroImage: string | null;
  image?: string | null;
  partCount?: number;
  variants: VehicleTaxonomyVariant[];
}

export interface VehicleTaxonomyBrand {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  logo?: string | null;
  modelCount?: number;
  partCount?: number;
  models: VehicleTaxonomyModel[];
}

export interface VehicleTaxonomyResponse {
  brands: VehicleTaxonomyBrand[];
  updatedAt: string;
}

// --- Push notifications ---
// Mirrors prisma/schema.prisma `DevicePlatform` in motoxplus-web. The app
// registers its Expo push token after login (POST /api/mobile/push-token) and
// removes it on logout (DELETE /api/mobile/push-token). There is no history
// endpoint — pushes are delivered live, not persisted server-side, so
// app/notifications.tsx stays an honest empty state.
export type DevicePlatform = 'IOS' | 'ANDROID';

export interface RegisterPushTokenPayload {
  token: string;
  platform: DevicePlatform;
}

// Data payload attached to every order notification, used for tap-to-navigate.
export interface OrderNotificationData {
  orderId: string;
  orderNumber: string;
  event: 'ORDER_CONFIRMED' | 'ORDER_SHIPPED' | 'ORDER_DELIVERED' | 'ORDER_CANCELLED';
  url: string;
}
