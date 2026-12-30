const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name?: string;
  profilePhoto?: string;
  gender?: string;
  handicap?: number;
  role: 'SUPER_ADMIN' | 'CLUB_ADMIN' | 'PLAYER' | 'MARKER' | 'MANAGER' | 'STAFF';
  clubId?: string;
  managerScope?: string;
  aiTournamentDescCount?: number;
  aiTournamentDescResetAt?: string;
  club?: {
    name: string;
    logo?: string;
    type?: string;
    [key: string]: any;
  };
}

export interface LoginResponse {
  accessToken?: string;
  refreshToken?: string;
  user?: AuthUser;
  requiresOtp?: boolean;
  otpChallengeId?: string;
  maskedEmail?: string;
  expiresInSeconds?: number;
}

function clearAuthSession() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage?.removeItem('oc_user');
    window.localStorage?.removeItem('oc_token'); // Clean up old tokens if they exist
    window.localStorage?.removeItem('accessToken'); 
    window.localStorage?.removeItem('refreshToken');
  } catch {
    // ignore
  }
}

export async function registerPlayerRequest(payload: {
  name?: string;
  firstName?: string;
  lastName?: string;
  email: string;
  password?: string;
  phone?: string;
  gender?: 'MALE' | 'FEMALE';
  handicap?: number;
  homeClub?: string;
}): Promise<LoginResponse> {
  const password = payload.password || `OpenClub@${Math.random().toString(36).slice(-6)}`;
  const fullName =
    payload.name?.trim() ||
    `${payload.firstName || ''} ${payload.lastName || ''}`.trim();
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'x-client-platform': 'mobile',
    },
    body: JSON.stringify({
      ...payload,
      name: fullName,
      password,
    }),
  });
  if (!res.ok) {
    const error = await res.json().catch(() => null);
    throw new Error(error?.message || 'Failed to complete golfer registration');
  }
  return res.json();
}


export async function handleAuthFailure(res: Response) {
  if (typeof window === 'undefined') return;
  if (res.status !== 401) return;
  let message = '';
  try {
    const data: unknown = await res.clone().json();
    if (data && typeof data === 'object' && 'message' in data) {
      const m = (data as { message?: unknown }).message;
      if (typeof m === 'string') message = m;
      if (Array.isArray(m) && m.every((x) => typeof x === 'string')) message = m.join(' ');
    }
  } catch {
    message = '';
  }

  const url = new URL('/login', window.location.origin);
  if (message === 'ACCOUNT_SUSPENDED') url.searchParams.set('reason', 'suspended');
  if (message === 'ACCOUNT_EXPIRED') url.searchParams.set('reason', 'expired');
  if (message === 'TOKEN_REVOKED') url.searchParams.set('reason', 'revoked');

  clearAuthSession();
  const currentPath = window.location.pathname || '';
  if (
    currentPath.startsWith('/coach') ||
    currentPath.startsWith('/tournaments') ||
    currentPath.startsWith('/tv')
  ) {
    return;
  }
  window.location.href = url.toString();
}

export async function loginRequest(
  payload: LoginPayload & { clientPlatform?: 'web' | 'mobile' },
): Promise<LoginResponse> {
  const platform = payload.clientPlatform || 'web';
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'x-client-platform': platform,
    },
    body: JSON.stringify({ ...payload, clientPlatform: platform }),
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    const msg = error.message || 'The email or password you entered is incorrect.';
    if (msg === 'ACCOUNT_SUSPENDED') {
      throw new Error('Your account has been suspended. Please contact support.');
    }
    if (msg === 'ACCOUNT_EXPIRED') {
      throw new Error('Your account has expired. Please contact support.');
    }
    if (msg === 'DATABASE_UNAVAILABLE') {
      throw new Error('Backend database is not running. Start Postgres (docker compose) and try again.');
    }
    if (msg === 'INVALID_CREDENTIALS') {
      throw new Error('The email or password you entered is incorrect. Please try again.');
    }
    if (msg === 'ACCOUNT_LOCKED_15_MIN') {
      const retrySecs = typeof error.retryAfterSeconds === 'number' ? error.retryAfterSeconds : 60;
      const mins = Math.floor(retrySecs / 60);
      const secs = String(retrySecs % 60).padStart(2, '0');
      const lockErr = new Error(
        `This account (${payload.email.trim().toLowerCase()}) is temporarily locked for ${mins}:${secs} due to too many failed login attempts. Other accounts can still sign in.`,
      ) as Error & { retryAfterSeconds?: number; lockedEmail?: string };
      lockErr.retryAfterSeconds = retrySecs;
      lockErr.lockedEmail = (error.lockedEmail || payload.email).trim().toLowerCase();
      throw lockErr;
    }
    if (typeof msg === 'string' && msg.toLowerCase().includes('too many requests')) {
      throw new Error('Too many login attempts for this account. Please wait a moment and try again.');
    }
    throw new Error(msg);
  }

  return res.json();
}

