import { secureStorage } from '@/auth/secureStorage';
import { apiClient } from '../client';
import { loginResponseSchema, meResponseSchema, webMeResponseSchema } from '../schemas';
import type {
  ChangeEmailPayload,
  ChangeEmailResponse,
  CustomerProfile,
  CustomerRegisterResendPayload,
  CustomerRegisterStartPayload,
  CustomerRegisterStartResponse,
  CustomerRegisterVerifyPayload,
  CustomerRegisterVerifyResponse,
  DealerAttachPayload,
  ForgotPasswordPayload,
  ForgotPasswordResponse,
  LoginOtpPayload,
  LoginResponse,
  MeResponse,
  MessageResponse,
  RegisterPayload,
  RegisterResponse,
  ResetPasswordPayload,
  SendEmailVerificationPayload,
  SendLoginOtpPayload,
  SendMobileOtpPayload,
  SessionsResponse,
  SwitchWorkspaceResponse,
  VerifyEmailPayload,
  VerifyForgotPasswordOtpPayload,
  VerifyForgotPasswordOtpResponse,
  VerifyMobilePayload,
  WorkspaceRole,
} from '../types';

export interface LoginPayload {
  email?: string;
  mobile?: string;
  password: string;
}

function extractCookieValue(setCookieHeader: string | string[] | undefined, cookieName: string): string | null {
  if (!setCookieHeader) return null;
  const list = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader];
  const pattern = new RegExp(`(?:^|[,;\\s])${cookieName}=([^;]+)`);
  for (const raw of list) {
    const match = raw.match(pattern);
    if (match?.[1]) return decodeURIComponent(match[1]);
  }
  return null;
}

async function hydrateProfileFields<T extends MeResponse>(data: T, bearerToken?: string): Promise<T> {
  const defaultType = data.customerType ?? data.user.customerType ?? (data.user.role === 'DEALER' ? 'B2B' : 'B2C');
  let customer: CustomerProfile | null = data.customer ?? data.user.customer ?? null;
  let mobileNumber = data.user.mobileNumber ?? null;
  const workspaceSet = new Set<WorkspaceRole>(data.workspaces ?? data.user.workspaces ?? []);
  const activeRole = data.user.role;
  if (activeRole === 'CUSTOMER') workspaceSet.add('CUSTOMER');
  else if (activeRole === 'DEALER') workspaceSet.add('DEALER');
  if (data.dealer) workspaceSet.add('DEALER');
  if (customer) workspaceSet.add('CUSTOMER');

  // /mobile/auth/* may omit customer address & dual-workspace flags. Fetch
  // /auth/me (best-effort) using the active Bearer token so Customer delivery
  // addresses and dual-profile workspace switching are always hydrated.
  if (customer === null || workspaceSet.size < 2) {
    const webMe = await apiClient
      .get('/auth/me', bearerToken ? { headers: { Authorization: `Bearer ${bearerToken}` } } : undefined)
      .then((r) => webMeResponseSchema.parse(r.data))
      .catch(() => null);
    if (webMe?.user) {
      if (webMe.user.customer) {
        customer = webMe.user.customer;
        workspaceSet.add('CUSTOMER');
      }
      if (webMe.user.dealer) {
        workspaceSet.add('DEALER');
      }
      if (!mobileNumber && webMe.user.mobileNumber) {
        mobileNumber = webMe.user.mobileNumber;
      }
    }
  }

  const workspaces = Array.from(workspaceSet);
  return {
    ...data,
    customerType: defaultType,
    customer,
    workspaces,
    user: {
      ...data.user,
      customerType: defaultType,
      mobileNumber,
      customer,
      workspaces,
    },
  };
}

export const authService = {
  // Parsed at runtime, not just typed: this response gates every screen in
  // the app via auth/access.ts#canAccessApp, so a malformed body needs to fail
  // loudly here rather than quietly waving through an unverifiable role/status.
  login: async (payload: LoginPayload) => {
    const parsed = loginResponseSchema.parse(
      (await apiClient.post<LoginResponse>('/mobile/auth/login', payload)).data
    );
    return hydrateProfileFields(parsed, parsed.accessToken);
  },

  me: async () => {
    const parsed = meResponseSchema.parse((await apiClient.get<MeResponse>('/mobile/auth/me')).data);
    return hydrateProfileFields(parsed);
  },

  // Code sign-in, the website's "Send me a code" path. The send step is the
  // website's own endpoint (it sets no cookies without an `otp`); the verify
  // step needs a token-returning twin because the website's sets cookies only.
  sendLoginOtp: (payload: SendLoginOtpPayload) =>
    apiClient.post<MessageResponse>('/auth/login-otp', payload).then((r) => r.data),

  loginWithOtp: async (payload: LoginOtpPayload) => {
    const parsed = loginResponseSchema.parse(
      (await apiClient.post<LoginResponse>('/mobile/auth/login-otp', payload)).data
    );
    return hydrateProfileFields(parsed, parsed.accessToken);
  },

  // POST /auth/register: the same endpoint the website's dealer signup posts
  // to. Response carries no tokens; the account signs in after its email is
  // verified (verifyEmail below, by userId).
  register: (payload: RegisterPayload) =>
    apiClient.post<RegisterResponse>('/auth/register', payload).then((r) => r.data),

  // POST /auth/customer/register: two-step B2C retail registration (start sends
  // phone + email OTPs; verify validates both codes and creates Customer).
  registerCustomerStart: (payload: CustomerRegisterStartPayload) =>
    apiClient.post<CustomerRegisterStartResponse>('/auth/customer/register', payload).then((r) => r.data),

  registerCustomerVerify: (payload: CustomerRegisterVerifyPayload) =>
    apiClient.post<CustomerRegisterVerifyResponse>('/auth/customer/register', payload).then((r) => r.data),

  registerCustomerResend: (payload: CustomerRegisterResendPayload) =>
    apiClient.post<MessageResponse>('/auth/customer/register', payload).then((r) => r.data),

  // Optional upgrade path for an authenticated B2C Customer to apply for a
  // B2B Dealer profile using the existing account.
  attachDealer: (payload: DealerAttachPayload) =>
    apiClient.post<RegisterResponse>('/dealer/register', payload).then((r) => r.data),

  switchWorkspace: async (workspace: WorkspaceRole): Promise<SwitchWorkspaceResponse> => {
    const res = await apiClient.post<SwitchWorkspaceResponse>('/auth/switch-workspace', { workspace });
    const cookieAccess = extractCookieValue(res.headers?.['set-cookie'], 'mx_access');
    const cookieRefresh = extractCookieValue(res.headers?.['set-cookie'], 'mx_refresh');
    const accessToken = res.data.accessToken ?? cookieAccess;
    const refreshToken = res.data.refreshToken ?? cookieRefresh;
    if (accessToken && refreshToken) {
      await secureStorage.setTokens({ accessToken, refreshToken });
    }
    return res.data;
  },

  forgotPassword: (payload: ForgotPasswordPayload) =>
    apiClient.post<ForgotPasswordResponse>('/auth/forgot-password', payload).then((r) => r.data),

  verifyForgotPasswordOtp: (payload: VerifyForgotPasswordOtpPayload) =>
    apiClient
      .post<VerifyForgotPasswordOtpResponse>('/auth/verify-forgot-password-otp', payload)
      .then((r) => r.data),

  resetPassword: (payload: ResetPasswordPayload) =>
    apiClient.post<MessageResponse>('/auth/reset-password', payload).then((r) => r.data),

  logout: () => apiClient.post<MessageResponse>('/auth/logout').then((r) => r.data),

  logoutAll: () => apiClient.post<MessageResponse>('/auth/logout-all').then((r) => r.data),

  sendMobileOtp: (payload: SendMobileOtpPayload) =>
    apiClient.post<MessageResponse>('/auth/send-mobile-otp', payload).then((r) => r.data),

  verifyMobile: (payload: VerifyMobilePayload) =>
    apiClient.post<MessageResponse>('/auth/verify-mobile', payload).then((r) => r.data),

  // Backend now hard-requires emailVerified before cart/order/payment
  // endpoints will succeed — this pair is not optional account hygiene.
  sendEmailVerification: (payload: SendEmailVerificationPayload) =>
    apiClient.post<MessageResponse>('/auth/send-email-verification', payload).then((r) => r.data),

  verifyEmail: (payload: VerifyEmailPayload) =>
    apiClient.post<MessageResponse>('/auth/verify-email', payload).then((r) => r.data),

  changeEmail: (payload: ChangeEmailPayload) =>
    apiClient.post<ChangeEmailResponse>('/auth/change-email', payload).then((r) => r.data),

  getSessions: () => apiClient.get<SessionsResponse>('/auth/sessions').then((r) => r.data),

  revokeSession: (sessionId: string) =>
    apiClient.delete<MessageResponse>('/auth/sessions', { data: { sessionId } }).then((r) => r.data),
};