export async function verifyAdminOtpRequest(
  otpChallengeId: string,
  otp: string,
): Promise<{ accessToken: string; refreshToken?: string; user: AuthUser }> {
  const res = await fetch(`${API_BASE}/auth/verify-admin-otp`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'x-client-platform': 'web',
    },
    body: JSON.stringify({ otpChallengeId, otp }),
  });
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(error.message || 'Invalid or expired verification code.');
  }
  return res.json();
}

export async function resendAdminOtpRequest(
  otpChallengeId: string,
): Promise<{ success: boolean; maskedEmail: string; expiresInSeconds: number }> {
  const res = await fetch(`${API_BASE}/auth/resend-admin-otp`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'x-client-platform': 'web',
    },
    body: JSON.stringify({ otpChallengeId }),
  });
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(error.message || 'Unable to resend verification code.');
  }
  return res.json();
}

export async function forgotPasswordRequest(email: string, platform: string = 'web'): Promise<{ message: string }> {
  const resolvedPlatform = platform || 'web';
  const res = await fetch(`${API_BASE}/auth/forgot-password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-platform': resolvedPlatform,
      'x-client-platform': resolvedPlatform,
    },
    body: JSON.stringify({ email, platform: resolvedPlatform }),
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(error.message || 'Failed to send reset email. Please try again.');
  }

  return res.json();
}

export async function validateResetTokenRequest(token: string): Promise<{
  valid: boolean;
  role?: string;
  isPlayer?: boolean;
  isOrganizer?: boolean;
  email?: string;
  message?: string;
}> {
  try {
    const res = await fetch(`${API_BASE}/auth/reset-password/validate/${encodeURIComponent(token)}`, {
      method: 'GET',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
    });

    if (!res.ok) {
      const error = await res.json().catch(() => ({}));
      return { valid: false, message: error.message || 'Invalid or expired reset token.' };
    }

    return res.json();
  } catch {
    return { valid: false, message: 'Unable to connect to authentication server.' };
  }
}

export async function resetPasswordRequest(
  token: string,
  newPassword: string,
  platform: string = 'web',
): Promise<{ success: boolean; message: string }> {
  const resolvedPlatform = platform || 'web';
  const res = await fetch(`${API_BASE}/auth/reset-password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-platform': resolvedPlatform,
      'x-client-platform': resolvedPlatform,
    },
    body: JSON.stringify({ token, newPassword, platform: resolvedPlatform }),
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(error.message || 'Failed to reset password. The link might be invalid or expired.');
  }

  return res.json();
}

export async function resendVerificationRequest(email: string): Promise<{ success: boolean; message: string }> {
  const res = await fetch(`${API_BASE}/auth/resend-verification`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(error.message || 'Failed to resend verification email.');
  }

  return res.json();
}

export async function registerOrganizationRequest(payload: {
  organizationName: string;
  organizationType: string;
  customOrganizationType?: string;
  organizationLogo: string;
  adminFirstName: string;
  adminMiddleName: string;
  adminLastName: string;
  adminPhone: string;
  adminGender?: string;
  adminEmail: string;
  adminPassword: string;
  country?: string;
  state?: string;
  city?: string;
  address?: string;
  cacNumber?: string;
  cacCertificateUrl?: string;
  cacCertificateName?: string;
  holesCount?: number;
  yearEstablished?: number;
  clubOfficialName?: string;
  clubOfficialPhone?: string;
}): Promise<AuthUser> {
  const res = await fetch(`${API_BASE}/auth/register-organization`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    let msg = error.message;
    if (Array.isArray(msg)) msg = msg.join(' ');
    throw new Error(msg || 'Failed to register organization. Please check your details and try again.');
  }

  return res.json();
}

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return (
    localStorage.getItem('oc_token') ||
    localStorage.getItem('accessToken') ||
    sessionStorage.getItem('oc_token') ||
    null
  );
}

export async function validateOrganizationRequest(organizationName: string): Promise<{ available: boolean; message?: string }> {
  const res = await fetch(`${API_BASE}/auth/validate-organization`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ organizationName }),
  });
  if (!res.ok) {
    throw new Error('Failed to validate organization name');
  }
  return res.json();
}

export async function validateAdminRequest(adminEmail?: string, adminPhone?: string, adminFirstName?: string, adminMiddleName?: string, adminLastName?: string): Promise<{ available: boolean; message?: string; field?: string }> {
  const res = await fetch(`${API_BASE}/auth/validate-admin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ adminEmail, adminPhone, adminFirstName, adminMiddleName, adminLastName }),
  });
  if (!res.ok) {
    throw new Error('Failed to validate admin details');
  }
  return res.json();
}

export async function incrementAIUsage(): Promise<{ aiTournamentDescCount: number; aiTournamentDescResetAt: string | null }> {
  const res = await fetch(`${API_BASE}/auth/me/ai-usage/tournament-desc/increment`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
  });
  if (!res.ok) {
    throw new Error('Failed to increment AI usage');
  }
  return res.json();
}
